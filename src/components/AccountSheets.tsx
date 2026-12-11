import { useState } from "react";
import { AuthProblem, deleteAccount, sendCode } from "../lib/auth";
import { listLabel } from "../lib/gifts";
import type { AppData, GiftList } from "../lib/types";
import { downloadBackup } from "../lib/backup";
import { Sheet } from "./Sheet";

/**
 * Offered after signing in when lists from the demo (or the early preview) are on this device.
 * Adds them to the account, skipping any with the same name and year as one already there.
 */
export function ImportSheet({ adding, skipping, onAdd, onDecline }: { adding: GiftList[]; skipping: GiftList[]; onAdd: () => void; onDecline: () => void }) {
  return (
    <Sheet title="Bring your lists into your account?" onClose={onDecline} onSave={onAdd} saveLabel="Add them to my account" cancelLabel="No thanks">
      <p className="note">We found {adding.length === 1 ? "a list" : `${adding.length} lists`} saved on this device from before you signed in:</p>
      <ul className="found">{adding.map(l => <li key={l.id}>{listLabel(l)}</li>)}</ul>
      {skipping.length > 0 && <p className="note">Already in your account, so left as is: {skipping.map(listLabel).join(", ")}.</p>}
      <p className="note">Once they’re in your account, they’re backed up and on every device you sign in on.</p>
    </Sheet>
  );
}

/** Deleting the account takes a fresh emailed code, so a phone left signed in can't be used to do it. */
export function DeleteAccountSheet({ email, data, onClose, onDeleted }: { email: string; data: AppData | null; onClose: () => void; onDeleted: () => void }) {
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setProblem(null);
    try { await fn(); } catch (e) { setProblem(e instanceof AuthProblem ? e.message : "Something went wrong. Please try again."); }
    setBusy(false);
  };

  const save = () => {
    if (!sent) { void run(async () => { await sendCode(email); setSent(true); }); return false; }
    if (code.replace(/\D/g, "").length !== 6) { setProblem("Enter the 6-digit code from the email."); return false; }
    void run(async () => { await deleteAccount(email, code); onDeleted(); });
    return false;
  };

  return (
    <Sheet title="Delete your account?" onClose={onClose} onSave={save} saveLabel={busy ? "Please wait…" : sent ? "Delete my account" : "Email me a code"}>
      <p className="note">This deletes your account and every list in it, for good. Download a backup first if you might want them later; you can restore it into a new account or the demo.</p>
      {data && <button type="button" className="btn wide" onClick={() => downloadBackup(data)}>Download a backup</button>}
      {sent && <>
        <p className="note">To confirm, enter the code we sent to <b>{email}</b>.</p>
        <div className="f">
          <label htmlFor="delCode">Code</label>
          <input id="delCode" className="code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} value={code} onChange={e => setCode(e.target.value)} />
        </div>
      </>}
      {problem && <p className="problem" role="alert">{problem}</p>}
    </Sheet>
  );
}
