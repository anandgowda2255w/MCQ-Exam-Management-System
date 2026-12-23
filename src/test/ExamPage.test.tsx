import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { AuthProvider } from '../context/AuthContext';
import ExamPage from '../pages/ExamPage';

const question = { _id: 'q1', question: '2 + 2?', options: ['3', '4'] };
let onServer: Record<string, number>;
let offline: boolean;
let submissions: { examId: string; answers: Record<string, number> }[];
let failSubmit: boolean;
let started: boolean;
let sealed: boolean;

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

beforeEach(() => {
  vi.useFakeTimers();
  submissions = [];
  onServer = {};
  offline = false;
  failSubmit = false;
  started = true;
  sealed = false;
  localStorage.clear();
  localStorage.setItem('session', JSON.stringify({
    token: 't',
    user: { id: 's1', name: 'Student', email: 's@example.com', role: 'student' },
  }));

  const expiryTime = new Date(Date.now() + 10_000).toISOString();
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    if (offline) throw new TypeError('offline');
    if (init.method === 'PUT') {
      if (submissions.length) return json({ error: 'Already submitted' }, 409);
      Object.assign(onServer, JSON.parse(init.body as string).answers);
      return json({ answers: onServer });
    }
    if (url.endsWith('/start')) {
      started = true;
    } else if (init.method === 'POST') {
      if (failSubmit) throw new TypeError('offline');
      const { examId, answers } = JSON.parse(init.body as string);
      if (submissions.length) return json({ error: 'Already attempted' }, 409);
      submissions.push({ examId, answers: { ...onServer, ...answers } });
      return json({}, 201);
    }
    const done = submissions.length > 0;
    const paper = { _id: 'e1', title: 'Maths', expiryTime, serverTime: new Date().toISOString() };
    if (done && sealed) {
      return json({ ...paper, questionIds: [], attempt: { sealed: true }, resultsAt: expiryTime });
    }
    if (!started) return json({ ...paper, questionIds: [], questionCount: 1, attempt: null, notStarted: true });
    return json({
      _id: 'e1',
      title: 'Maths',
      expiryTime,
      serverTime: new Date().toISOString(),
      savedAnswers: { ...onServer },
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

it('shows no questions until the student starts', async () => {
  started = false;
  await open();
  expect(screen.queryByText(/2 \+ 2/)).toBeNull();
  fireEvent.click(screen.getByText('Start Exam'));
  await advance(0);
  expect(screen.getByText(/2 \+ 2/)).toBeInTheDocument();
});

it('hides the score until results open', async () => {
  sealed = true;
  await open();
  fireEvent.click(screen.getByText('Submit Exam'));
  await advance(0);
  expect(screen.getByText('Submitted: Maths')).toBeInTheDocument();
  expect(screen.queryByText('Correct')).toBeNull();
});

const otherTabSaved = (answers: Record<string, number>) => {
  const value = JSON.stringify(answers);
  localStorage.setItem('answers:s1:e1', value);
  act(() => { window.dispatchEvent(new StorageEvent('storage', { key: 'answers:s1:e1', newValue: value })); });
};

it('a tab opened first shows and submits what another tab chose', async () => {
  await open();
  fireEvent.click(screen.getByLabelText('A. 3'));
  await advance(0);
  otherTabSaved({ q1: 1 });
  expect(screen.getByLabelText('B. 4')).toBeChecked();
  await advance(15_000);
  expect(submissions).toEqual([{ examId: 'e1', answers: { q1: 1 } }]);
});

it('a stale tab without the change event still leaves the saved answers in place', async () => {
  await open();
  onServer = { q1: 1 }; // chosen on another device
  await advance(15_000);
  expect(submissions).toEqual([{ examId: 'e1', answers: { q1: 1 } }]);
});

it('keeps an answer chosen offline and saves it when the network is back', async () => {
  await open();
  offline = true;
  fireEvent.click(screen.getByLabelText('B. 4'));
  await advance(0);
  expect(screen.getByText(/saving/)).toBeInTheDocument();
  offline = false;
  await advance(5000);
  expect(onServer).toEqual({ q1: 1 });
  expect(localStorage.getItem('answers:s1:e1')).toBeNull();
});

it('keeps trying when the network fails as time runs out', async () => {
  await open();
  offline = true;
  fireEvent.click(screen.getByLabelText('B. 4'));
  await advance(12_000);
  expect(submissions).toEqual([]);
  expect(localStorage.getItem('answers:s1:e1')).toBe('{"q1":1}');
  offline = false;
  await advance(6000);
  expect(submissions).toEqual([{ examId: 'e1', answers: { q1: 1 } }]);
});

it('shows the result when the exam was handed in elsewhere', async () => {
  await open();
  submissions.push({ examId: 'e1', answers: { q1: 1 } });
  fireEvent.click(screen.getByLabelText('A. 3'));
  await advance(0);
  expect(screen.getByText('Result: Maths')).toBeInTheDocument();
});
