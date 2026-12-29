import { EmptyState } from "./Feedback";
import type { SupervisionTimeline } from "../types";

const activityTypeLabels: Record<string, string> = {
  SESSION_RECORDED: "Catatan bimbingan",
  SESSION_REVIEWED: "Verifikasi dosen",
  DOCUMENT_UPLOADED: "Unggah dokumen",
  REVISION_CREATED: "Revisi baru",
  REVISION_STATUS_CHANGED: "Perubahan status revisi",
  TARGET_DATE: "Target bimbingan",
};

const statusBadges: Record<string, { label: string; tone: "ok" | "warn" | "neutral" }> = {
  TERVERIFIKASI: { label: "Terverifikasi", tone: "ok" },
  COMPLETED: { label: "Selesai", tone: "ok" },
  UPLOADED: { label: "Terunggah", tone: "ok" },
  MENUNGGU_VERIFIKASI: { label: "Menunggu verifikasi", tone: "warn" },
  PERLU_PERBAIKAN: { label: "Perlu perbaikan", tone: "warn" },
  AWAITING_REVIEW: { label: "Menunggu review", tone: "warn" },
  IN_PROGRESS: { label: "Dikerjakan", tone: "neutral" },
  OPEN: { label: "Terbuka", tone: "neutral" },
};

export function TimelinePanel({ timeline }: { timeline: SupervisionTimeline }) {
  return (
    <div className="student-dashboard-stack">
      <article className="student-supervision-card">
        <div className="student-card-top">
          <div>
            <span className="eyebrow">MONITORING PROGRES ({timeline.scope})</span>
            <h2>Checkpoint tugas akhir</h2>
          </div>
          <span className={`status-pill ${timeline.progressPercent === 100 ? "compliance-pill-ok" : "compliance-pill-warn"}`}>
            <i />
            {timeline.completedCheckpoints} / {timeline.totalCheckpoints} tahap ({timeline.progressPercent}%)
          </span>
        </div>
        <div className="student-card-rule" />
        <div className="compliance-body">
          <div className="compliance-progress-wrap">
            <div className="compliance-progress-header">
              <span>Akumulasi pencapaian dari aktivitas nyata sistem</span>
              <strong>{timeline.progressPercent}%</strong>
            </div>
            <div
              className="compliance-progress-track"
              role="progressbar"
              aria-label="Progres checkpoint tugas akhir"
              aria-valuenow={timeline.progressPercent}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div
                className={`compliance-progress-fill${timeline.progressPercent === 100 ? " ok" : ""}`}
                style={{ width: `${timeline.progressPercent}%` }}
              />
            </div>
          </div>

          <div className="checkpoint-grid">
            {timeline.checkpoints.map((checkpoint) => {
              const isDone = checkpoint.status === "TERCAPAI";
              const isCurrent = timeline.activeCheckpoint === checkpoint.id;
              return (
                <div
                  key={checkpoint.id}
                  className={`checkpoint-card${isDone ? " done" : isCurrent ? " active" : ""}`}
                >
                  <div className="checkpoint-card-head">
                    <span className="checkpoint-id">{checkpoint.id}</span>
                    <span className={`status-pill ${isDone ? "compliance-pill-ok" : "compliance-pill-warn"}`}>
                      <i />
                      {isDone ? "Tercapai" : "Belum"}
                    </span>
                  </div>
                  <strong>{checkpoint.title}</strong>
                  {checkpoint.blocker && <p className="checkpoint-blocker">{checkpoint.blocker}</p>}
                  {!checkpoint.blocker && isDone && (
                    <p className="checkpoint-done-copy">Syarat tahap ini telah terpenuhi.</p>
                  )}
                </div>
              );
            })}
          </div>

          {timeline.latestDocuments.length > 0 && (
            <div className="timeline-subblock">
              <span className="eyebrow">VERSI DOKUMEN TERBARU</span>
              <div className="compact-list">
                {timeline.latestDocuments.map((doc) => (
                  <div className="compact-row" key={doc.id}>
                    <span>
                      <strong>{doc.documentType === "FINAL" ? "Naskah Final" : "Draf TA"}</strong> · v{doc.versionNumber} ({doc.fileName})
                    </span>
                    <small>{formatDateTime(doc.createdAt)}</small>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </article>

      <article className="student-supervision-card">
        <div className="student-card-top">
          <div>
            <span className="eyebrow">RIWAYAT AKTIVITAS</span>
            <h2>Timeline bimbingan &amp; revisi</h2>
          </div>
          <span className="count-chip">{timeline.timeline.length} aktivitas</span>
        </div>
        <div className="student-card-rule" />
        <div className="timeline-feed">
          {timeline.timeline.length > 0 ? (
            timeline.timeline.map((item, index) => {
              const badge = statusBadges[item.status] ?? { label: item.status, tone: "neutral" as const };
              return (
                <article className="timeline-entry" key={`${item.type}-${item.id}-${index}`}>
                  <span className="activity-marker" aria-hidden="true" />
                  <div className="timeline-entry-body">
                    <div className="timeline-entry-head">
                      <span className="eyebrow">{activityTypeLabels[item.type] || item.type}</span>
                      <span className={`status-pill ${badge.tone === "ok" ? "compliance-pill-ok" : badge.tone === "warn" ? "compliance-pill-warn" : ""}`}>
                        {badge.label}
                      </span>
                    </div>
                    <strong>{item.title}</strong>
                    <small>{item.occurredAt ? formatDateTime(item.occurredAt) : "Waktu belum tercatat"}</small>
                  </div>
                </article>
              );
            })
          ) : (
            <EmptyState title="Belum ada aktivitas tercatat">
              Aktivitas pencatatan bimbingan, unggah dokumen, revisi, dan target akan tampil kronologis di sini.
            </EmptyState>
          )}
        </div>
      </article>
    </div>
  );
}

function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}
