import React, { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';

const AdminDashboard: React.FC = () => {
  const { users, approveUser, rejectUser, fetchUsers } = useAuth();
  const { exams, attempts, invites, approveExam, createInvite } = useData();

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);
  const [tab, setTab] = useState<'overview' | 'teachers' | 'exams' | 'results' | 'invites'>('overview');
  const [copiedLink, setCopiedLink] = useState('');

  const pendingUsers = users.filter(u => u.role !== 'admin' && !u.approved);
  const approvedTeachers = users.filter(u => u.role === 'trainer' && u.approved);
  const students = users.filter(u => u.role === 'student');
  const pendingExams = exams.filter(e => e.status === 'pending');

  const copyLink = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedLink(text);
    setTimeout(() => setCopiedLink(''), 2000);
  };

  const run = (action: Promise<unknown>) => action.catch((e: Error) => toast.error(e.message));

  const handleCreateInvite = async () => {
    const inv = await createInvite();
    copyLink(`${window.location.origin}/register/invite/${inv.token}`);
  };

  return (
    <div>
      <h1 className="section-title">Admin Dashboard</h1>

      <div className="stats-grid">
        <div className="stat-card"><div className="stat-value">{approvedTeachers.length}</div><div className="stat-label">Teachers</div></div>
        <div className="stat-card accent"><div className="stat-value">{students.length}</div><div className="stat-label">Students</div></div>
        <div className="stat-card warn"><div className="stat-value">{pendingUsers.length}</div><div className="stat-label">Pending Approvals</div></div>
        <div className="stat-card"><div className="stat-value">{exams.length}</div><div className="stat-label">Total Exams</div></div>
      </div>

      <div className="tabs">
        {(['overview', 'teachers', 'exams', 'results', 'invites'] as const).map(t => (
          <button key={t} className={`tab-btn ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>
            {t.charAt(0).toUpperCase() + t.slice(1)}
          </button>
        ))}
      </div>

      {tab === 'overview' && (
        <div>
          {pendingUsers.length > 0 && (
            <div className="card" style={{ marginBottom: '1rem' }}>
              <div className="card-title">Pending Accounts</div>
              {pendingUsers.map(t => (
                <div key={t.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.5rem 0', borderBottom: '1px solid hsl(var(--border))' }}>
                  <div><strong>{t.name}</strong> — {t.email} ({t.role === 'trainer' ? 'teacher' : 'student'})</div>
                  <div style={{ display: 'flex', gap: '0.5rem' }}>
                    <button className="btn btn-accent btn-sm" onClick={() => run(approveUser(t.id))}>Approve</button>
                    <button className="btn btn-danger btn-sm" onClick={() => run(rejectUser(t.id))}>Reject</button>
                  </div>
                </div>
              ))}
            </div>
          )}
          {pendingExams.length > 0 && (
            <div className="card">
              <div className="card-title">Pending Exam Approvals</div>
              {pendingExams.map(e => (
                <div key={e.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0.5rem 0', borderBottom: '1px solid hsl(var(--border))' }}>
                  <div><strong>{e.title}</strong> — {e.questionIds.length} questions</div>
                  <button className="btn btn-accent btn-sm" onClick={() => run(approveExam(e.id))}>Approve</button>
                </div>
              ))}
            </div>
          )}
          {pendingUsers.length === 0 && pendingExams.length === 0 && (
            <div className="empty-state"><h3>All caught up!</h3><p>No pending approvals.</p></div>
          )}
        </div>
      )}

      {tab === 'teachers' && (
        <div>
          {users.filter(u => u.role === 'trainer').length === 0 ? (
            <div className="empty-state"><h3>No teachers yet</h3><p>Generate an invite link to add teachers.</p></div>
          ) : (
            <table className="data-table">
              <thead><tr><th>Name</th><th>Email</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {users.filter(u => u.role === 'trainer').map(t => (
                  <tr key={t.id}>
                    <td>{t.name}</td>
                    <td>{t.email}</td>
                    <td><span className={`badge ${t.approved ? 'badge-accent' : 'badge-warn'}`}>{t.approved ? 'Approved' : 'Pending'}</span></td>
                    <td>
                      {!t.approved && (
                        <div style={{ display: 'flex', gap: '0.5rem' }}>
                          <button className="btn btn-accent btn-sm" onClick={() => run(approveUser(t.id))}>Approve</button>
                          <button className="btn btn-danger btn-sm" onClick={() => run(rejectUser(t.id))}>Reject</button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === 'exams' && (
        <div>
          {exams.length === 0 ? (
            <div className="empty-state"><h3>No exams created yet</h3></div>
          ) : (
            <table className="data-table">
              <thead><tr><th>Title</th><th>Questions</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {exams.map(e => (
                  <tr key={e.id}>
                    <td>{e.title}</td>
                    <td>{e.questionIds.length}</td>
                    <td><span className={`badge ${e.status === 'approved' ? 'badge-accent' : e.status === 'pending' ? 'badge-warn' : 'badge-danger'}`}>{e.status}</span></td>
                    <td style={{ display: 'flex', gap: '0.5rem' }}>
                      {e.status === 'pending' && <button className="btn btn-accent btn-sm" onClick={() => run(approveExam(e.id))}>Approve</button>}
                      {e.status === 'approved' && <button className="btn btn-outline btn-sm" onClick={() => copyLink(e.link)}>{copiedLink === e.link ? 'Copied!' : 'Copy Link'}</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === 'results' && (
        <div>
          {attempts.length === 0 ? (
            <div className="empty-state"><h3>No results yet</h3></div>
          ) : (
            <table className="data-table">
              <thead><tr><th>Student</th><th>Exam</th><th>Score</th><th>Date</th></tr></thead>
              <tbody>
                {attempts.map(a => {
                  const exam = exams.find(e => e.id === a.examId);
                  const pct = Math.round((a.score! / a.total!) * 100);
                  return (
                    <tr key={a.id}>
                      <td>{a.studentName}</td>
                      <td>{exam?.title || 'Unknown'}</td>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <div className="progress-bar" style={{ width: '80px' }}>
                            <div className={`progress-fill ${pct >= 70 ? 'accent' : pct >= 40 ? 'warn' : 'danger'}`} style={{ width: `${pct}%` }} />
                          </div>
                          <span>{a.score}/{a.total} ({pct}%)</span>
                        </div>
                      </td>
                      <td>{new Date(a.submittedAt).toLocaleDateString()}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === 'invites' && (
        <div>
          <div className="section-header">
            <h2 className="card-title">Teacher Invite Links</h2>
            <button className="btn btn-primary" onClick={() => run(handleCreateInvite())}>Generate & Copy Invite Link</button>
          </div>
          {invites.length === 0 ? (
            <div className="empty-state"><h3>No invites generated yet</h3></div>
          ) : (
            <table className="data-table">
              <thead><tr><th>Token</th><th>Created</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                {invites.map(inv => {
                  const link = `${window.location.origin}/register/invite/${inv.token}`;
                  return (
                    <tr key={inv.id}>
                      <td style={{ fontFamily: 'monospace' }}>{inv.token}</td>
                      <td>{new Date(inv.createdAt).toLocaleDateString()}</td>
                      <td><span className={`badge ${inv.used ? 'badge-accent' : 'badge-primary'}`}>{inv.used ? 'Used' : 'Active'}</span></td>
                      <td>{!inv.used && <button className="btn btn-outline btn-sm" onClick={() => copyLink(link)}>{copiedLink === link ? 'Copied!' : 'Copy Link'}</button>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;
