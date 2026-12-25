import {
  VpsColorKey,
  VpsDifficulty,
  VpsDistractorType,
  VpsDomainId,
  VpsDomainMeta,
  VpsItemSpec,
  VpsLayoutType,
  VpsPatternType,
  VpsShapeType,
  VpsStimulusCard,
  VpsStyledShape,
} from '../types';

export const VPS_DOMAINS: VpsDomainMeta[] = [
  {
    id: 'visual_discrimination',
    index: 1,
    code: 'VD',
    name: '01. Visual Discrimination',
    shortName: 'Visual Discrimination',
    description:
      'Match the exact sequence of Square, Circle, and Triangle across colored geometric fill patterns (solid, hatch, crosshatch, dot, stripe). Ignore colour and fill lures.',
    scoredCount: 12,
    practiceCount: 3,
  },
  {
    id: 'figure_ground',
    index: 2,
    code: 'FG',
    name: '02. Figure-Ground Perception',
    shortName: 'Figure-Ground',
    description:
      'Extract the three-shape target arrangement embedded inside layered geometric background clutter and competing line textures.',
    scoredCount: 12,
    practiceCount: 3,
  },
  {
    id: 'form_constancy',
    index: 3,
    code: 'FC',
    name: '03. Form Constancy',
    shortName: 'Form Constancy',
    description:
      'Recognize the matching Square–Circle–Triangle arrangement despite progressive rotation, rescaling, and surface pattern changes.',
    scoredCount: 12,
    practiceCount: 3,
  },
  {
    id: 'visual_spatial',
    index: 4,
    code: 'VS',
    name: '04. Visual Spatial Relations',
    shortName: 'Visual Spatial',
    description:
      'Compare exact 2D positional layouts of the three shapes across horizontal, vertical, diagonal, L-shaped, and triangular clusters.',
    scoredCount: 12,
    practiceCount: 3,
  },
];

export const VPS_DOMAIN_MAP: Record<VpsDomainId, VpsDomainMeta> = VPS_DOMAINS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<VpsDomainId, VpsDomainMeta>
);

export const VPS_COLOR_HEX: Record<VpsColorKey, { fill: string; stroke: string; label: string }> = {
  red: { fill: '#DC2626', stroke: '#991B1B', label: 'Red' },
  green: { fill: '#16A34A', stroke: '#166534', label: 'Green' },
  blue: { fill: '#2563EB', stroke: '#1E40AF', label: 'Blue' },
};

const ALL_PERMUTATIONS: [VpsShapeType, VpsShapeType, VpsShapeType][] = [
  ['square', 'circle', 'triangle'],
  ['square', 'triangle', 'circle'],
  ['circle', 'square', 'triangle'],
  ['circle', 'triangle', 'square'],
  ['triangle', 'square', 'circle'],
  ['triangle', 'circle', 'square'],
];

const COLOR_PERMUTATIONS: [VpsColorKey, VpsColorKey, VpsColorKey][] = [
  ['red', 'green', 'blue'],
  ['green', 'blue', 'red'],
  ['blue', 'red', 'green'],
  ['red', 'blue', 'green'],
  ['green', 'red', 'blue'],
  ['blue', 'green', 'red'],
];

const PATTERN_TRIPLETS: [VpsPatternType, VpsPatternType, VpsPatternType][] = [
  ['solid', 'hatch', 'dot'],
  ['hatch', 'crosshatch', 'stripe'],
  ['dot', 'stripe', 'solid'],
  ['crosshatch', 'dot', 'hatch'],
  ['stripe', 'solid', 'crosshatch'],
  ['solid', 'crosshatch', 'stripe'],
];

const SPATIAL_LAYOUTS: VpsLayoutType[] = [
  'horizontal',
  'triangle_up',
  'diagonal_up',
  'l_left',
  'vertical',
  'triangle_down',
  'diagonal_down',
  'l_right',
];

function shapeInitial(s: VpsShapeType): string {
  if (s === 'square') return 'S';
  if (s === 'circle') return 'C';
  return 'T';
}

export function formatOrderCode(shapes: [VpsShapeType, VpsShapeType, VpsShapeType]): string {
  return shapes.map(shapeInitial).join('–');
}

