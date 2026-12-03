import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { Link } from "react-router-dom";

const StudentDashboard: React.FC = () => {
  const { user } = useAuth();
  const { exams, attempts, questions } = useData();
  const [viewAttempt, setViewAttempt] = useState<string | null>(null);

  const myAttempts = attempts.filter(a => a.studentId === user!.id);
  const availableExams = exams.filter(
    e => e.status === 'approved' && !myAttempts.some(a => a.examId === e.id)
  );

  const attemptedExams = myAttempts.map(a => {
    const exam = exams.find(e => e.id === a.examId);
    return { ...a, exam };
  });

  const selectedAttempt = viewAttempt
    ? attemptedExams.find(a => a.id === viewAttempt)
    : null;

  if (selectedAttempt && selectedAttempt.exam) {
    const examQuestions = selectedAttempt.exam.questionIds
      .map(id => questions.find(q => q.id === id))
      .filter(Boolean);

    const pct = Math.round(
      (selectedAttempt.score / selectedAttempt.total) * 100
    );

    return (
      <div>
        <button
          className="btn btn-outline"
          style={{ marginBottom: '1rem' }}
          onClick={() => setViewAttempt(null)}
        >
          ← Back to Dashboard
        </button>

        <h1 className="section-title">
          Result: {selectedAttempt.exam.title}
        </h1>

        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-value">
              {selectedAttempt.score}/{selectedAttempt.total}
            </div>
            <div className="stat-label">Score</div>
          </div>

          <div
            className={`stat-card ${
              pct >= 70 ? 'accent' : pct >= 40 ? 'warn' : 'danger'
            }`}
          >
            <div className="stat-value">{pct}%</div>
            <div className="stat-label">Percentage</div>
          </div>

          <div className="stat-card">
            <div className="stat-value">
              {new Date(selectedAttempt.submittedAt).toLocaleDateString()}
            </div>
            <div className="stat-label">Date</div>
          </div>
        </div>

        {examQuestions.map((q, i) => {
          if (!q) return null;
          const userAnswer = selectedAttempt.answers[q.id];

          return (
            <div key={q.id} className="question-card">
              <div className="question-text">
                Q{i + 1}. {q.question}
              </div>

              {q.options.map((opt, oi) => {
                let cls = 'option-label';

                if (oi === q.correctIndex) cls += ' correct';
                else if (oi === userAnswer && oi !== q.correctIndex)
                  cls += ' wrong';

                return (
                  <div key={oi} className={cls}>
                    <span>
                      {String.fromCharCode(65 + oi)}. {opt}
                    </span>

                    {oi === q.correctIndex && (
                      <span
                        className="badge badge-accent"
                        style={{ marginLeft: 'auto' }}
                      >
                        Correct
                      </span>
                    )}

                    {oi === userAnswer && oi !== q.correctIndex && (
                      <span
                        className="badge badge-danger"
                        style={{ marginLeft: 'auto' }}
                      >
                        Your Answer
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div>
      <h1 className="section-title">Student Dashboard</h1>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-value">{availableExams.length}</div>
          <div className="stat-label">Available Exams</div>
        </div>

        <div className="stat-card accent">
          <div className="stat-value">{myAttempts.length}</div>
          <div className="stat-label">Attempted</div>
        </div>

        <div className="stat-card warn">
          <div className="stat-value">
            {myAttempts.length > 0
              ? Math.round(
                  myAttempts.reduce(
                    (s, a) => s + (a.score / a.total) * 100,
                    0
                  ) / myAttempts.length
                )
              : 0}
            %
          </div>
          <div className="stat-label">Avg Score</div>
        </div>
      </div>

      {availableExams.length > 0 && (
        <div style={{ marginBottom: '2rem' }}>
          <h2 className="card-title">Available Exams</h2>

          <div className="grid-2">
            {availableExams.map(e => (
              <div key={e.id} className="card">
                <div className="card-title">{e.title}</div>

                <p
                  style={{
                    fontSize: '0.85rem',
                    color: 'hsl(var(--muted-foreground))',
                    marginBottom: '0.75rem'
                  }}
                >
                  {e.questionIds.length} questions · Expires{' '}
                  {new Date(e.expiryTime).toLocaleString()}
                </p>

                {/* FIXED BUTTON */}
                <Link to={`/exam/${e.id}`} className="btn btn-primary">
                  Start Exam
                </Link>
              </div>
            ))}
          </div>
        </div>
      )}

      <h2 className="card-title">Attempted Exams</h2>

      {attemptedExams.length === 0 ? (
        <div className="empty-state">
          <h3>No attempts yet</h3>
          <p>Take an available exam to see results here.</p>
        </div>
      ) : (
        <table className="data-table">
          <thead>
            <tr>
              <th>Exam</th>
              <th>Score</th>
              <th>Status</th>
              <th>Date</th>
              <th>Actions</th>
            </tr>
          </thead>

          <tbody>
            {attemptedExams.map(a => {
              const pct = Math.round((a.score / a.total) * 100);

              return (
                <tr key={a.id}>
                  <td>{a.exam?.title || 'Unknown'}</td>

                  <td>
                    <span>
                      {a.score}/{a.total} ({pct}%)
                    </span>
                  </td>

                  <td>
                    <span
                      className={`badge ${
                        pct >= 70
                          ? 'badge-accent'
                          : pct >= 40
                          ? 'badge-warn'
                          : 'badge-danger'
                      }`}
                    >
                      {pct >= 70 ? 'Pass' : pct >= 40 ? 'Average' : 'Fail'}
                    </span>
                  </td>

                  <td>
                    {new Date(a.submittedAt).toLocaleDateString()}
                  </td>

                  <td>
                    <button
                      className="btn btn-outline btn-sm"
                      onClick={() => setViewAttempt(a.id)}
                    >
                      View Details
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
};

export default StudentDashboard;