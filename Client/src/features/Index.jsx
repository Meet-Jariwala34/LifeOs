import { lazy, Suspense } from 'react';
import Home from './Home/Home';
import Sidebar from '../components/Sidebar/Sidebar';
import Loader from '../components/Loader/Loader';
import { useNavigation } from '../contexts/NavigationContext';

const sections = {
  dashboard: Home,
  dsa: lazy(() => import('./DSA/DSA')),
  project: lazy(() => import('./Project/Project')),
  content: lazy(() => import('./Content/Content')),
  add: lazy(() => import('./Add/AddSection')),
  gym: lazy(() => import('./Body/BodySection'))
};

export default function Index() {
  const { activeTab } = useNavigation();
  const Section = sections[activeTab] || Home;
  return (
    <div className="workspace-shell">
      <Sidebar />
      <main className="workspace-main" id="workspace-main">
        <Suspense fallback={<Loader />}><Section key={activeTab} /></Suspense>
      </main>
    </div>
  );
}
