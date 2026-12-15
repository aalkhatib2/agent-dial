/** Holds a page's place with soft placeholder blocks while its code downloads. */
export default function Loading() {
  return <section className="workspace-main page-loading" aria-busy="true" aria-label="Loading page">
    <div className="skeleton skeleton-title" />
    <div className="skeleton-grid"><div className="skeleton" /><div className="skeleton" /><div className="skeleton" /><div className="skeleton" /></div>
    <div className="skeleton skeleton-panel" />
  </section>;
}
