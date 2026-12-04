import type { ReactNode } from "react";

export function ErrorBanner({ children }: { children: ReactNode }) {
  return <div className="feedback feedback-error" role="alert">{children}</div>;
}

export function SuccessBanner({ children }: { children: ReactNode }) {
  return <div className="feedback feedback-success" role="status">{children}</div>;
}

export function LoadingState({ label = "Memuat data..." }: { label?: string }) {
  return (
    <div className="loading-state" role="status">
      <span className="spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  );
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="empty-state">
      <span className="empty-mark" aria-hidden="true">—</span>
      <strong>{title}</strong>
      {children && <p>{children}</p>}
    </div>
  );
}
