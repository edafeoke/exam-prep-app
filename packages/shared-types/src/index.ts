export const examSlugs = [
  'common-entrance',
  'junior-waec',
  'senior-waec',
] as const;

export type ExamSlug = (typeof examSlugs)[number];
export const userRoles = ['STUDENT', 'ADMIN'] as const;
export type UserRole = (typeof userRoles)[number];

export const examNames: Record<ExamSlug, string> = {
  'common-entrance': 'Common Entrance',
  'junior-waec': 'Junior WAEC',
  'senior-waec': 'Senior WAEC',
};

export interface ExamCategory {
  slug: ExamSlug;
  name: string;
  /** Published exam start in YYYY-MM-DD. Older catalogs may omit the field. */
  confirmedStartDate?: string | null;
}

export interface HealthStatus {
  status: 'ok' | 'unavailable';
  postgres: 'ok' | 'unavailable';
  redis: 'ok' | 'unavailable';
  storage: 'ok' | 'unavailable';
}

export interface SessionUser {
  id: string;
  role: UserRole;
}

export interface DevSession {
  accessToken: string;
  user: SessionUser;
}

/** Whether a student has Premium, as the app sees it. */
export interface PremiumStatus {
  premium: boolean;
  /** Plan name of the period that ends last, when Premium is active. */
  plan: string | null;
  /** ISO time Premium ends, when active. */
  expiresAt: string | null;
  /** Code a parent enters on the payment website to pay for this student. */
  studentCode: string;
}

export interface PremiumPlanSummary {
  id: string;
  name: string;
  description: string;
  days: number;
  amountMinor: number;
  currency: string;
}

/** Who a student code belongs to, shown before a parent pays. */
export interface StudentLookup {
  studentCode: string;
  displayName: string;
  premiumUntil: string | null;
}

export interface CheckoutSession {
  reference: string;
  authorizationUrl: string;
}

export interface PaymentStatusView {
  reference: string;
  status: 'pending' | 'succeeded' | 'failed';
  planName: string;
  displayName: string;
  premiumUntil: string | null;
}

export interface ApiSuccess<T> {
  data: T;
}

export interface ApiFailure {
  error: {
    code: string;
    message: string;
    requestId: string;
    details?: string[];
  };
}

export interface AdminOverview {
  exams: number;
  questions: number;
  students: number;
}

export interface SyncAcknowledgement {
  accepted: string[];
}

export interface DevelopmentPhoneChallenge {
  challengeId: string;
  phone: string;
  testCode: string;
}

export type FriendChallengeState =
  'waiting' | 'playing' | 'finished' | 'expired';

export interface FriendChallengePlayer {
  /** Masked nickname, such as "Ada O." */
  name: string;
  /** Correct answers, once this player has finished. */
  score: number | null;
  /** Whether this player has played, even while their score is hidden. */
  finished: boolean;
  you: boolean;
  creator: boolean;
}

/** A friend challenge as one of its players sees it. */
export interface FriendChallengeView {
  id: string;
  code: string;
  exam: ExamSlug;
  /** Bundled question pack both players answer from. */
  questionSet: string;
  questionIndices: number[];
  state: FriendChallengeState;
  expiresAt: string;
  players: FriendChallengePlayer[];
}

/** The exam fixed on a student's account; null until first chosen. */
export interface AccountExam {
  exam: ExamSlug | null;
}
