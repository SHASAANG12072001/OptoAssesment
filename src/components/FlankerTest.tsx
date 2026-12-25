import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Download,
  Eye,
  Play,
  RotateCcw,
} from 'lucide-react';
import {
  AssessmentSession,
  Direction,
  FlankerMode,
  FlankerTier,
  FlankerTrialResult,
  FlankerTrialSpec,
} from '../types';
import {
  FLANKER_TIER_ORDER,
  FLANKER_TIERS,
  generateFlankerPracticeTrials,
  generateFlankerSequence,
} from '../data/stimuli';
import { computeFlankerStats } from '../utils/analytics';
import { downloadClinicalPdf } from '../utils/exportReports';
import { DirectionPad } from './DirectionPad';
import { ResultLabel, RightWrongFilterLog } from './RightWrongFilterLog';

interface FlankerTestProps {
  session: AssessmentSession;
  onSaveResults: (results: FlankerTrialResult[]) => void;
  onGoToNextTest: () => void;
}

type Stage = 'intro' | 'running' | 'practice_complete' | 'results';
type TrialPhase = 'tier_banner' | 'fixation' | 'stimulus' | 'mask' | 'practice_feedback';

function ArrowGlyph({
  direction,
  sizePx,
  isCenter,
  tier,
}: {
  direction: Direction;
  sizePx: number;
  isCenter: boolean;
  tier: FlankerTier;
}) {
  const Icon =
    direction === 'RIGHT'
      ? ArrowRight
      : direction === 'LEFT'
      ? ArrowLeft
      : direction === 'UP'
      ? ArrowUp
      : ArrowDown;

  const strokeWidth = isCenter ? 2.8 : tier === 'mild' ? 2.2 : tier === 'moderate' ? 2.8 : 3.2;
  const colorClass = isCenter ? 'text-blue-700' : tier === 'mild' ? 'text-slate-600' : 'text-slate-900';

  return (
    <div
      className={`flex items-center justify-center rounded ${
        isCenter ? 'bg-blue-50/70 ring-1 ring-blue-300' : ''
      }`}
      style={{ width: sizePx + 14, height: sizePx + 14 }}
    >
      <Icon
        className={colorClass}
        style={{ width: sizePx, height: sizePx }}
        strokeWidth={strokeWidth}
        aria-hidden="true"
      />
    </div>
  );
}

