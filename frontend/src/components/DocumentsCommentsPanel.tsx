import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { EmptyState, ErrorBanner, LoadingState, SuccessBanner } from "./Feedback";
import { apiDownload, apiRequest, jsonBody, requireData } from "../lib/api";
import type {
  DocumentComment,
  DocumentType,
  DocumentVersion,
  SessionNote,
  UserRole,
} from "../types";

const MAX_UPLOAD_MB = 20;
const MAX_UPLOAD_BYTES = MAX_UPLOAD_MB * 1024 * 1024;

interface DocumentsCommentsPanelProps {
  role: Extract<UserRole, "STUDENT" | "SUPERVISOR">;
  documents: DocumentVersion[];
  sessions: SessionNote[];
  onRefresh: () => Promise<void>;
}

export function DocumentsCommentsPanel({
  role,
  documents,
  sessions,
  onRefresh,
}: DocumentsCommentsPanelProps) {
  const [selectedDocId, setSelectedDocId] = useState<string>("");
  const [comments, setComments] = useState<DocumentComment[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Upload state (STUDENT only)
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [documentType, setDocumentType] = useState<DocumentType>("DRAFT_TA");
  const [sessionId, setSessionId] = useState("");
  const [uploading, setUploading] = useState(false);
  const [downloadingId, setDownloadingId] = useState("");

  // Comment state (US-13)
  const [commentBody, setCommentBody] = useState("");
  const [commentRef, setCommentRef] = useState("");
  const [replyTarget, setReplyTarget] = useState<DocumentComment | null>(null);
  const [postingComment, setPostingComment] = useState(false);

  const selectedDocument = useMemo(
    () => documents.find((doc) => doc.id === selectedDocId) ?? documents[0] ?? null,
    [documents, selectedDocId],
  );

  useEffect(() => {
    if (!selectedDocument) {
      setSelectedDocId("");
      setComments([]);
      return;
    }
    if (selectedDocId !== selectedDocument.id) {
      setSelectedDocId(selectedDocument.id);
    }
  }, [selectedDocument, selectedDocId]);

  const loadComments = useCallback(async (documentId: string) => {
    setLoadingComments(true);
    setError("");
    try {
      const response = await apiRequest<DocumentComment[]>(`/api/documents/${documentId}/comments`);
      setComments(requireData(response));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Komentar dokumen gagal dimuat.");
    } finally {
      setLoadingComments(false);
    }
  }, []);

  useEffect(() => {
    if (selectedDocument) {
      void loadComments(selectedDocument.id);
    }
  }, [selectedDocument, loadComments]);

  async function handleUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    if (!uploadFile) {
      setError("Pilih berkas PDF atau DOCX terlebih dahulu.");
      return;
    }
    const lowerName = uploadFile.name.toLowerCase();
    if (!lowerName.endsWith(".pdf") && !lowerName.endsWith(".docx")) {
      setError("Format berkas harus PDF (.pdf) atau Word (.docx).");
      return;
    }
    if (uploadFile.size > MAX_UPLOAD_BYTES) {
      setError(`Ukuran berkas melebihi batas maksimal ${MAX_UPLOAD_MB} MB.`);
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("documentType", documentType);
      if (sessionId) {
        formData.append("sessionId", sessionId);
      }
      formData.append("file", uploadFile);

      const response = await apiRequest<DocumentVersion>("/api/student/documents", {
        method: "POST",
        body: formData,
      });
      const created = requireData(response);
      setUploadFile(null);
      setSessionId("");
      const fileInput = document.getElementById("sita-doc-upload-file") as HTMLInputElement | null;
      if (fileInput) fileInput.value = "";
      setSelectedDocId(created.id);
      setSuccess(
        response.message ||
          `Dokumen ${created.documentType === "FINAL" ? "Final" : "Draf TA"} v${created.versionNumber} berhasil diunggah.`,
      );
      await onRefresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Unggah dokumen gagal.");
    } finally {
      setUploading(false);
    }
  }

  async function handleDownload(doc: DocumentVersion) {
    setDownloadingId(doc.id);
    setError("");
    try {
      await apiDownload(`/api/documents/${doc.id}/download`, doc.fileName);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Gagal mengunduh dokumen.");
    } finally {
      setDownloadingId("");
    }
  }

  async function handlePostComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedDocument) return;
    setError("");
    setSuccess("");
    setPostingComment(true);
    try {
      const payload = {
        body: commentBody.trim(),
        ...(commentRef.trim() ? { reference: commentRef.trim() } : {}),
        ...(replyTarget ? { parentId: replyTarget.id } : {}),
      };
      const response = await apiRequest<DocumentComment>(
        `/api/documents/${selectedDocument.id}/comments`,
        {
          method: "POST",
          body: jsonBody(payload),
        },
      );
      setCommentBody("");
      setCommentRef("");
      setReplyTarget(null);
      setSuccess(response.message || "Komentar berhasil ditambahkan.");
      await loadComments(selectedDocument.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Komentar gagal dikirim.");
    } finally {
      setPostingComment(false);
    }
  }

  const topLevelComments = useMemo(
    () => comments.filter((comment) => !comment.parentId),
    [comments],
  );
  const repliesByParent = useMemo(() => {
    const map = new Map<string, DocumentComment[]>();
    for (const comment of comments) {
      if (!comment.parentId) continue;
      const list = map.get(comment.parentId) ?? [];
      list.push(comment);
      map.set(comment.parentId, list);
    }
    return map;
  }, [comments]);

  return (
    <div className="student-dashboard-stack">
      {error && <ErrorBanner>{error}</ErrorBanner>}
      {success && <SuccessBanner>{success}</SuccessBanner>}

      {role === "STUDENT" && (
        <article className="form-card">
          <div className="card-heading-inline">
            <div>
              <span className="eyebrow">US-14 · UNGGAH DOKUMEN BERVERSI</span>
              <h2>Unggah draf tugas akhir</h2>
            </div>
            <span className="count-chip">PDF / DOCX · Maks. {MAX_UPLOAD_MB} MB</span>
          </div>
          <form className="schedule-form" onSubmit={handleUpload} aria-labelledby="upload-form-title">
            <label className="field" htmlFor="sita-doc-type">
              <span>Kategori dokumen</span>
              <select
                id="sita-doc-type"
                value={documentType}
                onChange={(event) => setDocumentType(event.target.value as DocumentType)}
              >
                <option value="DRAFT_TA">Draf Tugas Akhir (DRAFT_TA)</option>
                <option value="FINAL">Naskah Pendukung Proposal / Sidang (FINAL)</option>
              </select>
            </label>
            <label className="field" htmlFor="sita-doc-session">
              <span>Tautkan ke sesi bimbingan (opsional)</span>
              <select
                id="sita-doc-session"
                value={sessionId}
                onChange={(event) => setSessionId(event.target.value)}
              >
                <option value="">Tidak ditautkan ke sesi tertentu</option>
                {sessions.map((session) => (
                  <option key={session.id} value={session.id}>
                    {formatDate(session.scheduledAt)} — {session.topic}
                  </option>
                ))}
              </select>
            </label>
            <label className="field field-span-2" htmlFor="sita-doc-upload-file">
              <span>Berkas dokumen (.pdf atau .docx)</span>
              <input
                id="sita-doc-upload-file"
                type="file"
                accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                required
                onChange={(event) => setUploadFile(event.target.files?.[0] ?? null)}
              />
            </label>
            <div className="field-span-2">
              <button className="button button-primary" disabled={uploading} type="submit">
                {uploading ? "Mengunggah..." : "Unggah versi baru"}
              </button>
            </div>
          </form>
        </article>
      )}

      <div className="split-workspace">
        <article className="form-card">
          <div className="card-heading-inline">
            <div>
              <span className="eyebrow">US-14 · RIWAYAT VERSI</span>
              <h2>Daftar versi dokumen</h2>
            </div>
            <span className="count-chip">{documents.length} versi</span>
          </div>
          {documents.length > 0 ? (
            <div className="compact-list">
              {documents.map((doc) => {
                const isSelected = selectedDocument?.id === doc.id;
                return (
                  <div
                    key={doc.id}
                    className={`schedule-row selectable-row${isSelected ? " selected" : ""}`}
                  >
                    <div>
                      <div className="supervision-badges">
                        <span className="provisional-pill">
                          {doc.documentType === "FINAL" ? "FINAL" : "DRAFT_TA"} · v{doc.versionNumber}
                        </span>
                        <strong>{doc.fileName}</strong>
                      </div>
                      <span>
                        {doc.uploadedBy?.fullName || "Mahasiswa"} · {formatDateTime(doc.createdAt)}
                        {doc.fileSize ? ` · ${formatBytes(doc.fileSize)}` : ""}
                      </span>
                      {doc.session && (
                        <small>
                          Sesi terkait: {doc.session.topic} ({formatDate(doc.session.scheduledAt)})
                        </small>
                      )}
                    </div>
                    <div className="row-actions">
                      <button
                        className="secondary-button"
                        type="button"
                        onClick={() => {
                          setSelectedDocId(doc.id);
                          setReplyTarget(null);
                        }}
                      >
                        {isSelected ? "Komentar aktif" : "Lihat komentar"}
                      </button>
                      <button
                        className="secondary-button"
                        type="button"
                        disabled={downloadingId === doc.id}
                        onClick={() => void handleDownload(doc)}
                      >
                        {downloadingId === doc.id ? "Mengunduh..." : "Unduh"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <EmptyState title="Belum ada dokumen yang diunggah">
              {role === "STUDENT"
                ? "Unggah draf PDF atau DOCX pertama Anda pada formulir di atas."
                : "Dokumen yang diunggah mahasiswa akan muncul berurutan per versi di sini."}
            </EmptyState>
          )}
        </article>

        <article className="form-card">
          <div className="card-heading-inline">
            <div>
              <span className="eyebrow">US-13 · DISKUSI &amp; FEEDBACK DOKUMEN</span>
              <h2>
                {selectedDocument
                  ? `Komentar ${selectedDocument.documentType} v${selectedDocument.versionNumber}`
                  : "Komentar dokumen"}
              </h2>
            </div>
            {selectedDocument && <span className="count-chip">{comments.length} komentar</span>}
          </div>

          {!selectedDocument ? (
            <EmptyState title="Pilih versi dokumen">
              Pilih salah satu versi dokumen untuk membaca atau mengirim komentar diskusi.
            </EmptyState>
          ) : (
            <>
              <form className="form-stack" onSubmit={handlePostComment}>
                {replyTarget && (
                  <div className="notice-banner reply-banner">
                    <span>
                      Membalas komentar <strong>{replyTarget.author?.fullName || "Pengguna"}</strong>: &ldquo;{replyTarget.body.slice(0, 80)}&rdquo;
                    </span>
                    <button className="text-button" type="button" onClick={() => setReplyTarget(null)}>
                      Batal balas
                    </button>
                  </div>
                )}
                {!replyTarget && (
                  <label className="field" htmlFor="sita-comment-ref">
                    <span>Referensi bagian / halaman (opsional)</span>
                    <input
                      id="sita-comment-ref"
                      maxLength={500}
                      value={commentRef}
                      onChange={(event) => setCommentRef(event.target.value)}
                      placeholder="Contoh: Bab 3, halaman 24"
                    />
                  </label>
                )}
                <label className="field" htmlFor="sita-comment-body">
                  <span>{replyTarget ? "Balasan komentar" : "Komentar / catatan tinjauan"}</span>
                  <textarea
                    id="sita-comment-body"
                    required
                    minLength={1}
                    maxLength={5000}
                    rows={3}
                    value={commentBody}
                    onChange={(event) => setCommentBody(event.target.value)}
                    placeholder="Tulis feedback, klarifikasi, atau catatan perbaikan..."
                  />
                </label>
                <div className="row-actions">
                  <button className="button button-primary" disabled={postingComment} type="submit">
                    {postingComment ? "Mengirim..." : replyTarget ? "Kirim balasan" : "Kirim komentar"}
                  </button>
                </div>
              </form>

              <div className="comment-thread-list">
                {loadingComments ? (
                  <LoadingState label="Memuat komentar dokumen..." />
                ) : topLevelComments.length > 0 ? (
                  topLevelComments.map((comment) => {
                    const replies = repliesByParent.get(comment.id) ?? [];
                    return (
                      <div className="comment-card" key={comment.id}>
                        <div className="comment-head">
                          <strong>{comment.author?.fullName || "Pengguna"}</strong>
                          <span className="role-pill">
                            {comment.author?.role === "SUPERVISOR" ? "Dosen" : "Mahasiswa"}
                          </span>
                          <small>{formatDateTime(comment.createdAt)}</small>
                        </div>
                        {comment.reference && (
                          <div className="comment-ref">Rujukan: {comment.reference}</div>
                        )}
                        <p className="comment-body">{comment.body}</p>
                        <div className="comment-actions">
                          <button
                            className="text-button"
                            type="button"
                            onClick={() => {
                              setReplyTarget(comment);
                              setCommentRef("");
                            }}
                          >
                            Balas
                          </button>
                        </div>
                        {replies.length > 0 && (
                          <div className="comment-replies">
                            {replies.map((reply) => (
                              <div className="comment-reply" key={reply.id}>
                                <div className="comment-head">
                                  <strong>{reply.author?.fullName || "Pengguna"}</strong>
                                  <span className="role-pill">
                                    {reply.author?.role === "SUPERVISOR" ? "Dosen" : "Mahasiswa"}
                                  </span>
                                  <small>{formatDateTime(reply.createdAt)}</small>
                                </div>
                                <p className="comment-body">{reply.body}</p>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })
                ) : (
                  <EmptyState title="Belum ada komentar pada versi ini">
                    Gunakan formulir di atas untuk menambahkan catatan diskusi atau klarifikasi.
                  </EmptyState>
                )}
              </div>
            </>
          )}
        </article>
      </div>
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

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