export function formatOrderFull(code: string): string {
  return code
    .split('–')
    .map((ch) => (ch === 'S' ? 'Square' : ch === 'C' ? 'Circle' : 'Triangle'))
    .join(' · ');
}

function seededRand(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
}

function sameOrder(a: VpsShapeType[], b: VpsShapeType[]): boolean {
  return a[0] === b[0] && a[1] === b[1] && a[2] === b[2];
}

function makeAdjacentSwap(
  order: [VpsShapeType, VpsShapeType, VpsShapeType],
  swapFirst: boolean
): [VpsShapeType, VpsShapeType, VpsShapeType] {
  if (swapFirst) return [order[1], order[0], order[2]];
  return [order[0], order[2], order[1]];
}

function makeReversal(
  order: [VpsShapeType, VpsShapeType, VpsShapeType]
): [VpsShapeType, VpsShapeType, VpsShapeType] {
  return [order[2], order[1], order[0]];
}

function makeCyclicShift(
  order: [VpsShapeType, VpsShapeType, VpsShapeType],
  right: boolean
): [VpsShapeType, VpsShapeType, VpsShapeType] {
  if (right) return [order[2], order[0], order[1]];
  return [order[1], order[2], order[0]];
}

function buildStyledShapes(
  order: [VpsShapeType, VpsShapeType, VpsShapeType],
  colors: [VpsColorKey, VpsColorKey, VpsColorKey],
  patterns: [VpsPatternType, VpsPatternType, VpsPatternType],
  rotations: [number, number, number],
  scales: [number, number, number]
): [VpsStyledShape, VpsStyledShape, VpsStyledShape] {
  return [
    { shape: order[0], color: colors[0], pattern: patterns[0], rotationDeg: rotations[0], scale: scales[0] },
    { shape: order[1], color: colors[1], pattern: patterns[1], rotationDeg: rotations[1], scale: scales[1] },
    { shape: order[2], color: colors[2], pattern: patterns[2], rotationDeg: rotations[2], scale: scales[2] },
  ];
}

function getRotationsAndScales(
  domain: VpsDomainId,
  difficulty: VpsDifficulty,
  rand: () => number,
  isTarget: boolean
): { rotations: [number, number, number]; scales: [number, number, number] } {
  if (domain !== 'form_constancy') {
    return {
      rotations: [0, 0, 0],
      scales: [1, 1, 1],
    };
  }

  if (difficulty === 'easy') {
    const scaleBase = isTarget ? 1 : 0.8 + rand() * 0.14;
    return {
      rotations: [0, 0, 0],
      scales: [scaleBase, isTarget ? 1 : 0.86 + rand() * 0.14, isTarget ? 1 : 0.82 + rand() * 0.18],
    };
  }

  if (difficulty === 'moderate') {
    const angles = [15, -15, 25, -25, 35, -35];
    return {
      rotations: [
        isTarget ? 0 : angles[Math.floor(rand() * angles.length)],
        isTarget ? 0 : angles[Math.floor(rand() * angles.length)],
        isTarget ? 0 : angles[Math.floor(rand() * angles.length)],
      ],
      scales: isTarget
        ? [1, 1, 1]
        : [0.78 + rand() * 0.24, 0.82 + rand() * 0.22, 0.78 + rand() * 0.24],
    };
  }

  // Hard Form Constancy: strong rotations + scale variation
  const hardAngles = [30, -30, 45, -45, 75, -75, 110, -110, 135, -135];
  return {
    rotations: [
      hardAngles[Math.floor(rand() * hardAngles.length)],
      hardAngles[Math.floor(rand() * hardAngles.length)],
      hardAngles[Math.floor(rand() * hardAngles.length)],
    ],
    scales: [
      0.72 + rand() * 0.34,
      0.72 + rand() * 0.34,
      0.72 + rand() * 0.34,
    ],
  };
}

function getClutterLevel(domain: VpsDomainId, difficulty: VpsDifficulty): 0 | 1 | 2 | 3 {
  if (domain === 'figure_ground') {
    if (difficulty === 'easy') return 1;
    if (difficulty === 'moderate') return 2;
    return 3;
  }
  if (domain === 'form_constancy' && difficulty === 'hard') return 1;
  return 0;
}

