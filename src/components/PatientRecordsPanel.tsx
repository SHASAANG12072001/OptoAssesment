import { useState } from 'react';
import { Download, FileSpreadsheet, FolderOpen, Search, Trash2 } from 'lucide-react';
import { SavedPatientRecord } from '../types';
import { computeOverallSummary } from '../utils/analytics';
import { downloadClinicalPdf, downloadSessionCsv } from '../utils/exportReports';

interface PatientRecordsPanelProps {
  records: SavedPatientRecord[];
  activeRecordId: string | null;
  onLoadRecord: (record: SavedPatientRecord) => void;
  onDeleteRecord: (id: string) => void;
  onSaveCurrent?: () => void;
  canSaveCurrent?: boolean;
}

export function PatientRecordsPanel({
  records,
  activeRecordId,
  onLoadRecord,
  onDeleteRecord,
  onSaveCurrent,
  canSaveCurrent = false,
}: PatientRecordsPanelProps) {
  const [query, setQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const normalizedQuery = query.trim().toLowerCase();
  const filtered = records.filter((rec) => {
    if (!normalizedQuery) return true;
    const p = rec.session.participant;
    return (
      p.patientName.toLowerCase().includes(normalizedQuery) ||
      p.refractiveError.toLowerCase().includes(normalizedQuery) ||
      p.testDate.toLowerCase().includes(normalizedQuery)
    );
  });

  return (
    <section
      aria-labelledby="patient-records-heading"
      className="mt-8 rounded-lg border border-slate-200 bg-white overflow-hidden"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
        <div>
          <h2 id="patient-records-heading" className="text-base font-semibold text-slate-900">
            Patient Records
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {records.length === 0
              ? 'No saved patient records yet. Enter a patient name and save their session to keep it here.'
              : `${records.length} saved ${records.length === 1 ? 'record' : 'records'} stored locally in this browser.`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {records.length > 0 && (
            <label className="relative block">
              <span className="sr-only">Search patient records</span>
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search patient name..."
                className="w-48 rounded-md border border-slate-300 bg-white py-1.5 pl-8 pr-3 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
              />
            </label>
          )}
          {onSaveCurrent && canSaveCurrent && (
            <button
              type="button"
              onClick={onSaveCurrent}
              className="rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 cursor-pointer whitespace-nowrap"
            >
              Save Current Session
            </button>
          )}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="px-6 py-10 text-center text-sm text-slate-500">
          {records.length === 0
            ? 'Complete any test or enter a patient name above, then click Save Record to add it to this table.'
            : `No patient records match "${query}".`}
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-5 py-2.5 font-semibold whitespace-nowrap">Patient Name</th>
                <th className="px-4 py-2.5 font-semibold whitespace-nowrap">Age / Rx</th>
                <th className="px-4 py-2.5 font-semibold whitespace-nowrap">Test Date</th>
                <th className="px-4 py-2.5 font-semibold text-right whitespace-nowrap">VC (R/W)</th>
                <th className="px-4 py-2.5 font-semibold text-right whitespace-nowrap">Flanker (R/W)</th>
                <th className="px-4 py-2.5 font-semibold text-right whitespace-nowrap">VPS (R/W)</th>
                <th className="px-4 py-2.5 font-semibold text-right whitespace-nowrap">Total Acc</th>
                <th className="px-4 py-2.5 font-semibold text-right whitespace-nowrap">Avg RT</th>
                <th className="px-5 py-2.5 font-semibold text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((rec) => {
                const s = computeOverallSummary(rec.session);
                const p = rec.session.participant;
                const isActive = rec.id === activeRecordId;
                const isConfirmingDelete = confirmDeleteId === rec.id;

                return (
                  <tr
                    key={rec.id}
                    className={isActive ? 'bg-blue-50/45 hover:bg-blue-50/70' : 'bg-white hover:bg-slate-50'}
                  >
                    <td className="px-5 py-3 whitespace-nowrap">
                      <div className="font-semibold text-slate-900">
                        {p.patientName || 'Unnamed Patient'}
                      </div>
                      {isActive && (
                        <div className="text-[11px] font-medium text-blue-700">Active session</div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap font-mono">
                      {p.age ? `${p.age}y` : '—'} · {p.refractiveError || '—'}
                    </td>
                    <td className="px-4 py-3 text-slate-600 whitespace-nowrap font-mono tabular-nums">
                      {p.testDate || '—'}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap font-mono tabular-nums">
                      {s.vc.total > 0 ? (
                        <>
                          <span className="text-emerald-700 font-semibold">{s.vc.correct}</span>
                          <span className="text-slate-300 mx-0.5">/</span>
                          <span className="text-rose-700 font-semibold">{s.vc.incorrect}</span>
                        </>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap font-mono tabular-nums">
                      {s.fl.total > 0 ? (
                        <>
                          <span className="text-emerald-700 font-semibold">{s.fl.correct}</span>
                          <span className="text-slate-300 mx-0.5">/</span>
                          <span className="text-rose-700 font-semibold">{s.fl.incorrect}</span>
                        </>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap font-mono tabular-nums">
                      {s.vps.total > 0 ? (
                        <>
                          <span className="text-emerald-700 font-semibold">{s.vps.correct}</span>
                          <span className="text-slate-300 mx-0.5">/</span>
                          <span className="text-rose-700 font-semibold">{s.vps.incorrect}</span>
                        </>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap font-mono font-semibold text-slate-900 tabular-nums">
                      {s.totalItems > 0 ? `${s.overallAccuracy.toFixed(1)}%` : '—'}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap font-mono text-slate-700 tabular-nums">
                      {s.totalItems > 0 ? `${s.overallAvgRt} ms` : '—'}
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      {isConfirmingDelete ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteRecord(rec.id);
                              setConfirmDeleteId(null);
                            }}
                            className="rounded bg-rose-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-rose-700 cursor-pointer"
                          >
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded border border-slate-200 px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onLoadRecord(rec)}
                            title="Open patient record"
                            className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-blue-700 hover:bg-blue-50 cursor-pointer"
                          >
                            <FolderOpen className="h-3 w-3" aria-hidden="true" />
                            Open
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadClinicalPdf(rec.session, 'all')}
                            disabled={s.totalItems === 0}
                            title="Download PDF report"
                            className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                          >
                            <Download className="h-3 w-3" aria-hidden="true" />
                            PDF
                          </button>
                          <button
                            type="button"
                            onClick={() => downloadSessionCsv(rec.session)}
                            disabled={s.totalItems === 0}
                            title="Export CSV"
                            className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                          >
                            <FileSpreadsheet className="h-3 w-3" aria-hidden="true" />
                            CSV
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(rec.id)}
                            title="Delete record"
                            aria-label={`Delete record for ${p.patientName || 'Unnamed Patient'}`}
                            className="rounded border border-slate-200 bg-white p-1 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
