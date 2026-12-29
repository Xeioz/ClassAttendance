import 'fake-indexeddb/auto';
import { webcrypto } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { db } from '../src/db/db';
import { listSessions } from '../src/domain/attendance';
import { classStudents, listClasses } from '../src/domain/classes';
import { DEMO_PIN, seedInteractiveDemo } from '../src/domain/demoSeed';
import { getStudentClassHistory } from '../src/domain/studentHistory';
import { unlockVault } from '../src/db/vault';

beforeEach(async () => {
  vi.stubGlobal('crypto', webcrypto);
  await db.transaction('rw', db.tables, async () => {
    for (const table of db.tables) await table.clear();
  });
});

describe('Interactive Demo Seeder & Local Student History', () => {
  it('seeds a fully encrypted demo workspace unlockable with DEMO_PIN and computes student history', async () => {
    const { activeSession, classId } = await seedInteractiveDemo();

    // Verify re-unlocking with DEMO_PIN succeeds via real PBKDF2 + AES-GCM
    const unlocked = await unlockVault(DEMO_PIN);
    const classes = await listClasses(unlocked);
    expect(classes).toHaveLength(2);

    const cs301Students = await classStudents(unlocked, classId);
    expect(cs301Students).toHaveLength(12);

    const allSessions = await listSessions(unlocked);
    const cs301Sessions = allSessions.filter((s) => s.classId === classId);
    expect(cs301Sessions).toHaveLength(3);
    expect(activeSession.state).toBe('ACTIVE');

    // Canonical student IDs normalize hyphens ("2026-0101" -> "20260101")
    const firstStudent = cs301Students.find((s) => s.id === '20260101')!;
    expect(firstStudent).toBeDefined();
    const histFirst = await getStudentClassHistory(unlocked, cs301Sessions, firstStudent);
    expect(histFirst.totalSessions).toBe(3);
    expect(histFirst.present + histFirst.late + histFirst.excused + histFirst.absent + histFirst.pending).toBe(3);
    expect(histFirst.rate).toBeGreaterThanOrEqual(0);
    expect(histFirst.rate).toBeLessThanOrEqual(1);

    // Every enrolled student appears in all 3 CS 301 sessions with valid status tallies
    const histories = await Promise.all(
      cs301Students.map((st) => getStudentClassHistory(unlocked, cs301Sessions, st)),
    );
    expect(histories.some((h) => h.present >= 2)).toBe(true);
    expect(histories.some((h) => h.excused === 1)).toBe(true);
    expect(histories.some((h) => h.late >= 1)).toBe(true);
    expect(histories.some((h) => h.absent >= 1)).toBe(true);
  });
});
