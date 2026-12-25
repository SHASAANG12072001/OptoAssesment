import {
  CrowdingLetterItem,
  CrowdingLevel,
  CrowdingLevelConfig,
  CrowdingTrialSpec,
  Direction,
  FlankerCell,
  FlankerCongruency,
  FlankerMode,
  FlankerTier,
  FlankerTierConfig,
  FlankerTrialSpec,
} from '../types';

export const DIRECTIONS: Direction[] = ['RIGHT', 'LEFT', 'UP', 'DOWN'];

export const DIRECTION_ANGLES: Record<Direction, number> = {
  RIGHT: 0,
  DOWN: 90,
  LEFT: 180,
  UP: 270,
};

export const CROWDING_INSTRUCTIONS =
  'Look at the central plus sign. Find the letter E among the surrounding letters. Identify whether the letter E is located on the RIGHT, LEFT, UP or DOWN side of the plus sign. Select the correct direction using the four buttons below. Do not select the direction of any other letter.';

export const VPS_INSTRUCTIONS =
  'Look carefully at the three shapes displayed at the top. Identify the matching shape pattern from the four options below. Concentrate only on the shapes and their arrangement. Ignore the colours. Select the option that matches the target shapes correctly.';

export const CROWDING_LEVELS: Record<CrowdingLevel, CrowdingLevelConfig> = {
  1: {
    level: 1,
    label: 'Very Easy',
    totalLetters: 6,
    ringRadiusPx: 126,
    fontSizePx: 28,
    boldDecoys: 1,
    flashMs: 1500,
    description: '6 letters total · wide spacing · 1 bold decoy · 1.50 s exposure',
  },
  2: {
    level: 2,
    label: 'Easy',
    totalLetters: 8,
    ringRadiusPx: 118,
    fontSizePx: 27,
    boldDecoys: 2,
    flashMs: 1300,
    description: '8 letters total · moderate spacing · 2 bold decoys · 1.30 s exposure',
  },
  3: {
    level: 3,
    label: 'Moderate',
    totalLetters: 10,
    ringRadiusPx: 108,
    fontSizePx: 26,
    boldDecoys: 3,
    flashMs: 1100,
    description: '10 letters total · closer spacing · 3 bold decoys · 1.10 s exposure',
  },
  4: {
    level: 4,
    label: 'Difficult',
    totalLetters: 12,
    ringRadiusPx: 98,
    fontSizePx: 25,
    boldDecoys: 4,
    flashMs: 900,
    description: '12 letters total · high crowding · 4 bold decoys · 0.90 s exposure',
  },
  5: {
    level: 5,
    label: 'Very Difficult',
    totalLetters: 16,
    ringRadiusPx: 92,
    fontSizePx: 24,
    boldDecoys: 6,
    flashMs: 750,
    description: '16 letters total · tight ring · 6 bold decoys · 0.75 s exposure',
  },
};

// Visually confusable with E (never includes E!)
const BOLD_DECOY_POOL = ['F', 'B', 'H', 'R', 'P', 'K', 'T', 'M', 'L', 'G'];
const GENERAL_DISTRACTOR_POOL = [
  'A', 'B', 'C', 'D', 'F', 'G', 'H', 'K', 'L', 'M', 'N', 'P', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z',
];

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function getCardinalFromAngle(angleDeg: number): Direction | undefined {
  const norm = ((angleDeg % 360) + 360) % 360;
  if (Math.abs(norm - 0) < 0.1) return 'RIGHT';
  if (Math.abs(norm - 90) < 0.1) return 'DOWN';
  if (Math.abs(norm - 180) < 0.1) return 'LEFT';
  if (Math.abs(norm - 270) < 0.1) return 'UP';
  return undefined;
}

/**
 * Generates angles that ALWAYS include the 4 exact cardinal positions (0, 90, 180, 270)
 * plus evenly distributed non-cardinal positions so E is strictly cardinal and the ring is balanced.
 */
function buildRingAngles(totalLetters: number): number[] {
  const cardinals = [0, 90, 180, 270];
  const extrasNeeded = Math.max(0, totalLetters - 4);
  if (extrasNeeded === 0) return cardinals;

  const extraAngles: number[] = [];
  if (extrasNeeded === 2) {
    // 6 total: symmetric top-half / bottom-half diagonal accents (never obscuring cardinals)
    extraAngles.push(45, 225);
  } else {
    // Distribute extras evenly across the 4 quadrants between cardinals
    const perQuad = Math.floor(extrasNeeded / 4);
    const remainder = extrasNeeded % 4;
    for (let q = 0; q < 4; q++) {
      const start = q * 90;
      const count = perQuad + (q < remainder ? 1 : 0);
      for (let i = 1; i <= count; i++) {
        extraAngles.push(start + (90 * i) / (count + 1));
      }
    }
  }
  return [...cardinals, ...extraAngles].sort((a, b) => a - b);
}

