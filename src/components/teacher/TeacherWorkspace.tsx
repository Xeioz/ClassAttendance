import { LegacyTemplates } from './LegacyTemplates';
import { Pagination } from '../common/Pagination';
import { usePagination } from '../../hooks/pagination';
import { PreClassReadiness } from './PreClassReadiness';
import { useCallback, useEffect, useState } from 'react';
import { db } from '../../db/db';
import { listSessions, listStudents } from '../../domain/attendance';
import {
  associateLegacySession,
  classStudents,
  copyLegacyEnrollment,
  createClass,
  listClasses,
  updateClassDefaults,
} from '../../domain/classes';
import { useTeacherBusy } from '../../domain/operations';
import { navigate, useRoute } from '../../hooks/route';
import { errorMessage } from '../../utils/errors';
import type { ClassOffering, Session, Student, VaultKeys } from '../../types';
import { BackupControls } from './BackupControls';
import { RosterUpload } from './RosterUpload';
import { SessionForm } from './SessionForm';
import { SessionWorkspace } from './SessionWorkspace';
import { ClassForm } from './ClassForm';
import { MasterListImport } from './MasterListImport';
import { StudentHistoryPanel } from './StudentHistoryPanel';

export function TeacherWorkspace({
  keys,
  onActive,
}: {
  keys: VaultKeys;
  onActive: (active: boolean) => void;
}) {
  const path = useRoute();
  const busy = useTeacherBusy();
  const [classes, setClasses] = useState<ClassOffering[]>([]);
  const [sessions, setSessions] = useState<Session[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [members, setMembers] = useState<Student[]>([]);
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const [workspaceNotice, setWorkspaceNotice] = useState('');
  const [loaded, setLoaded] = useState(false);
  const [revision, setRevision] = useState(0);
  const [selectedStudent, setSelectedStudent] = useState<Student>();
  const refresh = useCallback(async () => {
    setRevision((value) => value + 1);
  }, []);
  useEffect(() => {
    let alive = true;
    void Promise.all([listClasses(keys), listSessions(keys), listStudents(keys)])
      .then(([offerings, history, roster]) => {
        if (!alive) return;
        setClasses(offerings);
        setSessions(history.sort((a, b) => b.startsAt - a.startsAt));
        setStudents(roster);
        setLoaded(true);
      })
      .catch((error) => {
        if (alive) {
          setError(errorMessage(error));
          setLoaded(true);
        }
      });
    return () => {
      alive = false;
    };
  }, [keys, revision, path]);
  useEffect(() => {
    const focus = () => {
      void refresh();
    };
    window.addEventListener('focus', focus);
    const changes = () => {
      if (!busy) void refresh();
    };
    db.on('ready', changes);
    return () => {
      window.removeEventListener('focus', focus);
      db.on('ready').unsubscribe(changes);
    };
  }, [refresh, busy]);
  const active = sessions.find((session) => session.state === 'ACTIVE');
  useEffect(() => {
    onActive(Boolean(active) || busy);
    return () => onActive(false);
  }, [active, busy, onActive]);
  const parts = path.split('/').filter(Boolean);
  const classId = parts[1] === 'classes' ? parts[2] : undefined;
  const offering = classes.find((item) => item.id === classId);
  const task = parts[3] || 'overview';
  const sessionId =
    parts[1] === 'unassigned' ? parts[2] : task === 'sessions' ? parts[4] : undefined;
  const selectedSession = sessions.find((item) => item.id === sessionId);
  const contextValid =
    selectedSession &&
    (parts[1] === 'unassigned' ? !selectedSession.classId : selectedSession.classId === classId);
  useEffect(() => {
    let alive = true;
    setMembers([]);
    if (classId)
      void classStudents(keys, classId)
        .then((value) => {
          if (alive) setMembers(value);
        })
        .catch((error) => {
          if (alive) setError(errorMessage(error));
        });
    return () => {
      alive = false;
    };
  }, [keys, classId, revision, path]);
  const rosterPage = usePagination(members, 50, classId ?? '');
  const classPath = (id: string, suffix = 'overview') => `/teacher/classes/${id}/${suffix}`;
  const sessionPath = (session: Session) =>
    session.classId
      ? classPath(session.classId, `sessions/${session.id}`)
      : `/teacher/unassigned/${session.id}`;
  const root = path === '/teacher' || path === '/teacher/';
  const unassigned = sessions.filter((item) => !item.classId);
  const classHistory = sessions.filter((item) => item.classId === classId);
  async function action(task: () => Promise<unknown>) {
    setError('');
    try {
      await task();
      await refresh();
    } catch (error) {
      setError(errorMessage(error));
    }
  }
  if (!loaded) return <p role="status">Loading your classes and records…</p>;
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[256px_minmax(0,1fr)]">
      {workspaceNotice && root && (
        <p role="status" className="theme-bg p-4 text-sm font-medium lg:col-span-2">
          {workspaceNotice}
        </p>
      )}
      <aside
        aria-label="Classes and sessions"
        className={`card workspace-sidebar min-w-0 ${root ? '' : 'hidden lg:block'}`}
      >
        {active && (
          <button
            className="btn mb-4 w-full lg:hidden"
            disabled={busy}
            onClick={() => navigate(sessionPath(active))}
          >
            Resume {active.course} attendance
          </button>
        )}
        <div className="mb-5 flex items-center justify-between gap-2">
          <h2 className="text-xl">Your classes</h2>
          <span className="border border-[var(--border-hairline)] bg-accent px-2.5 py-0.5 font-mono text-xs font-bold text-accent-ink">
            {classes.length}
          </span>
        </div>
        <button
          className="btn mb-4 w-full"
          disabled={busy}
          onClick={() => navigate('/teacher/import')}
        >
          Import master list
        </button>
        <button
          className="secondary mb-4 w-full"
          disabled={busy}
          onClick={() => navigate('/teacher/new')}
        >
          + Add class manually
        </button>
        <label>
          Find a class
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Course, section or term"
          />
        </label>
        <nav aria-label="Class list" className="mt-4 grid gap-2">
          {classes
            .filter((item) =>
              `${item.course} ${item.section} ${item.term}`
                .toLowerCase()
                .includes(query.toLowerCase()),
            )
            .map((item) => (
              <button
                key={item.id}
                aria-current={classId === item.id ? 'page' : undefined}
                className={`border p-3 text-left transition-colors ${classId === item.id ? 'border-[#161614] bg-accent text-accent-ink' : 'border-[var(--border-hairline)] bg-surface text-ink hover:bg-[var(--bg-grid)]'}`}
                disabled={busy}
                onClick={() => navigate(classPath(item.id))}
              >
                <span className="block font-semibold">
                  {item.course} / {item.section}
                </span>
                <span
                  className={`mt-1 block text-xs font-normal ${classId === item.id ? 'text-[#161614]/80' : 'text-muted'}`}
                >
                  {item.term}
                  {active?.classId === item.id ? ' · ● Active session' : ''}
                </span>
              </button>
            ))}
        </nav>
        {!classes.length && (
          <p className="mt-4 text-sm text-slate-600">
            Import a master list to detect classes and complete any missing details.
          </p>
        )}
        <div className="mt-6 grid gap-2 border-t pt-4">
          <button
            className="secondary"
            disabled={busy}
            onClick={() => navigate('/teacher/unassigned')}
          >
            Unassigned records ({unassigned.length})
          </button>
          <button
            className="secondary"
            disabled={busy}
            onClick={() => navigate('/teacher/settings')}
          >
            Backup & storage
          </button>
        </div>
      </aside>
      <div className={`min-w-0 ${root && classes.length > 0 ? 'hidden lg:block' : ''}`}>
        {!root && (
          <button
            className="secondary mb-4 lg:hidden"
            disabled={busy}
            onClick={() => navigate('/teacher')}
          >
            ← Back to classes
          </button>
        )}
        {active && active.id !== sessionId && (
          <div className="active-banner mb-5 flex flex-wrap items-center justify-between gap-3 p-4">
            <p>
              <strong className="font-display text-lg tracking-wide">Attendance in progress</strong>
              <span className="mt-0.5 block text-sm">
                {active.course} / {active.section}
              </span>
            </p>
            <button className="btn" disabled={busy} onClick={() => navigate(sessionPath(active))}>
              Resume attendance
            </button>
          </div>
        )}
        {error && (
          <p role="alert" className="notice mb-5">
            {error}
          </p>
        )}
        {(root && !classes.length) || parts[1] === 'import' ? (
          <MasterListImport
            keys={keys}
            disabled={Boolean(active) || busy}
            onSaved={async (result) => {
              setWorkspaceNotice(
                `Master list saved: ${result.createdClasses} new classes, ${result.matchedClasses} matched classes and ${result.addedEnrollments} new enrollments. Choose a class to review or start attendance.`,
              );
              await refresh();
              navigate('/teacher');
            }}
          />
        ) : root ? (
          <section className="card">
            <p className="eyebrow">Daily attendance</p>
            <h2 className="mt-3 text-2xl">Your classes are ready.</h2>
            <p className="mt-3 text-slate-600">
              Each class keeps its own enrollment and session history. Import another master list to
              add students or classes, or choose an existing class to take attendance.
            </p>
          </section>
        ) : parts[1] === 'new' ? (
          <ClassForm
            onSave={async (input) => {
              const created = await createClass(keys, input);
              await refresh();
              navigate(classPath(created.id, 'roster'));
            }}
          />
        ) : parts[1] === 'settings' ? (
          <>
            <BackupControls keys={keys} />
            <LegacyTemplates keys={keys} />
          </>
        ) : parts[1] === 'unassigned' && !sessionId ? (
          <section className="card">
            <p className="eyebrow">Legacy review</p>
            <h2 className="mt-2 text-2xl">Unassigned records</h2>
            <p className="my-4 text-sm text-slate-600">
              Your original records remain intact. Create matching classes, then associate sessions
              below. Terms cannot be inferred from old records. Legacy section rosters can be
              explicitly copied from a class's Roster screen.
            </p>
            <SessionList
              sessions={unassigned}
              open={(session) => navigate(sessionPath(session))}
              disabled={busy}
            />
            {!unassigned.length && <p>No sessions need association.</p>}
          </section>
        ) : sessionId ? (
          contextValid ? (
            <>
              <button
                className="secondary mb-4"
                disabled={busy}
                onClick={() =>
                  navigate(offering ? classPath(offering.id, 'history') : '/teacher/unassigned')
                }
              >
                ← Session history
              </button>
              {!selectedSession.classId && (
                <section className="card mb-5">
                  <h2 className="text-lg">Associate this legacy session</h2>
                  <p className="my-3 text-sm">
                    This changes navigation only. Attendance, IDs and historical roster snapshots
                    are preserved.
                  </p>
                  <label>
                    Matching class
                    <select
                      defaultValue=""
                      disabled={busy}
                      onChange={(event) => {
                        const id = event.target.value;
                        if (id)
                          void action(async () => {
                            await associateLegacySession(keys, selectedSession.id, id);
                            navigate(classPath(id, `sessions/${selectedSession.id}`));
                          });
                      }}
                    >
                      <option value="">Select course / section / term</option>
                      {classes
                        .filter(
                          (item) =>
                            item.course === selectedSession.course &&
                            item.section === selectedSession.section,
                        )
                        .map((item) => (
                          <option value={item.id} key={item.id}>
                            {item.course} / {item.section} / {item.term}
                          </option>
                        ))}
                    </select>
                  </label>
                </section>
              )}
              <SessionWorkspace
                key={selectedSession.id}
                keys={keys}
                sessionId={selectedSession.id}
                onActive={onActive}
                onLifecycleChanged={refresh}
              />
            </>
          ) : (
            <p role="alert" className="notice">
              This session does not belong to the requested class, or no longer exists. Return to
              classes.
            </p>
          )
        ) : offering ? (
          <>
            <section className="card mb-5">
              <p className="eyebrow">{offering.term}</p>
              <h2 className="mt-2 text-2xl">
                {offering.course} / {offering.section}
              </h2>
              <p className="mt-2 text-slate-600">
                {offering.subject || 'Class workspace'} · {members.length} enrolled
              </p>
              <nav aria-label="Class tasks" className="workspace-tabs mt-5 flex flex-wrap">
                {['overview', 'roster', 'history', 'defaults', 'start'].map((item) => (
                  <button
                    key={item}
                    aria-current={task === item ? 'page' : undefined}
                    className={task === item ? 'btn' : 'secondary'}
                    disabled={busy || (item === 'start' && Boolean(active))}
                    onClick={() => navigate(classPath(offering.id, item))}
                  >
                    {item === 'start'
                      ? 'Start attendance'
                      : item === 'history'
                        ? 'Sessions'
                        : item === 'defaults'
                          ? 'Class defaults'
                          : item[0].toUpperCase() + item.slice(1)}
                  </button>
                ))}
              </nav>
            </section>
            {task === 'defaults' ? (
              <ClassForm
                key={offering.id}
                initial={offering}
                onSave={async (input) => {
                  await updateClassDefaults(keys, offering.id, input);
                  await refresh();
                  navigate(classPath(offering.id));
                }}
              />
            ) : task === 'start' ? (
              active ? (
                <p className="notice">
                  Resume or close the active session before starting another.
                </p>
              ) : (
                <SessionForm
                  key={offering.id}
                  keys={keys}
                  offering={offering}
                  roster={members}
                  sections={[offering.section]}
                  onCreated={async (session) => {
                    await refresh();
                    navigate(sessionPath(session));
                  }}
                />
              )
            ) : task === 'history' ? (
              <section className="card">
                <h3 className="mb-4 text-xl">Session history</h3>
                <SessionList
                  sessions={classHistory}
                  open={(session) => navigate(sessionPath(session))}
                  disabled={busy}
                />
                {!classHistory.length && <p>No sessions yet.</p>}
              </section>
            ) : task === 'roster' ? (
              <div className="grid gap-5">
                <RosterUpload
                  key={offering.id}
                  keys={keys}
                  classId={offering.id}
                  disabled={Boolean(active) || busy}
                  onSaved={refresh}
                />
                {students.some((item) => item.section === offering.section) && (
                  <section className="card">
                    <h3 className="text-lg">Review existing section roster</h3>
                    <p className="my-3 text-sm">
                      {students.filter((item) => item.section === offering.section).length} existing
                      identities match {offering.section}. Copying adds them to this class without
                      removing other enrollment or altering history. Review the names below before
                      copying.
                    </p>
                    <ul className="mb-4 max-h-48 overflow-auto text-sm">
                      {students
                        .filter((item) => item.section === offering.section)
                        .map((item) => (
                          <li className="py-1" key={item.token}>
                            {item.displayId ?? item.id} · {item.name}
                          </li>
                        ))}
                    </ul>
                    <button
                      className="secondary"
                      disabled={Boolean(active) || busy}
                      onClick={() => void action(() => copyLegacyEnrollment(keys, offering.id))}
                    >
                      Add existing section students to this class
                    </button>
                  </section>
                )}
                <section className="card">
                  <h3 className="mb-4 text-lg">Enrolled students ({members.length})</h3>
                  <ul className="divide-y">
                    {rosterPage.visible.map((student) => (
                      <li
                        key={student.token}
                        className="flex flex-wrap items-center justify-between gap-2 py-3"
                      >
                        <div>
                          <span className="font-semibold">{student.name}</span>
                          <span className="ml-3 font-mono text-sm text-slate-600">
                            {student.displayId ?? student.id}
                          </span>
                        </div>
                        <button
                          type="button"
                          className="secondary min-h-9 px-3 py-1 text-xs"
                          onClick={() => setSelectedStudent(student)}
                        >
                          History →
                        </button>
                      </li>
                    ))}
                  </ul>
                  <Pagination
                    page={rosterPage.page}
                    pageSize={50}
                    count={members.length}
                    label="Class roster pages"
                    onPage={rosterPage.setPage}
                  />
                  {!members.length && (
                    <p>Import a CSV or review the existing section roster above.</p>
                  )}
                </section>
                {selectedStudent && members.some((m) => m.token === selectedStudent.token) && (
                  <StudentHistoryPanel
                    keys={keys}
                    sessions={classHistory}
                    student={selectedStudent}
                    onClose={() => setSelectedStudent(undefined)}
                    onOpenSession={(session) => navigate(sessionPath(session))}
                  />
                )}
              </div>
            ) : task === 'overview' ? (
              <section className="card">
                <h3 className="text-xl">Ready for your next class?</h3>
                <div className="mt-5 grid grid-cols-2 gap-3">
                  <div className="metric">
                    <p className="text-sm text-slate-600">Enrolled</p>
                    <strong className="text-3xl">{members.length}</strong>
                  </div>
                  <div className="metric">
                    <p className="text-sm text-slate-600">Saved sessions</p>
                    <strong className="text-3xl">{classHistory.length}</strong>
                  </div>
                </div>
                <PreClassReadiness offering={offering} members={members.length} active={active} />
                <p className="my-4 text-slate-600">
                  {members.length
                    ? `${members.length} students enrolled. Review the start time and ${offering.graceMinutes}-minute default grace period before scanning.`
                    : 'Import your students first. Enrollment belongs to this course and term.'}
                </p>
                <button
                  className="btn"
                  disabled={busy || Boolean(active)}
                  onClick={() =>
                    navigate(classPath(offering.id, members.length ? 'start' : 'roster'))
                  }
                >
                  {members.length ? 'Start attendance →' : 'Import student roster →'}
                </button>
                <p className="mt-5 text-sm">
                  {classHistory.length} saved sessions · Records stay in this browser.
                </p>
              </section>
            ) : (
              <p role="alert" className="notice">
                Unknown class task. Choose Overview.
              </p>
            )}
          </>
        ) : (
          <p role="alert" className="notice">
            Class not found. Return to classes or restore a verified backup.
          </p>
        )}
      </div>
    </div>
  );
}

function SessionList({
  sessions,
  open,
  disabled,
}: {
  sessions: Session[];
  open: (session: Session) => void;
  disabled: boolean;
}) {
  const pages = usePagination(sessions, 25, sessions.map((item) => item.id).join(','));
  return (
    <div className="grid gap-3">
      {pages.visible.map((session) => (
        <button
          key={session.id}
          className="secondary justify-between gap-4 text-left"
          disabled={disabled}
          onClick={() => open(session)}
        >
          <span>
            {session.course} / {session.section}
            <span className="mt-1 block text-xs font-normal">
              {new Date(session.startsAt).toLocaleString()}
            </span>
          </span>
          <span className="text-xs">{session.state === 'ACTIVE' ? '● Resume' : 'Closed →'}</span>
        </button>
      ))}
      <Pagination
        page={pages.page}
        pageSize={25}
        count={sessions.length}
        label="Session history pages"
        onPage={pages.setPage}
      />
    </div>
  );
}
