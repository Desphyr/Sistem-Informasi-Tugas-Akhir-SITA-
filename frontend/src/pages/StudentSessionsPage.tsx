import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { EmptyState, ErrorBanner, LoadingState, SuccessBanner } from "../components/Feedback";
import { apiRequest, jsonBody, requireData } from "../lib/api";
import type { ScheduleRequest, SessionModality, SessionNote, SessionVerificationStatus } from "../types";

const verificationLabels: Record<SessionVerificationStatus, string> = {
  MENUNGGU_VERIFIKASI: "Menunggu verifikasi",
  TERVERIFIKASI: "Terverifikasi",
  PERLU_PERBAIKAN: "Perlu perbaikan",
};

export function StudentSessionsPage() {
  const [sessions, setSessions] = useState<SessionNote[]>([]);
  const [schedules, setSchedules] = useState<ScheduleRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Create / resubmit form state
  const [editingSession, setEditingSession] = useState<SessionNote | null>(null);
  const [scheduleRequestId, setScheduleRequestId] = useState("");
  const [scheduledAt, setScheduledAt] = useState("");
  const [modality, setModality] = useState<SessionModality>("OFFLINE");
  const [topic, setTopic] = useState("");
  const [discussionSummary, setDiscussionSummary] = useState("");
  const [supervisorGuidance, setSupervisorGuidance] = useState("");
  const [followUp, setFollowUp] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [sessionResponse, scheduleResponse] = await Promise.all([
        apiRequest<SessionNote[]>("/api/student/sessions"),
        apiRequest<ScheduleRequest[]>("/api/student/schedule-requests").catch(() => ({
          statusCode: 200,
          data: [] as ScheduleRequest[],
        })),
      ]);
      setSessions(requireData(sessionResponse));
      setSchedules(scheduleResponse.data ?? []);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Riwayat bimbingan gagal dimuat.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const approvedSchedules = useMemo(
    () => schedules.filter((item) => item.status === "APPROVED"),
    [schedules],
  );

  function resetForm() {
    setEditingSession(null);
    setScheduleRequestId("");
    setScheduledAt("");
    setModality("OFFLINE");
    setTopic("");
    setDiscussionSummary("");
    setSupervisorGuidance("");
    setFollowUp("");
  }

  function startEdit(session: SessionNote) {
    setEditingSession(session);
    setScheduleRequestId(session.scheduleRequestId || "");
    setScheduledAt(toLocalInput(session.scheduledAt));
    setModality(session.modality);
    setTopic(session.topic);
    setDiscussionSummary(session.discussionSummary || "");
    setSupervisorGuidance(session.supervisorGuidance || "");
    setFollowUp(session.followUp || "");
    setError("");
    setSuccess("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    const parsedDate = new Date(scheduledAt);
    if (Number.isNaN(parsedDate.getTime())) {
      setError("Tanggal dan waktu pelaksanaan bimbingan wajib diisi.");
      return;
    }
    if (parsedDate.getTime() > Date.now()) {
      setError("Waktu pelaksanaan bimbingan tidak boleh di masa depan.");
      return;
    }

    setSubmitting(true);
    try {
      const payload = {
        scheduledAt: parsedDate.toISOString(),
        modality,
        topic: topic.trim(),
        discussionSummary: discussionSummary.trim(),
        supervisorGuidance: supervisorGuidance.trim(),
        followUp: followUp.trim(),
        ...(!editingSession && scheduleRequestId ? { scheduleRequestId } : {}),
      };

      const response = editingSession
        ? await apiRequest<SessionNote>(`/api/student/sessions/${editingSession.id}`, {
            method: "PATCH",
            body: jsonBody(payload),
          })
        : await apiRequest<SessionNote>("/api/student/sessions", {
            method: "POST",
            body: jsonBody(payload),
          });

      resetForm();
      setSuccess(
        response.message ||
          (editingSession
            ? "Catatan bimbingan berhasil diperbarui dan dikirim ulang untuk verifikasi."
            : "Catatan bimbingan berhasil dikirim dan menunggu verifikasi dosen."),
      );
      await loadData();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Catatan bimbingan gagal disimpan.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section>
      <div className="page-heading">
        <div>
          <span className="eyebrow">PORTAL MAHASISWA · SPRINT 3 (US-11 &amp; US-12)</span>
          <h1>Catatan &amp; hasil bimbingan</h1>
          <p>Catat hasil diskusi, arahan dosen, dan tindak lanjut bimbingan untuk diverifikasi oleh pembimbing.</p>
        </div>
      </div>

      {error && <ErrorBanner>{error}</ErrorBanner>}
      {success && <SuccessBanner>{success}</SuccessBanner>}

      <article className="form-card">
        <div className="card-heading-inline">
          <div>
            <span className="eyebrow">
              {editingSession ? "PERBAIKAN CATATAN (PERLU PERBAIKAN)" : "US-11 · FORMULIR HASIL BIMBINGAN"}
            </span>
            <h2>{editingSession ? `Perbaiki catatan: ${editingSession.topic}` : "Catat hasil bimbingan baru"}</h2>
          </div>
          {editingSession && (
            <button className="secondary-button" type="button" onClick={resetForm}>
              Batal perbaiki
            </button>
          )}
        </div>

        <form className="schedule-form" onSubmit={handleSubmit}>
          {!editingSession && (
            <label className="field field-span-2" htmlFor="session-schedule-link">
              <span>Tautkan ke jadwal disetujui (opsional)</span>
              <select
                id="session-schedule-link"
                value={scheduleRequestId}
                onChange={(event) => {
                  const id = event.target.value;
                  setScheduleRequestId(id);
                  const chosen = approvedSchedules.find((item) => item.id === id);
                  if (chosen) {
                    setTopic(chosen.topic);
                    if (new Date(chosen.startsAt).getTime() <= Date.now()) {
                      setScheduledAt(toLocalInput(chosen.startsAt));
                    }
                  }
                }}
              >
                <option value="">Sesi langsung / tanpa jadwal pengajuan (ad-hoc)</option>
                {approvedSchedules.map((item) => (
                  <option key={item.id} value={item.id}>
                    {formatDateTime(item.startsAt)} — {item.topic}
                  </option>
                ))}
              </select>
            </label>
          )}

          <label className="field" htmlFor="session-scheduled-at">
            <span>Waktu pelaksanaan bimbingan</span>
            <input
              id="session-scheduled-at"
              type="datetime-local"
              required
              value={scheduledAt}
              onChange={(event) => setScheduledAt(event.target.value)}
            />
          </label>

          <label className="field" htmlFor="session-modality">
            <span>Moda pelaksanaan</span>
            <select
              id="session-modality"
              value={modality}
              onChange={(event) => setModality(event.target.value as SessionModality)}
            >
              <option value="OFFLINE">Offline (Tatap muka)</option>
              <option value="ONLINE">Online (Daring)</option>
            </select>
          </label>

          <label className="field field-span-2" htmlFor="session-topic">
            <span>Topik bimbingan (3–500 karakter)</span>
            <input
              id="session-topic"
              required
              minLength={3}
              maxLength={500}
              value={topic}
              onChange={(event) => setTopic(event.target.value)}
              placeholder="Contoh: Review Bab 1 dan penyelarasan rumusan masalah"
            />
          </label>

          <label className="field field-span-2" htmlFor="session-discussion">
            <span>Hasil diskusi</span>
            <textarea
              id="session-discussion"
              required
              minLength={1}
              maxLength={5000}
              rows={3}
              value={discussionSummary}
              onChange={(event) => setDiscussionSummary(event.target.value)}
              placeholder="Ringkasan poin yang dibahas selama sesi bimbingan..."
            />
          </label>

          <label className="field field-span-2" htmlFor="session-guidance">
            <span>Catatan arahan dosen</span>
            <textarea
              id="session-guidance"
              required
              minLength={1}
              maxLength={5000}
              rows={3}
              value={supervisorGuidance}
              onChange={(event) => setSupervisorGuidance(event.target.value)}
              placeholder="Arahan, koreksi, atau masukan dari dosen pembimbing..."
            />
          </label>

          <label className="field field-span-2" htmlFor="session-followup">
            <span>Rencana tindak lanjut</span>
            <textarea
              id="session-followup"
              required
              minLength={1}
              maxLength={5000}
              rows={3}
              value={followUp}
              onChange={(event) => setFollowUp(event.target.value)}
              placeholder="Langkah konkret yang akan dikerjakan sebelum sesi berikutnya..."
            />
          </label>

          <div className="field-span-2 row-actions">
            <button className="button button-primary" disabled={submitting} type="submit">
              {submitting
                ? "Mengirim..."
                : editingSession
                  ? "Kirim ulang catatan perbaikan"
                  : "Kirim catatan bimbingan"}
            </button>
          </div>
        </form>
      </article>

      <article className="form-card">
        <div className="card-heading-inline">
          <div>
            <span className="eyebrow">RIWAYAT LOGBOOK &amp; VERIFIKASI</span>
            <h2>Daftar sesi bimbingan</h2>
          </div>
          <span className="count-chip">{sessions.length} sesi</span>
        </div>

        {loading ? (
          <LoadingState label="Memuat riwayat sesi bimbingan..." />
        ) : sessions.length > 0 ? (
          <div className="compact-list">
            {sessions.map((session) => (
              <article className="session-card" key={session.id}>
                <div className="session-card-head">
                  <div>
                    <div className="supervision-badges">
                      <span
                        className={`status-pill ${
                          session.verificationStatus === "TERVERIFIKASI"
                            ? "compliance-pill-ok"
                            : session.verificationStatus === "PERLU_PERBAIKAN"
                              ? "compliance-pill-warn"
                              : ""
                        }`}
                      >
                        <i />
                        {verificationLabels[session.verificationStatus]}
                      </span>
                      <span className="provisional-pill">{session.modality}</span>
                    </div>
                    <h3>{session.topic}</h3>
                    <small>
                      Pelaksanaan: {formatDateTime(session.scheduledAt)} · Dikirim:{" "}
                      {formatDateTime(session.submittedAt)}
                    </small>
                  </div>
                  {session.verificationStatus === "PERLU_PERBAIKAN" && (
                    <button
                      className="button button-secondary"
                      type="button"
                      onClick={() => startEdit(session)}
                    >
                      Perbaiki &amp; kirim ulang
                    </button>
                  )}
                </div>

                <div className="session-notes-grid">
                  <div>
                    <span className="eyebrow">HASIL DISKUSI</span>
                    <p>{session.discussionSummary || "—"}</p>
                  </div>
                  <div>
                    <span className="eyebrow">ARAHAN DOSEN</span>
                    <p>{session.supervisorGuidance || "—"}</p>
                  </div>
                  <div>
                    <span className="eyebrow">TINDAK LANJUT</span>
                    <p>{session.followUp || "—"}</p>
                  </div>
                </div>

                {(session.supervisorFeedback || session.verifiedBy) && (
                  <div
                    className={`feedback-box${
                      session.verificationStatus === "PERLU_PERBAIKAN" ? " warn" : " ok"
                    }`}
                  >
                    <strong>
                      Feedback Dosen
                      {session.verifiedBy ? ` (${session.verifiedBy.fullName})` : ""}:
                    </strong>
                    <p>{session.supervisorFeedback || "Catatan bimbingan terverifikasi tanpa catatan tambahan."}</p>
                    {session.verifiedAt && (
                      <small>Ditinjau pada {formatDateTime(session.verifiedAt)}</small>
                    )}
                  </div>
                )}
              </article>
            ))}
          </div>
        ) : (
          <EmptyState title="Belum ada catatan bimbingan">
            Kirim catatan sesi bimbingan pertama Anda menggunakan formulir di atas.
          </EmptyState>
        )}
      </article>
    </section>
  );
}

function formatDateTime(value: string): string {
  return new Intl.DateTimeFormat("id-ID", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function toLocalInput(value: string): string {
  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}
