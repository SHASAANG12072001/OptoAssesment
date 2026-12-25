import { Download, Printer, X } from 'lucide-react';
import { AssessmentSession } from '../types';
import { computeOverallSummary } from '../utils/analytics';
import { downloadClinicalPdf } from '../utils/exportReports';
import { CROWDING_LEVELS, FLANKER_TIERS } from '../data/stimuli';
import { VPS_DOMAIN_MAP } from '../data/vpsProtocol';

interface PrintPreviewModalProps {
  session: AssessmentSession;
  onClose: () => void;
}

export function PrintPreviewModal({ session, onClose }: PrintPreviewModalProps) {
  const summary = computeOverallSummary(session);
  const p = session.participant;

  const handleBrowserPrint = () => {
    try {
      window.print();
    } catch {
      // Sandboxed preview frames may block window.print(); PDF download remains primary.
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="print-preview-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl">
        {/* Modal Toolbar */}
        <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3.5">
          <div>
            <h2 id="print-preview-title" className="text-sm font-bold text-slate-900">
              Print Clinical Report Preview
            </h2>
            <p className="text-xs text-slate-500">
              Use Download Printable PDF for guaranteed multi-page A4 output inside embedded previews.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => downloadClinicalPdf(session, 'all')}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Download Printable PDF
            </button>
            <button
              type="button"
              onClick={handleBrowserPrint}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              Browser Print
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close print preview"
              className="rounded-md p-2 text-slate-500 hover:bg-slate-200 hover:text-slate-900 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Simulated A4 Clinical Document Body */}
        <div className="overflow-y-auto bg-slate-100 p-6">
          <div className="mx-auto max-w-3xl rounded-md border border-slate-200 bg-white p-8 shadow-sm space-y-6">
            {/* Document Header */}
            <div className="border-b-2 border-slate-900 pb-4 flex flex-wrap justify-between gap-4">
              <div>
                <h1 className="text-xl font-bold text-slate-900">
                  OptoAssess — Clinical Visual Assessment Report
                </h1>
                <p className="mt-0.5 text-xs text-slate-500">
                  Visual Crowding · Flanker Interference · Computerised VPS (48-Item)
                </p>
              </div>
              <div className="text-right font-mono text-xs text-slate-600">
                <div>Patient: {p.patientName || 'Not entered'}</div>
                <div>Date: {p.testDate || '—'}</div>
              </div>
            </div>

            {/* Patient Strip */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 rounded bg-slate-50 border border-slate-200 p-3 text-xs">
              <div>
                <div className="text-slate-500">Patient Name</div>
                <div className="font-semibold text-slate-900">{p.patientName || '—'}</div>
              </div>
              <div>
                <div className="text-slate-500">Age</div>
                <div className="font-mono font-semibold text-slate-900">{p.age ? `${p.age} yrs` : '—'}</div>
              </div>
              <div>
                <div className="text-slate-500">Refractive Error</div>
                <div className="font-mono font-semibold text-slate-900">{p.refractiveError || '—'}</div>
              </div>
              <div>
                <div className="text-slate-500">Test Date</div>
                <div className="font-mono font-semibold text-slate-900">{p.testDate || '—'}</div>
              </div>
            </div>

            {/* Combined Right vs Wrong Strip */}
            <div className="grid grid-cols-5 gap-2 text-center">
              <div className="rounded border border-slate-200 bg-slate-50 p-2.5">
                <div className="text-[10px] font-semibold text-slate-500">SCORED</div>
                <div className="font-mono text-lg font-bold text-slate-900">{summary.totalItems}</div>
              </div>
              <div className="rounded border border-emerald-200 bg-emerald-50 p-2.5">
                <div className="text-[10px] font-semibold text-emerald-700">RIGHT</div>
                <div className="font-mono text-lg font-bold text-emerald-800">{summary.totalCorrect}</div>
              </div>
              <div className="rounded border border-rose-200 bg-rose-50 p-2.5">
                <div className="text-[10px] font-semibold text-rose-700">WRONG</div>
                <div className="font-mono text-lg font-bold text-rose-800">{summary.totalIncorrect}</div>
              </div>
              <div className="rounded border border-blue-200 bg-blue-50 p-2.5">
                <div className="text-[10px] font-semibold text-blue-700">ACCURACY</div>
                <div className="font-mono text-lg font-bold text-blue-800">
                  {summary.overallAccuracy.toFixed(1)}%
                </div>
              </div>
              <div className="rounded border border-slate-200 bg-slate-50 p-2.5">
                <div className="text-[10px] font-semibold text-slate-500">AVG RT</div>
                <div className="font-mono text-lg font-bold text-slate-900">{summary.overallAvgRt}ms</div>
              </div>
            </div>

            {/* Wrong Responses Quick-Reference */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-rose-800 mb-2">
                Wrong Responses Quick-Reference ({summary.wrongItems.length} missed)
              </h3>
              {summary.wrongItems.length === 0 ? (
                <p className="rounded border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                  {summary.totalItems === 0
                    ? 'No scored trials recorded yet.'
                    : 'Zero wrong responses — perfect accuracy across completed trials.'}
                </p>
              ) : (
                <table className="w-full text-[11px] border-collapse border border-rose-200">
                  <thead>
                    <tr className="bg-rose-700 text-white">
                      <th className="p-1.5 text-left">Test</th>
                      <th className="p-1.5 text-left">Item</th>
                      <th className="p-1.5 text-left">Category</th>
                      <th className="p-1.5 text-left">Expected</th>
                      <th className="p-1.5 text-left">Patient Answer</th>
                      <th className="p-1.5 text-right">RT</th>
                    </tr>
                  </thead>
                  <tbody>
                    {summary.wrongItems.map((w, idx) => (
                      <tr key={idx} className="bg-rose-50/70 border-t border-rose-200">
                        <td className="p-1.5">{w.test}</td>
                        <td className="p-1.5 font-mono font-semibold">{w.itemRef}</td>
                        <td className="p-1.5">{w.category}</td>
                        <td className="p-1.5 font-mono">{w.expected}</td>
                        <td className="p-1.5 font-mono font-bold text-rose-700">{w.patientAnswer}</td>
                        <td className="p-1.5 font-mono text-right">{w.responseTimeMs} ms</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            {/* Per-Test Quick Summaries */}
            {summary.vc.total > 0 && (
              <div>
                <h3 className="text-xs font-bold text-slate-900 mb-1.5">
                  1. Visual Crowding ({summary.vc.correct}/{summary.vc.total} Right · {summary.vc.accuracy.toFixed(1)}%)
                </h3>
                <p className="text-[11px] text-slate-600 mb-2">
                  {summary.vc.levels
                    .filter((l) => l.total > 0)
                    .map((l) => `L${l.level} ${CROWDING_LEVELS[l.level].label}: ${l.correct}/${l.total} (${l.avgRt}ms)`)
                    .join('  ·  ')}
                </p>
              </div>
            )}

            {summary.fl.total > 0 && (
              <div>
                <h3 className="text-xs font-bold text-slate-900 mb-1.5">
                  2. Flanker Interference ({summary.fl.correct}/{summary.fl.total} Right · {summary.fl.accuracy.toFixed(1)}%)
                </h3>
                <p className="text-[11px] text-slate-600 mb-2">
                  {summary.fl.tiers
                    .filter((t) => t.total > 0)
                    .map((t) => `${FLANKER_TIERS[t.tier].label}: ${t.correct}/${t.total} (${t.avgRt}ms)`)
                    .join('  ·  ')}{' '}
                  · Interference Effect: {summary.fl.interferenceEffectMs >= 0 ? '+' : ''}
                  {summary.fl.interferenceEffectMs} ms
                </p>
              </div>
            )}

            {summary.vps.total > 0 && (
              <div>
                <h3 className="text-xs font-bold text-slate-900 mb-1.5">
                  3. Computerised VPS ({summary.vps.correct}/{summary.vps.total} Right · {summary.vps.accuracy.toFixed(1)}%)
                </h3>
                <p className="text-[11px] text-slate-600">
                  {summary.vps.domains
                    .filter((d) => d.total > 0)
                    .map(
                      (d) =>
                        `${VPS_DOMAIN_MAP[d.domain].shortName}: ${d.correct}/${d.total} (med ${d.medRt}ms)`
                    )
                    .join('  ·  ')}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
