import { useEffect, useState } from 'react';
import { getStudentClassHistory, type StudentHistorySummary } from '../../domain/studentHistory';
import { errorMessage } from '../../utils/errors';
import type { Session, Student, VaultKeys } from '../../types';

export function StudentHistoryPanel({
  keys,
  sessions,
  student,
  onClose,
  onOpenSession,
}: {
  keys: VaultKeys;
  sessions: Session[];
  student: Student;
  onClose: () => void;
  onOpenSession: (session: Session) => void;
}) {
  const [summary, setSummary] = useState<StudentHistorySummary>();
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    setSummary(undefined);
    setError('');
    void getStudentClassHistory(keys, sessions, student)
      .then((value) => {
        if (alive) setSummary(value);
      })
      .catch((err) => {
        if (alive) setError(errorMessage(err));
      });
    return () => {
      alive = false;
    };
  }, [keys, sessions, student]);

  const total = summary?.totalSessions ?? 0;

  return (
    <section
      aria-label={`Attendance history for ${student.name}`}
      className="card grid-bg"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Local student history</p>
          <h3 className="mt-1 text-xl">
            {student.name}{' '}
            <span className="font-mono text-sm font-normal text-slate-600">
              {student.displayId ?? student.id}
            </span>
          </h3>
        </div>
        <button type="button" className="secondary" onClick={onClose}>
          Close history
        </button>
      </div>

      {error ? (
        <p role="alert" className="notice mt-4">
          {error}
        </p>
      ) : !summary ? (
        <p role="status" className="mt-4 text-sm text-slate-600">
          Loading student attendance history…
        </p>
      ) : (
        <>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
            {[
              ['Rate', `${(summary.rate * 100).toFixed(0)}%`],
              ['Present', summary.present],
              ['Late', summary.late],
              ['Excused', summary.excused],
              ['Absent', summary.absent],
            ].map(([label, value]) => (
              <div key={label} className="metric">
                <p className="text-xs font-semibold text-slate-600">{label}</p>
                <p className="mt-1 text-2xl font-semibold tabular-nums">{value}</p>
              </div>
            ))}
          </div>

          {total > 0 && (
            <div className="mt-4">
              <div
                className="flex h-3 w-full overflow-hidden border border-[var(--border-hairline)] bg-[var(--bg-surface)]"
                role="img"
                aria-label={`${summary.present} present, ${summary.late} late, ${summary.excused} excused, ${summary.absent} absent`}
              >
                <div
                  className="bg-emerald-700"
                  style={{ width: `${(summary.present / total) * 100}%` }}
                />
                <div
                  className="bg-amber-500"
                  style={{ width: `${(summary.late / total) * 100}%` }}
                />
                <div
                  className="bg-sky-600"
                  style={{ width: `${(summary.excused / total) * 100}%` }}
                />
                <div
                  className="bg-rose-600"
                  style={{ width: `${(summary.absent / total) * 100}%` }}
                />
              </div>
            </div>
          )}

          {summary.entries.length === 0 ? (
            <p className="mt-4 text-sm text-slate-600">
              No saved sessions include this student yet.
            </p>
          ) : (
            <ul className="mt-4 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white">
              {summary.entries.map((entry) => {
                const target = sessions.find((s) => s.id === entry.sessionId);
                return (
                  <li
                    key={entry.sessionId}
                    className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
                  >
                    <div>
                      <p className="font-semibold">
                        {new Date(entry.startsAt).toLocaleDateString()} ·{' '}
                        {new Date(entry.startsAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                      <p className="text-xs text-slate-600">
                        {entry.source ? `Source: ${entry.source}` : 'Not recorded'}
                        {entry.reason ? ` · ${entry.reason}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`status-pill status-${entry.status.toLowerCase()}`}
                      >
                        {entry.status === 'PENDING' ? 'Pending' : entry.status}
                      </span>
                      {target && (
                        <button
                          type="button"
                          className="secondary min-h-9 px-3 py-1 text-xs"
                          onClick={() => onOpenSession(target)}
                        >
                          Open →
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}
    </section>
  );
}
