import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';

const RegisterPage: React.FC = () => {
  const { register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  // Set when opened from a teacher invite link
  const { token: inviteToken } = useParams<{ token: string }>();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'student' | 'trainer'>(inviteToken ? 'trainer' : 'student');
  const [error, setError] = useState('');
  const [approved, setApproved] = useState(true);
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      const { approved } = await register({ name, email, password, role, inviteToken });
      setApproved(approved);
      setSuccess(true);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  if (success) {
    return (
      <div className="login-page">
        <div className="login-card">
          <h1>Registration Successful</h1>
          <p className="subtitle">
            {!approved
              ? 'Your account is pending admin approval. You will be able to login once approved.'
              : 'You can now sign in with your credentials.'}
          </p>
          <button className="btn btn-primary btn-lg" style={{ width: '100%' }} onClick={() => navigate('/', { state: location.state })}>
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <h1>Create Account</h1>
        <p className="subtitle">{inviteToken ? 'You have been invited as a Teacher' : 'Register as a Student or Teacher'}</p>
        {error && <div className="login-error">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Full Name</label>
            <input className="form-input" value={name} onChange={e => setName(e.target.value)} required />
          </div>
          <div className="form-group">
            <label className="form-label">Email</label>
            <input className="form-input" type="email" value={email} onChange={e => setEmail(e.target.value)} required />
          </div>
          <div className="form-group">
            <label className="form-label">Password</label>
            <input className="form-input" type="password" value={password} onChange={e => setPassword(e.target.value)} minLength={8} required />
          </div>
          {!inviteToken && (
            <div className="form-group">
              <label className="form-label">Register as</label>
              <select className="form-input" value={role} onChange={e => setRole(e.target.value as 'student' | 'trainer')}>
                <option value="student">Student</option>
                <option value="trainer">Teacher</option>
              </select>
            </div>
          )}
          <button type="submit" className="btn btn-primary btn-lg" style={{ width: '100%' }}>Register</button>
        </form>
        <p style={{ textAlign: 'center', marginTop: '1rem', fontSize: '0.85rem', color: 'hsl(var(--muted-foreground))' }}>
          Already registered? <Link to="/" state={location.state} style={{ color: 'hsl(var(--primary))' }}>Sign in</Link>
        </p>
      </div>
    </div>
  );
};

export default RegisterPage;
