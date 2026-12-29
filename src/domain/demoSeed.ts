import { db } from '../db/db';
import { unlockVault } from '../db/vault';
import { closeSession, createSession, recordAttendance, saveRoster } from './attendance';
import { createClass } from './classes';
import type { Session, VaultKeys } from '../types';

export const DEMO_PIN = '123456';

const DEMO_CS301_ROSTER = [
  { id: '2026-0101', name: 'Alvarez, Sofia', section: 'A' },
  { id: '2026-0102', name: 'Bautista, Marco', section: 'A' },
  { id: '2026-0103', name: 'Cruz, Camille', section: 'A' },
  { id: '2026-0104', name: 'Dela Rosa, Ethan', section: 'A' },
  { id: '2026-0105', name: 'Espinosa, Hannah', section: 'A' },
  { id: '2026-0106', name: 'Fernandez, Liam', section: 'A' },
  { id: '2026-0107', name: 'Garcia, Maya', section: 'A' },
  { id: '2026-0108', name: 'Hernandez, Noah', section: 'A' },
  { id: '2026-0109', name: 'Ilagan, Chloe', section: 'A' },
  { id: '2026-0110', name: 'Javier, Lucas', section: 'A' },
  { id: '2026-0111', name: 'Lim, Patricia', section: 'A' },
  { id: '2026-0112', name: 'Mendoza, Gabriel', section: 'A' },
];

const DEMO_IT204_ROSTER = [
  { id: '2026-0201', name: 'Navarro, Bianca', section: 'B' },
  { id: '2026-0202', name: 'Ocampo, Daniel', section: 'B' },
  { id: '2026-0203', name: 'Pascual, Grace', section: 'B' },
  { id: '2026-0204', name: 'Ramos, Isaac', section: 'B' },
  { id: '2026-0205', name: 'Santos, Claire', section: 'B' },
  { id: '2026-0206', name: 'Tan, Adrian', section: 'B' },
  { id: '2026-0207', name: 'Uy, Nicole', section: 'B' },
  { id: '2026-0208', name: 'Villanueva, Rafael', section: 'B' },
];

function qrPayload(id: string, ch: string, atMs: number): string {
  return JSON.stringify({ v: 1, id, ch, ts: Math.floor(atMs / 1000) });
}

export async function seedInteractiveDemo(): Promise<{
  keys: VaultKeys;
  activeSession: Session;
  classId: string;
}> {
  await db.transaction('rw', db.tables, async () => {
    for (const table of db.tables) await table.clear();
  });

  const keys = await unlockVault(DEMO_PIN);
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  const now = Date.now();
  const dayMs = 86_400_000;

  const cs301 = await createClass(keys, {
    course: 'CS 301',
    section: 'A',
    term: 'AY 2026–2027 · 1st Sem',
    institution: 'Metro Institute of Technology',
    subject: 'Data Structures & Algorithms',
    room: 'Lab 304',
    graceMinutes: 15,
    timezone,
  });

  const it204 = await createClass(keys, {
    course: 'IT 204',
    section: 'B',
    term: 'AY 2026–2027 · 1st Sem',
    institution: 'Metro Institute of Technology',
    subject: 'Web Systems Engineering',
    room: 'Room 210',
    graceMinutes: 10,
    timezone,
  });

  await saveRoster(keys, DEMO_CS301_ROSTER, { classId: cs301.id });
  await saveRoster(keys, DEMO_IT204_ROSTER, { classId: it204.id });

  // Historical closed session 1 (4 days ago)
  const s1Start = now - 4 * dayMs;
  const s1 = await createSession(keys, {
    classId: cs301.id,
    course: cs301.course,
    section: cs301.section,
    institution: cs301.institution,
    subject: cs301.subject,
    room: cs301.room,
    roomPin: '4182',
    startsAt: s1Start,
    graceMinutes: 15,
    timezone,
  });
  for (let i = 0; i < 8; i++) {
    const st = s1.roster[i];
    await recordAttendance(keys, s1.id, { raw: qrPayload(st.id, '4182', s1Start + 180_000) }, s1Start + 180_000);
  }
  await recordAttendance(
    keys,
    s1.id,
    { raw: qrPayload(s1.roster[8].id, '4182', s1Start + 22 * 60_000) },
    s1Start + 22 * 60_000,
  );
  await recordAttendance(
    keys,
    s1.id,
    { student: s1.roster[9], status: 'EXCUSED', reason: 'Verified medical certificate' },
    s1Start + 300_000,
  );
  await closeSession(keys, s1);

  // Historical closed session 2 (2 days ago)
  const s2Start = now - 2 * dayMs;
  const s2 = await createSession(keys, {
    classId: cs301.id,
    course: cs301.course,
    section: cs301.section,
    institution: cs301.institution,
    subject: cs301.subject,
    room: cs301.room,
    roomPin: '7390',
    startsAt: s2Start,
    graceMinutes: 15,
    timezone,
  });
  for (let i = 0; i < 10; i++) {
    const st = s2.roster[i];
    const offset = i === 9 ? 19 * 60_000 : 120_000;
    await recordAttendance(keys, s2.id, { raw: qrPayload(st.id, '7390', s2Start + offset) }, s2Start + offset);
  }
  await closeSession(keys, s2);

  // Active live session ready for immediate QR simulation or camera scan
  const liveStart = now - 5 * 60_000;
  const activeSession = await createSession(keys, {
    classId: cs301.id,
    course: cs301.course,
    section: cs301.section,
    institution: cs301.institution,
    subject: cs301.subject,
    room: cs301.room,
    roomPin: '5829',
    startsAt: liveStart,
    graceMinutes: 15,
    timezone,
  });
  for (let i = 0; i < 5; i++) {
    const st = activeSession.roster[i];
    await recordAttendance(
      keys,
      activeSession.id,
      { raw: qrPayload(st.id, '5829', now - (4 - i) * 30_000) },
      now - (4 - i) * 30_000,
    );
  }

  return { keys, activeSession, classId: cs301.id };
}
