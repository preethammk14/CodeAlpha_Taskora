import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Moon,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { TaskoraLogo } from './TaskoraLogo';

type AuthMode = 'login' | 'register' | 'reset';

function mapFirebaseAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'We could not match that email and password. Double-check and try again.';
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Try signing in instead.';
    case 'auth/weak-password':
      return 'Please choose a password that is at least 6 characters long.';
    case 'auth/invalid-email':
      return 'Please enter a valid email address.';
    case 'auth/popup-closed-by-user':
      return 'Google sign-in was closed before finishing. Click Continue with Google to retry.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the sign-in popup. Please allow popups for this site.';
    case 'auth/operation-not-allowed':
      return 'Email/Password sign-in is not enabled in Firebase Console yet. Enable it under Authentication -> Sign-in method, or use Google Sign-In.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Wait a moment and try again.';
    default:
      return err instanceof Error ? err.message : 'Unable to sign in right now. Please try again.';
  }
}

export const AuthScreen: React.FC = () => {
  const { loginWithGoogle, loginWithEmail, registerWithEmail, sendResetEmail } = useAuth();
  const { resolvedTheme, toggleTheme } = useTheme();

  const [mode, setMode] = useState<AuthMode>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loadingAction, setLoadingAction] = useState<'google' | 'form' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfoMessage(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes('@')) {
      setError('Please enter a valid email address.');
      return;
    }

    if (mode === 'register' && name.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }

    if (mode !== 'reset' && password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setLoadingAction('form');
    try {
      if (mode === 'login') {
        await loginWithEmail(trimmedEmail, password);
      } else if (mode === 'register') {
        await registerWithEmail(name, trimmedEmail, password);
        setInfoMessage('Account created. A verification link has been sent to your email.');
      } else {
        await sendResetEmail(trimmedEmail);
        setInfoMessage('Password reset link sent. Check your inbox.');
      }
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setLoadingAction(null);
    }
  };

  const handleGoogle = async () => {
    setError(null);
    setInfoMessage(null);
    setLoadingAction('google');
    try {
      await loginWithGoogle();
    } catch (err) {
      setError(mapFirebaseAuthError(err));
    } finally {
      setLoadingAction(null);
    }
  };

  const isBusy = loadingAction !== null;

  return (
    <div className="min-h-screen bg-[var(--bg-base)] text-[var(--text-primary)] flex flex-col">
      <header className="flex items-center justify-between px-4 sm:px-8 py-4 border-b border-[var(--border-hairline)] bg-[var(--bg-surface)]/80 backdrop-blur-md">
        <TaskoraLogo size={32} />
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={`Switch to ${resolvedTheme === 'dark' ? 'light' : 'dark'} theme`}
          className="inline-flex items-center gap-2 px-3.5 py-2 min-h-[40px] rounded-xl text-xs font-semibold border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-elevated)] transition-colors"
        >
          {resolvedTheme === 'dark' ? (
            <>
              <Sun className="w-4 h-4 text-[var(--color-warning)]" />
              <span>Light mode</span>
            </>
          ) : (
            <>
              <Moon className="w-4 h-4 text-[var(--accent-text)]" />
              <span>Dark mode</span>
            </>
          )}
        </button>
      </header>

      <main className="flex-1 grid lg:grid-cols-12 max-w-6xl w-full mx-auto px-4 sm:px-8 py-8 lg:py-12 gap-8 lg:gap-12 items-center">
        <section className="lg:col-span-7 space-y-6">
          <p className="text-xs font-semibold tracking-wide text-[var(--accent-text)]">
            Collaborative Project Workspace
          </p>
          <h1 className="font-display text-3xl sm:text-4xl xl:text-5xl font-bold tracking-tight leading-[1.12] text-[var(--text-primary)]">
            Clarity for every sprint, board, and deadline.
          </h1>
          <p className="text-base text-[var(--text-secondary)] leading-relaxed max-w-xl">
            Taskora pairs the effortless fluidity of Kanban boards with structured list, calendar, and timeline views—powered by live team sync and calm focus tools.
          </p>

          <div className="grid sm:grid-cols-2 gap-3.5 pt-1">
            {[
              { title: 'Live Board Sync', desc: 'Instant updates, presence avatars, and @mention alerts.' },
              { title: 'Four Project Views', desc: 'Switch smoothly between Board, List, Calendar, and Timeline.' },
              { title: 'Pomodoro Focus Mode', desc: 'Isolate one task with a built-in focus timer and checklist.' },
              { title: 'Daily Standup Digest', desc: 'Auto-summarizes completed work, active tasks, and blockers.' },
            ].map((item) => (
              <div
                key={item.title}
                className="p-4 rounded-[var(--radius-md)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] shadow-[var(--shadow-card)]"
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-[var(--text-primary)]">
                  <CheckCircle2 className="w-4 h-4 text-[var(--color-success)] shrink-0" />
                  <span>{item.title}</span>
                </div>
                <p className="text-xs text-[var(--text-secondary)] mt-1.5 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-5 w-full max-w-md mx-auto">
          <div className="rounded-[var(--radius-xl)] bg-[var(--bg-surface)] border border-[var(--border-hairline)] p-6 sm:p-8 shadow-[var(--shadow-elevated)]">
            <div className="mb-6">
              <h2 className="font-display text-2xl font-bold text-[var(--text-primary)]">
                {mode === 'login' && 'Sign in to Taskora'}
                {mode === 'register' && 'Create your workspace'}
                {mode === 'reset' && 'Reset your password'}
              </h2>
              <p className="text-sm text-[var(--text-secondary)] mt-1">
                {mode === 'login' && 'Welcome back. Pick up right where your team left off.'}
                {mode === 'register' && 'Start with a live workspace and interactive sample project.'}
                {mode === 'reset' && 'Enter your email and we will send a recovery link.'}
              </p>
            </div>

            {mode !== 'reset' && (
              <>
                <button
                  type="button"
                  onClick={handleGoogle}
                  disabled={isBusy}
                  className="w-full min-h-[44px] flex items-center justify-center gap-2.5 px-4 py-2.5 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface-2)] hover:bg-[var(--bg-surface-elevated)] text-sm font-semibold text-[var(--text-primary)] transition-colors disabled:opacity-60"
                >
                  {loadingAction === 'google' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97Z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.3 0 6.08-1.09 8.11-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.23 1.18-3.25 0-6.01-2.19-7-5.14H1.01v3.14C3.03 21.19 7.19 24 12 24Z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5 14.03c-.25-.74-.39-1.53-.39-2.34 0-.81.14-1.6.39-2.34V6.21H1.01C.37 7.49 0 8.95 0 10.5c0 1.55.37 3.01 1.01 4.29L5 14.03Z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.83c1.8 0 3.41.62 4.68 1.83l3.51-3.51C18.07 1.19 15.3 0 12 0 7.19 0 3.03 2.81 1.01 6.21l3.99 3.14c.99-2.95 3.75-5.14 7-5.14Z"
                      />
                    </svg>
                  )}
                  <span>{loadingAction === 'google' ? 'Connecting to Google...' : 'Continue with Google'}</span>
                </button>

                <div className="relative my-5 flex items-center">
                  <div className="flex-1 border-t border-[var(--border-hairline)]" />
                  <span className="px-3 text-xs font-medium text-[var(--text-secondary)]">or with email</span>
                  <div className="flex-1 border-t border-[var(--border-hairline)]" />
                </div>
              </>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === 'register' && (
                <div>
                  <label htmlFor="auth-name" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                    Full Name
                  </label>
                  <div className="relative">
                    <UserIcon className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="auth-name"
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Maya Lin"
                      maxLength={80}
                      required
                      className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl bg-[var(--bg-base)] border border-[var(--border-strong)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-indigo)] focus:outline-none"
                    />
                  </div>
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                  Work Email
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    id="auth-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@company.com"
                    maxLength={160}
                    required
                    className="w-full min-h-[44px] pl-10 pr-3.5 rounded-xl bg-[var(--bg-base)] border border-[var(--border-strong)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-indigo)] focus:outline-none"
                  />
                </div>
              </div>

              {mode !== 'reset' && (
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="auth-password" className="text-xs font-semibold text-[var(--text-secondary)]">
                      Password
                    </label>
                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => {
                          setMode('reset');
                          setError(null);
                          setInfoMessage(null);
                        }}
                        className="text-xs font-semibold text-[var(--accent-text)] hover:underline"
                      >
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="auth-password"
                      type={showPass ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="At least 6 characters"
                      required
                      className="w-full min-h-[44px] pl-10 pr-10 rounded-xl bg-[var(--bg-base)] border border-[var(--border-strong)] text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-indigo)] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPass((v) => !v)}
                      aria-label={showPass ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                      {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              )}

              {error && (
                <div
                  role="alert"
                  className="p-3 rounded-xl bg-[var(--color-danger-bg)] border border-[var(--color-danger)]/35 text-xs font-medium text-[var(--color-danger)] leading-relaxed"
                >
                  {error}
                </div>
              )}

              {infoMessage && (
                <div
                  role="status"
                  className="p-3 rounded-xl bg-[var(--color-success-bg)] border border-[var(--color-success)]/35 text-xs font-medium text-[var(--color-success)] leading-relaxed"
                >
                  {infoMessage}
                </div>
              )}

              <button
                type="submit"
                disabled={isBusy}
                className="w-full min-h-[44px] flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white accent-gradient-bg hover:opacity-95 active:scale-[0.99] transition-all disabled:opacity-60"
              >
                {loadingAction === 'form' && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>
                  {loadingAction === 'form'
                    ? 'Please wait...'
                    : mode === 'login'
                    ? 'Sign in'
                    : mode === 'register'
                    ? 'Create account'
                    : 'Send reset link'}
                </span>
                {loadingAction !== 'form' && <ArrowRight className="w-4 h-4" />}
              </button>
            </form>

            <div className="mt-5 text-center text-xs font-medium text-[var(--text-secondary)]">
              {mode === 'login' ? (
                <>
                  New to Taskora?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('register');
                      setError(null);
                      setInfoMessage(null);
                    }}
                    className="font-semibold text-[var(--accent-text)] hover:underline"
                  >
                    Create an account
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError(null);
                      setInfoMessage(null);
                    }}
                    className="font-semibold text-[var(--accent-text)] hover:underline"
                  >
                    Back to sign in
                  </button>
                </>
              )}
            </div>
          </div>
        </section>
      </main>
    </div>
  );
};
