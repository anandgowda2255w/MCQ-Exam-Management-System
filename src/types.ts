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
  expiryTime: string;
  status: 'pending' | 'approved' | 'expired';
  link: string;
}

export interface Attempt {
  id: string;
  examId: string;
  studentName: string;
  answers: Record<string, number>;
  score: number;
  total: number;
  submittedAt: string;
}

export interface Invite {
  id: string;
  token: string;
  createdAt: string;
  used: boolean;
}
