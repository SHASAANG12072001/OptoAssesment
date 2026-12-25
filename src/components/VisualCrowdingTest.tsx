import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Download, Eye, Play, RotateCcw } from 'lucide-react';
import {
  AssessmentSession,
  CrowdingLevel,
  CrowdingTrialResult,
  CrowdingTrialSpec,
  Direction,
} from '../types';
import {
  CROWDING_INSTRUCTIONS,
  CROWDING_LEVELS,
  generateCrowdingPracticeTrials,
  generateCrowdingSequence,
} from '../data/stimuli';
import { computeCrowdingStats } from '../utils/analytics';
import { downloadClinicalPdf } from '../utils/exportReports';
import { DirectionPad } from './DirectionPad';
import { ResultLabel, RightWrongFilterLog } from './RightWrongFilterLog';

interface VisualCrowdingTestProps {
  session: AssessmentSession;
  onSaveResults: (results: CrowdingTrialResult[]) => void;
  onGoToNextTest: () => void;
}

type Stage = 'intro' | 'running' | 'practice_complete' | 'results';
type TrialPhase = 'fixation' | 'present' | 'recall' | 'practice_feedback';

export function VisualCrowdingTest({
  session,
  onSaveResults,
  onGoToNextTest,
}: VisualCrowdingTestProps) {
  const existingScored = session.crowdingResults.filter((r) => !r.isPractice);
  const [stage, setStage] = useState<Stage>(existingScored.length > 0 ? 'results' : 'intro');
  const [selectedLevel, setSelectedLevel] = useState<CrowdingLevel | 'all'>('all');
  const [trials, setTrials] = useState<CrowdingTrialSpec[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [isPracticeRun, setIsPracticeRun] = useState(false);
  const [phase, setPhase] = useState<TrialPhase>('fixation');
  const [runResults, setRunResults] = useState<CrowdingTrialResult[]>([]);
  const [lastFeedback, setLastFeedback] = useState<{
    selected: Direction;
    correct: Direction;
    isCorrect: boolean;
  } | null>(null);
  const [flashRemainingPct, setFlashRemainingPct] = useState(100);

  const recallStartRef = useRef<number>(0);
  const timersRef = useRef<number[]>([]);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  const currentTrial = trials[currentIdx] ?? null;

  // Manage fixation -> brief presentation -> invisible recall cycle
  useEffect(() => {
    if (stage !== 'running' || !currentTrial) return;

    clearTimers();
    setPhase('fixation');
    setLastFeedback(null);
    setFlashRemainingPct(100);

    const fixTimer = window.setTimeout(() => {
      setPhase('present');
      const flashStart = performance.now();
      const duration = currentTrial.flashMs;

      const interval = window.setInterval(() => {
        const elapsed = performance.now() - flashStart;
        const pctLeft = Math.max(0, 100 - (elapsed / duration) * 100);
        setFlashRemainingPct(pctLeft);
        if (elapsed >= duration) {
          window.clearInterval(interval);
        }
      }, 30);
      timersRef.current.push(interval);

      const hideTimer = window.setTimeout(() => {
        window.clearInterval(interval);
        setFlashRemainingPct(0);
        setPhase('recall');
        recallStartRef.current = performance.now();
      }, duration);

      timersRef.current.push(hideTimer);
    }, 500);

    timersRef.current.push(fixTimer);
    return () => clearTimers();
  }, [stage, currentIdx, currentTrial, clearTimers]);

  const startPractice = () => {
    const seq = generateCrowdingPracticeTrials();
    setTrials(seq);
    setCurrentIdx(0);
    setIsPracticeRun(true);
    setRunResults([]);
    setStage('running');
  };

  const startMainTest = (level: CrowdingLevel | 'all' = selectedLevel) => {
    setSelectedLevel(level);
    const seq = generateCrowdingSequence(level, 3);
    setTrials(seq);
    setCurrentIdx(0);
    setIsPracticeRun(false);
    setRunResults([]);
    setStage('running');
  };

  const handleRespond = useCallback(
    (direction: Direction) => {
      if (stage !== 'running' || !currentTrial || phase !== 'recall') return;

      const rt = Math.max(1, Math.round(performance.now() - recallStartRef.current));
      const isCorrect = direction === currentTrial.targetDirection;

      const record: CrowdingTrialResult = {
        id: `vc-${Date.now()}-${currentIdx}`,
        trialNumber: currentTrial.trialNumber,
        level: currentTrial.level,
        isPractice: currentTrial.isPractice,
        targetDirection: currentTrial.targetDirection,
        response: direction,
        isCorrect,
        responseTimeMs: rt,
        flashMs: currentTrial.flashMs,
        totalLetters: CROWDING_LEVELS[currentTrial.level].totalLetters,
        boldDecoys: CROWDING_LEVELS[currentTrial.level].boldDecoys,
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
        }, 1450);
        timersRef.current.push(nextTimer);
      } else {
        // Scored main test: auto-advance immediately
        if (currentIdx + 1 < trials.length) {
          setCurrentIdx((prev) => prev + 1);
        } else {
          onSaveResults(updated);
          setStage('results');
        }
      }
    },
    [stage, currentTrial, phase, currentIdx, runResults, isPracticeRun, trials.length, onSaveResults]
  );

  // Keyboard arrow support when response buttons unlock
  useEffect(() => {
    if (stage !== 'running' || phase !== 'recall') return;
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

  const stats = computeCrowdingStats(session.crowdingResults);

  if (stage === 'intro') {
    return (
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 animate-clinical-in">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <p className="font-mono text-xs font-medium text-slate-500">Test 01 · Brief Exposure & Memory Recall</p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Visual Crowding Test (VC)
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

        {/* Exact Required Patient Instructions */}
        <section className="mt-6 rounded-lg border border-slate-200 bg-white p-6">
          <h2 className="text-sm font-semibold text-slate-900">Patient Instructions</h2>
          <p className="mt-2 text-base leading-relaxed text-slate-700">{CROWDING_INSTRUCTIONS}</p>
          <p className="mt-3 text-xs leading-relaxed text-slate-500">
            Memory-recall protocol: The bold target <strong className="text-slate-800">E</strong> and
            surrounding bolded decoy letters appear briefly around the isolated central{' '}
            <strong className="text-slate-800">+</strong> sign, then vanish completely. The four
            directional buttons unlock once the letters disappear so you must recall where{' '}
            <strong className="text-slate-800">E</strong> appeared.
          </p>
        </section>

        {/* Five Progressive Difficulty Levels */}
        <section className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h2 className="text-sm font-semibold text-slate-900">
              Select Difficulty Mode (5 Progressive Levels)
            </h2>
            <button
              type="button"
              onClick={() => setSelectedLevel('all')}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                selectedLevel === 'all'
                  ? 'bg-blue-700 text-white'
                  : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              All 5 Levels Progressive (15 trials)
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {([1, 2, 3, 4, 5] as CrowdingLevel[]).map((lvl) => {
              const cfg = CROWDING_LEVELS[lvl];
              const isSelected = selectedLevel === lvl;
              return (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setSelectedLevel(lvl)}
                  className={`rounded-lg border p-4 text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-blue-600 bg-blue-50/60 ring-1 ring-blue-600'
                      : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between font-mono text-xs text-slate-500">
                    <span>Level {lvl}</span>
                    <span>{(cfg.flashMs / 1000).toFixed(2)} s</span>
                  </div>
                  <p className="mt-1.5 text-sm font-bold text-slate-900">{cfg.label}</p>
                  <p className="mt-1 text-xs text-slate-600 leading-snug">
                    {cfg.totalLetters} letters · {cfg.boldDecoys} bold decoys
                  </p>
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
            <span>Start Practice Trial (2)</span>
          </button>
          <button
            type="button"
            onClick={() => startMainTest(selectedLevel)}
            className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 cursor-pointer"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            <span>
              {selectedLevel === 'all'
                ? 'Start Main Test (15 Trials)'
                : `Start Level ${selectedLevel} (8 Trials)`}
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
        <p className="font-mono text-xs font-medium text-slate-500">Visual Crowding Test</p>
        <h2 className="mt-2 text-2xl font-bold text-slate-900">Practice Complete</h2>
        <p className="mt-2 text-sm text-slate-600">
          You answered <strong className="font-mono text-slate-900">{practiceRight}</strong> of{' '}
          <strong className="font-mono text-slate-900">{runResults.length}</strong> practice trials
          correctly. Practice trials are not included in your clinical score.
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
            onClick={() => startMainTest(selectedLevel)}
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
    const cfg = CROWDING_LEVELS[currentTrial.level];
    const showLetters = phase === 'present' || phase === 'practice_feedback';
    const progressPct = ((currentIdx + 1) / trials.length) * 100;
    const stageSize = 330;
    const center = stageSize / 2;

    return (
      <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 animate-clinical-in">
        {/* Progress Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
          <span className="font-semibold text-slate-900">
            {isPracticeRun ? 'Practice Trial' : 'Main Test'} · Trial{' '}
            <span className="font-mono tabular-nums">
              {currentIdx + 1} / {trials.length}
            </span>
          </span>
          <span className="font-mono tabular-nums">
            Level {currentTrial.level} ({cfg.label}) · {cfg.totalLetters} letters ·{' '}
            {(cfg.flashMs / 1000).toFixed(2)} s
          </span>
        </div>

        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
          <div
            className="h-full bg-blue-700 transition-all duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {/* Phase instruction line */}
        <div className="mt-4 text-center text-sm font-medium text-slate-700 h-6">
          {phase === 'fixation' && 'Focus on the central plus sign (+)'}
          {phase === 'present' && 'Locate the bold letter E — remember its side!'}
          {phase === 'recall' && (
            <span className="text-blue-700 font-semibold">
              Where was the letter E? Select RIGHT, LEFT, UP, or DOWN.
            </span>
          )}
          {phase === 'practice_feedback' && lastFeedback && (
            <span className={lastFeedback.isCorrect ? 'text-emerald-700 font-semibold' : 'text-rose-700 font-semibold'}>
              {lastFeedback.isCorrect
                ? `✓ RIGHT — E was on the ${lastFeedback.correct} side.`
                : `✕ WRONG — You chose ${lastFeedback.selected}. E was on the ${lastFeedback.correct} side.`}
            </span>
          )}
        </div>

        {/* Isolated Stimulus Canvas */}
        <div className="mt-3 flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white py-6 px-4">
          <svg
            width={stageSize}
            height={stageSize}
            viewBox={`0 0 ${stageSize} ${stageSize}`}
            role="img"
            aria-label="Visual crowding circular stimulus with isolated central plus sign"
            className="max-w-full select-none"
          >
            {/* Subtle calibration guide ring (never touches the central plus) */}
            <circle
              cx={center}
              cy={center}
              r={currentTrial.ringRadiusPx}
              fill="none"
              stroke="#e2e8f0"
              strokeWidth={1}
              strokeDasharray="3 5"
            />

            {/* STRICT: Central fixation contains ONLY the plus sign (+) */}
            <g aria-label="Central fixation plus sign">
              <line
                x1={center - 13}
                y1={center}
                x2={center + 13}
                y2={center}
                stroke="#0f172a"
                strokeWidth={3.2}
                strokeLinecap="square"
              />
              <line
                x1={center}
                y1={center - 13}
                x2={center}
                y2={center + 13}
                stroke="#0f172a"
                strokeWidth={3.2}
                strokeLinecap="square"
              />
            </g>

            {/* Surrounding Circular Ring of Letters — completely invisible during fixation & recall */}
            {showLetters &&
              currentTrial.letters.map((item, idx) => {
                const rad = (item.angleDeg * Math.PI) / 180;
                const x = center + Math.cos(rad) * currentTrial.ringRadiusPx;
                const y = center + Math.sin(rad) * currentTrial.ringRadiusPx;
                const highlightTarget = phase === 'practice_feedback' && item.isTarget;

                return (
                  <g key={`${item.char}-${idx}`}>
                    {highlightTarget && (
                      <circle
                        cx={x}
                        cy={y}
                        r={currentTrial.fontSizePx * 0.85}
                        fill="#ecfdf5"
                        stroke="#059669"
                        strokeWidth={2.5}
                      />
                    )}
                    <text
                      x={x}
                      y={y}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill={highlightTarget ? '#047857' : '#0f172a'}
                      fontSize={currentTrial.fontSizePx}
                      fontWeight={item.isBold ? 900 : 400}
                      fontFamily="Plus Jakarta Sans, sans-serif"
                    >
                      {item.char}
                    </text>
                  </g>
                );
              })}
          </svg>

          {/* Subtle exposure countdown bar during presentation */}
          <div className="mt-2 h-1 w-56 overflow-hidden rounded-full bg-slate-100">
            <div
              className={`h-full transition-none ${phase === 'present' ? 'bg-slate-800' : 'bg-transparent'}`}
              style={{ width: `${phase === 'present' ? flashRemainingPct : 0}%` }}
            />
          </div>
        </div>

        {/* Response Pad (Locked during fixation & brief presentation; unlocked during recall) */}
        <div className="mt-6">
          <DirectionPad
            onSelect={handleRespond}
            disabled={phase !== 'recall'}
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
          <p className="font-mono text-xs font-medium text-slate-500">Test 01 · Results Summary</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Visual Crowding Test (VC)
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => downloadClinicalPdf(session, 'crowding')}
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
            <span>Next: Flanker Test</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Total Trials</p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">{stats.total}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Right</p>
          <p className="mt-1 font-mono text-2xl font-bold text-emerald-700 tabular-nums">{stats.correct}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Wrong</p>
          <p className="mt-1 font-mono text-2xl font-bold text-rose-700 tabular-nums">{stats.incorrect}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Accuracy</p>
          <p className="mt-1 font-mono text-2xl font-bold text-blue-700 tabular-nums">
            {stats.accuracy.toFixed(1)}%
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Avg Response Time</p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {stats.avgRt}
            <span className="ml-1 text-xs font-normal text-slate-500">ms</span>
          </p>
        </div>
      </div>

      {/* Level-wise Breakdown */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">Level-Wise Performance (Levels 1–5)</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Level</th>
                <th className="px-4 py-2.5 font-semibold">Ring Density</th>
                <th className="px-4 py-2.5 font-semibold text-right">Exposure</th>
                <th className="px-4 py-2.5 font-semibold text-right">Trials</th>
                <th className="px-4 py-2.5 font-semibold text-right">Right / Wrong</th>
                <th className="px-4 py-2.5 font-semibold text-right">Accuracy</th>
                <th className="px-4 py-2.5 font-semibold text-right">Avg RT</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums font-mono">
              {stats.levels.map((l) => (
                <tr key={l.level} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-sans font-semibold text-slate-900">
                    L{l.level} · {l.label}
                  </td>
                  <td className="px-4 py-2.5 font-sans text-slate-600">
                    {l.totalLetters} letters ({CROWDING_LEVELS[l.level].boldDecoys} bold decoys)
                  </td>
                  <td className="px-4 py-2.5 text-right text-slate-600">{l.flashMs} ms</td>
                  <td className="px-4 py-2.5 text-right text-slate-900">{l.total}</td>
                  <td className="px-4 py-2.5 text-right">
                    <span className="text-emerald-700 font-semibold">{l.correct}</span>
                    <span className="text-slate-300 mx-1">/</span>
                    <span className="text-rose-700 font-semibold">{l.incorrect}</span>
                  </td>
                  <td className="px-4 py-2.5 text-right font-semibold text-slate-900">
                    {l.total > 0 ? `${l.accuracy.toFixed(1)}%` : '—'}
                  </td>
                  <td className="px-4 py-2.5 text-right text-slate-700">
                    {l.total > 0 ? `${l.avgRt} ms` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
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
            render: (r) => <span className="font-mono font-medium text-slate-700">VC #{r.trialNumber}</span>,
          },
          {
            key: 'level',
            header: 'Level',
            render: (r) => <span className="text-slate-700">L{r.level} · {CROWDING_LEVELS[r.level].label}</span>,
          },
          {
            key: 'expected',
            header: 'Expected (E)',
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
