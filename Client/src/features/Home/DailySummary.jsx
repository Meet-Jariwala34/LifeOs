import { useCallback, useEffect, useState } from 'react';
import API from '../../services/api';

const statusText = { pending: 'Not sent', claimed: 'Delivery unconfirmed', sent: 'Sent' };
const formatDate = date => new Intl.DateTimeFormat('en-IN', {
  day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC'
}).format(new Date(date + 'T00:00:00Z'));

export default function DailySummary() {
  const [reports, setReports] = useState([]);
  const [selectedDate, setSelectedDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const loadReports = useCallback(async signal => {
    setLoading(true);
    setError('');
    try {
      const { data } = await API.get('/daily-summaries', { signal });
      if (!signal?.aborted) {
        setReports(data.reports || []);
        setSelectedDate(old => data.reports?.some(report => report.date === old) ? old : data.reports?.[0]?.date || '');
      }
    } catch {
      if (!signal?.aborted) setError('Daily reports could not be loaded.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    loadReports(controller.signal);
    return () => controller.abort();
  }, [loadReports]);
  const report = reports.find(item => item.date === selectedDate);
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const allowRetry = async channel => {
    if (!window.confirm('Check that the n8n execution has stopped and no message was sent (check Gmail Sent and inbox for email). Allowing a retry after delivery could send a duplicate. Continue?')) return;
    try {
      await API.post('/daily-summaries/' + report.date + '/retry-' + channel, { confirmedNotDelivered: true });
      await loadReports();
    } catch (e) {
      setError(e.response?.data?.message || 'Could not allow a retry.');
    }
  };
  return <section className="dashboard-panel" aria-label="Daily summary">
    <div className="panel-heading">
      <h2>Daily summary</h2>
      <button type="button" className="text-button" disabled={loading} onClick={() => loadReports()}>Refresh</button>
    </div>
    {error && <p className="feedback-error" role="alert">{error}</p>}
    {loading && !report ? <p className="muted">Loading daily reports…</p> :
      !report && !error ? <p className="dashboard-empty">Your first report will appear when the daily automation runs.</p> : null}
    {report && <>
      <label className="muted">Report date <select value={selectedDate} onChange={e => setSelectedDate(e.target.value)}>
        {reports.map(item => <option key={item.date} value={item.date}>{formatDate(item.date)}</option>)}
      </select></label>
      <div className="dashboard-list">
        {[
          ['Tasks', report.metrics.tasksCompleted + ' completed · ' + report.metrics.tasksOpen + ' open'],
          ['DSA', report.metrics.dsaPassed + ' passed / ' + report.metrics.dsaReviewed + ' reviewed'],
          ['Projects', report.metrics.projectsUpdated + ' updated'],
          ['Content', report.metrics.contentStaged + ' staged updates'],
          ['Gym', report.metrics.gymLogged ? 'Logged' : 'Not logged'],
          ['Nutrition', [report.metrics.calories == null ? null : report.metrics.calories + ' kcal', report.metrics.protein == null ? null : report.metrics.protein + ' g protein'].filter(Boolean).join(' · ') || 'Not logged']
        ].map(([label, value]) => <div className="dashboard-list-row" key={label}><div><strong>{label}</strong><small>{value}</small></div></div>)}
      </div>
      <p className="muted">Email: {statusText[report.emailStatus || 'pending'] || 'Unknown'} · snapshot at {new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: 'numeric' }).format(new Date(report.generatedAt))} IST</p>
      {report.emailStatus === 'claimed' && report.date === today && <button className="text-button" type="button" onClick={() => allowRetry('email')}>Allow email retry</button>}
      {['sent', 'claimed'].includes(report.telegramStatus) && <p className="muted">Telegram (legacy): {statusText[report.telegramStatus]}</p>}
      {report.telegramStatus === 'claimed' && report.date === today && <button className="text-button" type="button" onClick={() => allowRetry('telegram')}>Allow Telegram retry</button>}
    </>}
  </section>;
}
