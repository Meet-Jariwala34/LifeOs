import { useEffect, useState, useCallback } from 'react';
import { ArrowClockwiseRegular, CheckmarkCircleRegular, HistoryRegular, OpenRegular } from '@fluentui/react-icons';
import API from '../../services/api';
import Loader from '../../components/Loader/Loader';
import HistoryDrawer from './HistoryDrawer';

export default function DSA() {
  const [deck, setDeck] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [history, setHistory] = useState(false);
  const [exhausted, setExhausted] = useState(false);
  const closeHistory = useCallback(() => setHistory(false), []);

  const refresh = useCallback(async signal => {
    setError(''); setLoading(true);
    try {
      const { data } = await API.get('/dsa/getDeck', { signal });
      if (!signal?.aborted) setDeck(data);
    } catch (err) {
      if (!signal?.aborted) setError(err.response?.data?.message || 'Unable to load your study set.');
    } finally { if (!signal?.aborted) setLoading(false); }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    refresh(controller.signal);
    return () => controller.abort();
  }, [refresh]);

  async function review(problem, action) {
    if (busy || problem.reviewed) return;
    setBusy(problem.title); setError(''); setNotice('');
    try {
      await API.post('/dsa/updateStatus', { title: problem.title, action });
      await refresh();
      setNotice(action === 'PASSED' ? 'Review saved. Nice work!' : 'Review saved. This problem will return in two study days.');
    } catch (err) {
      if (err.response?.status === 409) await refresh();
      setError(err.response?.data?.message || 'Unable to save review. Try again.');
    } finally { setBusy(null); }
  }

  async function nextSet() {
    if (busy || !deck?.canAdvance) return;
    setBusy('next'); setError(''); setNotice('');
    try {
      const { data } = await API.post('/dsa/nextDeck', { version: deck.version });
      setDeck(data); setExhausted(Boolean(data.exhausted));
      if (data.exhausted) setNotice('No more problems are due today.');
    } catch (err) {
      if (err.response?.status === 409) await refresh();
      setError(err.response?.data?.message || 'Unable to request the next study set.');
    } finally { setBusy(null); }
  }

  if (loading && !deck) return <Loader label="Loading your study set…" />;
  if (!deck) return <div className="page-content"><h1>Coding practice</h1><div className="feedback-error" role="alert">{error}</div><button className="primary-button" onClick={() => refresh()}>Retry</button></div>;
  const progress = Math.min(100, Math.round(deck.solvedTodayCount / deck.target * 100));

  return <div className="page-content">
    <header className="page-heading">
      <div><p className="date-label">DSA / Blind 75</p><h1>Coding practice</h1><p>Review each problem once per study day. Study smarter with spaced repetition.</p></div>
      <button className="secondary-button" onClick={() => setHistory(true)}><HistoryRegular /> History</button>
    </header>
    <section className="focus-card">
      <div><span className="focus-label">DAILY TARGET</span><h2>{deck.solvedTodayCount} / {deck.target} passed</h2><p>{deck.reviewedTodayCount} reviewed today · Study day resets at 6 AM IST</p></div>
      <div className="progress-ring" style={{ '--progress': `${progress}%` }} role="img" aria-label={`${progress}% passed`}><div><strong>{progress}%</strong><small>Daily goal</small></div></div>
    </section>
    <div className="section-toolbar"><div><h2>Current set</h2><p className="muted">Set {deck.version} · {deck.data.filter(p => p.reviewed).length} of {deck.data.length} reviewed</p></div>
      <div className="toolbar-actions"><button className="secondary-button" onClick={() => refresh()} disabled={loading || Boolean(busy)}><ArrowClockwiseRegular /> Refresh</button>
      <button className="primary-button" onClick={nextSet} disabled={!deck.canAdvance || exhausted || Boolean(busy)}>{busy === 'next' ? 'Loading…' : 'Next set'}</button></div>
    </div>
    {error && <p className="feedback-error" role="alert">{error}</p>}
    {notice && <p className="feedback-success" role="status">{notice}</p>}
    <section className="study-list">
      {deck.data.length ? deck.data.map(problem => <article className="study-row" key={problem.title}>
        <div className="study-id">#{problem.problemNumber}</div>
        <div className="study-title"><a href={problem.problemUrl} target="_blank" rel="noreferrer">{problem.title} <OpenRegular /></a><small>{problem.topicTag} · {problem.revisionStage ? `Stage ${problem.revisionStage}` : 'New'}</small></div>
        <span className={`status-pill difficulty-${problem.difficulty?.toLowerCase()}`}>{problem.difficulty}</span>
        <div className="study-actions">{problem.reviewed
          ? <span className={`status-pill ${problem.result === 'PASSED' ? 'passed' : 'review'}`}>{problem.result === 'PASSED' ? 'Passed' : 'Needs review'}</span>
          : <><button className="secondary-button" disabled={Boolean(busy)} onClick={() => review(problem, 'FAILED')}>Review again</button><button className="primary-button" disabled={Boolean(busy)} onClick={() => review(problem, 'PASSED')}><CheckmarkCircleRegular /> {busy === problem.title ? 'Saving…' : 'Passed'}</button></>}
        </div>
      </article>) : <p className="dashboard-empty">No problems are due. Come back after the next study day starts.</p>}
    </section>
    {history && <HistoryDrawer isOpen onClose={closeHistory} />}
  </div>;
}
