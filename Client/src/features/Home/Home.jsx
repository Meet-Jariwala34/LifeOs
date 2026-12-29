import { useEffect, useState, useCallback } from 'react';
import { ArrowClockwiseRegular, CodeRegular, BriefcaseRegular, ListRegular, CheckmarkCircleRegular, ChevronRightRegular } from '@fluentui/react-icons';
import API from '../../services/api';
import { useNavigation } from '../../contexts/NavigationContext';
import Loader from '../../components/Loader/Loader';

const ritualLabels = [['morning', 'Morning'], ['afternoon', 'Afternoon'], ['evening', 'Evening']];
const dateKey = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

function readRitual() {
  try {
    const stored = JSON.parse(localStorage.getItem('lifeos.ritual.v2') || 'null');
    if (stored?.date === dateKey() && stored.values && typeof stored.values === 'object') return { morning: Boolean(stored.values.morning), afternoon: Boolean(stored.values.afternoon), evening: Boolean(stored.values.evening) };
  } catch { /* start a fresh checklist if storage is malformed */ }
  return { morning: false, afternoon: false, evening: false };
}

function Metric({ label, value, detail, Icon, color, onClick }) {
  return <button type="button" className="metric-card" onClick={onClick}>
    <div className="metric-top"><span>{label}</span><span className={`metric-icon ${color}`}><Icon /></span></div>
    <strong>{value}</strong><small>{detail}</small>
  </button>;
}

function Panel({ title, action, onAction, children }) {
  return <section className="dashboard-panel">
    <div className="panel-heading"><h2>{title}</h2>{action && <button className="text-button" onClick={onAction}>{action}<ChevronRightRegular /></button>}</div>
    {children}
  </section>;
}

function Empty({ children }) {
  return <p className="dashboard-empty">{children}</p>;
}

