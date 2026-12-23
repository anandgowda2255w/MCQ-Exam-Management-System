import { User, UserRole, Question } from '../types';

const API_BASE = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const SESSION_KEY = 'session';

export interface Session {
  token: string;
  user: User;
}

export class ApiError extends Error {
  constructor(message: string, public status: number) {
    super(message);
  }
}

export const loadSession = (): Session | null => {
  try {
    const session = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
    return session?.token && session?.user ? session : null;
  } catch {
    return null;
  }
};

export const saveSession = (session: Session | null) => {
  if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  else localStorage.removeItem(SESSION_KEY);
};

let onSessionExpired: () => void = () => {};
export const setSessionExpiredHandler = (handler: () => void) => {
  onSessionExpired = handler;
};

// Records as the server sends them
export interface ApiUser { _id: string; name: string; email: string; role: UserRole; approved: boolean }
export interface ApiQuestion extends Omit<Question, 'id'> { _id: string }
export interface ApiExam { adaptive?:boolean;
  _id: string;
  title: string;
  questionIds: string[];
  trainerId: string;
  createdAt: string;
  startTime?: string;
  expiryTime: string;
  durationMinutes?: number;
  practice?: boolean;
  status: 'pending' | 'approved' | 'expired';
}
export interface ApiAttempt {
  _id: string;
  examId: string;
  studentId: string | { _id: string; name: string } | null;
  // Left out, and sealed set, until the exam closes
  answers?: Record<string, number>;
  score?: number;
  total?: number;
  sealed?: boolean;
  createdAt: string;
}
export interface ApiInvite { _id: string; token: string; createdAt: string; used: boolean }

// correctIndex is missing until the student has submitted and the exam has closed
export interface ApiExamDetail extends Omit<ApiExam, 'questionIds'> {
  questionIds: { _id: string; question: string; options: string[]; correctIndex?: number }[];
  attempt: ApiAttempt | null;
  questionCount?: number;
  notStarted?: boolean;
  endsAt?: string;
  savedAnswers?: Record<string, number>;
  resultsAt?: string;
  serverTime: string;
}

export type QuestionInput = Omit<Question, 'id' | 'trainerId'>;
export interface ExamInput { adaptive?:boolean; practice?: boolean; startTime?: string; durationMinutes?: number; title: string; questionIds: string[]; expiryTime: string }
export interface RegisterInput { name: string; email: string; password: string; role: UserRole; inviteToken?: string }

export async function request<T>(method: string, path: string, body?: unknown, timeoutMs?: number): Promise<T> {
  const token = loadSession()?.token;

  let res: Response;
  try {
    res = await fetch(API_BASE + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: timeoutMs ? AbortSignal.timeout(timeoutMs) : undefined,
    });
  } catch {
    throw new ApiError('Server unavailable', 0);
  }

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && token && loadSession()?.token === token) onSessionExpired();
    throw new ApiError(data?.error || 'Something went wrong', res.status);
  }
  return data as T;
}

export const api = {
  // Auth
  login: (email: string, password: string) => request<Session>('POST', '/auth/login', { email, password }),
  register: (data: RegisterInput) => request<{ approved: boolean }>('POST', '/auth/register', data),

  // Users
  getUsers: () => request<ApiUser[]>('GET', '/users'),
  approveUser: (id: string) => request<unknown>('PATCH', `/users/${id}/approve`),
  deleteUser: (id: string) => request<unknown>('DELETE', `/users/${id}`),

  // Questions
  getQuestions: () => request<ApiQuestion[]>('GET', '/questions'),
  createQuestion: (data: QuestionInput) => request<ApiQuestion>('POST', '/questions', data),
  updateQuestion: (id: string, data: QuestionInput) => request<ApiQuestion>('PUT', `/questions/${id}`, data),
  deleteQuestion: (id: string) => request<unknown>('DELETE', `/questions/${id}`),

  // Exams
  getExams: () => request<ApiExam[]>('GET', '/exams'),
  getExam: (id: string) => request<ApiExamDetail>('GET', `/exams/${id}`),
  startExam: (id: string) => request<ApiExamDetail>('POST', `/exams/${id}/start`),
  createExam: (data: ExamInput) => request<ApiExam>('POST', '/exams', data),
  approveExam: (id: string) => request<unknown>('PATCH', `/exams/${id}/approve`),

  // Attempts
  getAttempts: () => request<ApiAttempt[]>('GET', '/attempts'),
  // Both send only the answers the server hasn't confirmed yet
  saveAnswers: (examId: string, answers: Record<string, number>) =>
    request<{ answers: Record<string, number> }>('PUT', `/attempts/${examId}/answers`, { answers }, 10_000),
  submitAttempt: (examId: string, answers: Record<string, number>) =>
    request<ApiAttempt>('POST', '/attempts', { examId, answers }, 20_000),

  // Invites
  getInvites: () => request<ApiInvite[]>('GET', '/invites'),
  createInvite: () => request<ApiInvite>('POST', '/invites'),
};
