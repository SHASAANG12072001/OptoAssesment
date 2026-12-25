import { useState } from 'react';
import { Download, FileSpreadsheet, Printer, Save } from 'lucide-react';
import { AssessmentSession, NavSection, SavedPatientRecord } from '../types';
import { computeOverallSummary, formatDistractorLabel } from '../utils/analytics';
import { downloadClinicalPdf, downloadSessionCsv } from '../utils/exportReports';
import { CROWDING_LEVELS, FLANKER_TIERS } from '../data/stimuli';
import { VPS_DOMAIN_MAP } from '../data/vpsProtocol';
import { ResultLabel, RightWrongFilterLog } from './RightWrongFilterLog';
import { PatientRecordsPanel } from './PatientRecordsPanel';

interface OverallResultsProps {
  session: AssessmentSession;
  savedRecords: SavedPatientRecord[];
  activeRecordId: string | null;
  onSaveRecord: () => void;
  onLoadRecord: (record: SavedPatientRecord) => void;
  onDeleteRecord: (id: string) => void;
  onNavigate: (section: NavSection) => void;
  onOpenPrintPreview: () => void;
}

type LogTab = 'wrong_quick' | 'crowding' | 'flanker' | 'vps';

export function OverallResults({
  session,
  savedRecords,
  activeRecordId,
  onSaveRecord,
  onLoadRecord,
  onDeleteRecord,
  onNavigate,
  onOpenPrintPreview,
}: OverallResultsProps) {
  const [activeLogTab, setActiveLogTab] = useState<LogTab>('wrong_quick');
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const summary = computeOverallSummary(session);
  const p = session.participant;

  const handleSave = () => {
    if (!p.patientName.trim()) {
      setSavedToast('Enter a Patient Name on the Patient tab before saving.');
      return;
    }
    onSaveRecord();
    setSavedToast(
      activeRecordId ? `Updated record for ${p.patientName.trim()}.` : `Saved record for ${p.patientName.trim()}.`
    );
    window.setTimeout(() => setSavedToast(null), 3200);
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 animate-clinical-in space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <p className="font-mono text-xs font-medium text-slate-500">
            Overall Results · {p.patientName || 'Unassigned Patient'} · {p.testDate || 'No Date'}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Combined Clinical Report
          </h1>
          <p className="mt-1 text-xs text-slate-600">
            Age: {p.age ? `${p.age} yrs` : '—'} · Refractive Error: {p.refractiveError || '—'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" aria-hidden="true" />
            {activeRecordId ? 'Update Record' : 'Save Record'}
          </button>
          <button
            type="button"
            onClick={() => downloadSessionCsv(session)}
            disabled={summary.totalItems === 0}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={onOpenPrintPreview}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
          >
            <Printer className="h-3.5 w-3.5" aria-hidden="true" />
            Print Preview
          </button>
          <button
            type="button"
            onClick={() => downloadClinicalPdf(session, 'all')}
            disabled={summary.totalItems === 0}
            className="inline-flex items-center gap-2 rounded-md bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Download PDF Report
          </button>
        </div>
      </div>

      {savedToast && (
        <p
          role="status"
          className={`text-xs font-medium ${
            savedToast.startsWith('Enter') ? 'text-rose-700' : 'text-emerald-700'
          }`}
        >
          {savedToast}
        </p>
      )}

      {/* Combined Right vs Wrong Strip */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-5">
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Total Scored</p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {summary.totalItems}
          </p>
        </div>
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-4">
          <p className="text-xs font-medium text-emerald-800">Right (Correct)</p>
          <p className="mt-1 font-mono text-2xl font-bold text-emerald-800 tabular-nums">
            {summary.totalCorrect}
          </p>
        </div>
        <div className="rounded-lg border border-rose-200 bg-rose-50/70 p-4">
          <p className="text-xs font-medium text-rose-800">Wrong (Missed)</p>
          <p className="mt-1 font-mono text-2xl font-bold text-rose-800 tabular-nums">
            {summary.totalIncorrect}
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Overall Accuracy</p>
          <p className="mt-1 font-mono text-2xl font-bold text-blue-700 tabular-nums">
            {summary.overallAccuracy.toFixed(1)}%
          </p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Overall Avg RT</p>
          <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
            {summary.overallAvgRt}
            <span className="ml-1 text-xs font-normal text-slate-500">ms</span>
          </p>
        </div>
      </div>

      {/* Three Separate Test Summary Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-lg border border-slate-200 bg-white p-5 flex flex-col justify-between">
          <div>
            <p className="font-mono text-xs text-slate-500">Test 01</p>
            <h2 className="mt-1 text-base font-bold text-slate-900">Visual Crowding (VC)</h2>
            <p className="mt-3 font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {summary.vc.total > 0 ? `${summary.vc.accuracy.toFixed(1)}%` : '—'}
            </p>
            <p className="mt-1 text-xs text-slate-600 font-mono tabular-nums">
              {summary.vc.correct} right · {summary.vc.incorrect} wrong · {summary.vc.avgRt} ms avg
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => onNavigate('crowding')}
              className="font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
            >
              {summary.vc.total > 0 ? 'Open Test / Retake' : 'Start Test'}
            </button>
            {summary.vc.total > 0 && (
              <button
                type="button"
                onClick={() => downloadClinicalPdf(session, 'crowding')}
                className="text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                PDF
              </button>
            )}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 flex flex-col justify-between">
          <div>
            <p className="font-mono text-xs text-slate-500">Test 02</p>
            <h2 className="mt-1 text-base font-bold text-slate-900">Flanker Interference</h2>
            <p className="mt-3 font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {summary.fl.total > 0 ? `${summary.fl.accuracy.toFixed(1)}%` : '—'}
            </p>
            <p className="mt-1 text-xs text-slate-600 font-mono tabular-nums">
              {summary.fl.correct} right · {summary.fl.incorrect} wrong · Δ{' '}
              {summary.fl.interferenceEffectMs >= 0 ? '+' : ''}
              {summary.fl.interferenceEffectMs} ms
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => onNavigate('flanker')}
              className="font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
            >
              {summary.fl.total > 0 ? 'Open Test / Retake' : 'Start Test'}
            </button>
            {summary.fl.total > 0 && (
              <button
                type="button"
                onClick={() => downloadClinicalPdf(session, 'flanker')}
                className="text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                PDF
              </button>
            )}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5 flex flex-col justify-between">
          <div>
            <p className="font-mono text-xs text-slate-500">Test 03</p>
            <h2 className="mt-1 text-base font-bold text-slate-900">Computerised VPS (48-Item)</h2>
            <p className="mt-3 font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {summary.vps.total > 0 ? `${summary.vps.accuracy.toFixed(1)}%` : '—'}
            </p>
            <p className="mt-1 text-xs text-slate-600 font-mono tabular-nums">
              {summary.vps.correct} right · {summary.vps.incorrect} wrong · {summary.vps.avgRt} ms avg
            </p>
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => onNavigate('vps')}
              className="font-semibold text-blue-700 hover:text-blue-800 cursor-pointer"
            >
              {summary.vps.total > 0 ? 'Open Test / Retake' : 'Start Test'}
            </button>
            {summary.vps.total > 0 && (
              <button
                type="button"
                onClick={() => downloadClinicalPdf(session, 'vps')}
                className="text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                PDF
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Interactive Detailed Right / Wrong Review Tabs */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1 w-fit" role="tablist">
          {(
            [
              { id: 'wrong_quick', label: `Wrong Items (${summary.wrongItems.length})` },
              { id: 'crowding', label: `Visual Crowding (${summary.vc.total})` },
              { id: 'flanker', label: `Flanker (${summary.fl.total})` },
              { id: 'vps', label: `VPS 48-Item (${summary.vps.total})` },
            ] as const
          ).map((t) => {
            const active = activeLogTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveLogTab(t.id)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  active ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {activeLogTab === 'wrong_quick' && (
          <div className="rounded-lg border border-rose-200 bg-white overflow-hidden">
            <div className="border-b border-rose-100 bg-rose-50/70 px-5 py-3.5">
              <h3 className="text-sm font-semibold text-rose-900">
                Wrong Responses Quick-Reference ({summary.wrongItems.length} missed)
              </h3>
              <p className="mt-0.5 text-xs text-rose-700">
                Every incorrect or timed-out item across all three assessment modules. Also printed
                at the top of the downloadable PDF report.
              </p>
            </div>
            {summary.wrongItems.length === 0 ? (
              <div className="px-5 py-8 text-center text-sm text-slate-600">
                {summary.totalItems === 0
                  ? 'No scored trials recorded yet. Complete any test to populate this clinical log.'
                  : 'Zero wrong responses recorded — perfect accuracy across all completed items.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-4 py-2.5 font-semibold">Test</th>
                      <th className="px-4 py-2.5 font-semibold">Item</th>
                      <th className="px-4 py-2.5 font-semibold">Level / Tier / Domain</th>
                      <th className="px-4 py-2.5 font-semibold">Expected</th>
                      <th className="px-4 py-2.5 font-semibold">Patient Answer</th>
                      <th className="px-4 py-2.5 font-semibold">Detail</th>
                      <th className="px-4 py-2.5 font-semibold text-right">RT</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-rose-100 bg-rose-50/35">
                    {summary.wrongItems.map((w, i) => (
                      <tr key={`${w.itemRef}-${i}`}>
                        <td className="px-4 py-2.5 font-medium text-slate-800 whitespace-nowrap">
                          {w.test}
                        </td>
                        <td className="px-4 py-2.5 font-mono font-semibold text-slate-900 whitespace-nowrap">
                          {w.itemRef}
                        </td>
                        <td className="px-4 py-2.5 text-slate-700 whitespace-nowrap">{w.category}</td>
                        <td className="px-4 py-2.5 font-mono text-slate-900 whitespace-nowrap">
                          {w.expected}
                        </td>
                        <td className="px-4 py-2.5 font-mono font-semibold text-rose-700 whitespace-nowrap">
                          ✕ {w.patientAnswer}
                        </td>
                        <td className="px-4 py-2.5 text-slate-600 whitespace-nowrap">{w.detail}</td>
                        <td className="px-4 py-2.5 font-mono text-right text-slate-700 tabular-nums whitespace-nowrap">
                          {w.responseTimeMs} ms
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {activeLogTab === 'crowding' && (
          <RightWrongFilterLog
            title="Visual Crowding — Full Item Record"
            rows={summary.vc.scored}
            columns={[
              {
                key: 'num',
                header: 'Trial',
                render: (r) => <span className="font-mono font-medium">VC #{r.trialNumber}</span>,
              },
              {
                key: 'lvl',
                header: 'Level',
                render: (r) => <span>L{r.level} · {CROWDING_LEVELS[r.level].label}</span>,
              },
              {
                key: 'exp',
                header: 'Expected',
                render: (r) => <span className="font-mono font-semibold">{r.targetDirection}</span>,
              },
              {
                key: 'ans',
                header: 'Patient Answer',
                render: (r) => (
                  <span className={`font-mono font-semibold ${r.isCorrect ? 'text-slate-800' : 'text-rose-700'}`}>
                    {r.response}
                  </span>
                ),
              },
              {
                key: 'res',
                header: 'Result',
                render: (r) => <ResultLabel isCorrect={r.isCorrect} />,
              },
              {
                key: 'rt',
                header: 'RT',
                align: 'right',
                render: (r) => <span className="font-mono tabular-nums">{r.responseTimeMs} ms</span>,
              },
            ]}
          />
        )}

        {activeLogTab === 'flanker' && (
          <RightWrongFilterLog
            title="Flanker Interference — Full Item Record"
            rows={summary.fl.scored}
            columns={[
              {
                key: 'num',
                header: 'Trial',
                render: (r) => <span className="font-mono font-medium">FL #{r.trialNumber}</span>,
              },
              {
                key: 'tier',
                header: 'Tier',
                render: (r) => <span>{FLANKER_TIERS[r.tier].label}</span>,
              },
              {
                key: 'type',
                header: 'Type',
                render: (r) => <span className="capitalize">{r.congruency}</span>,
              },
              {
                key: 'exp',
                header: 'Expected',
                render: (r) => <span className="font-mono font-semibold">{r.targetDirection}</span>,
              },
              {
                key: 'ans',
                header: 'Patient Answer',
                render: (r) => (
                  <span className={`font-mono font-semibold ${r.isCorrect ? 'text-slate-800' : 'text-rose-700'}`}>
                    {r.response}
                  </span>
                ),
              },
              {
                key: 'res',
                header: 'Result',
                render: (r) => <ResultLabel isCorrect={r.isCorrect} />,
              },
              {
                key: 'rt',
                header: 'RT',
                align: 'right',
                render: (r) => <span className="font-mono tabular-nums">{r.responseTimeMs} ms</span>,
              },
            ]}
          />
        )}

        {activeLogTab === 'vps' && (
          <RightWrongFilterLog
            title="Computerised VPS — Full Item Record"
            rows={summary.vps.scored}
            columns={[
              {
                key: 'id',
                header: 'Item',
                render: (r) => <span className="font-mono font-semibold">{r.itemId}</span>,
              },
              {
                key: 'dom',
                header: 'Domain',
                render: (r) => <span>{VPS_DOMAIN_MAP[r.domain].shortName}</span>,
              },
              {
                key: 'diff',
                header: 'Tier',
                render: (r) => <span className="capitalize">{r.difficulty}</span>,
              },
              {
                key: 'exp',
                header: 'Expected',
                render: (r) => (
                  <span className="font-mono">
                    Opt {r.correctOptionNumber} ({r.targetPattern})
                  </span>
                ),
              },
              {
                key: 'ans',
                header: 'Patient Answer',
                render: (r) => (
                  <span className={`font-mono font-semibold ${r.isCorrect ? 'text-slate-800' : 'text-rose-700'}`}>
                    {r.timedOut ? 'TIMEOUT' : `Opt ${r.selectedOptionNumber} (${r.selectedPattern})`}
                  </span>
                ),
              },
              {
                key: 'res',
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
                render: (r) => <span className="font-mono tabular-nums">{r.responseTimeMs} ms</span>,
              },
            ]}
          />
        )}
      </section>

      {/* Saved Patient Records Archive */}
      <PatientRecordsPanel
        records={savedRecords}
        activeRecordId={activeRecordId}
        onLoadRecord={onLoadRecord}
        onDeleteRecord={onDeleteRecord}
        onSaveCurrent={handleSave}
        canSaveCurrent={Boolean(p.patientName.trim()) || summary.totalItems > 0}
      />
    </div>
  );
}
