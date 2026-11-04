export const ATTENDANCE_STATUSES = ["present", "late", "excused", "absent"] as const;
export type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number];
export const ATTENDANCE_LABELS: Record<AttendanceStatus, string> = {
  present: "Presente",
  late: "Tarde",
  excused: "Justificado",
  absent: "Ausente",
};

export const SESSION_STATUS_LABELS = { scheduled: "Programada", cancelled: "Cancelada", completed: "Hecha" } as const;

/** Share of sessions attended (present or late) among those recorded. */
export function attendanceRate(rows: ReadonlyArray<{ status: string }>): number | null {
  if (rows.length === 0) return null;
  const came = rows.filter((r) => r.status === "present" || r.status === "late").length;
  return Math.round((came / rows.length) * 100);
}
