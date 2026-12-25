export type Direction = 'RIGHT' | 'LEFT' | 'UP' | 'DOWN';

export type NavSection = 'patient' | 'crowding' | 'flanker' | 'vps' | 'results';

export interface ParticipantInfo {
  patientName: string;
  age: string;
  refractiveError: string;
  testDate: string;
  notes?: string;
}

/* ---------- Test 1: Visual Crowding (VC) ---------- */

export type CrowdingLevel = 1 | 2 | 3 | 4 | 5;

export interface CrowdingLevelConfig {
  level: CrowdingLevel;
  label: string;
  totalLetters: number;
  ringRadiusPx: number;
  fontSizePx: number;
  boldDecoys: number;
  flashMs: number;
  description: string;
}

export interface CrowdingLetterItem {
  char: string;
  angleDeg: number;
  isTarget: boolean;
  isBold: boolean;
  cardinal?: Direction;
}

export interface CrowdingTrialSpec {
  trialNumber: number;
  level: CrowdingLevel;
  isPractice: boolean;
  targetDirection: Direction;
  letters: CrowdingLetterItem[];
  flashMs: number;
  ringRadiusPx: number;
  fontSizePx: number;
}

export interface CrowdingTrialResult {
  id: string;
  trialNumber: number;
  level: CrowdingLevel;
  isPractice: boolean;
  targetDirection: Direction;
  response: Direction;
  isCorrect: boolean;
  responseTimeMs: number;
  flashMs: number;
  totalLetters: number;
  boldDecoys: number;
  timestamp: string;
}

/* ---------- Test 2: Flanker Interference ---------- */

export type FlankerTier = 'mild' | 'moderate' | 'severe';
export type FlankerCongruency = 'congruent' | 'incongruent';
export type FlankerMode = 'all' | FlankerTier;

export interface FlankerTierConfig {
  tier: FlankerTier;
  label: string;
  gridLabel: string;
  rows: number;
  cols: number;
  flashMs: number;
  gapPx: number;
  fontSizePx: number;
  description: string;
  dualConflict: boolean;
}

export interface FlankerCell {
  row: number;
  col: number;
  direction: Direction;
  isCenter: boolean;
}

export interface FlankerTrialSpec {
  trialNumber: number;
  tier: FlankerTier;
  congruency: FlankerCongruency;
  isPractice: boolean;
  targetDirection: Direction;
  flankerDirections: Direction[];
  cells: FlankerCell[];
  rows: number;
  cols: number;
  flashMs: number;
}

export interface FlankerTrialResult {
  id: string;
  trialNumber: number;
  tier: FlankerTier;
  congruency: FlankerCongruency;
  isPractice: boolean;
  targetDirection: Direction;
  distractorSummary: string;
  response: Direction;
  isCorrect: boolean;
  responseTimeMs: number;
  flashMs: number;
  timestamp: string;
}

/* ---------- Test 3: Computerised VPS Assessment (48-Item, 4-Domain) ---------- */

export type VpsDomainId =
  | 'visual_discrimination'
  | 'figure_ground'
  | 'form_constancy'
  | 'visual_spatial';

export type VpsDifficulty = 'easy' | 'moderate' | 'hard';
export type VpsShapeType = 'square' | 'circle' | 'triangle';
export type VpsColorKey = 'red' | 'green' | 'blue';
export type VpsPatternType = 'solid' | 'hatch' | 'crosshatch' | 'dot' | 'stripe';
export type VpsLayoutType =
  | 'horizontal'
  | 'vertical'
  | 'triangle_up'
  | 'triangle_down'
  | 'diagonal_up'
  | 'diagonal_down'
  | 'l_left'
  | 'l_right';

export type VpsDistractorType =
  | 'adjacent_swap'
  | 'color_match_lure'
  | 'full_reversal'
  | 'cyclic_shift'
  | 'timeout';

export type VpsRunMode = 'full_with_practice' | 'full_scored' | VpsDomainId;

export interface VpsDomainMeta {
  id: VpsDomainId;
  index: number;
  code: string;
  name: string;
  shortName: string;
  description: string;
  scoredCount: number;
  practiceCount: number;
}

export interface VpsStyledShape {
  shape: VpsShapeType;
  color: VpsColorKey;
  pattern: VpsPatternType;
  rotationDeg: number;
  scale: number;
}

export interface VpsStimulusCard {
  shapes: [VpsStyledShape, VpsStyledShape, VpsStyledShape];
  orderCode: string; // e.g. "S-C-T"
  layout: VpsLayoutType;
  clutterLevel: 0 | 1 | 2 | 3; // 0 = clean, 1..3 = figure-ground noise density
  clutterSeed: number;
  isOption?: boolean;
  distractorType?: VpsDistractorType;
}

export interface VpsItemSpec {
  itemId: string; // e.g., "VD-E1" or "VD-P1"
  domain: VpsDomainId;
  difficulty: VpsDifficulty;
  isPractice: boolean;
  orderIndex: number;
  target: VpsStimulusCard;
  options: [VpsStimulusCard, VpsStimulusCard, VpsStimulusCard, VpsStimulusCard];
  correctIndex: 0 | 1 | 2 | 3;
  timeLimitMs: number;
  fixationMs: number;
}

export interface VpsTrialResult {
  id: string;
  itemId: string;
  trialNumber: number;
  domain: VpsDomainId;
  difficulty: VpsDifficulty;
  isPractice: boolean;
  targetPattern: string;
  targetLayout: VpsLayoutType;
  correctOptionNumber: number; // 1..4
  selectedOptionNumber: number | null; // 1..4 or null if timeout
  selectedPattern: string;
  distractorError: VpsDistractorType | null;
  isCorrect: boolean;
  responseTimeMs: number;
  timedOut: boolean;
  timestamp: string;
}

export interface AssessmentSession {
  participant: ParticipantInfo;
  crowdingResults: CrowdingTrialResult[];
  flankerResults: FlankerTrialResult[];
  vpsResults: VpsTrialResult[];
  lastUpdated: string;
}

export interface SavedPatientRecord {
  id: string;
  savedAt: string;
  session: AssessmentSession;
}

export interface WrongItemRecord {
  test: 'Visual Crowding' | 'Flanker Interference' | 'Computerised VPS';
  itemRef: string;
  category: string;
  expected: string;
  patientAnswer: string;
  responseTimeMs: number;
  detail: string;
}
