import {Adaptive,Tutor} from '../components/Adaptive';
import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate, useLocation, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { api, ApiError, ApiExamDetail } from '../lib/api';
import Navbar from '../components/Navbar';

type Answers = Record<string, number>;

const loadAnswers = (key: string): Answers => {
  try {
    return JSON.parse(localStorage.getItem(key) || '{}') || {};
  } catch {
    return {};
  }
};

const formatTime = (s: number) =>
  [Math.floor(s / 3600), Math.floor(s / 60) % 60, s % 60]
    .filter((part, i) => i > 0 || part > 0)
    .map(part => part.toString().padStart(2, '0'))
    .join(':');

const Layout: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="app-container">
    <Navbar />
    <div className="page-container">{children}</div>
  </div>
);

const ExamPage: React.FC = () => {
  const { examId } = useParams<{ examId: string }>();
  const { user } = useAuth();
  const location = useLocation();

  // After signing in, the login page sends the student back to this exam
  if (!user) return <Navigate to="/" state={{ from: location.pathname }} replace />;

  return <ExamLoader key={`${user.id}:${examId}`} examId={examId!} userId={user.id} isStudent={user.role === 'student'} />;
};

const ExamLoader: React.FC<{ examId: string; userId: string; isStudent: boolean }> = ({ examId, userId, isStudent }) => {
  const [exam, setExam] = useState<ApiExamDetail | null>(null);
  const [clockOffset, setClockOffset] = useState(0);
  const [error, setError] = useState('');

  const receive = useCallback(async (request: Promise<ApiExamDetail>) => {
    try {
      const data = await request;
      setClockOffset(new Date(data.serverTime).getTime() - Date.now());
      setExam(data);
      setError('');
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);
  const load = useCallback(() => receive(api.getExam(examId)), [receive, examId]);

  useEffect(() => { load(); }, [load]);

  if (error) {
    return <Layout><div className="empty-state"><h3>{error}</h3><button className="btn btn-outline" onClick={load}>Try again</button></div></Layout>;
  }
  if (!exam) return <Layout><div className="empty-state"><h3>Loading exam…</h3></div></Layout>;
  if (exam.attempt?.sealed) return <Submitted exam={exam} />;
  if (exam.notStarted) return <StartScreen exam={exam} onStart={() => receive(api.startExam(examId))} />;
  if (exam.attempt || !isStudent) return <ExamReview exam={exam} />;
  if(exam.adaptive)return <Layout><Adaptive id={exam._id} after={load}/></Layout>;
  return <ExamForm exam={exam} clockOffset={clockOffset} storageKey={`answers:${userId}:${examId}`} onSubmitted={load} />;
};

const StartScreen: React.FC<{ exam: ApiExamDetail; onStart: () => Promise<void> }> = ({ exam, onStart }) => {
  const [starting, setStarting] = useState(false);
  const opensAt = exam.startTime ? new Date(exam.startTime) : null;
  const opened = !opensAt || opensAt <= new Date(exam.serverTime);

  const start = async () => {
    setStarting(true);
    await onStart();
    setStarting(false);
  };

  return (
    <Layout>
      <h1 className="section-title">{exam.title}</h1>
      <div className="card">
        <p>{exam.adaptive ? 'Up to 10' : exam.questionCount} questions. Closes {new Date(exam.expiryTime).toLocaleString()}.</p>
        <p>
          {exam.durationMinutes
            ? `You have ${exam.durationMinutes} minutes once you start. The clock keeps running if you leave the page.`
            : 'You have until the exam closes.'}
        </p>
        <p>You can submit once.</p>
        {opened
          ? <button className="btn btn-primary btn-lg" onClick={start} disabled={starting}>{starting ? 'Starting…' : 'Start Exam'}</button>
          : <p role="status">Opens {opensAt!.toLocaleString()}. Refresh the page then.</p>}
      </div>
    </Layout>
  );
};

const Submitted: React.FC<{ exam: ApiExamDetail }> = ({ exam }) => {
  const navigate = useNavigate();
  return (
    <Layout>
      <div className="empty-state">
        <h3>Submitted: {exam.title}</h3>
        <p>Your answers are saved. Results open {new Date(exam.resultsAt!).toLocaleString()}, after everyone has finished.</p>
        <button className="btn btn-primary btn-lg" onClick={() => navigate('/dashboard')}>Back to Dashboard</button>
      </div>
    </Layout>
  );
};

const ExamForm: React.FC<{
  exam: ApiExamDetail;
  clockOffset: number;
  storageKey: string;
  onSubmitted: () => Promise<void>;
}> = ({ exam, clockOffset, storageKey, onSubmitted }) => {
  const endsAt = exam.endsAt || exam.expiryTime;
  const secondsLeft = useCallback(
    () => Math.max(0, Math.floor((new Date(endsAt).getTime() - Date.now() - clockOffset) / 1000)),
    [endsAt, clockOffset],
  );

  const [answers, setAnswers] = useState<Answers>(() => loadAnswers(storageKey));
  const [timeLeft, setTimeLeft] = useState(secondsLeft);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const inFlight = useRef(false);
  const autoSubmitted = useRef(false);

  const choose = (questionId: string, option: number) => {
    const next = { ...answers, [questionId]: option };
    setAnswers(next);
    localStorage.setItem(storageKey, JSON.stringify(next));
  };

  const submit = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setSubmitting(true);
    setError('');
    try {
      await api.submitAttempt(exam._id, answers).catch(e => {
        // 409: an earlier try did reach the server, so just show the result
        if (!(e instanceof ApiError && e.status === 409)) throw e;
      });
      localStorage.removeItem(storageKey);
      await onSubmitted();
    } catch (e) {
      setError(`Not submitted: ${(e as Error).message}. Your answers are saved on this device.`);
    } finally {
      inFlight.current = false;
      setSubmitting(false);
    }
  }, [exam._id, answers, storageKey, onSubmitted]);

  useEffect(() => {
    const interval = setInterval(() => setTimeLeft(secondsLeft()), 1000);
    return () => clearInterval(interval);
  }, [secondsLeft]);

  useEffect(() => {
    if (timeLeft > 0 || autoSubmitted.current) return;
    autoSubmitted.current = true;
    submit();
  }, [timeLeft, submit]);

  const total = exam.questionIds.length;
  const answered = exam.questionIds.filter(q => answers[q._id] !== undefined).length;

  return (
    <Layout>
      <Tutor examId={exam._id}/><div className="exam-header">
        <div>
          <h1 style={{ fontSize: '1.25rem', fontWeight: 700, margin: 0 }}>{exam.title}</h1>
          <span style={{ fontSize: '0.85rem', color: 'hsl(var(--muted-foreground))' }}>{answered} of {total} answered</span>
        </div>
        <div className="exam-timer">⏱ {formatTime(timeLeft)}</div>
      </div>

      {exam.questionIds.map((q, i) => (
        <div key={q._id} className="question-card">
          <div className="question-text">Q{i + 1}. {q.question}</div>
          {q.options.map((opt, oi) => (
            <label key={oi} className={`option-label ${answers[q._id] === oi ? 'selected' : ''}`}>
              <input type="radio" name={q._id} className="option-radio" checked={answers[q._id] === oi} disabled={submitting || timeLeft === 0} onChange={() => choose(q._id, oi)} />
              <span>{String.fromCharCode(65 + oi)}. {opt}</span>
            </label>
          ))}
        </div>
      ))}

      {error && <div className="login-error" role="alert">{error}</div>}
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1rem' }}>
        <button className="btn btn-primary btn-lg" onClick={submit} disabled={submitting}>
          {submitting ? 'Submitting…' : 'Submit Exam'}
        </button>
      </div>
    </Layout>
  );
};

