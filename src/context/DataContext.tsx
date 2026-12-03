import React, { createContext, useContext, useState, useCallback } from 'react';
import { Question, Exam, Attempt, Invite } from '../types';
import { api } from '../lib/api';

interface DataContextType {
  questions: Question[];
  exams: Exam[];
  attempts: Attempt[];
  invites: Invite[];
  addQuestion: (q: Omit<Question, 'id'>) => Promise<void>;
  updateQuestion: (q: Question) => Promise<void>;
  deleteQuestion: (id: string) => Promise<void>;
  addExam: (e: Omit<Exam, 'id' | 'link'>) => Promise<void>;
  approveExam: (id: string) => Promise<void>;
  addAttempt: (a: Omit<Attempt, 'id'>) => Promise<void>;
  createInvite: () => Invite;
  refreshData: () => Promise<void>;
}

const DataContext = createContext<DataContextType | null>(null);

const mapQuestion = (q: any): Question => ({
  id: q._id || q.id,
  question: q.question,
  options: q.options,
  correctIndex: q.correctIndex,
  subject: q.subject,
  topic: q.topic,
  severity: q.severity,
  trainerId: q.trainerId,
});

const mapExam = (e: any): Exam => ({
  id: e._id || e.id,
  title: e.title,
  questionIds: (e.questionIds || []).map((q: any) => q._id || q),
  trainerId: e.trainerId,
  createdAt: e.createdAt,
  expiryTime: e.expiryTime,
  status: e.status,
  link: `${window.location.origin}/exam/${e._id || e.id}`,
});

const mapAttempt = (a: any): Attempt => ({
  id: a._id || a.id,
  examId: typeof a.examId === 'object' ? a.examId._id : a.examId,
  studentId: typeof a.studentId === 'object' ? a.studentId._id : a.studentId,
  answers: a.answers,
  score: a.score,
  total: a.total,
  submittedAt: a.submittedAt || a.createdAt,
});

export const DataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [questions, setQuestions] = useState<Question[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const [invites] = useState<Invite[]>([]);

  const refreshData = useCallback(async () => {
    try {
      const [qRes, eRes, aRes] = await Promise.all([
        api.getQuestions(),
        api.getExams(),
        api.getAttempts(),
      ]);
      if (qRes.ok) setQuestions((await qRes.json()).map(mapQuestion));
      if (eRes.ok) setExams((await eRes.json()).map(mapExam));
      if (aRes.ok) setAttempts((await aRes.json()).map(mapAttempt));
    } catch (e) {
      console.error('Failed to refresh data', e);
    }
  }, []);

  const addQuestion = useCallback(async (q: Omit<Question, 'id'>) => {
    const res = await api.createQuestion(q);
    if (res.ok) {
      const data = await res.json();
      setQuestions(prev => [...prev, mapQuestion(data)]);
    }
  }, []);

  const updateQuestion = useCallback(async (q: Question) => {
    const res = await api.updateQuestion(q.id, q);
    if (res.ok) {
      const data = await res.json();
      setQuestions(prev => prev.map(x => x.id === q.id ? mapQuestion(data) : x));
    }
  }, []);

  const deleteQuestion = useCallback(async (id: string) => {
    await api.deleteQuestion(id);
    setQuestions(prev => prev.filter(x => x.id !== id));
  }, []);

  const addExam = useCallback(async (e: Omit<Exam, 'id' | 'link'>) => {
    const res = await api.createExam(e);
    if (res.ok) {
      const data = await res.json();
      setExams(prev => [...prev, mapExam(data)]);
    }
  }, []);

  const approveExam = useCallback(async (id: string) => {
    await api.approveExam(id);
    setExams(prev => prev.map(e => e.id === id ? { ...e, status: 'approved' as const } : e));
  }, []);

  const addAttempt = useCallback(async (a: Omit<Attempt, 'id'>) => {
    const res = await api.submitAttempt({ examId: a.examId, answers: a.answers });
    if (res.ok) {
      const data = await res.json();
      setAttempts(prev => [...prev, mapAttempt(data)]);
    }
  }, []);

  const createInvite = useCallback((): Invite => {
    return { id: '', token: '', createdAt: '', used: false };
  }, []);

  return (
    <DataContext.Provider value={{ questions, exams, attempts, invites, addQuestion, updateQuestion, deleteQuestion, addExam, approveExam, addAttempt, createInvite, refreshData }}>
      {children}
    </DataContext.Provider>
  );
};

export const useData = () => {
  const ctx = useContext(DataContext);
  if (!ctx) throw new Error('useData must be used within DataProvider');
  return ctx;
};
