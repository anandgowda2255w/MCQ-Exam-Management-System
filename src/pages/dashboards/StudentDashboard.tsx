import React from 'react';
import { useData } from '../../context/DataContext';
import { Link } from "react-router-dom";

const StudentDashboard: React.FC = () => {
  // The server only sends students their own attempts
  const { exams, attempts: myAttempts } = useData();

  const availableExams = exams.filter(
    e => new Date(e.expiryTime) > new Date() && !myAttempts.some(a => a.examId === e.id)
  );

  const scored = myAttempts.filter(a => !a.sealed);

  const attemptedExams = myAttempts.map(a => {
    const exam = exams.find(e => e.id === a.examId);
    return { ...a, exam };
  });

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
            {scored.length > 0
              ? Math.round(
                  scored.reduce(
                    (s, a) => s + (a.score! / a.total!) * 100,
                    0
                  ) / scored.length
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
                  {e.questionIds.length} questions
                  {e.durationMinutes ? ` · ${e.durationMinutes} min` : ''}
                  {e.startTime && new Date(e.startTime) > new Date() ? ` · Opens ${new Date(e.startTime).toLocaleString()}` : ''}
                  {' '}· Expires{' '}
                  {new Date(e.expiryTime).toLocaleString()}
                </p>

                <Link to={`/exam/${e.id}`} className="btn btn-primary">
                  Open Exam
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
              const pct = Math.round((a.score! / a.total!) * 100);

              return (
                <tr key={a.id}>
                  <td>{a.exam?.title || 'Unknown'}</td>

                  <td>
                    <span>
                      {a.sealed ? 'After the exam closes' : `${a.score}/${a.total} (${pct}%)`}
                    </span>
                  </td>

                  <td>
                    <span
                      className={`badge ${
                        a.sealed
                          ? 'badge-primary'
                          : pct >= 70
                          ? 'badge-accent'
                          : pct >= 40
                          ? 'badge-warn'
                          : 'badge-danger'
                      }`}
                    >
                      {a.sealed ? 'Submitted' : pct >= 70 ? 'Pass' : pct >= 40 ? 'Average' : 'Fail'}
                    </span>
                  </td>

                  <td>
                    {new Date(a.submittedAt).toLocaleDateString()}
                  </td>

                  <td>
                    <Link to={`/exam/${a.examId}`} className="btn btn-outline btn-sm">
                      View Details
                    </Link>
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