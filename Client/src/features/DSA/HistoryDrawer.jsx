import { useEffect, useState, useRef } from 'react';
import API from '../../services/api';
import { DismissRegular } from '@fluentui/react-icons';

export default function HistoryDrawer({ isOpen, onClose }) {
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const closeRef = useRef(null);
  useEffect(() => {
    if (!isOpen) return;
    const controller = new AbortController();
    const originalFocus = document.activeElement;
    closeRef.current?.focus();
    function escape(event) { if (event.key === 'Escape') onClose(); }
    document.addEventListener('keydown', escape);
    API.get('/dsa/history', { signal: controller.signal })
      .then(({ data }) => setHistory(data.data))
      .catch(err => { if (!controller.signal.aborted) setError(err.response?.data?.message || 'Could not load history.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => { controller.abort(); document.removeEventListener('keydown', escape); originalFocus?.focus(); };
  }, [isOpen, onClose]);
  if (!isOpen) return null;
  return <div className="drawer-overlay" onClick={onClose}>
    <section className="history-drawer" role="dialog" aria-modal="true" aria-label="Problem history" onClick={e => e.stopPropagation()}>
      <div className="panel-heading"><h2>Review history</h2><button ref={closeRef} className="secondary-button" aria-label="Close history" onClick={onClose}><DismissRegular /></button></div>
      {loading ? <p role="status">Loading history…</p> : error ? <p className="feedback-error" role="alert">{error}</p> : !history.length ? <p className="dashboard-empty">No reviews yet.</p> :
        history.map(item => <div className="history-row" key={item._id}><strong>{item.title}</strong><span className="muted">{item.topic} · Stage {item.revisionStage}</span>
          <span className="muted">{item.revisionStage === 5 ? 'Mastered' : item.nextVisibleRevisionDate ? 'Next review: ' + new Date(item.nextVisibleRevisionDate).toLocaleDateString('en-IN', { timeZone: 'Asia/Kolkata' }) : 'Review due'}</span></div>)}
    </section>
  </div>;
}