export function generateCrowdingTrial(
  trialNumber: number,
  level: CrowdingLevel,
  targetDirection: Direction,
  isPractice = false
): CrowdingTrialSpec {
  const config = CROWDING_LEVELS[level];
  const angles = buildRingAngles(config.totalLetters);
  const targetAngle = DIRECTION_ANGLES[targetDirection];

  const distractorAngles = angles.filter((a) => Math.abs(a - targetAngle) > 0.1);
  // Prioritize putting bold decoys in the OTHER cardinal directions first so boldness alone never reveals E
  const otherCardinals = shuffle(distractorAngles.filter((a) => getCardinalFromAngle(a) !== undefined));
  const nonCardinals = shuffle(distractorAngles.filter((a) => getCardinalFromAngle(a) === undefined));
  const boldAngleSet = new Set(
    [...otherCardinals, ...nonCardinals].slice(0, Math.min(config.boldDecoys, distractorAngles.length))
  );

  const boldChars = shuffle(BOLD_DECOY_POOL);
  const usedChars = new Set<string>(['E']);
  const regularChars = shuffle(GENERAL_DISTRACTOR_POOL);

  const letters: CrowdingLetterItem[] = angles.map((angleDeg) => {
    const cardinal = getCardinalFromAngle(angleDeg);
    if (Math.abs(angleDeg - targetAngle) < 0.1) {
      return {
        char: 'E',
        angleDeg,
        isTarget: true,
        isBold: true,
        cardinal: targetDirection,
      };
    }

    const isBold = boldAngleSet.has(angleDeg);
    let char = 'F';
    if (isBold) {
      char = boldChars.find((c) => !usedChars.has(c)) ?? regularChars.find((c) => !usedChars.has(c)) ?? 'F';
    } else {
      char = regularChars.find((c) => !usedChars.has(c)) ?? 'H';
    }
    usedChars.add(char);

    return {
      char,
      angleDeg,
      isTarget: false,
      isBold,
      cardinal,
    };
  });

  return {
    trialNumber,
    level,
    isPractice,
    targetDirection,
    letters,
    flashMs: config.flashMs,
    ringRadiusPx: config.ringRadiusPx,
    fontSizePx: config.fontSizePx,
  };
}

export function generateCrowdingSequence(
  selectedLevel: CrowdingLevel | 'all',
  trialsPerLevel = 3
): CrowdingTrialSpec[] {
  const levels: CrowdingLevel[] = selectedLevel === 'all' ? [1, 2, 3, 4, 5] : [selectedLevel];
  const trials: CrowdingTrialSpec[] = [];
  let prevDir: Direction | null = null;
  let num = 1;

  for (const level of levels) {
    const count = selectedLevel === 'all' ? trialsPerLevel : 8;
    const dirPool: Direction[] = [];
    while (dirPool.length < count) {
      dirPool.push(...shuffle(DIRECTIONS));
    }
    const chosenDirs = dirPool.slice(0, count);
    for (let i = 0; i < chosenDirs.length; i++) {
      let dir = chosenDirs[i];
      if (dir === prevDir) {
        const alt = DIRECTIONS.find((d) => d !== prevDir)!;
        dir = alt;
      }
      prevDir = dir;
      trials.push(generateCrowdingTrial(num++, level, dir, false));
    }
  }
  return trials;
}

export function generateCrowdingPracticeTrials(): CrowdingTrialSpec[] {
  const dirs = shuffle(DIRECTIONS);
  return [
    generateCrowdingTrial(1, 1, dirs[0], true),
    generateCrowdingTrial(2, 2, dirs[1], true),
  ];
}

/* ---------- Flanker Interference Test ---------- */