// A student's result, or a preview with the answers for teachers and admins
const ExamReview: React.FC<{ exam: ApiExamDetail }> = ({ exam }) => {
  const navigate = useNavigate();
  const { attempt } = exam;
  const pct = attempt ? Math.round((attempt.score! / attempt.total!) * 100) : 0;

  return (
    <Layout>
      <h1 className="section-title">{attempt ? 'Result' : 'Preview'}: {exam.title}</h1>
      {attempt && (
        <div className="stats-grid">
          <div className="stat-card"><div className="stat-value">{attempt.score}/{attempt.total}</div><div className="stat-label">Score</div></div>
          <div className={`stat-card ${pct >= 70 ? 'accent' : pct >= 40 ? 'warn' : 'danger'}`}>
            <div className="stat-value">{pct}%</div><div className="stat-label">Percentage</div>
          </div>
          <div className="stat-card"><div className="stat-value">{new Date(attempt.createdAt).toLocaleDateString()}</div><div className="stat-label">Date</div></div>
        </div>
      )}
      {exam.questionIds.map((q, i) => (
        <div key={q._id} className="question-card">
          <div className="question-text">Q{i + 1}. {q.question}</div>
          {attempt&&<Tutor examId={exam._id} questionId={q._id}/>}
          {q.options.map((opt, oi) => {
            const correct = oi === q.correctIndex;
            const wrong = !correct && oi === attempt?.answers?.[q._id];
            return (
              <div key={oi} className={`option-label ${correct ? 'correct' : wrong ? 'wrong' : ''}`}>
                <span>{String.fromCharCode(65 + oi)}. {opt}</span>
                {correct && <span className="badge badge-accent" style={{ marginLeft: 'auto' }}>Correct</span>}
                {wrong && <span className="badge badge-danger" style={{ marginLeft: 'auto' }}>Your Answer</span>}
              </div>
            );
          })}
        </div>
      ))}
      <button className="btn btn-primary btn-lg" onClick={() => navigate('/dashboard')}>Back to Dashboard</button>
    </Layout>
  );
};

export default ExamPage;
