import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import ExamPage from '../pages/ExamPage';

const question = { _id: 'q1', question: '2 + 2?', options: ['3', '4'] };
let submissions: { examId: string; answers: Record<string, number> }[];
let failSubmit: boolean;

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

beforeEach(() => {
  vi.useFakeTimers();
  submissions = [];
  failSubmit = false;
  localStorage.clear();
  localStorage.setItem('session', JSON.stringify({
    token: 't',
    user: { id: 's1', name: 'Student', email: 's@example.com', role: 'student' },
  }));

  const expiryTime = new Date(Date.now() + 10_000).toISOString();
  vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
    if (init.method === 'POST') {
      if (failSubmit) throw new TypeError('offline');
      submissions.push(JSON.parse(init.body as string));
      return json({}, 201);
    }
    const done = submissions.length > 0;
    return json({
      _id: 'e1',
      title: 'Maths',
      expiryTime,
      serverTime: new Date().toISOString(),
      questionIds: [done ? { ...question, correctIndex: 1 } : question],
      attempt: done ? { answers: submissions[0].answers, score: 1, total: 1, createdAt: expiryTime } : null,
    });
  });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const advance = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

const open = async () => {
  const view = render(
    <AuthProvider>
      <MemoryRouter initialEntries={['/exam/e1']}>
        <Routes><Route path="/exam/:examId" element={<ExamPage />} /></Routes>
      </MemoryRouter>
    </AuthProvider>,
  );
  await advance(0);
  return view;
};

it('submits the chosen answers, once, when time runs out', async () => {
  await open();
  fireEvent.click(screen.getByLabelText('B. 4'));
  await advance(15_000);

  expect(submissions).toEqual([{ examId: 'e1', answers: { q1: 1 } }]);
  expect(screen.getByText('Result: Maths')).toBeInTheDocument();
});

it('keeps answers after a page refresh', async () => {
  const { unmount } = await open();
  fireEvent.click(screen.getByLabelText('B. 4'));
  unmount();

  await open();
  expect(screen.getByLabelText('B. 4')).toBeChecked();
});

it('says so when submitting fails, and lets the student retry', async () => {
  await open();
  fireEvent.click(screen.getByLabelText('B. 4'));
  failSubmit = true;
  fireEvent.click(screen.getByText('Submit Exam'));
  await advance(0);
  expect(screen.getByRole('alert')).toHaveTextContent('Not submitted');

  failSubmit = false;
  fireEvent.click(screen.getByText('Submit Exam'));
  await advance(0);
  expect(submissions).toHaveLength(1);
});
