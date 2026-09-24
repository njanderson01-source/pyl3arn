"use client";
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return <div className="page page-narrow"><div className="card" role="alert"><h1>Something went wrong</h1><p className="muted">Sorry about that. Your progress is saved on the server.</p><button className="btn primary" onClick={reset}>Try again</button></div></div>;
}
