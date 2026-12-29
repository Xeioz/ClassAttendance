import { getAttendance } from './attendance';
import type { AttendanceStatus, Session, Student, VaultKeys } from '../types';

export interface StudentHistoryEntry {
  sessionId: string;
  course: string;
  section: string;
  startsAt: number;
  state: Session['state'];
  status: AttendanceStatus | 'PENDING';
  recordedAt?: number;
  source?: 'QR' | 'MANUAL' | 'SYSTEM';
  reason?: string;
}

export interface StudentHistorySummary {
  student: Student;
  totalSessions: number;
  present: number;
  late: number;
  excused: number;
  absent: number;
  pending: number;
  rate: number;
  entries: StudentHistoryEntry[];
}

export async function getStudentClassHistory(
  keys: VaultKeys,
  sessions: Session[],
  student: Student,
): Promise<StudentHistorySummary> {
  const relevant = sessions
    .filter((s) => s.roster.some((member) => member.token === student.token))
    .sort((a, b) => b.startsAt - a.startsAt);

  const entries: StudentHistoryEntry[] = await Promise.all(
    relevant.map(async (session) => {
      const map = await getAttendance(keys, session.id);
      const record = map.get(student.token);
      return {
        sessionId: session.id,
        course: session.course,
        section: session.section,
        startsAt: session.startsAt,
        state: session.state,
        status: record?.status ?? 'PENDING',
        recordedAt: record?.at,
        source: record?.source,
        reason: record?.reason,
      };
    }),
  );

  let present = 0;
  let late = 0;
  let excused = 0;
  let absent = 0;
  let pending = 0;

  for (const e of entries) {
    if (e.status === 'PRESENT') present++;
    else if (e.status === 'LATE') late++;
    else if (e.status === 'EXCUSED') excused++;
    else if (e.status === 'ABSENT') absent++;
    else pending++;
  }

  const denominator = entries.length - pending;
  const rate = denominator > 0 ? (present + late) / denominator : 0;

  return {
    student,
    totalSessions: entries.length,
    present,
    late,
    excused,
    absent,
    pending,
    rate,
    entries,
  };
}
