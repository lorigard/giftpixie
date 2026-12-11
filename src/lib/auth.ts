/**
 * Accounts: sign in with an emailed 6-digit code (server: worker/auth.ts, Better Auth).
 * Signed in, lists sync through /api/lists. The demo keeps lists in this browser only.
 */
import type { Backend, SaveResult } from "./store";
import type { AppData } from "./types";

export interface User { id: string; email: string; demo?: boolean }

export const DEMO_USER: User = { id: "demo", email: "", demo: true };
const MODE_KEY = "giftpixie:mode"; // "demo" while trying it without an account
const USER_KEY = "giftpixie:user"; // last signed-in user, so the app opens offline

/** A problem the person can act on, worded for them. */
export class AuthProblem extends Error {}

async function call(path: string, body?: unknown): Promise<Response> {
  try {
    return await fetch("/api/auth" + path, body === undefined
      ? { credentials: "same-origin" }
      : { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  } catch {
    throw new AuthProblem("Can’t reach GiftPixie. Check your connection and try again.");
  }
}

/** Turns Better Auth's error codes into plain words. */
async function problem(r: Response): Promise<AuthProblem> {
  if (r.status === 429) return new AuthProblem("Too many tries. Wait a few minutes, then try again.");
  const code = await r.json().then(j => j?.code as string | undefined, () => undefined);
  switch (code) {
    case "INVALID_OTP": return new AuthProblem("That code isn’t right. Check it and try again.");
    case "OTP_EXPIRED": return new AuthProblem("That code has expired. Send a new one.");
    case "TOO_MANY_ATTEMPTS": return new AuthProblem("Too many wrong codes. Send a new one.");
    case "INVALID_EMAIL": return new AuthProblem("That email address doesn’t look right.");
    default: return new AuthProblem("Something went wrong. Please try again.");
  }
}

const remember = (u: User | null) => { try { if (u) localStorage.setItem(USER_KEY, JSON.stringify(u)); else localStorage.removeItem(USER_KEY); } catch { /* storage blocked */ } };
const remembered = (): User | null => { try { return JSON.parse(localStorage.getItem(USER_KEY) || "null"); } catch { return null; } };
const toUser = (u: { id: string; email: string }): User => ({ id: u.id, email: u.email });

/** True when someone was signed in on this device and their session has since ended. */
let ended = false;
export const sessionEnded = () => ended;
export const clearSessionEnded = () => { ended = false; };

/** Who's using the app: a signed-in user, the demo, or null (show the welcome screen). */
export async function currentUser(): Promise<User | null> {
  try {
    if (localStorage.getItem(MODE_KEY) === "demo") return DEMO_USER;
  } catch { /* storage blocked */ }
  let r: Response;
  try { r = await call("/get-session"); } catch {
    return remembered(); // offline: open with the last signed-in user's copy on this device
  }
  if (!r.ok) return remembered();
  const s = await r.json().catch(() => null);
  const u = s?.user ? toUser(s.user) : null;
  if (!u && remembered()) ended = true; // e.g. 60 days without opening the app
  remember(u);
  return u;
}

export function startDemo(): User {
  try { localStorage.setItem(MODE_KEY, "demo"); } catch { /* storage blocked */ }
  return DEMO_USER;
}

export function leaveDemo() {
  try { localStorage.removeItem(MODE_KEY); } catch { /* storage blocked */ }
}

/** Emails a sign-in code. New email addresses get an account when they sign in. */
export async function sendCode(email: string): Promise<void> {
  const r = await call("/email-otp/send-verification-otp", { email: email.trim(), type: "sign-in" });
  if (!r.ok) throw await problem(r);
}

export async function signIn(email: string, code: string): Promise<User> {
  const r = await call("/sign-in/email-otp", { email: email.trim(), otp: code.replace(/\D/g, "") });
  if (!r.ok) throw await problem(r);
  const u = toUser((await r.json()).user);
  ended = false;
  leaveDemo();
  remember(u);
  return u;
}

/**
 * Signs out on the server too. Throws (with a message) when offline, because a sign-out the
 * server never hears about would leave the device signed in.
 */
export async function signOut(): Promise<void> {
  if (!navigator.onLine) throw new AuthProblem("You’re offline. Connect to the internet to sign out.");
  await call("/sign-out", {});
  remember(null);
}

/** Deletes the account and its lists. Needs a fresh code, so a borrowed phone can't do it. */
export async function deleteAccount(email: string, code: string): Promise<void> {
  await signIn(email, code);
  const r = await call("/delete-user", {});
  if (!r.ok) throw await problem(r);
  remember(null);
}

/** Fired when the server says the session has ended (signed out elsewhere, or expired). */
export const SIGNED_OUT_EVENT = "giftpixie:signed-out";

/** Lists saved to the account, through the Worker's /api/lists. */
export const apiBackend: Backend = {
  async load() {
    const r = await fetch("/api/lists", { credentials: "same-origin" });
    if (r.status === 401) { dispatchEvent(new Event(SIGNED_OUT_EVENT)); throw new Error("signed out"); }
    if (!r.ok) throw new Error("load failed");
    return r.json();
  },
  async save(data: AppData, baseUpdatedAt: number): Promise<SaveResult> {
    const r = await fetch("/api/lists", {
      method: "PUT", credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ baseUpdatedAt, data }),
    });
    if (r.status === 409) return { conflict: await r.json() };
    if (r.status === 401) { dispatchEvent(new Event(SIGNED_OUT_EVENT)); throw new Error("signed out"); }
    if (!r.ok) throw new Error("save failed");
    return r.json();
  },
};

/** The demo: lists stay in this browser only. */
const LOCAL_KEY = "giftpixie:demo-server";
export const localBackend: Backend = {
  async load() { return JSON.parse(localStorage.getItem(LOCAL_KEY) || "null") || { updatedAt: 0, data: null }; },
  async save(data: AppData) { const updatedAt = Date.now(); localStorage.setItem(LOCAL_KEY, JSON.stringify({ updatedAt, data })); return { ok: true, updatedAt }; },
};

const IMPORT_KEY = "giftpixie:demo-offered:"; // + user id: the demo lists were added or declined

/** True once this user has added or declined the demo lists on this device. */
export const demoOffered = (userId: string) => { try { return localStorage.getItem(IMPORT_KEY + userId) === "1"; } catch { return true; } };
export const markDemoOffered = (userId: string) => { try { localStorage.setItem(IMPORT_KEY + userId, "1"); } catch { /* storage blocked */ } };

/** Lists kept by the demo (or the early device-only preview) on this device, if any. */
export function demoData(): AppData | null {
  try {
    const cached = JSON.parse(localStorage.getItem("giftpixie:demo") || "null");
    if (cached?.data?.lists) return cached.data;
    return JSON.parse(localStorage.getItem(LOCAL_KEY) || "null")?.data ?? null;
  } catch { return null; }
}