export default function Home() {
  const { setActiveTab } = useNavigation();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [ritual, setRitual] = useState(readRitual);

  const refresh = useCallback(async signal => {
    setLoading(true);
    setError('');
    try {
      const response = await API.get('/dashboard', { signal });
      if (!signal?.aborted) setData(response.data);
    } catch (err) {
      if (!signal?.aborted) setError(err.response?.status === 404
        ? 'The dashboard API is missing. The backend may still be running an older deployment. Try again after it has been updated.'
        : err.response?.data?.message || 'Could not load your workspace. Try again.');
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    refresh(controller.signal);
    return () => controller.abort();
  }, [refresh]);
  useEffect(() => {
    localStorage.setItem('lifeos.ritual.v2', JSON.stringify({ date: dateKey(), values: ritual }));
  }, [ritual]);

  if (loading && !data) return <Loader label="Loading your overview…" />;
  if (!data) return <div className="page-content"><h1>Overview</h1><div className="dashboard-panel feedback-error" role="alert">{error}<button className="primary-button" onClick={() => refresh()}>Retry</button></div></div>;

  const { deck, counts, projects, tasks, content, week } = data;
  const progress = Math.min(100, Math.round(deck.solvedTodayCount / deck.target * 100));
  const weekTotal = week.reduce((sum, day) => sum + day.passed, 0);
  const maxDay = Math.max(5, ...week.map(day => day.passed + day.failed));

  return <div className="page-content dashboard">
    <header className="page-heading">
      <div><p className="date-label">{new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'long', month: 'long', day: 'numeric' }).format(new Date())}</p><h1>Overview</h1><p>Keep your priorities and next steps in view.</p></div>
      <button className="secondary-button" disabled={loading} onClick={() => refresh()}><ArrowClockwiseRegular /> {loading ? 'Refreshing…' : 'Refresh'}</button>
    </header>
    {error && <div className="feedback-error" role="alert">{error} Showing the previous successful overview.</div>}
    <section className="focus-card">
      <div><span className="focus-label">TODAY'S FOCUS</span><h2>Build your coding habit.</h2><p>{deck.solvedTodayCount} of {deck.target} problems passed today · {deck.reviewedTodayCount} reviewed</p>
        <button className="primary-button" onClick={() => setActiveTab('dsa')}>Continue coding practice <ChevronRightRegular /></button>
      </div>
      <div className="progress-ring" style={{ '--progress': `${progress}%` }} role="img" aria-label={`${progress}% of daily coding goal`}><div><strong>{progress}%</strong><small>Daily goal</small></div></div>
    </section>
    <div className="metrics-grid">
      <Metric label="Projects" value={counts.projects} detail="All project workspaces" Icon={BriefcaseRegular} color="violet" onClick={() => setActiveTab('project')} />
      <Metric label="Open tasks" value={counts.tasks} detail="Tasks awaiting completion" Icon={CheckmarkCircleRegular} color="green" onClick={() => setActiveTab('add')} />
      <Metric label="Content queue" value={counts.content} detail="Ideas and work in progress" Icon={ListRegular} color="amber" onClick={() => setActiveTab('content')} />
    </div>
    <div className="dashboard-grid">
      <Panel title="Practice activity" action="Coding practice" onAction={() => setActiveTab('dsa')}>
        <div className="chart-summary"><strong>{weekTotal}</strong><span>passed in the last 7 study days</span></div>
        <div className="weekly-chart" role="group" aria-label="7-day practice activity">
          {week.map(d => <div className="chart-day" key={d.day}>
            <div className="chart-value">{d.passed + d.failed}</div>
            <div className="bar-track" aria-label={`${d.day}: ${d.passed} passed, ${d.failed} need review`}>
              <div className="bar-failed" style={{ height: `${d.failed / maxDay * 100}%` }} title={`${d.failed} need review`} />
              <div className="bar-passed" style={{ height: `${d.passed / maxDay * 100}%` }} title={`${d.passed} passed`} />
            </div>
            <small>{new Intl.DateTimeFormat('en-IN', { weekday: 'short', timeZone: 'UTC' }).format(new Date(d.day + 'T00:00:00Z'))}</small>
          </div>)}
        </div>
        <div className="chart-legend"><span><i className="legend-passed"/>Passed</span><span><i className="legend-failed"/>Needs review</span></div>
        <p className="muted">History begins when reviews are recorded with the upgraded scheduler.</p>
      </Panel>
      <Panel title="Current coding set" action="Open set" onAction={() => setActiveTab('dsa')}>
        {deck.data.length ? <div className="dashboard-list">{deck.data.map(problem => <div className="dashboard-list-row" key={problem.title}>
          <span className="list-icon"><CodeRegular /></span><div><strong>{problem.title}</strong><small>{problem.topicTag}</small></div>
          <span className={`status-pill ${problem.result === 'PASSED' ? 'passed' : problem.result === 'FAILED' ? 'review' : ''}`}>{problem.result === 'PASSED' ? 'Passed' : problem.result === 'FAILED' ? 'Review' : problem.difficulty}</span>
        </div>)}</div> : <Empty>No problems are due. Come back after the next study-day reset.</Empty>}
      </Panel>
      <Panel title="Projects" action="View projects" onAction={() => setActiveTab('project')}>
        {projects.length ? projects.map(project => <div className="project-progress" key={project._id}><div><strong>{project.title}</strong><span>{project.progress}%</span></div>
          <div className="linear-track"><div style={{ width: `${project.progress}%` }} /></div></div>) : <Empty>No projects yet.</Empty>}
      </Panel>
      <Panel title="Daily routine">
        <p className="muted">Personal checklist · resets daily (stored in this browser)</p>
        <div className="ritual-list">{ritualLabels.map(([id, label]) => <label key={id}><input type="checkbox" checked={ritual[id]} onChange={e => setRitual(old => ({ ...old, [id]: e.target.checked }))}/><span>{label}</span></label>)}</div>
      </Panel>
      <Panel title="Open tasks" action="View tasks" onAction={() => setActiveTab('add')}>
        {tasks.length ? <div className="dashboard-list">{tasks.map(task => <div className="dashboard-list-row" key={task._id}><span className="list-icon"><CheckmarkCircleRegular /></span><div><strong>{task.title}</strong><small>{task.steps?.filter(s => s.isCompleted).length || 0} / {task.steps?.length || 0} steps</small></div></div>)}</div> : <Empty>You're all caught up.</Empty>}
      </Panel>
      <Panel title="Content queue" action="View content" onAction={() => setActiveTab('content')}>
        {content.length ? <div className="dashboard-list">{content.map(item => <div key={item._id} className="dashboard-list-row"><span className="list-icon"><ListRegular /></span><div><strong>{item.title}</strong><small>{item.associatedType}</small></div><span className="status-pill">{item.status}</span></div>)}</div> : <Empty>No content ideas queued.</Empty>}
      </Panel>
    </div>
  </div>;
}
