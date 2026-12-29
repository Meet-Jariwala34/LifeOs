import { useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import Login from './features/Login/Login';
import Index from './features/Index';
import NotFound from './error/NotFound';
import { NavigationProvider } from './contexts/NavigationContext';
import { clearSession, readSession } from './services/session';
import API from './services/api';
import Loader from './components/Loader/Loader';

export default function App() {
  const [state, setState] = useState(() => readSession() ? 'checking' : 'signed-out');
  useEffect(() => {
    const onEnd = () => setState('signed-out');
    window.addEventListener('lifeos:session-ended', onEnd);
    return () => window.removeEventListener('lifeos:session-ended', onEnd);
  }, []);

  useEffect(() => {
    if (state !== 'checking') return;
    let active = true;
    API.get('/auth/me').then(() => { if (active) setState('signed-in'); })
      .catch(error => {
        if (!active) return;
        if (error.response?.status === 401) clearSession();
        else setState('offline');
      });
    return () => { active = false; };
  }, [state]);

  if (state === 'checking') return <Loader label="Checking your session" />;
  if (state === 'offline') return (
    <div className="auth-screen"><section className="auth-card">
      <h1>Cannot reach your workspace</h1>
      <p>The server is temporarily unavailable. Your session has not been cleared.</p>
      <button className="primary-button" onClick={() => setState('checking')}>Try again</button>
      <button className="secondary-button" onClick={clearSession}>Sign out</button>
    </section></div>
  );
  const signedIn = state === 'signed-in';
  return (
    <NavigationProvider>
      <Routes>
        <Route path="/login" element={signedIn ? <Navigate to="/" replace /> : <Login onLogin={() => setState('signed-in')} />} />
        <Route path="/" element={signedIn ? <Index /> : <Navigate to="/login" replace />} />
        <Route path="*" element={signedIn ? <NotFound /> : <Navigate to="/login" replace />} />
      </Routes>
    </NavigationProvider>
  );
}
