interface LogbookSession {
  scheduledAt: Date;
  topic: string;
  discussionSummary: string;
  supervisorGuidance: string;
  followUp: string;
  supervisorFeedback: string | null;
  verifiedAt: Date | null;
  verifiedBy: { fullName: string } | null;
}

interface LogbookData {
  student: { fullName: string; identifierNumber: string | null };
  supervisor: { fullName: string };
  thesisTitle: string | null;
  sessions: LogbookSession[];
}

function toAscii(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\x20-\x7e]/g, "?");
}

function wrap(value: string, width = 90): string[] {
  const words = toAscii(value).trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return ["-"];
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const parts = word.length <= width
      ? [word]
      : word.match(new RegExp(`.{1,${width}}`, "g")) ?? [word];
    for (const part of parts) {
      if (line && `${line} ${part}`.length > width) {
        lines.push(line);
        line = part;
      } else {
        line = line ? `${line} ${part}` : part;
      }
    }
  }
  if (line) lines.push(line);
  return lines;
}

function escapePdfText(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
}

function toPdfLines(data: LogbookData): string[] {
  const lines = [
    "SITA - LOGBOOK BIMBINGAN TUGAS AKHIR",
    "",
    ...wrap(`Mahasiswa: ${data.student.fullName}`),
    ...wrap(`NIM: ${data.student.identifierNumber ?? "-"}`),
    ...wrap(`Dosen pembimbing: ${data.supervisor.fullName}`),
    ...wrap(`Judul tugas akhir: ${data.thesisTitle ?? "-"}`),
    `Jumlah sesi terverifikasi: ${data.sessions.length}`,
    "",
  ];

  data.sessions.forEach((session, index) => {
    lines.push(`SESI ${index + 1} - ${session.scheduledAt.toISOString()}`);
    lines.push(...wrap(`Topik: ${session.topic}`));
    lines.push(...wrap(`Hasil diskusi: ${session.discussionSummary}`));
    lines.push(...wrap(`Arahan dosen: ${session.supervisorGuidance}`));
    lines.push(...wrap(`Tindak lanjut: ${session.followUp}`));
    lines.push(...wrap(`Feedback dosen: ${session.supervisorFeedback ?? "-"}`));
    lines.push(...wrap(
      `Verifikasi: ${session.verifiedAt?.toISOString() ?? "-"} oleh ${session.verifiedBy?.fullName ?? "-"}`
    ));
    lines.push("");
  });

  return lines;
}

export function createLogbookPdf(data: LogbookData): Buffer {
  const sourceLines = toPdfLines(data);
  const pageSize = 48;
  const pages: string[][] = [];
  for (let index = 0; index < sourceLines.length; index += pageSize) {
    pages.push(sourceLines.slice(index, index + pageSize));
  }
  if (pages.length === 0) pages.push([]);

  const objects: string[] = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Kids [${pages.map((_, index) => `${4 + index * 2} 0 R`).join(" ")}] /Count ${pages.length} >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];

  pages.forEach((pageLines, index) => {
    const contentObjectId = 5 + index * 2;
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentObjectId} 0 R >>`
    );
    const content = [
      "BT",
      "/F1 9 Tf",
      "50 750 Td",
      "14 TL",
      ...pageLines.map((line) => `(${escapePdfText(line)}) Tj T*`),
      "ET",
    ].join("\n");
    objects.push(`<< /Length ${Buffer.byteLength(content, "ascii")} >>\nstream\n${content}\nendstream`);
  });

  let pdf = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(pdf, "ascii"));
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xrefOffset = Buffer.byteLength(pdf, "ascii");
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets.slice(1)) {
    pdf += `${String(offset).padStart(10, "0")} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, "ascii");
}
