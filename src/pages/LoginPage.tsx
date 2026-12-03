import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { Link, Navigate, useLocation } from 'react-router-dom';

const LoginPage: React.FC = () => {
  const { user, login } = useAuth();
  const location = useLocation();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    try {
      await login(identifier, password);
    } catch (err) {
      setError((err as Error).message);
    }
  };

  // Already signed in, or just signed in: continue to the exam link that was opened, if any
  if (user) return <Navigate to={location.state?.from || '/dashboard'} replace />;

  return (
    <div className="login-page">
      <div className="login-card">
        <h1>MCQ Assessment</h1>
        <p className="subtitle">Sign in to continue</p>
        {error && <div className="login-error">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label" htmlFor="identifier">Username / Email</label>
            <input id="identifier" className="form-input" value={identifier} onChange={e => setIdentifier(e.target.value)} required />
          </div>
          <div className="form-group">
            <label className="form-label" htmlFor="password">Password</label>
            <input id="password" className="form-input" type="password" value={password} onChange={e => setPassword(e.target.value)} required />
          </div>
          <button type="submit" className="btn btn-primary btn-lg" style={{ width: '100%' }}>Sign In</button>
        </form>
        <p style={{ textAlign: 'center', marginTop: '1rem', fontSize: '0.85rem', color: 'hsl(var(--muted-foreground))' }}>
          New here? <Link to="/register" state={location.state} style={{ color: 'hsl(var(--primary))' }}>Register</Link>
        </p>
      </div>
    </div>
  );
};

export default LoginPage;
