import { useEffect, useState, type FormEvent } from "react";
import { EmptyState, ErrorBanner, LoadingState } from "../components/Feedback";
import { apiRequest, jsonBody, requireData } from "../lib/api";
import type {
  AvailabilitySlot,
  ScheduleRequest,
  SchedulingNotification,
  Supervision,
  TargetDate,
} from "../types";

interface LecturerSupervisions {
  totalStudents: number;
  supervisions: Supervision[];
}

export function SchedulingPage({ role }: { role: "SUPERVISOR" | "STUDENT" }) {
  const [availability, setAvailability] = useState<AvailabilitySlot[]>([]);
  const [schedules, setSchedules] = useState<ScheduleRequest[]>([]);
  const [targets, setTargets] = useState<TargetDate[]>([]);
  const [notifications, setNotifications] = useState<SchedulingNotification[]>([]);
  const [supervisions, setSupervisions] = useState<Supervision[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState("");

  const [slotStart, setSlotStart] = useState("");
  const [slotEnd, setSlotEnd] = useState("");
  const [scheduleStart, setScheduleStart] = useState("");
  const [scheduleEnd, setScheduleEnd] = useState("");
  const [scheduleTopic, setScheduleTopic] = useState("");
  const [selectedSlot, setSelectedSlot] = useState("");
  const [editSchedule, setEditSchedule] = useState<ScheduleRequest | null>(null);
  const [targetTitle, setTargetTitle] = useState("");
  const [targetAt, setTargetAt] = useState("");
  const [targetSupervisionId, setTargetSupervisionId] = useState("");

  async function reload() {
    setError("");
    setLoaded(false);
    const availabilityPath = role === "SUPERVISOR" ? "/api/supervisor/availability" : "/api/student/availability";
    const schedulePath = role === "SUPERVISOR" ? "/api/supervisor/schedule-requests" : "/api/student/schedule-requests";
    try {
      const [availabilityResult, scheduleResult, targetResult, notificationResult] = await Promise.all([
        apiRequest<AvailabilitySlot[]>(availabilityPath).then(requireData),
        apiRequest<ScheduleRequest[]>(schedulePath).then(requireData),
        apiRequest<TargetDate[]>("/api/supervision/targets").then(requireData),
        apiRequest<SchedulingNotification[]>("/api/notifications").then(requireData),
      ]);
      setAvailability(availabilityResult);
      setSchedules(scheduleResult);
      setTargets(targetResult);
      setNotifications(notificationResult);
      if (role === "SUPERVISOR") {
        const lecturerResult = await apiRequest<LecturerSupervisions>("/api/lecturer/students").then(requireData);
        setSupervisions(lecturerResult.supervisions);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Data jadwal gagal dimuat.");
    } finally {
      setLoaded(true);
    }
  }

  useEffect(() => {
    void reload();
  }, [role]);

  async function runAction(key: string, action: () => Promise<void>, success: string) {
    setBusy(key);
    setError("");
    setNotice("");
    try {
      await action();
      setNotice(success);
      await reload();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Perubahan gagal disimpan.");
    } finally {
      setBusy("");
    }
  }

  async function createAvailability(event: FormEvent) {
    event.preventDefault();
    await runAction("availability", async () => {
      await apiRequest("/api/supervisor/availability", {
        method: "POST",
        body: jsonBody({ startsAt: new Date(slotStart).toISOString(), endsAt: new Date(slotEnd).toISOString() }),
      });
      setSlotStart("");
      setSlotEnd("");
    }, "Ketersediaan berhasil ditambahkan.");
  }

  async function createSchedule(event: FormEvent) {
    event.preventDefault();
    await runAction("schedule-create", async () => {
      const body = selectedSlot
        ? { availabilitySlotId: selectedSlot, topic: scheduleTopic }
        : {
            startsAt: new Date(scheduleStart).toISOString(),
            endsAt: new Date(scheduleEnd).toISOString(),
            topic: scheduleTopic,
          };
      await apiRequest("/api/student/schedule-requests", { method: "POST", body: jsonBody(body) });
      setScheduleTopic("");
      setScheduleStart("");
      setScheduleEnd("");
      setSelectedSlot("");
    }, "Rencana jadwal berhasil dicatat.");
  }

  async function updateSchedule(event: FormEvent) {
    event.preventDefault();
    if (!editSchedule) return;
    await runAction(`schedule-${editSchedule.id}`, async () => {
      await apiRequest(`/api/${role === "SUPERVISOR" ? "supervisor" : "student"}/schedule-requests/${editSchedule.id}`, {
        method: "PATCH",
        body: jsonBody({
          startsAt: new Date(scheduleStart).toISOString(),
          endsAt: new Date(scheduleEnd).toISOString(),
          topic: scheduleTopic,
        }),
      });
      setEditSchedule(null);
      setScheduleTopic("");
      setScheduleStart("");
      setScheduleEnd("");
    }, "Jadwal berhasil diperbarui.");
  }

  async function createTarget(event: FormEvent) {
    event.preventDefault();
    await runAction("target-create", async () => {
      await apiRequest("/api/supervision/targets", {
        method: "POST",
        body: jsonBody({
          title: targetTitle,
          targetAt: new Date(targetAt).toISOString(),
          ...(role === "SUPERVISOR" ? { supervisionId: targetSupervisionId } : {}),
        }),
      });
      setTargetTitle("");
      setTargetAt("");
      setTargetSupervisionId("");
    }, "Target bimbingan berhasil ditambahkan.");
  }

  async function completeTarget(id: string) {
    await runAction(`target-complete-${id}`, async () => {
      await apiRequest(`/api/supervision/targets/${id}/complete`, { method: "PATCH" });
    }, "Target ditandai selesai.");
  }

  async function markRead(id: string) {
    await runAction(`notification-${id}`, async () => {
      await apiRequest(`/api/notifications/${id}/read`, { method: "PATCH" });
    }, "Pengingat ditandai dibaca.");
  }

  const scheduleStatus = (status: ScheduleRequest["status"]) =>
    status === "CANCELLED" ? "Dibatalkan" : status === "REJECTED" ? "Tidak digunakan" : "Dicatat";

  return (
    <section>
      <div className="page-heading">
        <div>
          <span className="eyebrow">SPRINT 2</span>
          <h1>Jadwal & target bimbingan</h1>
          <p>Catat waktu bimbingan, perubahan, dan target tanpa proses persetujuan berlapis.</p>
        </div>
      </div>
      {error && <ErrorBanner>{error}</ErrorBanner>}
      {notice && <div className="success-banner">{notice}</div>}

      {!loaded && !error && <LoadingState label="Memuat jadwal dan target..." />}
      {loaded && (
        <>
          {role === "SUPERVISOR" && (
            <article className="form-card">
              <h2>Ketersediaan dosen</h2>
              <form className="inline-form" onSubmit={createAvailability}>
                <label className="field"><span>Mulai</span><input required type="datetime-local" value={slotStart} onChange={(event) => setSlotStart(event.target.value)} /></label>
                <label className="field"><span>Selesai</span><input required type="datetime-local" value={slotEnd} onChange={(event) => setSlotEnd(event.target.value)} /></label>
                <button className="primary-button" disabled={busy === "availability"} type="submit">{busy === "availability" ? "Menyimpan..." : "Tambah ketersediaan"}</button>
              </form>
              {availability.length ? (
                <div className="compact-list">
                  {availability.map((slot) => (
                    <div className="compact-row" key={slot.id}>
                      <span>{formatDate(slot.startsAt)} – {formatTime(slot.endsAt)}</span>
                      <span className={`status-pill ${slot.status === "AVAILABLE" ? "status-active" : ""}`}>{slot.status === "AVAILABLE" ? "Tersedia" : slot.status === "BOOKED" ? "Sudah dipakai" : "Tidak tersedia"}</span>
                    </div>
                  ))}
                </div>
              ) : <EmptyState title="Belum ada ketersediaan">Tambahkan rentang waktu agar mahasiswa dapat memilih jadwal.</EmptyState>}
            </article>
          )}

          {role === "STUDENT" && (
            <article className="form-card">
              <h2>Catat rencana bimbingan</h2>
              <form className="schedule-form" onSubmit={createSchedule}>
                <label className="field"><span>Pilih ketersediaan dosen</span><select value={selectedSlot} onChange={(event) => setSelectedSlot(event.target.value)}><option value="">Masukkan waktu sendiri</option>{availability.filter((slot) => slot.status === "AVAILABLE").map((slot) => <option key={slot.id} value={slot.id}>{formatDate(slot.startsAt)} · {formatTime(slot.startsAt)}–{formatTime(slot.endsAt)}</option>)}</select></label>
                {!selectedSlot && <><label className="field"><span>Mulai</span><input required type="datetime-local" value={scheduleStart} onChange={(event) => setScheduleStart(event.target.value)} /></label><label className="field"><span>Selesai</span><input required type="datetime-local" value={scheduleEnd} onChange={(event) => setScheduleEnd(event.target.value)} /></label></>}
                <label className="field"><span>Topik bimbingan</span><input required minLength={3} maxLength={500} value={scheduleTopic} onChange={(event) => setScheduleTopic(event.target.value)} placeholder="Contoh: Review bab metodologi" /></label>
                <button className="primary-button" disabled={busy === "schedule-create"} type="submit">{busy === "schedule-create" ? "Menyimpan..." : "Catat jadwal"}</button>
              </form>
            </article>
          )}

          <article className="form-card">
            <h2>Jadwal bimbingan</h2>
            {schedules.length ? (
              <div className="compact-list">
                {schedules.map((item) => (
                  <div className="schedule-row" key={item.id}>
                    <div><strong>{item.topic}</strong><span>{formatDate(item.startsAt)} · {formatTime(item.startsAt)}–{formatTime(item.endsAt)}</span>{item.supervision?.student && <small>Mahasiswa: {item.supervision.student.fullName}</small>}</div>
                    <div className="row-actions"><span className="status-pill status-active">{scheduleStatus(item.status)}</span>{item.status !== "CANCELLED" && item.status !== "REJECTED" && new Date(item.startsAt) > new Date() && <button className="secondary-button" type="button" onClick={() => beginScheduleEdit(item)}>Ubah</button>}</div>
                  </div>
                ))}
              </div>
            ) : <EmptyState title="Belum ada jadwal">Jadwal yang dicatat akan tampil di sini beserta riwayatnya.</EmptyState>}
          </article>

          {editSchedule && (
            <article className="form-card">
              <h2>Ubah jadwal</h2>
              <form className="schedule-form" onSubmit={updateSchedule}>
                <label className="field"><span>Mulai</span><input required type="datetime-local" value={scheduleStart} onChange={(event) => setScheduleStart(event.target.value)} /></label>
                <label className="field"><span>Selesai</span><input required type="datetime-local" value={scheduleEnd} onChange={(event) => setScheduleEnd(event.target.value)} /></label>
                <label className="field"><span>Topik</span><input required minLength={3} maxLength={500} value={scheduleTopic} onChange={(event) => setScheduleTopic(event.target.value)} /></label>
                <div className="row-actions"><button className="secondary-button" type="button" onClick={() => setEditSchedule(null)}>Batal</button><button className="primary-button" disabled={busy === `schedule-${editSchedule.id}`} type="submit">Simpan perubahan</button></div>
              </form>
            </article>
          )}

          <article className="form-card">
            <h2>Target bimbingan</h2>
            <form className="inline-form" onSubmit={createTarget}>
              {role === "SUPERVISOR" && <label className="field"><span>Mahasiswa</span><select required value={targetSupervisionId} onChange={(event) => setTargetSupervisionId(event.target.value)}><option value="" disabled>Pilih mahasiswa</option>{supervisions.map((item) => <option key={item.id} value={item.id}>{item.student?.fullName || "Mahasiswa"}</option>)}</select></label>}
              <label className="field"><span>Target</span><input required minLength={3} maxLength={160} value={targetTitle} onChange={(event) => setTargetTitle(event.target.value)} placeholder="Contoh: Pengumpulan bab 2" /></label>
              <label className="field"><span>Batas waktu</span><input required type="datetime-local" value={targetAt} onChange={(event) => setTargetAt(event.target.value)} /></label>
              <button className="primary-button" disabled={busy === "target-create"} type="submit">{busy === "target-create" ? "Menyimpan..." : "Tambah target"}</button>
            </form>
            {targets.length ? (
              <div className="compact-list">
                {targets.map((target) => (
                  <div className="schedule-row" key={target.id}>
                    <div><strong>{target.title}</strong><span>{formatDate(target.targetAt)} · {formatTime(target.targetAt)}</span>{target.supervision?.student && <small>Mahasiswa: {target.supervision.student.fullName}</small>}</div>
                    <div className="row-actions"><span className={`status-pill ${target.status === "COMPLETED" ? "" : "status-active"}`}>{target.status === "COMPLETED" ? "Selesai" : "Aktif"}</span>{target.status === "OPEN" && <button className="secondary-button" type="button" disabled={busy === `target-complete-${target.id}`} onClick={() => void completeTarget(target.id)}>Tandai selesai</button>}</div>
                  </div>
                ))}
              </div>
            ) : <EmptyState title="Belum ada target">Target bimbingan yang aktif dan selesai akan tampil di sini.</EmptyState>}
          </article>

          <article className="form-card">
            <h2>Pengingat aktif</h2>
            {notifications.length ? (
              <div className="compact-list">
                {notifications.map((item) => (
                  <div className="schedule-row" key={item.id}><div><strong>{item.title}</strong><span>{item.message}</span><small>{formatDate(item.availableAt)} · {formatTime(item.availableAt)}</small></div><button className="secondary-button" type="button" disabled={busy === `notification-${item.id}`} onClick={() => void markRead(item.id)}>Sudah dibaca</button></div>
                ))}
              </div>
            ) : <EmptyState title="Tidak ada pengingat baru">Pengingat target akan muncul sesuai batas waktu.</EmptyState>}
          </article>
        </>
      )}
    </section>
  );

  function beginScheduleEdit(item: ScheduleRequest) {
    setEditSchedule(item);
    setScheduleTopic(item.topic);
    setScheduleStart(toLocalInput(item.startsAt));
    setScheduleEnd(toLocalInput(item.endsAt));
  }
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(new Date(value));
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit" }).format(new Date(value));
}

function toLocalInput(value: string) {
  const date = new Date(value);
  const offset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
}
