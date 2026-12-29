import { useState } from 'react';
import { EyeRegular, EyeOffRegular, LockClosedRegular } from '@fluentui/react-icons';
import API from '../../services/api';
import { saveSession } from '../../services/session';

export default function Login({ onLogin }) {
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function signIn(event) {
    event.preventDefault();
    if (busy || !password) return;
    setBusy(true);
    setError('');
    try {
      const { data } = await API.post('/auth/login', { password });
      saveSession(data.token, data.expiresIn);
      setPassword('');
      onLogin();
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to reach the server. Try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-screen">
      <div className="auth-layout">
        <section className="auth-intro">
          <div className="brand"><span className="brand-mark">L</span><span>LifeOS</span></div>
          <h1>Make progress.<br /><span>Every day.</span></h1>
          <p>One private workspace for coding practice, projects, tasks and your personal routines.</p>
          <div className="auth-preview" aria-hidden="true">
            <div className="preview-header"><span>Daily focus</span><span>Workspace</span></div>
            {['Coding practice', 'Project milestones', 'Content planning'].map((item, i) => (
              <div className="preview-row" key={item}><span className={`preview-dot dot-${i}`} />{item}<span className="preview-line" /></div>
            ))}
          </div>
        </section>
        <section className="auth-card">
          <div className="auth-lock"><LockClosedRegular /></div>
          <h2>Welcome back</h2>
          <p>Sign in to your private LifeOS workspace.</p>
          <form onSubmit={signIn}>
            <label htmlFor="password">Workspace password</label>
            <div className="password-field">
              <input id="password" type={visible ? 'text' : 'password'} autoComplete="current-password"
                value={password} onChange={e => setPassword(e.target.value)} required placeholder="Enter your password" />
              <button type="button" aria-label={visible ? 'Hide password' : 'Show password'} onClick={() => setVisible(v => !v)}>
                {visible ? <EyeOffRegular /> : <EyeRegular />}
              </button>
            </div>
            {error && <p className="feedback-error" role="alert">{error}</p>}
            <button type="submit" className="primary-button auth-submit" disabled={busy || !password}>
              {busy ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        </section>
      </div>
    </div>
  );
}
