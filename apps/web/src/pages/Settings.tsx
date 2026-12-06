import { LoaderCircle, LogOut, RotateCcw, Trash2 } from "lucide-react";
import { useState, type FormEvent } from "react";
import { ApiError, deleteAccount, type User } from "../lib/api";
import { formatLong } from "../lib/dates";
import { useJourney } from "../lib/journey";

/** Account details, starting over, and deleting the account. */
export function Settings({ user, onSignOut, onDeleted }: { user: User; onSignOut: () => void; onDeleted: () => void }) {
  const { data } = useJourney();
  const label = user.name || user.email;
  const start = data.profile.journeyStart;

  return (
    <div className="settings-page">
      <header className="page-header">
        <p className="eyebrow">Settings</p>
        <h1>Your account.</h1>
      </header>

      <section className="card settings-section">
        <h2>Account</h2>
        <div className="settings-account">
          <span className="sidebar-avatar settings-avatar" aria-hidden="true">
            {label.charAt(0).toUpperCase()}
          </span>
          <div className="settings-who">
            <b>{user.name || "No name set"}</b>
            <span className="muted">{user.email}</span>
          </div>
          <button type="button" className="ghost-btn settings-out" onClick={onSignOut}>
            <LogOut size={16} aria-hidden="true" /> Sign out
          </button>
        </div>
        {start && <p className="muted small settings-since">On your journey since {formatLong(start)}.</p>}
      </section>

      <section className="card settings-section settings-danger" aria-labelledby="danger-title">
        <h2 id="danger-title">Your data</h2>
        <StartOver />
        <DeleteAccount onDeleted={onDeleted} />
      </section>
    </div>
  );
}

/** Wipe the journey and go back to setup. Two steps, so it can't happen by a stray click. */
function StartOver() {
  const { actions } = useJourney();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reset = async () => {
    setBusy(true);
    setError(null);
    try {
      await actions.resetJourney();
      window.location.hash = "#/"; // setup takes over once the journey is gone
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't reset. Check your connection.");
      setBusy(false);
    }
  };

  return (
    <div className="danger-row">
      <div className="danger-text">
        <h3>Start over</h3>
        <p className="muted">
          Erase your journey and set it up again from Day 1: habits, check-ins, XP and level, goals, tasks, Future you and your birthday. Your account stays.
        </p>
      </div>
      {!open ? (
        <button type="button" className="ghost-btn danger danger-btn" onClick={() => setOpen(true)}>
          <RotateCcw size={16} aria-hidden="true" /> Start over
        </button>
      ) : (
        <div className="danger-confirm" role="group" aria-label="Confirm start over">
          <p>
            <b>This can’t be undone.</b> Everything above is erased for good.
          </p>
          {error && (
            <p className="field-error" role="alert">
              {error}
            </p>
          )}
          <div className="danger-actions">
            <button type="button" className="danger-solid" onClick={reset} disabled={busy}>
              {busy ? <LoaderCircle size={16} className="spin" aria-hidden="true" /> : <RotateCcw size={16} aria-hidden="true" />}
              Yes, erase my journey
            </button>
            <button type="button" className="ghost-btn" onClick={() => setOpen(false)} disabled={busy}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/** Delete the account for good. Asks for the password first. */
function DeleteAccount({ onDeleted }: { onDeleted: () => void }) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!password) return setError("Enter your password");
    setBusy(true);
    setError(null);
    try {
      await deleteAccount(password);
      onDeleted();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Couldn't delete the account. Check your connection.");
      setBusy(false);
    }
  };

  return (
    <div className="danger-row">
      <div className="danger-text">
        <h3>Delete account</h3>
        <p className="muted">Remove your account and everything in it. You’ll be signed out, and this email can be used to sign up again.</p>
      </div>
      {!open ? (
        <button type="button" className="ghost-btn danger danger-btn" onClick={() => setOpen(true)}>
          <Trash2 size={16} aria-hidden="true" /> Delete account
        </button>
      ) : (
        <form className="danger-confirm" onSubmit={submit}>
          <p>
            <b>This can’t be undone.</b> Enter your password to confirm.
          </p>
          <input
            type="password"
            className="ob-input wide"
            autoComplete="current-password"
            placeholder="Your password"
            aria-label="Your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoFocus
          />
          {error && (
            <p className="field-error" role="alert">
              {error}
            </p>
          )}
          <div className="danger-actions">
            <button type="submit" className="danger-solid" disabled={busy}>
              {busy ? <LoaderCircle size={16} className="spin" aria-hidden="true" /> : <Trash2 size={16} aria-hidden="true" />}
              Delete my account
            </button>
            <button
              type="button"
              className="ghost-btn"
              onClick={() => {
                setOpen(false);
                setPassword("");
                setError(null);
              }}
              disabled={busy}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
