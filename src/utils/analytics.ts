import {
  AssessmentSession,
  CrowdingLevel,
  CrowdingTrialResult,
  FlankerTier,
  FlankerTrialResult,
  VpsDifficulty,
  VpsDistractorType,
  VpsDomainId,
  VpsTrialResult,
  WrongItemRecord,
} from '../types';
import { CROWDING_LEVELS, FLANKER_TIERS, FLANKER_TIER_ORDER } from '../data/stimuli';
import { VPS_DOMAINS, VPS_DOMAIN_MAP } from '../data/vpsProtocol';

export function mean(values: number[]): number {
  if (values.length === 0) return 0;
  return Math.round(values.reduce((sum, v) => sum + v, 0) / values.length);
}

export function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 0) {
    return Math.round((sorted[mid - 1] + sorted[mid]) / 2);
  }
  return Math.round(sorted[mid]);
}

export function pct(correct: number, total: number): number {
  if (total === 0) return 0;
  return Math.round((correct / total) * 1000) / 10;
}

export function formatDistractorLabel(type: VpsDistractorType | null): string {
  if (!type) return '—';
  switch (type) {
    case 'color_match_lure':
      return 'Color-Match Lure';
    case 'adjacent_swap':
      return 'Adjacent Swap';
    case 'full_reversal':
      return 'Full Reversal';
    case 'cyclic_shift':
      return 'Cyclic Shift';
    case 'timeout':
      return 'Timeout (15s)';
    default:
      return type;
  }
}

export function computeCrowdingStats(results: CrowdingTrialResult[]) {
  const scored = results.filter((r) => !r.isPractice);
  const correct = scored.filter((r) => r.isCorrect).length;
  const incorrect = scored.length - correct;
  const avgRt = mean(scored.map((r) => r.responseTimeMs));
  const medRt = median(scored.map((r) => r.responseTimeMs));

  const levels = ([1, 2, 3, 4, 5] as CrowdingLevel[]).map((level) => {
    const subset = scored.filter((r) => r.level === level);
    const c = subset.filter((r) => r.isCorrect).length;
    return {
      level,
      label: CROWDING_LEVELS[level].label,
      flashMs: CROWDING_LEVELS[level].flashMs,
      totalLetters: CROWDING_LEVELS[level].totalLetters,
      total: subset.length,
      correct: c,
      incorrect: subset.length - c,
      accuracy: pct(c, subset.length),
      avgRt: mean(subset.map((r) => r.responseTimeMs)),
    };
  });

  return {
    scored,
    total: scored.length,
    correct,
    incorrect,
    accuracy: pct(correct, scored.length),
    avgRt,
    medRt,
    levels,
  };
}

export function computeFlankerStats(results: FlankerTrialResult[]) {
  const scored = results.filter((r) => !r.isPractice);
  const correct = scored.filter((r) => r.isCorrect).length;
  const incorrect = scored.length - correct;
  const avgRt = mean(scored.map((r) => r.responseTimeMs));
  const medRt = median(scored.map((r) => r.responseTimeMs));

  const congruent = scored.filter((r) => r.congruency === 'congruent');
  const incongruent = scored.filter((r) => r.congruency === 'incongruent');
  const congCorrect = congruent.filter((r) => r.isCorrect).length;
  const incongCorrect = incongruent.filter((r) => r.isCorrect).length;
  const congRt = mean(congruent.map((r) => r.responseTimeMs));
  const incongRt = mean(incongruent.map((r) => r.responseTimeMs));
  const interferenceEffectMs = congruent.length > 0 && incongruent.length > 0 ? incongRt - congRt : 0;

  const tiers = FLANKER_TIER_ORDER.map((tier: FlankerTier) => {
    const subset = scored.filter((r) => r.tier === tier);
    const c = subset.filter((r) => r.isCorrect).length;
    return {
      tier,
      label: FLANKER_TIERS[tier].label,
      gridLabel: FLANKER_TIERS[tier].gridLabel,
      flashMs: FLANKER_TIERS[tier].flashMs,
      total: subset.length,
      correct: c,
      incorrect: subset.length - c,
      accuracy: pct(c, subset.length),
      avgRt: mean(subset.map((r) => r.responseTimeMs)),
    };
  });

  return {
    scored,
    total: scored.length,
    correct,
    incorrect,
    accuracy: pct(correct, scored.length),
    avgRt,
    medRt,
    congruent: {
      total: congruent.length,
      correct: congCorrect,
      accuracy: pct(congCorrect, congruent.length),
      avgRt: congRt,
    },
    incongruent: {
      total: incongruent.length,
      correct: incongCorrect,
      accuracy: pct(incongCorrect, incongruent.length),
      avgRt: incongRt,
    },
    interferenceEffectMs,
    tiers,
  };
}

