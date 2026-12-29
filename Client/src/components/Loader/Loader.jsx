export default function Loader({ label = 'Loading your workspace…' }) {
  return <div className="workspace-loading" role="status"><span className="spinner" aria-hidden="true" />{label}</div>;
}
