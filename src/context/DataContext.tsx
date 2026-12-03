import React, { createContext, useContext, useState, useCallback, useEffect, useRef } from 'react';
import { Question, Exam, Attempt, Invite } from '../types';
import { api, ApiAttempt, ApiExam, ApiInvite, ApiQuestion, ExamInput, QuestionInput } from '../lib/api';
import { useAuth } from './AuthContext';

// Everything except refreshData throws an ApiError when it fails
interface DataContextType {
  questions: Question[];
  exams: Exam[];
  attempts: Attempt[];
  invites: Invite[];
  addQuestion: (q: QuestionInput) => Promise<void>;
  updateQuestion: (id: string, q: QuestionInput) => Promise<void>;
  deleteQuestion: (id: string) => Promise<void>;
  addExam: (e: ExamInput) => Promise<void>;
  approveExam: (id: string) => Promise<void>;
  createInvite: () => Promise<Invite>;
  refreshData: () => Promise<void>;
}

const DataContext = createContext<DataContextType | null>(null);

const mapQuestion = ({ _id, ...q }: ApiQuestion): Question => ({ ...q, id: _id });

const mapExam = ({ _id, ...e }: ApiExam): Exam => ({
  ...e,
  id: _id,
  link: `${window.location.origin}/exam/${_id}`,
});

const mapAttempt = ({ _id, studentId: student, createdAt, ...a }: ApiAttempt): Attempt => ({
  ...a,
  id: _id,
  // The student is null once their account has been deleted
  studentName: student && typeof student === 'object' ? student.name : 'Unknown',
  submittedAt: createdAt,
});

const mapInvite = ({ _id, ...i }: ApiInvite): Invite => ({ ...i, id: _id });

export const DataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const userId = user?.id;
  const role = user?.role;
  const currentUserId = useRef(userId);

  const [questions, setQuestions] = useState<Question[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [invites, setInvites] = useState<Invite[]>([]);

  // Never show one user's data to the next one
  useEffect(() => {
    currentUserId.current = userId;
    setQuestions([]);
    setExams([]);
    setAttempts([]);
    setInvites([]);
  }, [userId]);

  const refreshData = useCallback(async () => {
    if (!userId) return;
    try {
      const [q, e, a, i] = await Promise.all([
        role === 'student' ? [] : api.getQuestions(),
        api.getExams(),
        api.getAttempts(),
        role === 'admin' ? api.getInvites() : [],
      ]);
      if (currentUserId.current !== userId) return;
      setQuestions(q.map(mapQuestion));
      setExams(e.map(mapExam));
      setAttempts(a.map(mapAttempt));
      setInvites(i.map(mapInvite));
    } catch (e) {
      console.error('Failed to refresh data', e);
    }
  }, [userId, role]);

  const addQuestion = useCallback(async (q: QuestionInput) => {
    const created = mapQuestion(await api.createQuestion(q));
    setQuestions(prev => [...prev, created]);
  }, []);

  const updateQuestion = useCallback(async (id: string, q: QuestionInput) => {
    const updated = mapQuestion(await api.updateQuestion(id, q));
    setQuestions(prev => prev.map(x => (x.id === id ? updated : x)));
  }, []);

  const deleteQuestion = useCallback(async (id: string) => {
    await api.deleteQuestion(id);
    setQuestions(prev => prev.filter(x => x.id !== id));
  }, []);

  const addExam = useCallback(async (e: ExamInput) => {
    const created = mapExam(await api.createExam(e));
    setExams(prev => [...prev, created]);
  }, []);

  const approveExam = useCallback(async (id: string) => {
    await api.approveExam(id);
    setExams(prev => prev.map(e => (e.id === id ? { ...e, status: 'approved' as const } : e)));
  }, []);

  const createInvite = useCallback(async () => {
    const invite = mapInvite(await api.createInvite());
    setInvites(prev => [...prev, invite]);
    return invite;
  }, []);

  return (
    <DataContext.Provider value={{ questions, exams, attempts, invites, addQuestion, updateQuestion, deleteQuestion, addExam, approveExam, createInvite, refreshData }}>
      {children}
    </DataContext.Provider>
  );
};

export const useData = () => {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used within DataProvider');
  return ctx;
};
