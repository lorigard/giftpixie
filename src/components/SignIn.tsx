import { useState, type FormEvent } from "react";
import { AuthProblem, sendCode, signIn, type User } from "../lib/auth";

const looksLikeEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim());

/** Email → 6-digit code → signed in. No passwords. */
export function SignIn({ onSignedIn, onDemo }: { onSignedIn: (u: User) => void; onDemo: () => void }) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setProblem(null); setNote(null);
    try { await fn(); } catch (e) { setProblem(e instanceof AuthProblem ? e.message : "Something went wrong. Please try again."); }
    setBusy(false);
  };

  const askForCode = (e?: FormEvent) => {
    e?.preventDefault();
    if (!looksLikeEmail(email)) { setProblem("Enter your email address."); return; }
    void run(async () => { await sendCode(email); setSentTo(email.trim()); setCode(""); });
  };

  const useCode = (e: FormEvent) => {
    e.preventDefault();
    if (code.replace(/\D/g, "").length !== 6) { setProblem("Enter the 6-digit code from the email."); return; }
    void run(async () => onSignedIn(await signIn(sentTo!, code)));
  };

  const resend = () => void run(async () => { await sendCode(sentTo!); setCode(""); setNote("We sent a new code."); });

  return (
    <div className="setup signin">
      {sentTo === null ? (
        <form onSubmit={askForCode} noValidate>
          <h3>Sign in or create an account</h3>
          <p className="note">We’ll email you a 6-digit code. No password to remember.</p>
          <div className="f">
            <label htmlFor="siEmail">Email</label>
            <input id="siEmail" type="email" inputMode="email" autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" />
          </div>
          {problem && <p className="problem" role="alert">{problem}</p>}
          <button className="btn pri wide center" disabled={busy}>{busy ? "Sending…" : "Email me a code"}</button>
        </form>
      ) : (
        <form onSubmit={useCode} noValidate>
          <h3>Check your email</h3>
          <p className="note">We sent a 6-digit code to <b>{sentTo}</b>. It works for 10 minutes. If you don’t see it, check your spam folder.</p>
          <div className="f">
            <label htmlFor="siCode">Code</label>
            <input id="siCode" className="code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} value={code} onChange={e => setCode(e.target.value)} autoFocus />
          </div>
          {problem && <p className="problem" role="alert">{problem}</p>}
          {note && <p className="note" role="status">{note}</p>}
          <button className="btn pri wide center" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
          <p className="signin-alt">
            <button type="button" className="link" onClick={resend} disabled={busy}>Send a new code</button>
            <button type="button" className="link" onClick={() => { setSentTo(null); setProblem(null); setNote(null); }}>Use a different email</button>
          </p>
        </form>
      )}
      <p className="signin-demo">Just looking? <button type="button" className="link" onClick={onDemo}>Try it without an account</button></p>
    </div>
  );
}
