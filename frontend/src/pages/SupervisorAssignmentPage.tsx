import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { EmptyState, ErrorBanner, LoadingState, SuccessBanner } from "../components/Feedback";
import { apiRequest, jsonBody, requireData } from "../lib/api";
import type { Supervision, User, UserListResponse, UserRole } from "../types";

type AssignmentDialogState = { mode: "assign" } | { mode: "title"; supervision: Supervision } | null;

const titleStatusLabels = {
  PROVISIONAL: "Judul sementara",
  REVISED: "Judul revisi",
  APPROVED: "Disetujui",
} as const;

export function SupervisorAssignmentPage() {
  const [students, setStudents] = useState<User[]>([]);
  const [supervisors, setSupervisors] = useState<User[]>([]);
  const [supervisions, setSupervisions] = useState<Supervision[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [dialog, setDialog] = useState<AssignmentDialogState>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [studentList, supervisorList, supervisionResponse] = await Promise.all([
        getAllUsers("STUDENT"),
        getAllUsers("SUPERVISOR"),
        apiRequest<{ supervisions: Supervision[] }>("/api/admin/supervisions"),
      ]);
      setStudents(studentList);
      setSupervisors(supervisorList);
      setSupervisions(requireData(supervisionResponse).supervisions);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Data penetapan pembimbing gagal dimuat.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void loadData(); }, [loadData]);

  const assignedStudentIds = useMemo(() => new Set(supervisions.map((item) => item.studentId)), [supervisions]);
  const availableStudents = useMemo(
    () => students.filter((student) => !assignedStudentIds.has(student.id)),
    [students, assignedStudentIds],
  );

  async function submitAssignment(input: { studentId: string; supervisorId: string; thesisTitle: string }) {
    setError("");
    setSuccess("");
    try {
      const response = await apiRequest<{ supervision: Supervision }>("/api/admin/supervisions", {
        method: "POST",
        body: jsonBody(input),
      });
      const data = requireData(response);
      setDialog(null);
      setSuccess(response.message || `Pembimbing untuk ${data.supervision.student?.fullName || "mahasiswa"} berhasil ditetapkan.`);
      await loadData();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Penetapan pembimbing gagal.");
    }
  }

  async function updateTitle(supervision: Supervision, thesisTitle: string) {
    setError("");
    setSuccess("");
    try {
      const response = await apiRequest<{ supervision: Supervision }>(
        `/api/admin/supervisions/${supervision.id}/title`,
        { method: "PATCH", body: jsonBody({ thesisTitle }) },
      );
      const data = requireData(response);
      setDialog(null);
      setSuccess(response.message || `Judul untuk ${data.supervision.student?.fullName || "mahasiswa"} berhasil diperbarui.`);
      await loadData();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Judul tugas akhir gagal diperbarui.");
    }
  }

  return (
    <section>
      <div className="page-heading">
        <div><span className="eyebrow">ADMINISTRASI BIMBINGAN</span><h1>Dosen pembimbing</h1><p>Tetapkan dosen pembimbing aktif dan catat judul awal tugas akhir.</p></div>
        <button className="button button-primary" type="button" disabled={availableStudents.length === 0 || supervisors.length === 0} onClick={() => { setError(""); setDialog({ mode: "assign" }); }}>
          <span aria-hidden="true">＋</span> Buat penetapan
        </button>
      </div>
      {success && <SuccessBanner>{success}</SuccessBanner>}
      {error && <ErrorBanner>{error}</ErrorBanner>}
      <div className="assignment-summary">
        <div><span className="summary-icon summary-students">M</span><span><small>Mahasiswa belum dibimbing</small><strong>{loading ? "—" : availableStudents.length}</strong></span></div>
        <div><span className="summary-icon summary-supervisors">D</span><span><small>Dosen pembimbing aktif</small><strong>{loading ? "—" : supervisors.length}</strong></span></div>
        <div><span className="summary-icon summary-assignments">P</span><span><small>Penetapan tercatat</small><strong>{loading ? "—" : supervisions.length}</strong></span></div>
      </div>
      {!loading && supervisors.length === 0 && (
        <div className="notice-banner">Belum ada dosen pembimbing aktif yang tersedia. Tambahkan akun dosen melalui Manajemen pengguna.</div>
      )}
      {!loading && availableStudents.length === 0 && students.length > 0 && (
        <div className="notice-banner">Semua mahasiswa aktif yang tersedia telah memiliki penetapan pembimbing.</div>
      )}
      <div className="table-card">
        <div className="section-card-heading"><div><h2>Daftar penetapan</h2><p>Judul dan relasi pembimbing sesuai data API.</p></div><span className="count-chip">{supervisions.length} total</span></div>
        {loading ? <LoadingState label="Memuat mahasiswa, dosen, dan penetapan..." /> : (
          <>
            <div className="table-scroll">
              <table>
                <thead><tr><th>Mahasiswa</th><th>Dosen pembimbing</th><th>Judul tugas akhir</th><th>Mulai</th><th><span className="sr-only">Aksi</span></th></tr></thead>
                <tbody>
                  {supervisions.map((item) => (
                    <tr key={item.id}>
                      <td><div className="table-person"><span className="avatar avatar-table">{(item.student?.fullName || "M").slice(0, 1)}</span><span><strong>{item.student?.fullName || "Data mahasiswa tidak tersedia"}</strong><small>{item.student?.identifierNumber || item.student?.email || item.studentId}</small></span></div></td>
                      <td><div className="table-person"><span className="avatar avatar-table avatar-violet">{(item.supervisor?.fullName || "D").slice(0, 1)}</span><span><strong>{item.supervisor?.fullName || "Data dosen tidak tersedia"}</strong><small>{item.supervisor?.identifierNumber || item.supervisor?.email || item.supervisorId}</small></span></div></td>
                      <td className="title-cell">
                        {item.thesisTitle ? <><span>{item.thesisTitle}</span><small className="title-status">{titleStatusLabels[item.thesisTitleStatus] || item.thesisTitleStatus}</small></> : <span className="muted">Judul belum dicatat</span>}
                      </td>
                      <td className="nowrap">{new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(new Date(item.startedAt))}</td>
                      <td><button className="text-button" type="button" onClick={() => { setError(""); setDialog({ mode: "title", supervision: item }); }}>Kelola judul</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!supervisions.length && <EmptyState title="Belum ada penetapan">Buat penetapan setelah data mahasiswa dan dosen aktif tersedia.</EmptyState>}
          </>
        )}
      </div>
      {dialog?.mode === "assign" && (
        <AssignmentDialog students={availableStudents} supervisors={supervisors} error={error} onClose={() => setDialog(null)} onSubmit={submitAssignment} />
      )}
      {dialog?.mode === "title" && (
        <TitleDialog supervision={dialog.supervision} error={error} onClose={() => setDialog(null)} onSubmit={(title) => updateTitle(dialog.supervision, title)} />
      )}
    </section>
  );
}

async function getAllUsers(role: UserRole): Promise<User[]> {
  const users: User[] = [];
  let offset = 0;
  let total = 0;
  do {
    const params = new URLSearchParams({ role, isActive: "true", limit: "200", offset: String(offset) });
    const response = await apiRequest<UserListResponse>(`/api/admin/users?${params.toString()}`);
    const page = requireData(response);
    users.push(...page.users);
    total = page.pagination.total;
    offset += page.pagination.limit;
  } while (offset < total);
  return users;
}

function AssignmentDialog({
  students,
  supervisors,
  error,
  onClose,
  onSubmit,
}: {
  students: User[];
  supervisors: User[];
  error: string;
  onClose: () => void;
  onSubmit: (data: { studentId: string; supervisorId: string; thesisTitle: string }) => Promise<void>;
}) {
  const [studentId, setStudentId] = useState(students[0]?.id || "");
  const [supervisorId, setSupervisorId] = useState(supervisors[0]?.id || "");
  const [thesisTitle, setThesisTitle] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    try {
      await onSubmit({ studentId, supervisorId, thesisTitle });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="assignment-dialog-title">
        <div className="modal-heading"><div><span className="eyebrow">PENETAPAN BARU</span><h2 id="assignment-dialog-title">Tentukan pembimbing</h2></div><button className="close-button" onClick={onClose} type="button" aria-label="Tutup">×</button></div>
        {error && <ErrorBanner>{error}</ErrorBanner>}
        <form className="form-stack" onSubmit={submit}>
          <label className="field"><span>Mahasiswa aktif</span><select required value={studentId} onChange={(event) => setStudentId(event.target.value)}><option value="" disabled>Pilih mahasiswa</option>{students.map((student) => <option key={student.id} value={student.id}>{student.fullName} · {student.identifierNumber || student.email}</option>)}</select></label>
          <label className="field"><span>Dosen pembimbing aktif</span><select required value={supervisorId} onChange={(event) => setSupervisorId(event.target.value)}><option value="" disabled>Pilih dosen</option>{supervisors.map((supervisor) => <option key={supervisor.id} value={supervisor.id}>{supervisor.fullName} · {supervisor.identifierNumber || supervisor.email}</option>)}</select></label>
          <label className="field"><span>Judul awal tugas akhir</span><textarea minLength={5} rows={3} required value={thesisTitle} onChange={(event) => setThesisTitle(event.target.value)} placeholder="Masukkan judul, minimal 5 karakter" /></label>
          <div className="status-explainer"><span className="provisional-pill">Judul sementara</span><span>Status awal ditetapkan otomatis oleh backend.</span></div>
          <div className="modal-actions"><button className="button button-secondary" type="button" onClick={onClose}>Batal</button><button className="button button-primary" disabled={saving || !students.length || !supervisors.length} type="submit">{saving ? "Menetapkan..." : "Tetapkan pembimbing"}</button></div>
        </form>
      </section>
    </div>
  );
}

function TitleDialog({
  supervision,
  error,
  onClose,
  onSubmit,
}: {
  supervision: Supervision;
  error: string;
  onClose: () => void;
  onSubmit: (title: string) => Promise<void>;
}) {
  const [thesisTitle, setThesisTitle] = useState(supervision.thesisTitle || "");
  const [saving, setSaving] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    try {
      await onSubmit(thesisTitle);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="title-dialog-title">
        <div className="modal-heading"><div><span className="eyebrow">DATA TUGAS AKHIR</span><h2 id="title-dialog-title">Kelola judul</h2><p>{supervision.student?.fullName || supervision.studentId}</p></div><button className="close-button" onClick={onClose} type="button" aria-label="Tutup">×</button></div>
        {error && <ErrorBanner>{error}</ErrorBanner>}
        <form className="form-stack" onSubmit={submit}>
          <label className="field"><span>Judul tugas akhir</span><textarea minLength={5} rows={4} required value={thesisTitle} onChange={(event) => setThesisTitle(event.target.value)} /></label>
          <div className="status-explainer"><span className="provisional-pill">{titleStatusLabels[supervision.thesisTitleStatus] || supervision.thesisTitleStatus}</span><span>Status mengikuti data yang dikembalikan API.</span></div>
          <div className="modal-actions"><button className="button button-secondary" type="button" onClick={onClose}>Batal</button><button className="button button-primary" disabled={saving} type="submit">{saving ? "Menyimpan..." : "Simpan judul"}</button></div>
        </form>
      </section>
    </div>
  );
}
