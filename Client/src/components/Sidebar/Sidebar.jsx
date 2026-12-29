import {
  HomeRegular, CodeRegular, BriefcaseRegular, ListRegular, AddRegular, PersonRegular, SignOutRegular
} from '@fluentui/react-icons';
import { useNavigation } from '../../contexts/NavigationContext';
import { clearSession } from '../../services/session';

const items = [
  ['dashboard', 'Overview', HomeRegular],
  ['dsa', 'Coding practice', CodeRegular],
  ['project', 'Projects', BriefcaseRegular],
  ['add', 'Tasks', AddRegular],
  ['content', 'Content', ListRegular],
  ['gym', 'Fitness log', PersonRegular]
];

export default function Sidebar() {
  const { activeTab, setActiveTab } = useNavigation();
  return (
    <aside className="workspace-sidebar">
      <div className="sidebar-heading">
        <div className="brand"><span className="brand-mark">L</span><span>LifeOS</span></div>
        <button className="mobile-logout" aria-label="Sign out" onClick={clearSession}><SignOutRegular /></button>
      </div>
      <nav className="workspace-nav" aria-label="Workspace">
        {items.map(([id, label, Icon]) => (
          <button key={id} type="button" onClick={() => setActiveTab(id)}
            className={`nav-item ${activeTab === id ? 'nav-selected' : ''}`}
            aria-current={activeTab === id ? 'page' : undefined}>
            <Icon aria-hidden="true" /> <span>{label}</span>
          </button>
        ))}
      </nav>
      <div className="sidebar-bottom">
        <div className="workspace-user"><div className="avatar">M</div><div><strong>My workspace</strong><small>Private account</small></div></div>
        <button className="nav-item logout-button" onClick={clearSession}><SignOutRegular /> Sign out</button>
      </div>
    </aside>
  );
}
