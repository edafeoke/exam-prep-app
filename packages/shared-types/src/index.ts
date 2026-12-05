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
