/**
 * Holds the signed-in user's data and keeps it saved.
 * Every change goes to this device first (so the app works offline), then to the backend.
 * The backend is swappable: the account's API (Cloudflare D1), or this browser only for the demo.
 */
import type { AppData } from "./types";

export type SaveResult = { ok: true; updatedAt: number } | { conflict: { updatedAt: number; data: AppData } };
export interface Backend {
  load(): Promise<{ updatedAt: number; data: AppData | null }>;
  save(data: AppData, baseUpdatedAt: number): Promise<SaveResult>;
}

export type Phase = "loading" | "ready" | "empty" | "error";
export interface StoreState {
  phase: Phase;
  data: AppData | null;
  sync: string;
  notice: { id: number; text: string } | null;
  /** This device's unsynced version, kept when another device's newer version replaced it. */
  rescued: AppData | null;
}

interface Cached { baseUpdatedAt: number; pending: boolean; data: AppData | null }

export class Store {
  private state: StoreState = { phase: "loading", data: null, sync: "", notice: null, rescued: null };
  private listeners = new Set<() => void>();
  private base = 0;
  private pending = false;
  private saving = false;
  private again = false;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private noticeId = 0;
  private stopped = false;

  constructor(private backend: Backend, private cacheKey: string) {
    const c = this.readCache();
    if (c?.data) { this.base = c.baseUpdatedAt; this.pending = c.pending; this.state = { ...this.state, phase: "ready", data: c.data }; }
    this.state = { ...this.state, rescued: this.readRescued() };
    this.onVisible = this.onVisible.bind(this);
    document.addEventListener("visibilitychange", this.onVisible);
    addEventListener("online", this.onVisible);
    void this.load();
  }

  subscribe = (fn: () => void) => { this.listeners.add(fn); return () => this.listeners.delete(fn); };
  getSnapshot = () => this.state;
  private set(p: Partial<StoreState>) { if (this.stopped) return; this.state = { ...this.state, ...p }; this.listeners.forEach(f => f()); }
  private notify(text: string) { this.set({ notice: { id: ++this.noticeId, text } }); }

  stop() {
    this.stopped = true;
    clearTimeout(this.timer);
    document.removeEventListener("visibilitychange", this.onVisible);
    removeEventListener("online", this.onVisible);
  }

  /** Change the data. `fn` gets a copy to edit freely. */
  update(fn: (d: AppData) => void) {
    if (!this.state.data) return;
    const next = structuredClone(this.state.data);
    fn(next);
    this.replace(next);
  }

  replace(data: AppData) {
    this.set({ data, phase: "ready" });
    this.pending = true;
    this.writeCache();
    this.set({ sync: "Saving…" });
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.push(), 600);
  }

  /** True while a change is saved on this device but not yet on the server. */
  hasUnsaved() { return this.pending; }

  forgetDevice() { try { localStorage.removeItem(this.cacheKey); localStorage.removeItem(this.cacheKey + ":rescued"); } catch { /* storage unavailable */ } }

  private async load() {
    this.set({ sync: "Loading…" });
    try {
      const r = await this.backend.load();
      if (this.pending && this.state.data) { await this.push(); return; }
      if (r.data) { this.base = r.updatedAt; this.set({ data: r.data, phase: "ready", sync: "Saved" }); this.writeCache(); }
      else if (!this.state.data) { this.base = r.updatedAt; this.set({ phase: "empty", sync: "" }); }
      else this.set({ sync: "Saved" });
    } catch {
      if (this.state.data) this.set({ sync: "Offline: showing the copy on this device" });
      else this.set({ phase: "error", sync: "" });
    }
  }

  private async push() {
    if (this.saving) { this.again = true; return; }
    const data = this.state.data;
    if (!data) return;
    this.saving = true;
    try {
      const r = await this.backend.save(data, this.base);
      if ("conflict" in r) {
        this.base = r.conflict.updatedAt; this.pending = false;
        // Keep what this device had, so those changes can still be downloaded and restored.
        this.writeRescued(data);
        this.set({ data: r.conflict.data, rescued: data });
        this.notify("Your lists were changed on another device, so that newer version is shown. Changes made here that hadn’t synced are kept: download them from the yellow bar.");
      } else {
        this.base = r.updatedAt;
        if (!this.again) this.pending = false;
      }
      this.set({ sync: this.pending ? "Saving…" : "Saved" });
    } catch {
      this.set({ sync: "Offline: saved on this device, will sync when you’re back online" });
    }
    this.writeCache();
    this.saving = false;
    if (this.again) { this.again = false; void this.push(); }
  }

  private onVisible() {
    if (document.visibilityState !== "visible") return;
    if (this.pending) void this.push(); else if (!this.saving) void this.refresh();
  }

  private async refresh() {
    try {
      const r = await this.backend.load();
      if (this.pending || this.saving) return;
      if (r.data && r.updatedAt !== this.base) { this.base = r.updatedAt; this.set({ data: r.data, phase: "ready" }); this.writeCache(); }
      this.set({ sync: "Saved" });
    } catch { this.set({ sync: "Offline: showing the copy on this device" }); }
  }

  /** Forget the kept version (after it's downloaded or dismissed). */
  dismissRescued() { this.writeRescued(null); this.set({ rescued: null }); }
  private readRescued(): AppData | null { try { return JSON.parse(localStorage.getItem(this.cacheKey + ":rescued") || "null"); } catch { return null; } }
  private writeRescued(d: AppData | null) {
    try { if (d) localStorage.setItem(this.cacheKey + ":rescued", JSON.stringify(d)); else localStorage.removeItem(this.cacheKey + ":rescued"); } catch { /* storage full or blocked */ }
  }

  private readCache(): Cached | null { try { return JSON.parse(localStorage.getItem(this.cacheKey) || "null"); } catch { return null; } }
  private writeCache() {
    try { localStorage.setItem(this.cacheKey, JSON.stringify({ baseUpdatedAt: this.base, pending: this.pending, data: this.state.data } satisfies Cached)); } catch { /* storage full or blocked */ }
  }
}
