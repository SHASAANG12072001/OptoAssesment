import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowRight, Clock, Download, Play, RotateCcw } from 'lucide-react';
import {
  AssessmentSession,
  VpsDistractorType,
  VpsDomainId,
  VpsItemSpec,
  VpsRunMode,
  VpsTrialResult,
} from '../types';
import { VPS_INSTRUCTIONS } from '../data/stimuli';
import {
  buildVpsRunSequence,
  formatOrderFull,
  VPS_DOMAIN_MAP,
  VPS_DOMAINS,
} from '../data/vpsProtocol';
import { computeVpsStats, formatDistractorLabel } from '../utils/analytics';
import { downloadClinicalPdf } from '../utils/exportReports';
import { VpsStimulusSvg } from './VpsStimulusSvg';
import { ResultLabel, RightWrongFilterLog } from './RightWrongFilterLog';

interface VpsAssessmentProps {
  session: AssessmentSession;
  onSaveResults: (results: VpsTrialResult[]) => void;
  onGoToResults: () => void;
}

type Stage = 'intro' | 'running' | 'results';
type ItemPhase = 'domain_banner' | 'fixation' | 'stimulus' | 'practice_feedback';

export function VpsAssessment({ session, onSaveResults, onGoToResults }: VpsAssessmentProps) {
  const existingScored = session.vpsResults.filter((r) => !r.isPractice);
  const [stage, setStage] = useState<Stage>(existingScored.length > 0 ? 'results' : 'intro');
  const [runMode, setRunMode] = useState<VpsRunMode>('full_with_practice');
  const [sequence, setSequence] = useState<VpsItemSpec[]>([]);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [phase, setPhase] = useState<ItemPhase>('fixation');
  const [runResults, setRunResults] = useState<VpsTrialResult[]>([]);
  const [remainingMs, setRemainingMs] = useState(15000);
  const [practiceFeedback, setPracticeFeedback] = useState<{
    selectedIdx: number | null;
    correctIdx: number;
    isCorrect: boolean;
    timedOut: boolean;
  } | null>(null);

  const stimStartRef = useRef<number>(0);
  const prevDomainRef = useRef<VpsDomainId | null>(null);
  const timersRef = useRef<number[]>([]);
  const respondedRef = useRef<boolean>(false);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  useEffect(() => {
    return () => clearTimers();
  }, [clearTimers]);

  const currentItem = sequence[currentIdx] ?? null;

  const commitTrial = useCallback(
    (selectedIdx: number | null, timedOut: boolean) => {
      if (!currentItem || respondedRef.current) return;
      respondedRef.current = true;
      clearTimers();

      const rt = timedOut
        ? currentItem.timeLimitMs
        : Math.max(1, Math.round(performance.now() - stimStartRef.current));
      const isCorrect = !timedOut && selectedIdx === currentItem.correctIndex;
      const selectedCard = selectedIdx !== null ? currentItem.options[selectedIdx] : null;
      const distractorError: VpsDistractorType | null = isCorrect
        ? null
        : timedOut
        ? 'timeout'
        : selectedCard?.distractorType ?? 'adjacent_swap';

      const result: VpsTrialResult = {
        id: `vps-${Date.now()}-${currentIdx}`,
        itemId: currentItem.itemId,
        trialNumber: currentIdx + 1,
        domain: currentItem.domain,
        difficulty: currentItem.difficulty,
        isPractice: currentItem.isPractice,
        targetPattern: currentItem.target.orderCode,
        targetLayout: currentItem.target.layout,
        correctOptionNumber: currentItem.correctIndex + 1,
        selectedOptionNumber: selectedIdx !== null ? selectedIdx + 1 : null,
        selectedPattern: timedOut ? 'TIMEOUT' : selectedCard?.orderCode ?? '—',
        distractorError,
        isCorrect,
        responseTimeMs: rt,
        timedOut,
        timestamp: new Date().toISOString(),
      };

      const nextResults = [...runResults, result];
      setRunResults(nextResults);

      if (currentItem.isPractice) {
        setPracticeFeedback({
          selectedIdx,
          correctIdx: currentItem.correctIndex,
          isCorrect,
          timedOut,
        });
        setPhase('practice_feedback');
        const nextTimer = window.setTimeout(() => {
          if (currentIdx + 1 < sequence.length) {
            setCurrentIdx((prev) => prev + 1);
          } else {
            // If running single-domain practice only with scored, persist scored
            onSaveResults(mergeVpsResults(session.vpsResults, nextResults, runMode));
            setStage('results');
          }
        }, 1450);
        timersRef.current.push(nextTimer);
      } else {
        if (currentIdx + 1 < sequence.length) {
          setCurrentIdx((prev) => prev + 1);
        } else {
          onSaveResults(mergeVpsResults(session.vpsResults, nextResults, runMode));
          setStage('results');
        }
      }
    },
    [currentItem, currentIdx, runResults, sequence.length, clearTimers, onSaveResults, session.vpsResults, runMode]
  );

  // Lifecycle per item: optional domain transition banner -> 500ms fixation -> 15s live countdown
  useEffect(() => {
    if (stage !== 'running' || !currentItem) return;

    clearTimers();
    respondedRef.current = false;
    setPracticeFeedback(null);
    setRemainingMs(currentItem.timeLimitMs);

    const domainChanged =
      prevDomainRef.current !== null && prevDomainRef.current !== currentItem.domain;
    prevDomainRef.current = currentItem.domain;

    const startFixation = () => {
      setPhase('fixation');
      const fixTimer = window.setTimeout(() => {
        setPhase('stimulus');
        stimStartRef.current = performance.now();

        const tick = window.setInterval(() => {
          const elapsed = performance.now() - stimStartRef.current;
          const left = Math.max(0, currentItem.timeLimitMs - elapsed);
          setRemainingMs(left);
          if (left <= 0) {
            window.clearInterval(tick);
            commitTrial(null, true);
          }
        }, 50);
        timersRef.current.push(tick);
      }, currentItem.fixationMs);
      timersRef.current.push(fixTimer);
    };

    if (domainChanged) {
      setPhase('domain_banner');
      const bannerTimer = window.setTimeout(startFixation, 1400);
      timersRef.current.push(bannerTimer);
    } else {
      startFixation();
    }

    return () => clearTimers();
  }, [stage, currentIdx, currentItem, clearTimers, commitTrial]);

  // Keyboard 1-4 selection
  useEffect(() => {
    if (stage !== 'running' || phase !== 'stimulus') return;
    const onKey = (e: KeyboardEvent) => {
      if (['1', '2', '3', '4'].includes(e.key)) {
        e.preventDefault();
        commitTrial(Number(e.key) - 1, false);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stage, phase, commitTrial]);

  const startRun = (mode: VpsRunMode) => {
    setRunMode(mode);
    prevDomainRef.current = null;
    const seq = buildVpsRunSequence(mode);
    setSequence(seq);
    setCurrentIdx(0);
    setRunResults([]);
    setStage('running');
  };

  const stats = computeVpsStats(session.vpsResults);

  if (stage === 'intro') {
    return (
      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 animate-clinical-in">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
          <div>
            <p className="font-mono text-xs font-medium text-slate-500">
              Test 03 · 48-Item, 4-Domain Coloured Pattern Protocol
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Computerised VPS Assessment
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
          <p className="mt-2 text-base leading-relaxed text-slate-700">{VPS_INSTRUCTIONS}</p>
          <p className="mt-3 text-xs text-slate-500">
            Standardized timing: 500 ms central fixation cross (+) followed by a 15-second live
            countdown per item. Click option 1–4 or press keys <strong>1–4</strong> on your
            keyboard. Colours and fill patterns (solid, hatch, crosshatch, dot, stripe) are deliberate
            distractors — match ONLY the <strong>Square · Circle · Triangle</strong> arrangement.
          </p>
        </section>

        {/* Battery Mode Selector */}
        <section className="mt-6 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => startRun('full_with_practice')}
            className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 cursor-pointer"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            <span>Full Battery with Practice (60 trials)</span>
          </button>
          <button
            type="button"
            onClick={() => startRun('full_scored')}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            <Play className="h-4 w-4" aria-hidden="true" />
            <span>Scored Only — 48 Items</span>
          </button>
        </section>

        {/* 4 Clinical Domains */}
        <section className="mt-8">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">
            Or Run an Individual Domain (12 Scored Items + 3 Practice)
          </h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {VPS_DOMAINS.map((dom) => {
              const domStats = stats.domains.find((d) => d.domain === dom.id);
              return (
                <div
                  key={dom.id}
                  className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-5"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs font-mono text-slate-500">
                      <span>{dom.code} · 4 Easy / 4 Mod / 4 Hard</span>
                      {domStats && domStats.total > 0 && (
                        <span className="font-semibold text-emerald-700">
                          {domStats.correct}/{domStats.total} ({domStats.accuracy.toFixed(0)}%)
                        </span>
                      )}
                    </div>
                    <h3 className="mt-2 text-base font-bold text-slate-900">{dom.name}</h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-600">{dom.description}</p>
                  </div>
                  <div className="mt-4 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => startRun(dom.id)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
                    >
                      <span>Start {dom.shortName} (15 trials)</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    );
  }

  if (stage === 'running' && currentItem) {
    const domMeta = VPS_DOMAIN_MAP[currentItem.domain];
    const progressPct = ((currentIdx + 1) / sequence.length) * 100;
    const secLeft = (remainingMs / 1000).toFixed(1);
    const lowTime = remainingMs <= 4000;

    return (
      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 animate-clinical-in">
        {/* Progress Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-slate-600">
            <span className="font-semibold text-slate-900">{domMeta.name}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono">{currentItem.itemId}</span>
            <span aria-hidden="true">·</span>
            <span className="capitalize">
              {currentItem.isPractice ? 'Practice' : currentItem.difficulty}
            </span>
          </div>

          <div className="flex items-center gap-4 font-mono tabular-nums">
            <span
              className={`inline-flex items-center gap-1 font-semibold ${
                lowTime && phase === 'stimulus' ? 'text-rose-700' : 'text-slate-700'
              }`}
            >
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              {phase === 'stimulus' ? `${secLeft} s` : '15.0 s'}
            </span>
            <span className="text-slate-500">
              {currentIdx + 1} / {sequence.length}
            </span>
          </div>
        </div>

        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
          <div
            className="h-full bg-blue-700 transition-all duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        {phase === 'domain_banner' && (
          <div className="mt-6 flex min-h-[380px] flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-8 text-center animate-clinical-in">
            <p className="font-mono text-xs font-medium text-blue-700">Entering Domain</p>
            <h2 className="mt-2 text-3xl font-bold text-slate-900">{domMeta.name}</h2>
            <p className="mt-2 max-w-lg text-sm text-slate-600">{domMeta.description}</p>
          </div>
        )}

        {phase === 'fixation' && (
          <div className="mt-6 flex min-h-[380px] flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-8 text-center">
            <span className="font-mono text-5xl font-light text-slate-900">+</span>
            <p className="mt-3 text-xs text-slate-500">Standardized 500 ms fixation</p>
          </div>
        )}

        {(phase === 'stimulus' || phase === 'practice_feedback') && (
          <div className="mt-5 space-y-5">
            {/* Target Stimulus Card */}
            <div className="rounded-xl border border-slate-200 bg-white px-6 py-5 text-center">
              <p className="text-xs font-semibold text-slate-500 mb-3">
                Target Pattern — Ignore colour & fill texture. Match ONLY the shapes & arrangement.
              </p>
              <VpsStimulusSvg
                card={currentItem.target}
                width={currentItem.target.layout === 'horizontal' ? 320 : 250}
                height={currentItem.target.layout === 'horizontal' ? 124 : 152}
              />
            </div>

            {phase === 'practice_feedback' && practiceFeedback && (
              <div
                className={`rounded-lg border px-4 py-2.5 text-center text-sm font-semibold ${
                  practiceFeedback.isCorrect
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-rose-200 bg-rose-50 text-rose-800'
                }`}
              >
                {practiceFeedback.isCorrect
                  ? `✓ RIGHT — Option ${practiceFeedback.correctIdx + 1} matches ${formatOrderFull(currentItem.target.orderCode)}.`
                  : practiceFeedback.timedOut
                  ? `✕ TIMEOUT — Option ${practiceFeedback.correctIdx + 1} was the matching pattern.`
                  : `✕ WRONG — Option ${practiceFeedback.correctIdx + 1} matches ${formatOrderFull(currentItem.target.orderCode)} (ignore colours!).`}
              </div>
            )}

            {/* 4 Response Options */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {currentItem.options.map((opt, idx) => {
                const isCorrectOpt = idx === currentItem.correctIndex;
                const isSelected = practiceFeedback?.selectedIdx === idx;
                let borderClass =
                  'border-slate-200 bg-white hover:border-blue-600 hover:bg-blue-50/30';
                if (phase === 'practice_feedback') {
                  if (isCorrectOpt) {
                    borderClass = 'border-emerald-600 bg-emerald-50 ring-2 ring-emerald-500/30';
                  } else if (isSelected) {
                    borderClass = 'border-rose-600 bg-rose-50 ring-2 ring-rose-500/30';
                  } else {
                    borderClass = 'border-slate-200 bg-white opacity-60';
                  }
                }

                return (
                  <button
                    key={`${currentItem.itemId}-opt-${idx}`}
                    type="button"
                    disabled={phase !== 'stimulus'}
                    onClick={() => commitTrial(idx, false)}
                    className={`group rounded-xl border p-4 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${borderClass}`}
                  >
                    <div className="mb-2 flex items-center justify-between text-xs font-mono text-slate-500">
                      <span className="font-semibold text-slate-800">Option {idx + 1}</span>
                      <span>Key [{idx + 1}]</span>
                    </div>
                    <VpsStimulusSvg
                      card={opt}
                      width={opt.layout === 'horizontal' ? 276 : 220}
                      height={opt.layout === 'horizontal' ? 106 : 132}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        )}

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
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 animate-clinical-in space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="font-mono text-xs font-medium text-slate-500">
            Test 03 · 4-Domain Psychometric Summary
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
            Computerised VPS Assessment
          </h1>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => downloadClinicalPdf(session, 'vps')}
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
            onClick={onGoToResults}
            className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer"
          >
            <span>Overall Results</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Scored Items</p>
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
          <p className="text-xs font-medium text-slate-500">Mean / Median RT</p>
          <p className="mt-1 font-mono text-lg font-bold text-slate-900 tabular-nums leading-tight pt-1">
            {stats.avgRt} / {stats.medRt} <span className="text-xs font-normal text-slate-500">ms</span>
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Color-Lure Errors</p>
          <p className="mt-1 font-mono text-2xl font-bold text-amber-700 tabular-nums">
            {stats.colorLureErrors}
          </p>
        </div>
      </div>

      {/* 4-Domain Psychometric Table */}
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">
            Domain-Wise Easy / Moderate / Hard Breakdown
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-4 py-2.5 font-semibold">Domain</th>
                <th className="px-4 py-2.5 font-semibold text-right">Right / Total</th>
                <th className="px-4 py-2.5 font-semibold text-right">Easy</th>
                <th className="px-4 py-2.5 font-semibold text-right">Moderate</th>
                <th className="px-4 py-2.5 font-semibold text-right">Hard</th>
                <th className="px-4 py-2.5 font-semibold text-right">Accuracy</th>
                <th className="px-4 py-2.5 font-semibold text-right">Mean RT</th>
                <th className="px-4 py-2.5 font-semibold text-right">Median RT</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-mono tabular-nums">
              {stats.domains.map((d) => (
                <tr key={d.domain} className="hover:bg-slate-50">
                  <td className="px-4 py-2.5 font-sans font-semibold text-slate-900">{d.name}</td>
                  <td className="px-4 py-2.5 text-right text-slate-800">
                    {d.total > 0 ? `${d.correct} / ${d.total}` : '—'}
                  </td>
                  <td className="px-4 py-2.5 text-right text-slate-600">
                    {d.byDifficulty.easy.total > 0
                      ? `${d.byDifficulty.easy.correct}/${d.byDifficulty.easy.total}`
                      : '—'}
                  </td>
                  <td className="px-4 py-2.5 text-right text-slate-600">
                    {d.byDifficulty.moderate.total > 0
                      ? `${d.byDifficulty.moderate.correct}/${d.byDifficulty.moderate.total}`
                      : '—'}
                  </td>
                  <td className="px-4 py-2.5 text-right text-slate-600">
                    {d.byDifficulty.hard.total > 0
                      ? `${d.byDifficulty.hard.correct}/${d.byDifficulty.hard.total}`
                      : '—'}
                  </td>
                  <td className="px-4 py-2.5 text-right font-semibold text-slate-900">
                    {d.total > 0 ? `${d.accuracy.toFixed(1)}%` : '—'}
                  </td>
                  <td className="px-4 py-2.5 text-right text-slate-700">
                    {d.total > 0 ? `${d.avgRt} ms` : '—'}
                  </td>
                  <td className="px-4 py-2.5 text-right text-slate-700">
                    {d.total > 0 ? `${d.medRt} ms` : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Item-by-Item Right / Wrong Log */}
      <RightWrongFilterLog
        title="Item-by-Item Right / Wrong & Distractor Error Log"
        rows={stats.scored}
        columns={[
          {
            key: 'id',
            header: 'Item',
            render: (r) => <span className="font-mono font-semibold text-slate-800">{r.itemId}</span>,
          },
          {
            key: 'domain',
            header: 'Domain',
            render: (r) => <span className="text-slate-700">{VPS_DOMAIN_MAP[r.domain].shortName}</span>,
          },
          {
            key: 'diff',
            header: 'Tier',
            render: (r) => <span className="capitalize text-slate-600">{r.difficulty}</span>,
          },
          {
            key: 'expected',
            header: 'Expected',
            render: (r) => (
              <span className="font-mono text-slate-900">
                Opt {r.correctOptionNumber} ({r.targetPattern})
              </span>
            ),
          },
          {
            key: 'selected',
            header: 'Patient Answer',
            render: (r) => (
              <span className={`font-mono font-semibold ${r.isCorrect ? 'text-slate-800' : 'text-rose-700'}`}>
                {r.timedOut ? 'TIMEOUT' : `Opt ${r.selectedOptionNumber} (${r.selectedPattern})`}
              </span>
            ),
          },
          {
            key: 'result',
            header: 'Result',
            render: (r) => <ResultLabel isCorrect={r.isCorrect} />,
          },
          {
            key: 'err',
            header: 'Error Type',
            render: (r) => (
              <span className="text-slate-600">
                {r.isCorrect ? '—' : formatDistractorLabel(r.distractorError)}
              </span>
            ),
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

/**
 * Allows running an individual domain without wiping previously recorded results from other domains.
 */
function mergeVpsResults(
  existing: VpsTrialResult[],
  incoming: VpsTrialResult[],
  mode: VpsRunMode
): VpsTrialResult[] {
  if (mode === 'full_with_practice' || mode === 'full_scored') {
    return incoming;
  }
  const kept = existing.filter((r) => r.domain !== mode);
  return [...kept, ...incoming];
}
