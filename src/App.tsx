import { useEffect, useState } from 'react';
import {
  AssessmentSession,
  CrowdingTrialResult,
  FlankerTrialResult,
  NavSection,
  ParticipantInfo,
  SavedPatientRecord,
  VpsTrialResult,
} from './types';
import { Header } from './components/Header';
import { PatientIntake } from './components/PatientIntake';
import { VisualCrowdingTest } from './components/VisualCrowdingTest';
import { FlankerTest } from './components/FlankerTest';
import { VpsAssessment } from './components/VpsAssessment';
import { OverallResults } from './components/OverallResults';
import { PrintPreviewModal } from './components/PrintPreviewModal';

const STORAGE_KEY = 'optoassess_session_v1';
const RECORDS_STORAGE_KEY = 'optoassess_records_v1';

function createInitialSession(): AssessmentSession {
  const today = new Date().toISOString().slice(0, 10);
  return {
    participant: {
      patientName: '',
      age: '',
      refractiveError: '',
      testDate: today,
    },
    crowdingResults: [],
    flankerResults: [],
    vpsResults: [],
    lastUpdated: new Date().toISOString(),
  };
}

function loadSession(): AssessmentSession {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialSession();
    const parsed = JSON.parse(raw) as Partial<AssessmentSession> & {
      participant?: Partial<ParticipantInfo> & { participantId?: string };
    };
    const base = createInitialSession();
    const rawName = parsed.participant?.patientName ?? '';
    return {
      participant: {
        ...base.participant,
        age: parsed.participant?.age ?? '',
        refractiveError: parsed.participant?.refractiveError ?? '',
        testDate: parsed.participant?.testDate ?? base.participant.testDate,
        notes: parsed.participant?.notes,
        patientName: rawName,
      },
      crowdingResults: Array.isArray(parsed.crowdingResults) ? parsed.crowdingResults : [],
      flankerResults: Array.isArray(parsed.flankerResults) ? parsed.flankerResults : [],
      vpsResults: Array.isArray(parsed.vpsResults) ? parsed.vpsResults : [],
      lastUpdated: parsed.lastUpdated ?? base.lastUpdated,
    };
  } catch {
    return createInitialSession();
  }
}