export function FlankerTest({ session, onSaveResults, onGoToNextTest }: FlankerTestProps) {
  const existingScored = session.flankerResults.filter((r) => !r.isPractice);
  const [stage, setStage] = useState<Stage>(existingScored.length > 0 ? 'results' : 'intro');
  const [mode, setMode] = useState<FlankerMode>('all');
  const [trials, setTrials] = useState<FlankerTrialSpec[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [isPracticeRun, setIsPracticeRun] = useState(false);
  const [phase, setPhase] = useState<TrialPhase>('fixation');
  const [runResults, setRunResults] = useState<FlankerTrialResult[]>([]);
  const [flashRemainingPct, setFlashRemainingPct] = useState(100);
  const [lastFeedback, setLastFeedback] = useState<{
    selected: Direction;
    correct: Direction;
    isCorrect: boolean;
  } | null>(null);

  const stimStartRef = useRef<number>(0);
  const timersRef = useRef<number[]>([]);
  const prevTierRef = useRef<FlankerTier | null>(null);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  const currentTrial = trials[currentIdx] ?? null;

  useEffect(() => {
    if (stage !== 'running' || !currentTrial) return;

    clearTimers();
    setLastFeedback(null);
    setFlashRemainingPct(100);

    const tierChanged =
      !isPracticeRun &&
      mode === 'all' &&
      prevTierRef.current !== null &&
      prevTierRef.current !== currentTrial.tier;

    prevTierRef.current = currentTrial.tier;

    const launchFixationAndStim = () => {
      setPhase('fixation');
      const fixTimer = window.setTimeout(() => {
        setPhase('stimulus');
        stimStartRef.current = performance.now();
        const duration = currentTrial.flashMs;

        const interval = window.setInterval(() => {
          const elapsed = performance.now() - stimStartRef.current;
          setFlashRemainingPct(Math.max(0, 100 - (elapsed / duration) * 100));
          if (elapsed >= duration) window.clearInterval(interval);
        }, 25);
        timersRef.current.push(interval);

        const maskTimer = window.setTimeout(() => {
          window.clearInterval(interval);
          setFlashRemainingPct(0);
          setPhase('mask');
        }, duration);
        timersRef.current.push(maskTimer);
      }, 450);
      timersRef.current.push(fixTimer);
    };

    if (tierChanged) {
      setPhase('tier_banner');
      const bannerTimer = window.setTimeout(() => {
        launchFixationAndStim();
      }, 1700);
      timersRef.current.push(bannerTimer);
    } else {
      launchFixationAndStim();
    }

    return () => clearTimers();
  }, [stage, currentIdx, currentTrial, isPracticeRun, mode, clearTimers]);

  const startPractice = () => {
    prevTierRef.current = null;
    const seq = generateFlankerPracticeTrials();
    setTrials(seq);
    setCurrentIdx(0);
    setIsPracticeRun(true);
    setRunResults([]);
    setStage('running');
  };

  const startMainTest = (chosenMode: FlankerMode = mode) => {
    prevTierRef.current = null;
    setMode(chosenMode);
    const seq = generateFlankerSequence(chosenMode);
    setTrials(seq);
    setCurrentIdx(0);
    setIsPracticeRun(false);
    setRunResults([]);
    setStage('running');
  };

  const handleRespond = useCallback(
    (direction: Direction) => {
      if (stage !== 'running' || !currentTrial) return;
      if (phase !== 'stimulus' && phase !== 'mask') return;

      clearTimers();
      const rt = Math.max(1, Math.round(performance.now() - stimStartRef.current));
      const isCorrect = direction === currentTrial.targetDirection;

      const record: FlankerTrialResult = {
        id: `fl-${Date.now()}-${currentIdx}`,
        trialNumber: currentTrial.trialNumber,
        tier: currentTrial.tier,
        congruency: currentTrial.congruency,
        isPractice: currentTrial.isPractice,
        targetDirection: currentTrial.targetDirection,
        distractorSummary:
          currentTrial.congruency === 'congruent'
            ? currentTrial.targetDirection
            : currentTrial.flankerDirections.join(' + '),
        response: direction,
        isCorrect,
        responseTimeMs: rt,
        flashMs: currentTrial.flashMs,
        timestamp: new Date().toISOString(),
      };

      const updated = [...runResults, record];
      setRunResults(updated);

      if (isPracticeRun) {
        setLastFeedback({
          selected: direction,
          correct: currentTrial.targetDirection,
          isCorrect,
        });
        setPhase('practice_feedback');
        const nextTimer = window.setTimeout(() => {
          if (currentIdx + 1 < trials.length) {
            setCurrentIdx((prev) => prev + 1);
          } else {
            setStage('practice_complete');
          }
        }, 1250);
        timersRef.current.push(nextTimer);
      } else {
        if (currentIdx + 1 < trials.length) {
          setCurrentIdx((prev) => prev + 1);
        } else {
          onSaveResults(updated);
          setStage('results');
        }
      }
    },
    [stage, currentTrial, phase, currentIdx, runResults, isPracticeRun, trials.length, onSaveResults, clearTimers]
  );

  useEffect(() => {
    if (stage !== 'running' || (phase !== 'stimulus' && phase !== 'mask')) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleRespond('RIGHT');
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handleRespond('LEFT');
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        handleRespond('UP');
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        handleRespond('DOWN');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stage, phase, handleRespond]);

  const stats = computeFlankerStats(session.flankerResults);

  if (stage === 'intro') {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 animate-clinical-in">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <p className="font-mono text-xs font-medium text-slate-500">Test 02 · Mild / Moderate / Severe Interference</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Flanker Interference Test
            </h1>
          </div>
          {existingScored.length > 0 && (
            <button
              type="button"
              onClick={() => setStage('results')}
              className="rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              View Recorded Results ({existingScored.length})
            </button>
          )}
        </div>

        <section className="mt-6 rounded-lg border border-slate-200 bg-white p-6">
          <h2 className="text-sm font-semibold text-slate-900">Patient Instructions</h2>
          <p className="mt-2 text-base leading-relaxed text-slate-700">
            Focus strictly on the <strong>central target arrow</strong> (inside the faint reticle)
            and select the direction it points using the four buttons below:{' '}
            <strong>RIGHT</strong>, <strong>LEFT</strong>, <strong>UP</strong>, or{' '}
            <strong>DOWN</strong>. Ignore all surrounding distracting flanker arrows.
          </p>
          <p className="mt-2 text-xs text-slate-500">
            Both congruent (all arrows match) and incongruent (flankers conflict with the target)
            trials are presented in random order. As difficulty advances from Mild to Severe, the
            surrounding matrix grows denser and exposure time shortens.
          </p>
        </section>

        {/* Tier Selector */}
        <section className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Select Main Test Severity Mode
            </h2>
            <button
              type="button"
              onClick={() => setMode('all')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                mode === 'all'
                  ? 'bg-blue-700 text-white'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              All 3 Tiers Progressive (15 trials: 5 Mild → 5 Mod → 5 Severe)
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {FLANKER_TIER_ORDER.map((tier) => {
              const cfg = FLANKER_TIERS[tier];
              const isSelected = mode === tier;
              return (
                <button
                  key={tier}
                  type="button"
                  onClick={() => setMode(tier)}
                  className={`rounded-lg border p-5 text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-blue-600 bg-blue-50/60 ring-1 ring-blue-600'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs font-mono text-slate-500">
                    <span>{cfg.gridLabel}</span>
                    <span>{(cfg.flashMs / 1000).toFixed(2)} s</span>
                  </div>
                  <p className="mt-2 text-base font-bold text-slate-900">{cfg.label}</p>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{cfg.description}</p>
                </button>
              );
            })}
          </div>
        </section>

        <div className="mt-8 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={startPractice}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            <Eye className="h-4 w-4" aria-hidden="true" />
            <span>Start Practice Trial (3 Tiers)</span>
          </button>
          <button
            type="button"
            onClick={() => startMainTest(mode)}
            className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 cursor-pointer"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            <span>
              {mode === 'all'
                ? 'Start Main Test — All 3 Tiers (15)'
                : `Start ${FLANKER_TIERS[mode].label} Only (8)`}
            </span>
          </button>
        </div>
      </div>
    );
  }

  if (stage === 'practice_complete') {
    const practiceRight = runResults.filter((r) => r.isCorrect).length;
    return (
      <div className="mx-auto max-w-2xl px-4 py-14 text-center animate-clinical-in">
        <p className="font-mono text-xs font-medium text-slate-500">Flanker Interference Test</p>
        <h2 className="mt-2 text-2xl font-bold text-slate-900">Practice Complete</h2>
        <p className="mt-2 text-sm text-slate-600">
          You answered <strong className="font-mono text-slate-900">{practiceRight}</strong> of{' '}
          <strong className="font-mono text-slate-900">{runResults.length}</strong> practice trials
          correctly across Mild, Moderate, and Severe layouts.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={startPractice}
            className="rounded-md border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Repeat Practice
          </button>
          <button
            type="button"
            onClick={() => startMainTest(mode)}
            className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 cursor-pointer"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            <span>Begin Main Test</span>
          </button>
        </div>
      </div>
    );
  }

  if (stage === 'running' && currentTrial) {
    const cfg = FLANKER_TIERS[currentTrial.tier];
    const progressPct = ((currentIdx + 1) / trials.length) * 100;
    const canRespond = phase === 'stimulus' || phase === 'mask';

    return (
      <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 animate-clinical-in">
        {/* Top live 3-tier progress bar */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span className="font-semibold text-slate-900">
            {isPracticeRun ? 'Practice Trial' : 'Main Test'} · Trial{' '}
            <span className="font-mono tabular-nums">
              {currentIdx + 1} / {trials.length}
            </span>
          </span>
          <span className="font-mono tabular-nums">
            {cfg.label} · {cfg.gridLabel} · {(cfg.flashMs / 1000).toFixed(2)} s
          </span>
        </div>

        {/* Tier progression indicators */}
        <div className="mt-2.5 grid grid-cols-3 gap-2">
          {FLANKER_TIER_ORDER.map((t) => {
            const active = currentTrial.tier === t;
            const tCfg = FLANKER_TIERS[t];
            return (
              <div
                key={t}
                className={`rounded border px-3 py-1.5 text-xs transition-colors ${
                  active
                    ? 'border-blue-600 bg-blue-50 text-blue-900 font-semibold'
                    : 'border-slate-200 bg-white text-slate-500'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span>{tCfg.label}</span>
                  <span className="font-mono text-[11px]">{tCfg.rows}×{tCfg.cols}</span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
          <div
            className="h-full bg-blue-700 transition-all duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Stimulus Viewport */}
        <div className="mt-5 flex min-h-[340px] flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-6">
          {phase === 'tier_banner' && (
            <div className="text-center animate-clinical-in">
              <p className="font-mono text-xs font-medium text-blue-700">Stepping Up Difficulty</p>
              <h2 className="mt-2 text-3xl font-bold text-slate-900">
                {cfg.label} Tier — {cfg.gridLabel}
              </h2>
              <p className="mt-2 text-sm text-slate-600">{cfg.description}</p>
            </div>
          )}

          {phase === 'fixation' && (
            <div className="text-center">
              <span className="font-mono text-4xl font-light text-slate-900">+</span>
              <p className="mt-3 text-xs text-slate-500">Focus on the centre reticle</p>
            </div>
          )}

          {(phase === 'stimulus' || phase === 'practice_feedback') && (
            <div className="flex flex-col items-center">
              <div
                className="grid items-center justify-items-center"
                style={{
                  gridTemplateColumns: `repeat(${currentTrial.cols}, minmax(0, 1fr))`,
                  gap: `${cfg.gapPx}px`,
                }}
              >
                {currentTrial.cells.map((cell) => (
                  <ArrowGlyph
                    key={`${cell.row}-${cell.col}`}
                    direction={cell.direction}
                    sizePx={cfg.fontSizePx}
                    isCenter={cell.isCenter}
                    tier={currentTrial.tier}
                  />
                ))}
              </div>

              {phase === 'stimulus' && (
                <div className="mt-6 h-1 w-56 overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full bg-slate-900 transition-none"
                    style={{ width: `${flashRemainingPct}%` }}
                  />
                </div>
              )}

              {phase === 'practice_feedback' && lastFeedback && (
                <p
                  className={`mt-5 text-sm font-semibold ${
                    lastFeedback.isCorrect ? 'text-emerald-700' : 'text-rose-700'
                  }`}
                >
                  {lastFeedback.isCorrect
                    ? `✓ RIGHT — Centre arrow pointed ${lastFeedback.correct}.`
                    : `✕ WRONG — You chose ${lastFeedback.selected}. Centre arrow pointed ${lastFeedback.correct}.`}
                </p>
              )}
            </div>
          )}

          {phase === 'mask' && (
            <div className="text-center">
              <span className="font-mono text-3xl text-slate-400">?</span>
              <p className="mt-2 text-sm font-semibold text-blue-700">
                Select the direction of the central target arrow.
              </p>
            </div>
          )}
        </div>

        {/* 4 Directional Response Buttons */}
        <div className="mt-6">
          <DirectionPad
            onSelect={handleRespond}
            disabled={!canRespond}
            highlightCorrect={phase === 'practice_feedback' ? lastFeedback?.correct ?? null : null}
            highlightSelected={phase === 'practice_feedback' ? lastFeedback?.selected ?? null : null}
          />
        </div>

        <div className="mt-6 text-center">
          <button
            type="button"
            onClick={() => {
              clearTimers();
              setStage(existingScored.length > 0 ? 'results' : 'intro');
            }}
            className="text-xs font-medium text-slate-500 hover:text-slate-800 cursor-pointer"
          >
            Cancel & Return
          </button>
        </div>
      </div>
    );
  }

  // Results Stage
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 animate-clinical-in space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="font-mono text-xs font-medium text-slate-500">Test 02 · Results Summary</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Flanker Interference Test
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => downloadClinicalPdf(session, 'flanker')}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Download PDF Report
          </button>
          <button
            type="button"
            onClick={() => setStage('intro')}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Run Again
          </button>
          <button
            type="button"
            onClick={onGoToNextTest}
            className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer"
          >
            <span>Next: VPS Assessment</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Total Trials</p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">{stats.total}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Right / Wrong</p>
          <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
            <span className="text-emerald-700">{stats.correct}</span>
            <span className="mx-1 text-slate-300">/</span>
            <span className="text-rose-700">{stats.incorrect}</span>
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Accuracy</p>
          <p className="mt-1 font-mono text-2xl font-bold text-blue-700 tabular-nums">
            {stats.accuracy.toFixed(1)}%
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Avg RT</p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {stats.avgRt}
            <span className="ml-1 text-xs font-normal text-slate-500">ms</span>
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Interference Effect</p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {stats.interferenceEffectMs >= 0 ? '+' : ''}
            {stats.interferenceEffectMs}
            <span className="ml-1 text-xs font-normal text-slate-500">ms</span>
          </p>
        </div>
      </div>

      {/* Severity Tier Table + Congruency Split */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="lg:col-span-2 rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-3.5">
            <h2 className="text-sm font-semibold text-slate-900">Severity-Wise Performance</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Tier</th>
                  <th className="px-4 py-2.5 font-semibold">Matrix</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Right / Wrong</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Accuracy</th>
                  <th className="px-4 py-2.5 font-semibold text-right">Avg RT</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
                {stats.tiers.map((t) => (
                  <tr key={t.tier} className="hover:bg-slate-50">
                    <td className="px-4 py-2.5 font-sans font-semibold text-slate-900">{t.label}</td>
                    <td className="px-4 py-2.5 font-sans text-slate-600">{t.gridLabel}</td>
                    <td className="px-4 py-2.5 text-right">
                      <span className="text-emerald-700 font-semibold">{t.correct}</span>
                      <span className="text-slate-300 mx-1">/</span>
                      <span className="text-rose-700 font-semibold">{t.incorrect}</span>
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold text-slate-900">
                      {t.total > 0 ? `${t.accuracy.toFixed(1)}%` : '—'}
                    </td>
                    <td className="px-4 py-2.5 text-right text-slate-700">
                      {t.total > 0 ? `${t.avgRt} ms` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900">Congruency Breakdown</h2>
          <div className="border-b border-slate-100 pb-3">
            <p className="text-xs text-slate-500">Congruent (Matching Flankers)</p>
            <p className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
              {stats.congruent.accuracy.toFixed(1)}% · {stats.congruent.avgRt} ms
            </p>
            <p className="text-xs text-slate-500 tabular-nums">
              {stats.congruent.correct} of {stats.congruent.total} right
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Incongruent (Conflicting Flankers)</p>
            <p className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums">
              {stats.incongruent.accuracy.toFixed(1)}% · {stats.incongruent.avgRt} ms
            </p>
            <p className="text-xs text-slate-500 tabular-nums">
              {stats.incongruent.correct} of {stats.incongruent.total} right
            </p>
          </div>
        </div>
      </div>

      {/* Item-by-Item Right / Wrong Log */}
      <RightWrongFilterLog
        title="Item-by-Item Right / Wrong Log"
        rows={stats.scored}
        columns={[
          {
            key: 'num',
            header: 'Trial',
            render: (r) => <span className="font-mono font-medium text-slate-700">FL #{r.trialNumber}</span>,
          },
          {
            key: 'tier',
            header: 'Tier',
            render: (r) => <span className="text-slate-800">{FLANKER_TIERS[r.tier].label}</span>,
          },
          {
            key: 'cong',
            header: 'Type',
            render: (r) => (
              <span className="text-slate-600">
                {r.congruency === 'congruent' ? 'Congruent' : 'Incongruent'}
              </span>
            ),
          },
          {
            key: 'expected',
            header: 'Expected',
            render: (r) => <span className="font-mono font-semibold text-slate-900">{r.targetDirection}</span>,
          },
          {
            key: 'response',
            header: 'Patient Answer',
            render: (r) => (
              <span className={`font-mono font-semibold ${r.isCorrect ? 'text-slate-800' : 'text-rose-700'}`}>
                {r.response}
              </span>
            ),
          },
          {
            key: 'result',
            header: 'Result',
            render: (r) => <ResultLabel isCorrect={r.isCorrect} />,
          },
          {
            key: 'rt',
            header: 'RT',
            align: 'right',
            render: (r) => <span className="font-mono tabular-nums text-slate-700">{r.responseTimeMs} ms</span>,
          },
        ]}
      />
    </div>
  );
}