export function computeVpsStats(results: VpsTrialResult[]) {
  const scored = results.filter((r) => !r.isPractice);
  const correct = scored.filter((r) => r.isCorrect).length;
  const incorrect = scored.length - correct;
  const avgRt = mean(scored.map((r) => r.responseTimeMs));
  const medRt = median(scored.map((r) => r.responseTimeMs));

  const domains = VPS_DOMAINS.map((meta) => {
    const subset = scored.filter((r) => r.domain === meta.id);
    const c = subset.filter((r) => r.isCorrect).length;

    const byDifficulty = (['easy', 'moderate', 'hard'] as VpsDifficulty[]).reduce(
      (acc, diff) => {
        const dSet = subset.filter((r) => r.difficulty === diff);
        const dc = dSet.filter((r) => r.isCorrect).length;
        acc[diff] = {
          total: dSet.length,
          correct: dc,
          incorrect: dSet.length - dc,
          accuracy: pct(dc, dSet.length),
          avgRt: mean(dSet.map((r) => r.responseTimeMs)),
        };
        return acc;
      },
      {} as Record<
        VpsDifficulty,
        { total: number; correct: number; incorrect: number; accuracy: number; avgRt: number }
      >
    );

    const errorCounts: Record<string, number> = {};
    subset
      .filter((r) => !r.isCorrect && r.distractorError)
      .forEach((r) => {
        const key = formatDistractorLabel(r.distractorError);
        errorCounts[key] = (errorCounts[key] ?? 0) + 1;
      });

    return {
      domain: meta.id as VpsDomainId,
      code: meta.code,
      name: meta.name,
      shortName: meta.shortName,
      total: subset.length,
      correct: c,
      incorrect: subset.length - c,
      accuracy: pct(c, subset.length),
      avgRt: mean(subset.map((r) => r.responseTimeMs)),
      medRt: median(subset.map((r) => r.responseTimeMs)),
      byDifficulty,
      errorCounts,
    };
  });

  const colorLureErrors = scored.filter((r) => !r.isCorrect && r.distractorError === 'color_match_lure').length;
  const timeoutCount = scored.filter((r) => r.timedOut).length;

  return {
    scored,
    total: scored.length,
    correct,
    incorrect,
    accuracy: pct(correct, scored.length),
    avgRt,
    medRt,
    colorLureErrors,
    timeoutCount,
    domains,
  };
}

export function collectWrongItems(session: AssessmentSession): WrongItemRecord[] {
  const wrong: WrongItemRecord[] = [];

  session.crowdingResults
    .filter((r) => !r.isPractice && !r.isCorrect)
    .forEach((r) => {
      wrong.push({
        test: 'Visual Crowding',
        itemRef: `VC #${r.trialNumber}`,
        category: `Level ${r.level} (${CROWDING_LEVELS[r.level].label})`,
        expected: r.targetDirection,
        patientAnswer: r.response,
        responseTimeMs: r.responseTimeMs,
        detail: `${r.totalLetters} letters · ${r.flashMs} ms`,
      });
    });

  session.flankerResults
    .filter((r) => !r.isPractice && !r.isCorrect)
    .forEach((r) => {
      wrong.push({
        test: 'Flanker Interference',
        itemRef: `FL #${r.trialNumber}`,
        category: `${FLANKER_TIERS[r.tier].label} · ${r.congruency === 'congruent' ? 'Congruent' : 'Incongruent'}`,
        expected: r.targetDirection,
        patientAnswer: r.response,
        responseTimeMs: r.responseTimeMs,
        detail: `Flankers: ${r.distractorSummary}`,
      });
    });

  session.vpsResults
    .filter((r) => !r.isPractice && !r.isCorrect)
    .forEach((r) => {
      const dom = VPS_DOMAIN_MAP[r.domain];
      wrong.push({
        test: 'Computerised VPS',
        itemRef: r.itemId,
        category: `${dom.shortName} · ${r.difficulty.toUpperCase()}`,
        expected: `Opt ${r.correctOptionNumber} (${r.targetPattern})`,
        patientAnswer: r.timedOut
          ? 'TIMEOUT'
          : `Opt ${r.selectedOptionNumber} (${r.selectedPattern})`,
        responseTimeMs: r.responseTimeMs,
        detail: formatDistractorLabel(r.distractorError),
      });
    });

  return wrong;
}

export function computeOverallSummary(session: AssessmentSession) {
  const vc = computeCrowdingStats(session.crowdingResults);
  const fl = computeFlankerStats(session.flankerResults);
  const vps = computeVpsStats(session.vpsResults);

  const totalItems = vc.total + fl.total + vps.total;
  const totalCorrect = vc.correct + fl.correct + vps.correct;
  const totalIncorrect = vc.incorrect + fl.incorrect + vps.incorrect;
  const allRts = [
    ...vc.scored.map((r) => r.responseTimeMs),
    ...fl.scored.map((r) => r.responseTimeMs),
    ...vps.scored.map((r) => r.responseTimeMs),
  ];

  return {
    vc,
    fl,
    vps,
    totalItems,
    totalCorrect,
    totalIncorrect,
    overallAccuracy: pct(totalCorrect, totalItems),
    overallAvgRt: mean(allRts),
    wrongItems: collectWrongItems(session),
  };
}
