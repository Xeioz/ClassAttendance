import { useEffect, useState } from 'react';
import { OfflineStatus } from './components/common/OfflineStatus';
import { StudentPass } from './components/student/StudentPass';
import { TeacherEntry } from './components/teacher/TeacherEntry';
import { navigate, useRoute } from './hooks/route';
import { useTeacherBusy } from './domain/operations';

export function App() {
  const path = useRoute();
  const role =
    path === '/student'
      ? 'student'
      : path === '/teacher' || path.startsWith('/teacher/')
        ? 'teacher'
        : 'landing';
  const [active, setActive] = useState(false);
  const [databaseMessage, setDatabaseMessage] = useState('');
  const [dark, setDark] = useState(() => {
    try {
      return localStorage.getItem('attendance:theme:v1') === 'dark';
    } catch {
      return false;
    }
  });
  const busy = useTeacherBusy();
  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
    try {
      localStorage.setItem('attendance:theme:v1', dark ? 'dark' : 'light');
    } catch {
      /* Storage may be restricted in private mode. */
    }
  }, [dark]);
  useEffect(() => {
    const changed = () =>
      setDatabaseMessage(
        'The database version changed in another tab. Finish pending work, then reload this page.',
      );
    const blocked = () =>
      setDatabaseMessage(
        'Close other Attendance Desk tabs to finish the database upgrade, then retry.',
      );
    window.addEventListener('attendance:database-changed', changed);
    window.addEventListener('attendance:database-blocked', blocked);
    return () => {
      window.removeEventListener('attendance:database-changed', changed);
      window.removeEventListener('attendance:database-blocked', blocked);
    };
  }, []);
  if (!window.isSecureContext)
    return (
      <main className="card mx-auto my-12 max-w-xl">
        <h1 className="text-2xl">Secure connection required</h1>
        <p className="mt-4">
          Open this website over HTTPS. Local development can use localhost or 127.0.0.1 on this
          computer.
        </p>
      </main>
    );
  return (
    <>
      <button
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-white focus:p-4"
        onClick={() => document.getElementById('main')?.focus()}
      >
        Skip to content
      </button>
      <header className="header-bar">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-5 py-3.5">
          <button
            className="flex min-h-11 items-center gap-3 text-left"
            disabled={busy}
            onClick={() => navigate('/')}
          >
            <img src={`${import.meta.env.BASE_URL}icon.svg`} width="36" height="36" alt="" />
            <span className="grid">
              <span className="font-display text-xl leading-none tracking-wide text-[#FBF9F4]">
                Attendance Desk
              </span>
              <span className="mt-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-[#F0DA63]">
                <span className="inline-block h-1.5 w-1.5 bg-[#F0DA63]" aria-hidden="true" />
                Encrypted · Offline QR
              </span>
            </span>
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="header-btn"
              aria-pressed={dark}
              onClick={() => setDark((value) => !value)}
            >
              {dark ? 'Day mode' : 'Night mode'}
            </button>
            {role !== 'landing' && (
              <button className="header-btn" disabled={busy} onClick={() => navigate('/')}>
                Change role
              </button>
            )}
          </div>
        </div>
      </header>
      <main
        id="main"
        tabIndex={-1}
        className="mx-auto max-w-7xl px-4 py-5 outline-none sm:px-6 sm:py-7"
      >
        {databaseMessage && (
          <p role="alert" className="notice mb-5">
            {databaseMessage}
          </p>
        )}
        <div
          className={`mb-5 ${role === 'landing' ? 'landing-intro grid-bg' : role === 'student' ? 'text-center' : 'workspace-heading'}`}
        >
          <p className="eyebrow">Portable QR attendance · Browser based</p>
          <h1 className="mt-2 text-3xl sm:text-4xl">
            {role === 'student'
              ? 'Ready for class.'
              : role === 'teacher'
                ? 'Your teaching workspace.'
                : 'How are you joining today?'}
          </h1>
          <p className="text-muted mt-3 text-sm sm:text-base">
            {role === 'student'
              ? 'Your student ID. Your room challenge. Your pass.'
              : role === 'teacher'
                ? 'Classes, attendance and reports saved in this browser.'
                : 'Choose your role to get started.'}
          </p>
        </div>
        {role === 'student' ? (
          <div className="student-layout">
            <StudentPass />
            <div className="student-help">
              <OfflineStatus active={active || busy} student />
              <p className="text-muted mt-4 text-sm">
                A QR pass alone does not record attendance. Wait for your teacher to confirm it was
                saved.
              </p>
            </div>
          </div>
        ) : role === 'teacher' ? (
          <TeacherEntry onActive={setActive} />
        ) : (
          <div className="mx-auto grid max-w-3xl gap-5">
            <div
              className="flex flex-wrap justify-center gap-2"
              aria-label="Security and architecture highlights"
            >
              <span className="trust-chip">AES-GCM-256 Encrypted</span>
              <span className="trust-chip">Offline-First PWA</span>
              <span className="trust-chip">Zero-Server · Local IndexedDB</span>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <button className="card role-card text-left" onClick={() => navigate('/student')}>
                <span className="role-symbol" aria-hidden="true">
                  <svg
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <rect x="3" y="3" width="7" height="7" />
                    <rect x="14" y="3" width="7" height="7" />
                    <rect x="3" y="14" width="7" height="7" />
                    <path d="M14 14h3v3h-3zM18 18h3v3h-3zM14 20h2" />
                  </svg>
                </span>
                <span className="eyebrow">01 · Student</span>
                <span className="font-display mt-1 block text-3xl leading-none">
                  I am a Student →
                </span>
                <span className="text-muted mt-2 block text-sm font-normal">
                  Enter your ID and classroom challenge to display your dynamic QR pass.
                </span>
              </button>
              <button className="card role-card text-left" onClick={() => navigate('/teacher')}>
                <span className="role-symbol" aria-hidden="true">
                  <svg
                    width="24"
                    height="24"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >
                    <path d="M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7l8-4z" />
                    <path d="M9 12l2 2 4-4" />
                  </svg>
                </span>
                <span className="eyebrow">02 · Teacher</span>
                <span className="font-display mt-1 block text-3xl leading-none">
                  I am a Teacher →
                </span>
                <span className="text-muted mt-2 block text-sm font-normal">
                  Unlock your encrypted vault, manage classes, scan QR passes and export reports.
                </span>
              </button>
            </div>
            <section className="theme-bg flex flex-wrap items-center justify-between gap-4 p-6">
              <div className="max-w-lg">
                <p className="eyebrow">Portfolio preview</p>
                <p className="font-display mt-1 text-2xl leading-tight text-[#161614]">
                  Explore with sample classes &amp; live QR simulator
                </p>
                <p className="mt-1.5 text-sm text-[#161614]/85">
                  Seeds 2 classes, 20 students, past closed sessions, and an active session (Demo
                  PIN <span className="font-mono font-bold">123456</span>) in this browser.
                </p>
              </div>
              <button
                type="button"
                className="btn shrink-0"
                disabled={busy}
                onClick={() => navigate('/teacher/demo')}
              >
                Try interactive demo →
              </button>
            </section>
          </div>
        )}
        {role !== 'student' && (
          <div className="mt-6">
            <OfflineStatus active={active || busy} />
          </div>
        )}
        {busy && (
          <p role="status" className="mt-4 text-sm">
            Completing a teacher operation. Navigation is temporarily paused.
          </p>
        )}
      </main>
      <footer className="text-muted mx-auto max-w-7xl border-t border-[var(--border-hairline)] px-5 py-6 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p>
            Prepare this browser while connected before offline use. Confirm student identity before
            recording attendance.
          </p>
          <a
            className="inline-flex min-h-11 items-center font-bold uppercase tracking-wider text-ink underline"
            href={`${import.meta.env.BASE_URL}guide.html`}
          >
            Teacher &amp; student guide
          </a>
        </div>
      </footer>
    </>
  );
}
