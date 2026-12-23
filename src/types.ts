export type UserRole = 'admin' | 'trainer' | 'student';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  approved?: boolean;
}

export interface Question {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  subject: string;
  topic: string;
  severity: 'easy' | 'medium' | 'hard';
  trainerId: string;
}

export interface Exam {
  id: string;
  title: string;
  questionIds: string[];
  trainerId: string;
  createdAt: string;
  startTime?: string;
  expiryTime: string;
  durationMinutes?: number;
  practice?: boolean;
  status: 'pending' | 'approved' | 'expired';
  link: string;
}

export interface Attempt {
  id: string;
  examId: string;
  studentName: string;
  // Left out, and sealed set, until the exam closes
  answers?: Record<string, number>;
  score?: number;
  total?: number;
  sealed?: boolean;
  submittedAt: string;
}

export interface Invite {
  id: string;
  token: string;
  createdAt: string;
  used: boolean;
}
