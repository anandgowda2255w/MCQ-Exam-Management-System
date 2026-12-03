import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';

const LoginPage: React.FC = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const ok = await login(identifier, password);
    if (ok) {
      navigate('/dashboard');
    } else {
      setError('Invalid credentials or account not approved.');
    }
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <h1>MCQ Assessment</h1>
        <p className="subtitle">Sign in to continue</p>
        {error && <div className="login-error">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Username / Email</label>
            <input className="form-input" value={identifier} onChange={e => setIdentifier(e.target.value)} required />
          </div>
          <div className="form-group">
            <label className="form-label">Password</label>
            <input className="form-input" type="password" value={password} onChange={e => setPassword(e.target.value)} required />
          </div>
          <button type="submit" className="btn btn-primary btn-lg" style={{ width: '100%' }}>Sign In</button>
        </form>
        <p style={{ textAlign: 'center', marginTop: '1rem', fontSize: '0.85rem', color: 'hsl(var(--muted-foreground))' }}>
          Student? <a href="/register" style={{ color: 'hsl(var(--primary))' }}>Register here</a>
        </p>
      </div>
    </div>
  );
};

export default LoginPage;
