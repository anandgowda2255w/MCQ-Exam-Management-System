import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useData } from '../context/DataContext';
import Navbar from '../components/Navbar';

const ExamPage: React.FC = () => {
  const { examId } = useParams<{ examId: string }>();
  const { user } = useAuth();
  const { exams, questions, attempts, addAttempt } = useData();
  const navigate = useNavigate();

  const exam = exams.find(e => e.id === examId);
  const alreadyAttempted = attempts.some(a => a.examId === examId && a.studentId === user?.id);

  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [timeLeft, setTimeLeft] = useState(0);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!exam) return;
    const expiry = new Date(exam.expiryTime).getTime();
    const update = () => {
      const diff = Math.max(0, Math.floor((expiry - Date.now()) / 1000));
      setTimeLeft(diff);
      if (diff === 0 && !submitted) handleSubmit();
    };
    update();
    const interval = setInterval(update, 1000);
    return () => clearInterval(interval);
  }, [exam, submitted]);

  if (!user) return <Navigate to="/" />;
  if (!exam) return <div className="app-container"><Navbar /><div className="page-container"><div className="empty-state"><h3>Exam not found</h3></div></div></div>;
  if (exam.status !== 'approved') return <div className="app-container"><Navbar /><div className="page-container"><div className="empty-state"><h3>This exam is not available</h3></div></div></div>;

  const examQuestions = exam.questionIds.map(id => questions.find(q => q.id === id)).filter(Boolean);

  const formatTime = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`;
  };

  const handleSubmit = () => {
    if (submitted) return;
    setSubmitted(true);
    let score = 0;
    examQuestions.forEach(q => {
      if (q && answers[q.id] === q.correctIndex) score++;
    });
    addAttempt({
      examId: exam.id,
      studentId: user.id,
      answers,
      score,
      total: examQuestions.length,
      submittedAt: new Date().toISOString(),
    });
  };

  if (alreadyAttempted || submitted) {
    const attempt = attempts.find(a => a.examId === examId && a.studentId === user.id);
    const finalAnswers = attempt?.answers || answers;
    const finalScore = attempt?.score ?? examQuestions.filter(q => q && finalAnswers[q.id] === q.correctIndex).length;
    const pct = Math.round((finalScore / examQuestions.length) * 100);

    return (
      <div className="app-container">
        <Navbar />
        <div className="page-container">
          <h1 className="section-title">Result: {exam.title}</h1>
          <div className="stats-grid">
            <div className="stat-card"><div className="stat-value">{finalScore}/{examQuestions.length}</div><div className="stat-label">Score</div></div>
            <div className={`stat-card ${pct >= 70 ? 'accent' : pct >= 40 ? 'warn' : 'danger'}`}>
              <div className="stat-value">{pct}%</div><div className="stat-label">Percentage</div>
            </div>
          </div>
          {examQuestions.map((q, i) => {
            if (!q) return null;
            const userAnswer = finalAnswers[q.id];
            return (
              <div key={q.id} className="question-card">
                <div className="question-text">Q{i + 1}. {q.question}</div>
                {q.options.map((opt, oi) => {
                  let cls = 'option-label';
                  if (oi === q.correctIndex) cls += ' correct';
                  else if (oi === userAnswer && oi !== q.correctIndex) cls += ' wrong';
                  return (
                    <div key={oi} className={cls}>
                      <span>{String.fromCharCode(65 + oi)}. {opt}</span>
                      {oi === q.correctIndex && <span className="badge badge-accent" style={{ marginLeft: 'auto' }}>Correct</span>}
                      {oi === userAnswer && oi !== q.correctIndex && <span className="badge badge-danger" style={{ marginLeft: 'auto' }}>Your Answer</span>}
                    </div>
                  );
                })}
              </div>
            );
          })}
          <button className="btn btn-primary btn-lg" onClick={() => navigate('/dashboard')}>Back to Dashboard</button>
        </div>
      </div>
    );
  }

  return (
    <div className="app-container">
      <Navbar />
      <div className="page-container">
        <div className="exam-header">
          <div>
            <h1 style={{ fontSize: '1.25rem', fontWeight: 700, margin: 0 }}>{exam.title}</h1>
            <span style={{ fontSize: '0.85rem', color: 'hsl(var(--muted-foreground))' }}>{examQuestions.length} questions</span>
          </div>
          <div className="exam-timer">⏱ {formatTime(timeLeft)}</div>
        </div>

        {examQuestions.map((q, i) => {
          if (!q) return null;
          return (
            <div key={q.id} className="question-card">
              <div className="question-text">Q{i + 1}. {q.question}</div>
              {q.options.map((opt, oi) => (
                <label key={oi} className={`option-label ${answers[q.id] === oi ? 'selected' : ''}`}>
                  <input type="radio" name={q.id} className="option-radio" checked={answers[q.id] === oi} onChange={() => setAnswers(prev => ({ ...prev, [q.id]: oi }))} />
                  <span>{String.fromCharCode(65 + oi)}. {opt}</span>
                </label>
              ))}
            </div>
          );
        })}

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1rem' }}>
          <button className="btn btn-primary btn-lg" onClick={handleSubmit}>Submit Exam</button>
        </div>
      </div>
    </div>
  );
};

export default ExamPage;
