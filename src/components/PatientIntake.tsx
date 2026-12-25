import { useState } from 'react';
import { ArrowRight, CheckCircle2, RotateCcw, Save, UserPlus } from 'lucide-react';
import {
  AssessmentSession,
  NavSection,
  ParticipantInfo,
  SavedPatientRecord,
} from '../types';
import { computeOverallSummary } from '../utils/analytics';
import { PatientRecordsPanel } from './PatientRecordsPanel';

interface PatientIntakeProps {
  session: AssessmentSession;
  savedRecords: SavedPatientRecord[];
  activeRecordId: string | null;
  onUpdateParticipant: (next: ParticipantInfo) => void;
  onSaveRecord: () => void;
  onStartNewPatient: () => void;
  onLoadRecord: (record: SavedPatientRecord) => void;
  onDeleteRecord: (id: string) => void;
  onNavigate: (section: NavSection) => void;
  onResetSession: () => void;
}

export function PatientIntake({
  session,
  savedRecords,
  activeRecordId,
  onUpdateParticipant,
  onSaveRecord,
  onStartNewPatient,
  onLoadRecord,
  onDeleteRecord,
  onNavigate,
  onResetSession,
}: PatientIntakeProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [saveNotice, setSaveNotice] = useState<string | null>(null);
  const summary = computeOverallSummary(session);
  const p = session.participant;

  const updateField = (field: keyof ParticipantInfo, value: string) => {
    onUpdateParticipant({ ...p, [field]: value });
  };

  const handleSaveClick = () => {
    if (!p.patientName.trim()) {
      setSaveNotice('Please enter a Patient Name before saving.');
      return;
    }
    onSaveRecord();
    setSaveNotice(
      activeRecordId ? `Updated record for ${p.patientName.trim()}.` : `Saved record for ${p.patientName.trim()}.`
    );
    window.setTimeout(() => setSaveNotice(null), 3200);
  };

  const modules: {
    id: NavSection;
    index: string;
    title: string;
    subtitle: string;
    completedCount: number;
    targetLabel: string;
    accuracy: number;
    avgRt: number;
  }[] = [
    {
      id: 'crowding',
      index: 'Test 01',
      title: 'Visual Crowding Test (VC)',
      subtitle:
        'Identify the bold cardinal target E among bolded confusable distractors around an isolated central plus sign (+) using brief exposure and memory recall across 5 progressive levels.',
      completedCount: summary.vc.total,
      targetLabel: '15 trials (5 levels) + practice',
      accuracy: summary.vc.accuracy,
      avgRt: summary.vc.avgRt,
    },
    {
      id: 'flanker',
      index: 'Test 02',
      title: 'Flanker Interference Test',
      subtitle:
        'Identify the central target arrow direction across congruent and incongruent trials in Mild (1×5), Moderate (3×3), and Severe (5×5 dual-conflict) matrices.',
      completedCount: summary.fl.total,
      targetLabel: '15 trials (3 tiers) + practice',
      accuracy: summary.fl.accuracy,
      avgRt: summary.fl.avgRt,
    },
    {
      id: 'vps',
      index: 'Test 03',
      title: 'Computerised VPS Assessment',
      subtitle:
        '48-item, 4-domain coloured pattern assessment: Visual Discrimination, Figure-Ground Perception, Form Constancy, and Visual Spatial Relations. Match Square–Circle–Triangle ignoring colour.',
      completedCount: summary.vps.total,
      targetLabel: '48 scored items (4 domains) + 12 practice',
      accuracy: summary.vps.accuracy,
      avgRt: summary.vps.avgRt,
    },
  ];

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 animate-clinical-in">
      {/* Header Lead */}
      <div className="max-w-3xl">
        <p className="text-xs font-medium text-slate-500">
          Clinical Vision Prototype · Target Population: Myopic Young Adults
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl [text-wrap:balance]">
          Web-based visual assessment battery for crowding, interference, and perception.
        </h1>
        <p className="mt-3 text-base leading-relaxed text-slate-600">
          Record participant details below, then administer each standardized test separately. Every
          trial measures response time in milliseconds and records exact right or wrong outcomes for
          PDF and CSV clinical reporting.
        </p>
      </div>

      {/* Participant Information Form */}
      <section
        aria-labelledby="participant-heading"
        className="mt-8 rounded-lg border border-slate-200 bg-white p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <h2 id="participant-heading" className="text-base font-semibold text-slate-900">
              Patient Information
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {p.patientName.trim() ? (
                <>
                  Current patient: <strong className="text-slate-800">{p.patientName.trim()}</strong>
                  {activeRecordId ? ' · Linked to saved record' : ' · Unsaved session'}
                </>
              ) : (
                'Enter patient name and details below. Included on all PDF, CSV, and saved records.'
              )}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSaveClick}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-800 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Save className="h-3.5 w-3.5" aria-hidden="true" />
              {activeRecordId ? 'Update Record' : 'Save Record'}
            </button>
            <button
              type="button"
              onClick={() => {
                onStartNewPatient();
                setSaveNotice(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
            >
              <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
              New Patient
            </button>
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Clear Session
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <span className="text-xs font-medium text-rose-700">Clear current trials?</span>
                <button
                  type="button"
                  onClick={() => {
                    onResetSession();
                    setConfirmReset(false);
                  }}
                  className="rounded-md bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 cursor-pointer whitespace-nowrap"
                >
                  Confirm
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="rounded-md border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>

        {saveNotice && (
          <p
            role="status"
            className={`mt-3 text-xs font-medium ${
              saveNotice.startsWith('Please') ? 'text-rose-700' : 'text-emerald-700'
            }`}
          >
            {saveNotice}
          </p>
        )}

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block">
            <span className="text-xs font-semibold text-slate-700">Patient Name</span>
            <input
              type="text"
              value={p.patientName}
              onChange={(e) => updateField('patientName', e.target.value)}
              placeholder="Enter patient full name"
              className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-slate-700">Age (years)</span>
            <input
              type="number"
              min={10}
              max={65}
              value={p.age}
              onChange={(e) => updateField('age', e.target.value)}
              placeholder="e.g., 21"
              className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-slate-700">Refractive Error</span>
            <input
              type="text"
              value={p.refractiveError}
              onChange={(e) => updateField('refractiveError', e.target.value)}
              placeholder="e.g., -2.75 D OU"
              className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </label>

          <label className="block">
            <span className="text-xs font-semibold text-slate-700">Test Date</span>
            <input
              type="date"
              value={p.testDate}
              onChange={(e) => updateField('testDate', e.target.value)}
              className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
            />
          </label>
        </div>
      </section>

      {/* Live Session Progress Ribbon */}
      {summary.totalItems > 0 && (
        <div className="mt-6 grid grid-cols-2 gap-4 rounded-lg border border-slate-200 bg-white p-5 sm:grid-cols-4">
          <div>
            <p className="text-xs font-medium text-slate-500">Total Scored Items</p>
            <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {summary.totalItems}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Right / Wrong</p>
            <p className="mt-1 font-mono text-2xl font-bold tabular-nums">
              <span className="text-emerald-700">{summary.totalCorrect}</span>
              <span className="mx-1.5 text-slate-300">/</span>
              <span className="text-rose-700">{summary.totalIncorrect}</span>
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Combined Accuracy</p>
            <p className="mt-1 font-mono text-2xl font-bold text-blue-700 tabular-nums">
              {summary.overallAccuracy.toFixed(1)}%
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Average Response Time</p>
            <p className="mt-1 font-mono text-2xl font-bold text-slate-900 tabular-nums">
              {summary.overallAvgRt}
              <span className="ml-1 text-xs font-medium text-slate-500">ms</span>
            </p>
          </div>
        </div>
      )}

      {/* Three Separate Test Selection Cards */}
      <section aria-labelledby="tests-heading" className="mt-8">
        <div className="flex items-end justify-between gap-4">
          <h2 id="tests-heading" className="text-lg font-bold text-slate-900">
            Select Assessment Module
          </h2>
          {summary.totalItems > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('results')}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 hover:text-blue-800 cursor-pointer whitespace-nowrap"
            >
              <span>View Overall Results</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-3">
          {modules.map((mod) => {
            const done = mod.completedCount > 0;
            return (
              <div
                key={mod.id}
                className="flex flex-col justify-between rounded-lg border border-slate-200 bg-white p-6 transition-colors hover:border-slate-300"
              >
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span className="font-mono font-medium">{mod.index}</span>
                    {done ? (
                      <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                        {mod.completedCount} recorded
                      </span>
                    ) : (
                      <span>Not started</span>
                    )}
                  </div>

                  <h3 className="mt-3 text-lg font-bold text-slate-900">{mod.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{mod.subtitle}</p>
                </div>

                <div className="mt-6 border-t border-slate-100 pt-4">
                  <div className="flex items-center justify-between text-xs text-slate-500 mb-3">
                    <span>{mod.targetLabel}</span>
                    {done && (
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {mod.accuracy.toFixed(1)}% · {mod.avgRt} ms
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate(mod.id)}
                    className="flex w-full items-center justify-center gap-2 rounded-md bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                  >
                    <span>{done ? 'Open Module' : 'Begin Test'}</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Saved Patient Records Table */}
      <PatientRecordsPanel
        records={savedRecords}
        activeRecordId={activeRecordId}
        onLoadRecord={onLoadRecord}
        onDeleteRecord={onDeleteRecord}
        onSaveCurrent={handleSaveClick}
        canSaveCurrent={Boolean(p.patientName.trim()) || summary.totalItems > 0}
      />

      {/* Clinical Environment Guidance */}
      <div className="mt-8 border-t border-slate-200 pt-5 text-xs text-slate-500 flex flex-wrap gap-x-6 gap-y-2">
        <span>Recommended viewing distance: 50–60 cm on desktop or laptop display.</span>
        <span>Keep room illumination even and glare-free.</span>
        <span>Corrective lenses should match the refractive error entered above.</span>
      </div>
    </div>
  );
}