function getLayoutForItem(domain: VpsDomainId, difficulty: VpsDifficulty, idx: number): VpsLayoutType {
  if (domain !== 'visual_spatial') {
    return 'horizontal';
  }
  if (difficulty === 'easy') {
    return SPATIAL_LAYOUTS[idx % 4];
  }
  if (difficulty === 'moderate') {
    return SPATIAL_LAYOUTS[(idx + 2) % 6];
  }
  return SPATIAL_LAYOUTS[idx % SPATIAL_LAYOUTS.length];
}

function buildDomainItems(domain: VpsDomainId, baseSeed: number): {
  practice: VpsItemSpec[];
  scored: VpsItemSpec[];
} {
  const code = VPS_DOMAIN_MAP[domain].code;
  const difficulties: VpsDifficulty[] = [
    'easy', 'easy', 'easy', 'easy',
    'moderate', 'moderate', 'moderate', 'moderate',
    'hard', 'hard', 'hard', 'hard',
  ];

  const practice: VpsItemSpec[] = [];
  const scored: VpsItemSpec[] = [];

  const createItem = (
    idx: number,
    difficulty: VpsDifficulty,
    isPractice: boolean,
    prevOrderCode: string
  ): VpsItemSpec => {
    const seed = baseSeed + (isPractice ? 500 : 0) + idx * 97;
    const rand = seededRand(seed);

    // Pick target shape permutation, guaranteeing no back-to-back repeats
    let orderIdx = Math.floor(rand() * ALL_PERMUTATIONS.length);
    let targetOrder = ALL_PERMUTATIONS[orderIdx];
    if (formatOrderCode(targetOrder) === prevOrderCode) {
      orderIdx = (orderIdx + 1) % ALL_PERMUTATIONS.length;
      targetOrder = ALL_PERMUTATIONS[orderIdx];
    }

    const targetColors = COLOR_PERMUTATIONS[Math.floor(rand() * COLOR_PERMUTATIONS.length)];
    const targetPatterns = PATTERN_TRIPLETS[Math.floor(rand() * PATTERN_TRIPLETS.length)];
    const targetLayout = getLayoutForItem(domain, difficulty, idx);
    const clutterLevel = getClutterLevel(domain, difficulty);
    const targetTransform = getRotationsAndScales(domain, difficulty, rand, true);

    const targetCard: VpsStimulusCard = {
      shapes: buildStyledShapes(
        targetOrder,
        targetColors,
        targetPatterns,
        targetTransform.rotations,
        targetTransform.scales
      ),
      orderCode: formatOrderCode(targetOrder),
      layout: targetLayout,
      clutterLevel,
      clutterSeed: seed,
      isOption: false,
    };

    // Correct option: MUST match shape order (and layout for Visual Spatial) with DIFFERENT colours/patterns
    const otherColorSets = COLOR_PERMUTATIONS.filter(
      (c) => c[0] !== targetColors[0] || c[1] !== targetColors[1] || c[2] !== targetColors[2]
    );
    const correctColors = otherColorSets[Math.floor(rand() * otherColorSets.length)];
    const otherPatternSets = PATTERN_TRIPLETS.filter(
      (p) => p[0] !== targetPatterns[0] || p[1] !== targetPatterns[1]
    );
    const correctPatterns = otherPatternSets[Math.floor(rand() * otherPatternSets.length)];
    const correctTransform = getRotationsAndScales(domain, difficulty, rand, false);

    const correctCard: VpsStimulusCard = {
      shapes: buildStyledShapes(
        targetOrder,
        correctColors,
        correctPatterns,
        correctTransform.rotations,
        correctTransform.scales
      ),
      orderCode: formatOrderCode(targetOrder),
      layout: targetLayout,
      clutterLevel,
      clutterSeed: seed + 17,
      isOption: true,
    };

    // Build 3 distinct distractors, ALWAYS including a Color-Match Lure that mimics the target colours
    const dist1Order = makeAdjacentSwap(targetOrder, idx % 2 === 0);
    const dist2Order = makeAdjacentSwap(targetOrder, idx % 2 !== 0);
    const candidateOrders: { order: [VpsShapeType, VpsShapeType, VpsShapeType]; type: VpsDistractorType }[] = [
      { order: dist1Order, type: 'color_match_lure' },
      { order: dist2Order, type: 'adjacent_swap' },
      { order: makeReversal(targetOrder), type: 'full_reversal' },
      { order: makeCyclicShift(targetOrder, true), type: 'cyclic_shift' },
    ];

    const chosenDistractors: { order: [VpsShapeType, VpsShapeType, VpsShapeType]; type: VpsDistractorType }[] = [];
    for (const c of candidateOrders) {
      if (
        !sameOrder(c.order, targetOrder) &&
        !chosenDistractors.some((d) => sameOrder(d.order, c.order))
      ) {
        chosenDistractors.push(c);
      }
      if (chosenDistractors.length === 3) break;
    }

    const distractorCards: VpsStimulusCard[] = chosenDistractors.map((d, dIdx) => {
      const colors =
        d.type === 'color_match_lure'
          ? targetColors // Deliberately identical colors to target to catch patients matching by colour!
          : otherColorSets[(dIdx + 1) % otherColorSets.length];
      const patterns =
        d.type === 'color_match_lure'
          ? targetPatterns
          : PATTERN_TRIPLETS[(Math.floor(rand() * PATTERN_TRIPLETS.length) + dIdx) % PATTERN_TRIPLETS.length];
      const transform = getRotationsAndScales(domain, difficulty, rand, false);

      return {
        shapes: buildStyledShapes(d.order, colors, patterns, transform.rotations, transform.scales),
        orderCode: formatOrderCode(d.order),
        layout: targetLayout,
        clutterLevel,
        clutterSeed: seed + 31 * (dIdx + 1),
        isOption: true,
        distractorType: d.type,
      };
    });

    // Place correctCard deterministically-randomly among 0..3
    const correctIndex = Math.floor(rand() * 4) as 0 | 1 | 2 | 3;
    const allOpts: VpsStimulusCard[] = [];
    let dPointer = 0;
    for (let i = 0; i < 4; i++) {
      if (i === correctIndex) {
        allOpts.push(correctCard);
      } else {
        allOpts.push(distractorCards[dPointer++]);
      }
    }

    const diffCode = difficulty === 'easy' ? 'E' : difficulty === 'moderate' ? 'M' : 'H';
    const itemNum = isPractice ? idx + 1 : (idx % 4) + 1;
    const itemId = isPractice ? `${code}-P${itemNum}` : `${code}-${diffCode}${itemNum}`;

    return {
      itemId,
      domain,
      difficulty,
      isPractice,
      orderIndex: idx,
      target: targetCard,
      options: allOpts as [VpsStimulusCard, VpsStimulusCard, VpsStimulusCard, VpsStimulusCard],
      correctIndex,
      timeLimitMs: 15000,
      fixationMs: 500,
    };
  };

  let lastOrder = '';
  for (let i = 0; i < 3; i++) {
    const item = createItem(i, i === 0 ? 'easy' : i === 1 ? 'moderate' : 'hard', true, lastOrder);
    lastOrder = item.target.orderCode;
    practice.push(item);
  }

  lastOrder = '';
  for (let i = 0; i < 12; i++) {
    const item = createItem(i, difficulties[i], false, lastOrder);
    lastOrder = item.target.orderCode;
    scored.push(item);
  }

  return { practice, scored };
}

export const VPS_PROTOCOL_BANK: Record<
  VpsDomainId,
  { practice: VpsItemSpec[]; scored: VpsItemSpec[] }
> = {
  visual_discrimination: buildDomainItems('visual_discrimination', 1001),
  figure_ground: buildDomainItems('figure_ground', 2002),
  form_constancy: buildDomainItems('form_constancy', 3003),
  visual_spatial: buildDomainItems('visual_spatial', 4004),
};

export function buildVpsRunSequence(mode: 'full_with_practice' | 'full_scored' | VpsDomainId): VpsItemSpec[] {
  if (mode === 'full_with_practice') {
    const seq: VpsItemSpec[] = [];
    for (const d of VPS_DOMAINS) {
      seq.push(...VPS_PROTOCOL_BANK[d.id].practice);
      seq.push(...VPS_PROTOCOL_BANK[d.id].scored);
    }
    return seq;
  }
  if (mode === 'full_scored') {
    const seq: VpsItemSpec[] = [];
    for (const d of VPS_DOMAINS) {
      seq.push(...VPS_PROTOCOL_BANK[d.id].scored);
    }
    return seq;
  }
  return [...VPS_PROTOCOL_BANK[mode].practice, ...VPS_PROTOCOL_BANK[mode].scored];
}
