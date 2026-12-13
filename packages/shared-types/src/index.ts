export const examSlugs = [
  'common-entrance',
  'junior-waec',
  'senior-waec',
  'jamb',
] as const;

export type ExamSlug = (typeof examSlugs)[number];
export const userRoles = ['STUDENT', 'ADMIN'] as const;
export type UserRole = (typeof userRoles)[number];

export const examNames: Record<ExamSlug, string> = {
  'common-entrance': 'Common Entrance',
  'junior-waec': 'Junior WAEC',
  'senior-waec': 'Senior WAEC',
  jamb: 'JAMB',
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
  /** The session passed two-factor authentication. */
  twoFactor?: boolean;
}

export interface DevSession {
  accessToken: string;
  user: SessionUser;
}

/** Whether a student has Premium, as the app sees it. */
/**
 * What Premium unlocks. The API sends these with the status so the app and
 * website check features, not plan names.
 */
export const premiumFeatures = [
  'unlimited-practice',
  'mock-exams',
  'progress-insights',
  'start-challenges',
  'streak-freeze',
] as const;
export type PremiumFeature = (typeof premiumFeatures)[number];

export interface PremiumStatus {
  premium: boolean;
  /** Features this account can use now; empty on the free plan. */
  features?: PremiumFeature[];
  /** How the current Premium period came about, when active. */
  source?: 'payment' | 'grant' | 'trial' | null;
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

/** The weekly quiz running now for an exam, or the next one scheduled. */
export interface WeeklyQuizSummary {
  id: string;
  exam: ExamSlug;
  startAt: string;
  endAt: string;
  live: boolean;
  questionCount: number;
  durationMinutes: number;
}

export interface WeeklyQuizQuestion {
  prompt: string;
  options: string[];
}

export interface WeeklyQuizSolution extends WeeklyQuizQuestion {
  answerIndex: number;
  steps: string[];
}

/** A student's own weekly quiz attempt. Answers stay hidden until it ends. */
export type WeeklyQuizAttemptView =
  | {
      quizId: string;
      status: 'in-progress';
      deadline: string;
      answers: (number | null)[];
      questions: WeeklyQuizQuestion[];
    }
  | {
      quizId: string;
      status: 'submitted' | 'expired';
      deadline: string;
      submittedAt: string;
      answers: (number | null)[];
      questions: WeeklyQuizSolution[];
      correctCount: number;
      /** Place among students who have finished; equal scores share it. */
      rank: number;
      players: number;
      /** Whether the quiz is still open, so the rank can still change. */
      quizLive: boolean;
    };

/** A closed weekly quiz the student took, for their list of past results. */
export interface WeeklyQuizPastResult {
  quizId: string;
  endAt: string;
  questionCount: number;
  correctCount: number;
  rank: number;
  players: number;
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

/** A signed-in browser or phone: a short access token and a refresh token. */
export interface AuthSession {
  accessToken: string;
  /** Seconds until the access token expires. */
  accessTokenExpiresIn: number;
  /** Swap for a new session with `POST auth/refresh`; works once. */
  refreshToken: string;
  refreshTokenExpiresAt: string;
  user: SessionUser;
}

/** The signed-in person's own account details. */
export interface AccountProfile {
  id: string;
  role: UserRole;
  name: string;
  email: string | null;
  emailVerified: boolean;
  exam: ExamSlug | null;
  createdAt: string;
  /** Has a password (accounts made with Google may not). */
  hasPassword?: boolean;
  /** Outside sign-ins linked to the account. */
  signInMethods?: SignInProvider[];
  /** Administrators only. */
  isOwner?: boolean;
  twoFactorEnabled?: boolean;
  /** This session passed two-factor authentication. */
  twoFactorPassed?: boolean;
}

export const signInProviders = ['google'] as const;
export type SignInProvider = (typeof signInProviders)[number];

/**
 * What `auth/sign-in` and `auth/google` answer: a session, or a request for
 * the two-factor code (admins), or, for a Google account we don't know yet,
 * a ticket to finish creating the account with.
 */
export type SignInResult =
  | ({ kind: 'session' } & AuthSession)
  | { kind: 'two-factor'; challenge: string }
  | { kind: 'new-account'; ticket: string; email: string; name: string };

/** Which sign-in methods the website should offer. */
export interface SignInProviders {
  /** `redirectUri` must be listed in the Google Cloud OAuth client. */
  google: { clientId: string; redirectUri: string } | null;
}

export interface TwoFactorSetup {
  /** Base32, for typing into the authenticator app by hand. */
  secret: string;
  /** otpauth:// address, shown as a QR code. */
  uri: string;
}

export interface TwoFactorEnabled {
  backupCodes: string[];
  session: AuthSession;
}

export interface AdminMember {
  id: string;
  name: string;
  email: string | null;
  isOwner: boolean;
  twoFactorEnabled: boolean;
  createdAt: string;
}

export interface AdminInviteSummary {
  id: string;
  email: string;
  invitedBy: string;
  expiresAt: string;
  createdAt: string;
}

export interface AdminTeam {
  admins: AdminMember[];
  invites: AdminInviteSummary[];
}

export interface AdminInviteCreated {
  invite: AdminInviteSummary;
  /** The link, for copying while email isn't set up. */
  link: string;
  emailed: boolean;
}

export interface AdminInviteDetails {
  email: string;
  invitedBy: string;
  expiresAt: string;
}

/** The mobile app's sign-in client. Only these addresses receive codes. */
export const appSignInClient = {
  clientId: 'exam-noble-mobile',
  redirectUris: ['examnoble://auth', 'exam-prep://auth'],
} as const;

export interface AdminPlan extends PremiumPlanSummary {
  active: boolean;
  sortOrder: number;
}

export type AdminPlanField =
  | 'name'
  | 'description'
  | 'days'
  | 'amountMinor'
  | 'active'
  | 'sortOrder';

/** One logged change to a plan, newest first in the history. */
export interface AdminPlanChange {
  id: string;
  planId: string;
  planName: string;
  kind: 'created' | 'changed';
  changes: {
    field: AdminPlanField;
    from: string | number | boolean | null;
    to: string | number | boolean;
  }[];
  currency: string;
  actor: string | null;
  createdAt: string;
}

export interface AdminPage<T> {
  items: T[];
  total: number;
}

export interface AdminStudentSummary {
  id: string;
  name: string;
  email: string | null;
  exam: ExamSlug | null;
  studentCode: string | null;
  premiumUntil: string | null;
  createdAt: string;
  deleted: boolean;
}

export interface AdminSubscription {
  id: string;
  planName: string;
  status: 'pending' | 'active' | 'expired' | 'cancelled';
  source: 'payment' | 'grant';
  startsAt: string | null;
  expiresAt: string | null;
  note: string | null;
  revokedAt: string | null;
  revokeReason: string | null;
  createdAt: string;
  /** Included in lists that span students. */
  student?: { id: string; name: string; email: string | null };
}

export interface AdminPayment {
  id: string;
  reference: string;
  status: 'pending' | 'succeeded' | 'failed' | 'refunded';
  amountMinor: number;
  currency: string;
  planName: string;
  paidAt: string | null;
  createdAt: string;
  student: { id: string; name: string; email: string | null };
}

export interface AdminAuditEntry {
  id: string;
  action: string;
  actor: string | null;
  metadata: Record<string, unknown> | null;
  createdAt: string;
}

export interface AdminStudentDetail {
  student: AdminStudentSummary;
  subscriptions: AdminSubscription[];
  payments: AdminPayment[];
  audit: AdminAuditEntry[];
}

// ── Admin: workspace ─────────────────────────────────────────────

export interface AdminReport {
  /** Days covered by the daily series, ending today (UTC). */
  days: number;
  totals: {
    students: number;
    newStudents: number;
    premiumNow: number;
    payingNow: number;
    grantedNow: number;
    onTrial: number;
  };
  signupsByDay: { day: string; count: number }[];
  studentsByExam: { exam: ExamSlug | null; count: number }[];
  /** Successful payments by month, refunds left out. */
  revenueByMonth: {
    month: string;
    currency: string;
    amountMinor: number;
    payments: number;
  }[];
  challenges: { created: number; finished: number; players: number };
  /**
   * Practice sets and mocks finished on phones by signed-in students, from
   * app builds that send them. Guests' results stay on their phones.
   */
  study: {
    practiceSets: number;
    mocks: number;
    students: number;
    /** Average mock score as a percentage, or null with no mocks. */
    mockAverage: number | null;
  };
}

export interface AdminSettingCheck {
  key: string;
  label: string;
  state: 'ok' | 'warning' | 'missing';
  detail: string;
}

export interface AdminSettings {
  checks: AdminSettingCheck[];
  environment: string;
}

// ── Admin: question bank ─────────────────────────────────────────

export interface AdminSubject {
  id: string;
  exam: ExamSlug;
  slug: string;
  name: string;
  topics: number;
  questions: number;
  published: number;
}

export interface AdminTopic {
  id: string;
  slug: string;
  name: string;
  questions: number;
  published: number;
  /** Students with practice recorded for this topic on the server. */
  students: number;
}

export interface AdminMockRelease {
  version: number;
  publishedAt: string;
  practice: number;
  mock: number;
}

export interface AdminMockExams {
  /** The Senior WAEC mock edited in the question bank. */
  bank: {
    mockQuestions: number;
    reviewed: number;
    practiceQuestions: number;
    limit: number;
    questions: {
      id: string;
      prompt: string;
      topic: string;
      reviewed: boolean;
    }[];
  };
  releases: AdminMockRelease[];
}

export interface AdminImportResult {
  imported: number;
  total: number;
}

// ── Admin: competition ───────────────────────────────────────────

export interface AdminChallenge {
  id: string;
  code: string | null;
  exam: ExamSlug;
  state: FriendChallengeState;
  questions: number;
  createdAt: string;
  expiresAt: string | null;
  creator: { id: string; name: string };
  players: { id: string; name: string; score: number; finished: boolean }[];
}

export interface AdminWeeklyQuiz {
  id: string;
  exam: ExamSlug;
  startAt: string;
  endAt: string;
  state: 'upcoming' | 'live' | 'ended';
  durationMinutes: number;
  questionCount: number;
  attempts: number;
  submitted: number;
  /** Best score so far, out of questionCount. */
  topScore: number | null;
}

export const leaderboardPeriods = ['week', 'all'] as const;
export type LeaderboardPeriod = (typeof leaderboardPeriods)[number];

/** One row of the public leaderboard students see in the app. */
export interface LeaderboardEntry {
  rank: number;
  name: string;
  points: number;
}

export interface Leaderboard {
  exam: ExamSlug;
  period: LeaderboardPeriod;
  /** Every student with points, including those who left the public list. */
  players: number;
  entries: LeaderboardEntry[];
}

/** Your own place and leaderboard settings. */
export interface LeaderboardMe {
  optedIn: boolean;
  /** The name you chose, or null for the automatic one. */
  publicName: string | null;
  /** What others see: your chosen name or the automatic one. */
  shownName: string;
  rank: number | null;
  players: number;
  points: number;
}

export interface AdminLeaderboardRow {
  rank: number;
  student: {
    id: string;
    name: string;
    email: string | null;
    /** The name shown on the public leaderboard. */
    publicName: string;
  };
  points: number;
  challenges: number;
  quizzes: number;
  /** Friend challenges and weekly quizzes together. */
  played: number;
  optedIn: boolean;
}

// ── Notifications ────────────────────────────────────────────────

export type AnnouncementAudience =
  | { kind: 'all' }
  | { kind: 'exam'; exam: ExamSlug }
  | { kind: 'student'; studentId: string };

export interface AdminAnnouncement {
  id: string;
  title: string;
  body: string;
  audience: string;
  recipients: number;
  read: number;
  sentAt: string;
  sentBy: string | null;
}

export interface StudentMessage {
  id: string;
  title: string;
  body: string;
  sentAt: string;
  read: boolean;
}
