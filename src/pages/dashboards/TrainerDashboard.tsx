import React, { useState } from 'react';
import { toast } from 'sonner';
import { useAuth } from '../../context/AuthContext';
import { useData } from '../../context/DataContext';
import { Question } from '../../types';

const TrainerDashboard: React.FC = () => {
  const { user } = useAuth();
  const { questions, exams, attempts, addQuestion, updateQuestion, deleteQuestion, addExam } = useData();
  const [tab, setTab] = useState<'papers' | 'questions' | 'generate'>('papers');
  const [showForm, setShowForm] = useState(false);
  const [editQ, setEditQ] = useState<Question | null>(null);
  const [copiedLink, setCopiedLink] = useState('');

  // Question form state
  const [qText, setQText] = useState('');
  const [opts, setOpts] = useState(['', '', '', '']);
  const [correctIdx, setCorrectIdx] = useState(0);
  const [subject, setSubject] = useState('');
  const [topic, setTopic] = useState('');
  const [severity, setSeverity] = useState<'easy' | 'medium' | 'hard'>('medium');

  // Generate exam state
  const [filterSubject, setFilterSubject] = useState('');
  const [filterTopic, setFilterTopic] = useState('');
  const [filterSeverity, setFilterSeverity] = useState('');
  const [selectedQs, setSelectedQs] = useState<Set<string>>(new Set());
  const [adaptive,setAdaptive]=useState(false);
  const [examTitle, setExamTitle] = useState('');
  const [examExpiry, setExamExpiry] = useState('');
  const [examStart, setExamStart] = useState('');
  const [duration, setDuration] = useState('');
  const [practice, setPractice] = useState(false);

  const myQuestions = questions.filter(q => q.trainerId === user!.id);
  const myExams = exams.filter(e => e.trainerId === user!.id);

  const subjects = [...new Set(myQuestions.map(q => q.subject))];
  const topics = [...new Set(myQuestions.map(q => q.topic))];

  const filteredQs = myQuestions.filter(q => {
    if (filterSubject && q.subject !== filterSubject) return false;
    if (filterTopic && q.topic !== filterTopic) return false;
    if (filterSeverity && q.severity !== filterSeverity) return false;
    return true;
  });

  const resetForm = () => {
    setQText(''); setOpts(['', '', '', '']); setCorrectIdx(0);
    setSubject(''); setTopic(''); setSeverity('medium');
    setEditQ(null); setShowForm(false);
  };

  const handleSaveQ = async (e: React.FormEvent) => {
    e.preventDefault();
    const qData = { question: qText, options: opts, correctIndex: correctIdx, subject, topic, severity };
    try {
      if (editQ) await updateQuestion(editQ.id, qData);
      else await addQuestion(qData);
      resetForm();
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  const startEdit = (q: Question) => {
    setEditQ(q); setQText(q.question); setOpts([...q.options]); setCorrectIdx(q.correctIndex);
    setSubject(q.subject); setTopic(q.topic); setSeverity(q.severity); setShowForm(true); setTab('questions');
  };

  const handleGenerateExam = async () => {
    if (!examTitle || selectedQs.size === 0 || !examExpiry) return;
    try {
      await addExam({
        title: examTitle, adaptive,
        questionIds: Array.from(selectedQs),
        // The input has no timezone, so convert from the teacher's local time
        expiryTime: new Date(examExpiry).toISOString(),
        ...(examStart && { startTime: new Date(examStart).toISOString() }),
        ...(duration && { durationMinutes: Number(duration) }),
        practice,
      });
      toast.success('Exam created. It opens to students once an admin approves it.');
      setExamTitle(''); setExamExpiry(''); setExamStart(''); setDuration(''); setPractice(false); setSelectedQs(new Set());
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  const handleDeleteQ = async (id: string) => {
    try {
      await deleteQuestion(id);
      setSelectedQs(prev => new Set([...prev].filter(q => q !== id)));
    } catch (err) {
      toast.error((err as Error).message);
    }
  };

  const copyLink = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedLink(text);
    setTimeout(() => setCopiedLink(''), 2000);
  };

  return (
    <div>
      <h1 className="section-title">Teacher Dashboard</h1>

      <div className="stats-grid">
        <div className="stat-card"><div className="stat-value">{myQuestions.length}</div><div className="stat-label">My Questions</div></div>
        <div className="stat-card accent"><div className="stat-value">{myExams.length}</div><div className="stat-label">Exams Created</div></div>
        <div className="stat-card warn"><div className="stat-value">{myExams.filter(e => e.status === 'approved').length}</div><div className="stat-label">Approved Exams</div></div>
      </div>

      <div className="tabs">
        {(['papers', 'questions', 'generate'] as const).map(t => (
          <button key={t} className={`tab-btn ${tab === t ? 'active' : ''}`} onClick={() => setTab(t)}>
            {t === 'papers' ? 'Question Papers' : t === 'questions' ? 'Manage Questions' : 'Generate Exam'}
          </button>
        ))}
      </div>

      {tab === 'papers' && (
        <div>
          {myExams.length === 0 ? (
            <div className="empty-state"><h3>No exams created yet</h3><p>Go to "Generate Exam" to create one.</p></div>
          ) : (
            myExams.map(exam => {
              const examAttempts = attempts.filter(a => a.examId === exam.id);
              return (
                <div key={exam.id} className="card" style={{ marginBottom: '1rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                    <div>
                      <div className="card-title" style={{ marginBottom: '0.25rem' }}>{exam.title}</div>
                      <span className={`badge ${exam.status === 'approved' ? 'badge-accent' : exam.status === 'pending' ? 'badge-warn' : 'badge-danger'}`}>{exam.status}</span>
                      <span style={{ marginLeft: '0.5rem', fontSize: '0.8rem', color: 'hsl(var(--muted-foreground))' }}>{exam.questionIds.length} questions</span>
                    </div>
                    {exam.status === 'approved' && (
                      <button className="btn btn-outline btn-sm" onClick={() => copyLink(exam.link)}>{copiedLink === exam.link ? 'Copied!' : 'Copy Link'}</button>
                    )}
                  </div>
                  {examAttempts.length > 0 && (
                    <table className="data-table">
                      <thead><tr><th>Student</th><th>Score</th><th>Date</th></tr></thead>
                      <tbody>
                        {examAttempts.map(a => {
                          const pct = Math.round((a.score! / a.total!) * 100);
                          return (
                            <tr key={a.id}>
                              <td>{a.studentName}</td>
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
                  {examAttempts.length === 0 && <p style={{ fontSize: '0.85rem', color: 'hsl(var(--muted-foreground))' }}>No attempts yet</p>}
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === 'questions' && (
        <div>
          <div className="section-header">
            <span></span>
            <button className="btn btn-primary" onClick={() => { resetForm(); setShowForm(true); }}>+ Add Question</button>
          </div>

          {showForm && (
            <div className="card" style={{ marginBottom: '1rem' }}>
              <div className="card-title">{editQ ? 'Edit Question' : 'New Question'}</div>
              <form onSubmit={handleSaveQ}>
                <div className="form-group">
                  <label className="form-label">Question</label>
                  <textarea className="form-textarea" value={qText} onChange={e => setQText(e.target.value)} required />
                </div>
                <div className="grid-2">
                  {opts.map((o, i) => (
                    <div className="form-group" key={i}>
                      <label className="form-label">
                        Option {String.fromCharCode(65 + i)}
                        {correctIdx === i && <span className="badge badge-accent" style={{ marginLeft: '0.5rem' }}>Correct</span>}
                      </label>
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <input className="form-input" value={o} onChange={e => { const n = [...opts]; n[i] = e.target.value; setOpts(n); }} required />
                        <button type="button" className={`btn btn-sm ${correctIdx === i ? 'btn-accent' : 'btn-outline'}`} onClick={() => setCorrectIdx(i)}>✓</button>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="grid-3">
                  <div className="form-group">
                    <label className="form-label">Subject</label>
                    <input className="form-input" value={subject} onChange={e => setSubject(e.target.value)} required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Topic</label>
                    <input className="form-input" value={topic} onChange={e => setTopic(e.target.value)} required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Severity</label>
                    <select className="form-select" value={severity} onChange={e => setSeverity(e.target.value as Question['severity'])}>
                      <option value="easy">Easy</option>
                      <option value="medium">Medium</option>
                      <option value="hard">Hard</option>
                    </select>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button type="submit" className="btn btn-primary">{editQ ? 'Update' : 'Save'}</button>
                  <button type="button" className="btn btn-outline" onClick={resetForm}>Cancel</button>
                </div>
              </form>
            </div>
          )}

          {myQuestions.length === 0 ? (
            <div className="empty-state"><h3>No questions uploaded</h3><p>Click "+ Add Question" to get started.</p></div>
          ) : (
            <table className="data-table">
              <thead><tr><th>Question</th><th>Subject</th><th>Topic</th><th>Severity</th><th>Actions</th></tr></thead>
              <tbody>
                {myQuestions.map(q => (
                  <tr key={q.id}>
                    <td style={{ maxWidth: '300px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{q.question}</td>
                    <td>{q.subject}</td>
                    <td>{q.topic}</td>
                    <td><span className={`badge ${q.severity === 'easy' ? 'badge-accent' : q.severity === 'medium' ? 'badge-warn' : 'badge-danger'}`}>{q.severity}</span></td>
                    <td>
                      <div style={{ display: 'flex', gap: '0.5rem' }}>
                        <button className="btn btn-outline btn-sm" onClick={() => startEdit(q)}>Edit</button>
                        <button className="btn btn-danger btn-sm" onClick={() => handleDeleteQ(q.id)}>Delete</button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {tab === 'generate' && (
        <div>
          <div className="card" style={{ marginBottom: '1rem' }}>
            <div className="card-title">Exam Details</div><label><input type="checkbox" checked={adaptive} onChange={e=>setAdaptive(e.target.checked)}/> Adaptive · up to 10 questions. Choose a larger pool with varied difficulty.</label>
            <label style={{ display: 'block' }}><input type="checkbox" checked={practice} onChange={e => setPractice(e.target.checked)} /> Practice · show answers right after submitting. Leave off for a real exam.</label>
            <div className="grid-2">
              <div className="form-group">
                <label className="form-label">Exam Title</label>
                <input className="form-input" value={examTitle} onChange={e => setExamTitle(e.target.value)} placeholder="Enter exam title" />
              </div>
              <div className="form-group">
                <label className="form-label">Expiry Date & Time</label>
                <input className="form-input" type="datetime-local" value={examExpiry} onChange={e => setExamExpiry(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="exam-start">Opens (optional)</label>
                <input id="exam-start" className="form-input" type="datetime-local" value={examStart} onChange={e => setExamStart(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="exam-duration">Minutes per student (optional)</label>
                <input id="exam-duration" className="form-input" type="number" min={1} max={1440} value={duration} onChange={e => setDuration(e.target.value)} />
              </div>
            </div>
          </div>

          <div className="card" style={{ marginBottom: '1rem' }}>
            <div className="card-title">Filter & Select Questions</div>
            <div className="filters-row">
              <div className="form-group">
                <label className="form-label">Subject</label>
                <select className="form-select" value={filterSubject} onChange={e => setFilterSubject(e.target.value)}>
                  <option value="">All</option>
                  {subjects.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Topic</label>
                <select className="form-select" value={filterTopic} onChange={e => setFilterTopic(e.target.value)}>
                  <option value="">All</option>
                  {topics.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Severity</label>
                <select className="form-select" value={filterSeverity} onChange={e => setFilterSeverity(e.target.value)}>
                  <option value="">All</option>
                  <option value="easy">Easy</option>
                  <option value="medium">Medium</option>
                  <option value="hard">Hard</option>
                </select>
              </div>
            </div>

            {filteredQs.length === 0 ? (
              <div className="empty-state"><h3>No questions match filters</h3></div>
            ) : (
              <table className="data-table">
                <thead><tr><th style={{ width: '40px' }}></th><th>Question</th><th>Subject</th><th>Severity</th></tr></thead>
                <tbody>
                  {filteredQs.map(q => (
                    <tr key={q.id}>
                      <td>
                        <input type="checkbox" checked={selectedQs.has(q.id)} onChange={() => {
                          const n = new Set(selectedQs);
                          if (!n.delete(q.id)) n.add(q.id);
                          setSelectedQs(n);
                        }} />
                      </td>
                      <td>{q.question}</td>
                      <td>{q.subject}</td>
                      <td><span className={`badge ${q.severity === 'easy' ? 'badge-accent' : q.severity === 'medium' ? 'badge-warn' : 'badge-danger'}`}>{q.severity}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.9rem', color: 'hsl(var(--muted-foreground))' }}>{selectedQs.size} questions selected</span>
            <button className="btn btn-primary btn-lg" onClick={handleGenerateExam} disabled={!examTitle || selectedQs.size === 0 || !examExpiry}>
              Generate Exam (Pending Approval)
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default TrainerDashboard;