function loadSavedRecords(): SavedPatientRecord[] {
  try {
    const raw = window.localStorage.getItem(RECORDS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [session, setSession] = useState<AssessmentSession>(() => loadSession());
  const [savedRecords, setSavedRecords] = useState<SavedPatientRecord[]>(() => loadSavedRecords());
  const [activeRecordId, setActiveRecordId] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<NavSection>('patient');
  const [showPrintPreview, setShowPrintPreview] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [session]);

  useEffect(() => {
    try {
      window.localStorage.setItem(RECORDS_STORAGE_KEY, JSON.stringify(savedRecords));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, [savedRecords]);

  useEffect(() => {
    if (!activeRecordId) return;
    setSavedRecords((prev) => {
      const target = prev.find((rec) => rec.id === activeRecordId);
      if (!target || target.session.lastUpdated === session.lastUpdated) return prev;
      return prev.map((rec) =>
        rec.id === activeRecordId
          ? { ...rec, savedAt: session.lastUpdated, session }
          : rec
      );
    });
  }, [session, activeRecordId]);

  const handleUpdateParticipant = (participant: ParticipantInfo) => {
    setSession((prev) => ({
      ...prev,
      participant,
      lastUpdated: new Date().toISOString(),
    }));
  };

  const handleSaveCrowding = (crowdingResults: CrowdingTrialResult[]) => {
    setSession((prev) => ({
      ...prev,
      crowdingResults,
      lastUpdated: new Date().toISOString(),
    }));
  };

  const handleSaveFlanker = (flankerResults: FlankerTrialResult[]) => {
    setSession((prev) => ({
      ...prev,
      flankerResults,
      lastUpdated: new Date().toISOString(),
    }));
  };

  const handleSaveVps = (vpsResults: VpsTrialResult[]) => {
    setSession((prev) => ({
      ...prev,
      vpsResults,
      lastUpdated: new Date().toISOString(),
    }));
  };

  const handleSaveRecord = () => {
    const trimmedName = session.participant.patientName.trim();
    if (!trimmedName) return;

    const now = new Date().toISOString();
    const snapshot: AssessmentSession = {
      ...session,
      participant: { ...session.participant, patientName: trimmedName },
      lastUpdated: now,
    };
    setSession(snapshot);

    if (activeRecordId) {
      setSavedRecords((prev) =>
        prev.map((rec) =>
          rec.id === activeRecordId ? { ...rec, savedAt: now, session: snapshot } : rec
        )
      );
    } else {
      const newId = `pat-${Date.now()}`;
      const newRecord: SavedPatientRecord = {
        id: newId,
        savedAt: now,
        session: snapshot,
      };
      setSavedRecords((prev) => [newRecord, ...prev]);
      setActiveRecordId(newId);
    }
  };

  const handleLoadRecord = (record: SavedPatientRecord) => {
    setSession(record.session);
    setActiveRecordId(record.id);
    setActiveSection('results');
  };

  const handleDeleteRecord = (id: string) => {
    setSavedRecords((prev) => prev.filter((rec) => rec.id !== id));
    if (activeRecordId === id) {
      setActiveRecordId(null);
    }
  };

  const handleStartNewPatient = () => {
    const fresh = createInitialSession();
    setSession(fresh);
    setActiveRecordId(null);
  };

  const handleResetSession = () => {
    const fresh = createInitialSession();
    setSession(fresh);
    setActiveRecordId(null);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <Header
        activeSection={activeSection}
        onNavigate={setActiveSection}
        onOpenPrintPreview={() => setShowPrintPreview(true)}
      />

      <main className="flex-1 pb-12">
        {activeSection === 'patient' && (
          <PatientIntake
            session={session}
            savedRecords={savedRecords}
            activeRecordId={activeRecordId}
            onUpdateParticipant={handleUpdateParticipant}
            onSaveRecord={handleSaveRecord}
            onStartNewPatient={handleStartNewPatient}
            onLoadRecord={handleLoadRecord}
            onDeleteRecord={handleDeleteRecord}
            onNavigate={setActiveSection}
            onResetSession={handleResetSession}
          />
        )}

        {activeSection === 'crowding' && (
          <VisualCrowdingTest
            session={session}
            onSaveResults={handleSaveCrowding}
            onGoToNextTest={() => setActiveSection('flanker')}
          />
        )}

        {activeSection === 'flanker' && (
          <FlankerTest
            session={session}
            onSaveResults={handleSaveFlanker}
            onGoToNextTest={() => setActiveSection('vps')}
          />
        )}

        {activeSection === 'vps' && (
          <VpsAssessment
            session={session}
            onSaveResults={handleSaveVps}
            onGoToResults={() => setActiveSection('results')}
          />
        )}

        {activeSection === 'results' && (
          <OverallResults
            session={session}
            savedRecords={savedRecords}
            activeRecordId={activeRecordId}
            onSaveRecord={handleSaveRecord}
            onLoadRecord={handleLoadRecord}
            onDeleteRecord={handleDeleteRecord}
            onNavigate={setActiveSection}
            onOpenPrintPreview={() => setShowPrintPreview(true)}
          />
        )}
      </main>

      <footer className="no-print border-t border-slate-200 bg-white py-4">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 text-xs text-slate-500 sm:px-6">
          <span>OptoAssess Clinical Visual Assessment Prototype</span>
          <span>Target Population: Myopic Young Adults · Responses recorded locally for PDF & CSV export</span>
        </div>
      </footer>

      {showPrintPreview && (
        <PrintPreviewModal session={session} onClose={() => setShowPrintPreview(false)} />
      )}
    </div>
  );
}