export const FLANKER_TIERS: Record<FlankerTier, FlankerTierConfig> = {
  mild: {
    tier: 'mild',
    label: 'Mild',
    gridLabel: '1×5 Horizontal Row',
    rows: 1,
    cols: 5,
    flashMs: 1400,
    gapPx: 14,
    fontSizePx: 42,
    description: '4 surrounding flankers · 1.40 s exposure · standard conflict',
    dualConflict: false,
  },
  moderate: {
    tier: 'moderate',
    label: 'Moderate',
    gridLabel: '3×3 Matrix',
    rows: 3,
    cols: 3,
    flashMs: 1000,
    gapPx: 10,
    fontSizePx: 38,
    description: '8 heavier surrounding flankers · 1.00 s exposure · dense radial interference',
    dualConflict: false,
  },
  severe: {
    tier: 'severe',
    label: 'Severe',
    gridLabel: '5×5 Dual-Conflict Matrix',
    rows: 5,
    cols: 5,
    flashMs: 650,
    gapPx: 7,
    fontSizePx: 30,
    description: '24 tightly packed bold flankers · two opposing distractor directions · 0.65 s exposure',
    dualConflict: true,
  },
};

export const FLANKER_TIER_ORDER: FlankerTier[] = ['mild', 'moderate', 'severe'];

export function generateFlankerTrial(
  trialNumber: number,
  tier: FlankerTier,
  congruency: FlankerCongruency,
  targetDirection: Direction,
  isPractice = false
): FlankerTrialSpec {
  const cfg = FLANKER_TIERS[tier];
  const centerR = Math.floor(cfg.rows / 2);
  const centerC = Math.floor(cfg.cols / 2);
  const otherDirs = shuffle(DIRECTIONS.filter((d) => d !== targetDirection));

  let flankerDirections: Direction[] = [targetDirection];
  if (congruency === 'incongruent') {
    if (cfg.dualConflict) {
      // Two distinct distractor directions pointing away from the target
      flankerDirections = [otherDirs[0], otherDirs[1]];
    } else {
      flankerDirections = [otherDirs[0]];
    }
  }

  const cells: FlankerCell[] = [];
  for (let r = 0; r < cfg.rows; r++) {
    for (let c = 0; c < cfg.cols; c++) {
      const isCenter = r === centerR && c === centerC;
      let direction = targetDirection;
      if (!isCenter && congruency === 'incongruent') {
        if (cfg.dualConflict) {
          // Checkerboard / ring-split dual-conflict assignment
          const useSecond = (r + c) % 2 === 1;
          direction = useSecond ? flankerDirections[1] : flankerDirections[0];
        } else {
          direction = flankerDirections[0];
        }
      }
      cells.push({ row: r, col: c, direction, isCenter });
    }
  }

  return {
    trialNumber,
    tier,
    congruency,
    isPractice,
    targetDirection,
    flankerDirections,
    cells,
    rows: cfg.rows,
    cols: cfg.cols,
    flashMs: cfg.flashMs,
  };
}

export function generateFlankerSequence(mode: FlankerMode): FlankerTrialSpec[] {
  const plan: { tier: FlankerTier; count: number }[] =
    mode === 'all'
      ? [
          { tier: 'mild', count: 5 },
          { tier: 'moderate', count: 5 },
          { tier: 'severe', count: 5 },
        ]
      : [{ tier: mode, count: 8 }];

  const trials: FlankerTrialSpec[] = [];
  let num = 1;
  let prevTarget: Direction | null = null;

  for (const seg of plan) {
    // At least 60% incongruent in Severe, balanced 50/50 or 3/2 otherwise
    const incongruentCount =
      seg.tier === 'severe' ? Math.ceil(seg.count * 0.65) : Math.ceil(seg.count * 0.6);
    const congFlags: FlankerCongruency[] = shuffle([
      ...Array<FlankerCongruency>(incongruentCount).fill('incongruent'),
      ...Array<FlankerCongruency>(seg.count - incongruentCount).fill('congruent'),
    ]);

    for (let i = 0; i < seg.count; i++) {
      const candidates = DIRECTIONS.filter((d) => d !== prevTarget);
      const target = candidates[Math.floor(Math.random() * candidates.length)];
      prevTarget = target;
      trials.push(generateFlankerTrial(num++, seg.tier, congFlags[i], target, false));
    }
  }
  return trials;
}

export function generateFlankerPracticeTrials(): FlankerTrialSpec[] {
  return [
    generateFlankerTrial(1, 'mild', 'congruent', 'RIGHT', true),
    generateFlankerTrial(2, 'moderate', 'incongruent', 'UP', true),
    generateFlankerTrial(3, 'severe', 'incongruent', 'LEFT', true),
  ];
}
