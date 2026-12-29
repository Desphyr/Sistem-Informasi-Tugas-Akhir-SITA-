import { useMemo, useState, type FormEvent } from "react";
import { EmptyState, ErrorBanner, SuccessBanner } from "./Feedback";
import { apiRequest, jsonBody } from "../lib/api";
import type {
  DocumentVersion,
  RevisionCategory,
  RevisionItem,
  RevisionStatus,
  SessionNote,
  UserRole,
} from "../types";

const categoryLabels: Record<RevisionCategory, string> = {
  RINGAN: "Ringan",
  MAYOR: "Mayor",
  LAINNYA: "Lainnya",
};

const statusLabels: Record<RevisionStatus, string> = {
  OPEN: "Belum dikerjakan",
  IN_PROGRESS: "Dikerjakan",
  AWAITING_REVIEW: "Menunggu review",
  COMPLETED: "Selesai",
};

interface RevisionsPanelProps {
  role: Extract<UserRole, "STUDENT" | "SUPERVISOR">;
  studentId?: string;
  revisions: RevisionItem[];
  sessions: SessionNote[];
  documents: DocumentVersion[];
  onRefresh: () => Promise<void>;
}

export function RevisionsPanel({
  role,
  studentId,
  revisions,
  sessions,
  documents,
  onRefresh,
}: RevisionsPanelProps) {
  const [categoryFilter, setCategoryFilter] = useState<"ALL" | RevisionCategory>("ALL");
  const [statusFilter, setStatusFilter] = useState<"ALL" | RevisionStatus>("ALL");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [busyId, setBusyId] = useState("");

  // Supervisor create revision state
  const [newSessionId, setNewSessionId] = useState(sessions[0]?.id || "");
  const [newDocumentId, setNewDocumentId] = useState("");
  const [newCategory, setNewCategory] = useState<RevisionCategory>("MAYOR");
  const [newDescription, setNewDescription] = useState("");
  const [creating, setCreating] = useState(false);

  // Per-revision inputs for transitions
  const [docSelectionByRevision, setDocSelectionByRevision] = useState<Record<string, string>>({});
  const [noteByRevision, setNoteByRevision] = useState<Record<string, string>>({});

  const filteredRevisions = useMemo(
    () =>
      revisions.filter(
        (item) =>
          (categoryFilter === "ALL" || item.category === categoryFilter) &&
          (statusFilter === "ALL" || item.status === statusFilter),
      ),
    [revisions, categoryFilter, statusFilter],
  );

  async function createRevision(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (role !== "SUPERVISOR" || !studentId) return;
    setError("");
    setSuccess("");
    const targetSessionId = newSessionId || sessions[0]?.id || "";
    if (!targetSessionId) {
      setError("Minimal harus ada satu sesi bimbingan sebelum membuat butir revisi.");
      return;
    }
    setCreating(true);
    try {
      const response = await apiRequest(`/api/lecturer/students/${studentId}/revisions`, {
        method: "POST",
        body: jsonBody({
          sessionId: targetSessionId,
          category: newCategory,
          description: newDescription.trim(),
          ...(newDocumentId ? { documentId: newDocumentId } : {}),
        }),
      });
      setNewDescription("");
      setNewDocumentId("");
      setSuccess(response.message || "Butir revisi berhasil ditambahkan.");
      await onRefresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Gagal menambahkan butir revisi.");
    } finally {
      setCreating(false);
    }
  }

  async function updateStatus(
    revision: RevisionItem,
    nextStatus: RevisionStatus,
    options?: { documentId?: string; note?: string },
  ) {
    setError("");
    setSuccess("");
    if (nextStatus === "AWAITING_REVIEW" && !options?.documentId) {
      setError("Pilih dokumen versi perbaikan sebelum mengajukan review revisi.");
      return;
    }
    setBusyId(revision.id);
    try {
      const response = await apiRequest(`/api/revisions/${revision.id}/status`, {
        method: "PATCH",
        body: jsonBody({
          status: nextStatus,
          ...(options?.documentId ? { documentId: options.documentId } : {}),
          ...(options?.note?.trim() ? { note: options.note.trim() } : {}),
        }),
      });
      setSuccess(response.message || "Status revisi berhasil diperbarui.");
      setNoteByRevision((current) => ({ ...current, [revision.id]: "" }));
      await onRefresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Gagal memperbarui status revisi.");
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className="student-dashboard-stack">
      {error && <ErrorBanner>{error}</ErrorBanner>}
      {success && <SuccessBanner>{success}</SuccessBanner>}

      {role === "SUPERVISOR" && (
        <article className="form-card">
          <div className="card-heading-inline">
            <div>
              <span className="eyebrow">US-15 · TAMBAH BUTIR REVISI</span>
              <h2>Buat arahan revisi berkategori</h2>
            </div>
            <span className="count-chip">{sessions.length} sesi tersedia</span>
          </div>
          {sessions.length === 0 ? (
            <EmptyState title="Belum ada sesi bimbingan">
              Butir revisi ditautkan ke sesi bimbingan. Tunggu atau catat sesi bimbingan terlebih dahulu.
            </EmptyState>
          ) : (
            <form className="schedule-form" onSubmit={createRevision}>
              <label className="field" htmlFor="rev-session">
                <span>Sesi bimbingan sumber</span>
                <select
                  id="rev-session"
                  required
                  value={newSessionId || sessions[0]?.id || ""}
                  onChange={(event) => setNewSessionId(event.target.value)}
                >
                  {sessions.map((session) => (
                    <option key={session.id} value={session.id}>
                      {formatDate(session.scheduledAt)} — {session.topic}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field" htmlFor="rev-category">
                <span>Kategori revisi</span>
                <select
                  id="rev-category"
                  value={newCategory}
                  onChange={(event) => setNewCategory(event.target.value as RevisionCategory)}
                >
                  <option value="MAYOR">Mayor (Metodologi, analisis, struktur bab)</option>
                  <option value="RINGAN">Ringan (Typo, format, tata bahasa, sitasi)</option>
                  <option value="LAINNYA">Lainnya (Administrasi, data pendukung)</option>
                </select>
              </label>
              <label className="field field-span-2" htmlFor="rev-doc">
                <span>Tautkan dokumen yang ditinjau (opsional)</span>
                <select
                  id="rev-doc"
                  value={newDocumentId}
                  onChange={(event) => setNewDocumentId(event.target.value)}
                >
                  <option value="">Tidak ditautkan ke dokumen tertentu</option>
                  {documents.map((doc) => (
                    <option key={doc.id} value={doc.id}>
                      {doc.documentType} v{doc.versionNumber} — {doc.fileName}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field field-span-2" htmlFor="rev-desc">
                <span>Deskripsi perbaikan</span>
                <textarea
                  id="rev-desc"
                  required
                  minLength={3}
                  maxLength={5000}
                  rows={3}
                  value={newDescription}
                  onChange={(event) => setNewDescription(event.target.value)}
                  placeholder="Jelaskan butir perbaikan yang harus dilakukan mahasiswa..."
                />
              </label>
              <div className="field-span-2">
                <button className="button button-primary" disabled={creating} type="submit">
                  {creating ? "Menyimpan..." : "Tambah butir revisi"}
                </button>
              </div>
            </form>
          )}
        </article>
      )}

      <article className="form-card">
        <div className="card-heading-inline">
          <div>
            <span className="eyebrow">US-15 · DAFTAR &amp; STATE MACHINE REVISI</span>
            <h2>Daftar perbaikan naskah</h2>
          </div>
          <div className="filter-group">
            <select
              aria-label="Filter kategori revisi"
              value={categoryFilter}
              onChange={(event) => setCategoryFilter(event.target.value as "ALL" | RevisionCategory)}
            >
              <option value="ALL">Semua kategori</option>
              <option value="MAYOR">Mayor</option>
              <option value="RINGAN">Ringan</option>
              <option value="LAINNYA">Lainnya</option>
            </select>
            <select
              aria-label="Filter status revisi"
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value as "ALL" | RevisionStatus)}
            >
              <option value="ALL">Semua status</option>
              <option value="OPEN">Belum dikerjakan</option>
              <option value="IN_PROGRESS">Dikerjakan</option>
              <option value="AWAITING_REVIEW">Menunggu review</option>
              <option value="COMPLETED">Selesai</option>
            </select>
          </div>
        </div>

        {filteredRevisions.length > 0 ? (
          <div className="compact-list">
            {filteredRevisions.map((item) => {
              const chosenDocId =
                docSelectionByRevision[item.id] ?? item.documentId ?? documents[0]?.id ?? "";
              const noteValue = noteByRevision[item.id] ?? "";
              const isBusy = busyId === item.id;
              return (
                <article className="revision-card" key={item.id}>
                  <div className="revision-head">
                    <div className="supervision-badges">
                      <span className={`category-pill category-${item.category.toLowerCase()}`}>
                        {categoryLabels[item.category]}
                      </span>
                      <span
                        className={`status-pill ${
                          item.status === "COMPLETED"
                            ? "compliance-pill-ok"
                            : item.status === "AWAITING_REVIEW"
                              ? "compliance-pill-warn"
                              : ""
                        }`}
                      >
                        <i />
                        {statusLabels[item.status]}
                      </span>
                    </div>
                    <small>{formatDate(item.createdAt)}</small>
                  </div>

                  <p className="revision-desc">{item.description}</p>
                  <div className="revision-meta">
                    {item.session && (
                      <span>
                        Sesi: <strong>{item.session.topic}</strong> ({formatDate(item.session.scheduledAt)})
                      </span>
                    )}
                    {item.document && (
                      <span>
                        Dokumen: <strong>{item.document.documentType} v{item.document.versionNumber}</strong> ({item.document.fileName})
                      </span>
                    )}
                  </div>

                  {role === "STUDENT" && item.status === "OPEN" && (
                    <div className="revision-actions">
                      <button
                        className="button button-secondary"
                        type="button"
                        disabled={isBusy}
                        onClick={() => void updateStatus(item, "IN_PROGRESS")}
                      >
                        {isBusy ? "Memproses..." : "Mulai kerjakan"}
                      </button>
                    </div>
                  )}

                  {role === "STUDENT" && item.status === "IN_PROGRESS" && (
                    <div className="revision-actions revision-action-row">
                      <label className="field">
                        <span>Dokumen versi perbaikan (wajib untuk ajukan review)</span>
                        <select
                          value={chosenDocId}
                          onChange={(event) =>
                            setDocSelectionByRevision((current) => ({
                              ...current,
                              [item.id]: event.target.value,
                            }))
                          }
                        >
                          <option value="">Pilih versi dokumen yang sudah diunggah</option>
                          {documents.map((doc) => (
                            <option key={doc.id} value={doc.id}>
                              {doc.documentType} v{doc.versionNumber} — {doc.fileName}
                            </option>
                          ))}
                        </select>
                      </label>
                      <button
                        className="button button-primary"
                        type="button"
                        disabled={isBusy || !documents.length}
                        onClick={() =>
                          void updateStatus(item, "AWAITING_REVIEW", {
                            documentId: chosenDocId,
                            note: "Dokumen perbaikan diunggah untuk ditinjau.",
                          })
                        }
                      >
                        {isBusy ? "Mengirim..." : "Ajukan review dosen"}
                      </button>
                    </div>
                  )}

                  {role === "SUPERVISOR" && item.status === "AWAITING_REVIEW" && (
                    <div className="revision-actions revision-action-row">
                      <label className="field">
                        <span>Catatan tinjauan dosen (opsional)</span>
                        <input
                          maxLength={500}
                          value={noteValue}
                          onChange={(event) =>
                            setNoteByRevision((current) => ({
                              ...current,
                              [item.id]: event.target.value,
                            }))
                          }
                          placeholder="Catatan persetujuan atau alasan pengembalian..."
                        />
                      </label>
                      <div className="row-actions">
                        <button
                          className="button button-secondary"
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void updateStatus(item, "IN_PROGRESS", { note: noteValue })
                          }
                        >
                          Kembalikan ke dikerjakan
                        </button>
                        <button
                          className="button button-primary"
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            void updateStatus(item, "COMPLETED", { note: noteValue })
                          }
                        >
                          {isBusy ? "Menyimpan..." : "Tandai selesai"}
                        </button>
                      </div>
                    </div>
                  )}

                  {item.history.length > 0 && (
                    <details className="revision-history">
                      <summary>Riwayat perubahan status ({item.history.length})</summary>
                      <ul>
                        {item.history.map((entry, idx) => (
                          <li key={entry.id || `${item.id}-hist-${idx}`}>
                            <strong>{statusLabels[entry.status] || entry.status}</strong>
                            {entry.previousStatus
                              ? ` (dari ${statusLabels[entry.previousStatus] || entry.previousStatus})`
                              : ""}
                            {entry.changedBy ? ` · ${entry.changedBy.fullName}` : ""}
                            {` · ${formatDateTime(entry.createdAt)}`}
                            {entry.note ? ` — "${entry.note}"` : ""}
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                </article>
              );
            })}
          </div>
        ) : (
          <EmptyState title="Belum ada butir revisi">
            {revisions.length > 0
              ? "Tidak ada revisi yang cocok dengan filter kategori/status yang dipilih."
              : "Butir revisi dari dosen pembimbing akan tampil di sini."}
          </EmptyState>
        )}
      </article>
    </div>
  );
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(new Date(value));
}

function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}
