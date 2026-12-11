import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import type { AppData, Gift, Person } from "./lib/types";
import { addLists, allPeople, findIn, listLabel, listTitle, newData, totalStats } from "./lib/gifts";
import { Store } from "./lib/store";
import { AuthProblem, SIGNED_OUT_EVENT, apiBackend, clearSessionEnded, currentUser, sessionEnded, demoData, demoOffered, leaveDemo, markDemoOffered, localBackend, signOut, startDemo, type User } from "./lib/auth";
import { GroupSection, Totals, WhereView, type Open } from "./components/Board";
import { GiftSheet, GroupSheet, ListsSheet, PersonSheet, RestoreSheet, type Actions } from "./components/Sheets";
import { downloadBackup, pickBackup } from "./lib/backup";
import { Sheet } from "./components/Sheet";
import { ScrollRow } from "./components/ScrollRow";
import { Brand } from "./components/Brand";
import { NewListSetup, NewListSheet } from "./components/NewList";
import { SignIn } from "./components/SignIn";
import { HeroArt } from "./components/HeroArt";
import { DeleteAccountSheet, ImportSheet } from "./components/AccountSheets";
import { lookFor } from "./lib/looks";

type Toast = { id: number; text: string; undo?: () => void };
const UI_KEY = "giftpixie:ui";


export default function App() {
  const [user, setUser] = useState<User | null | undefined>(undefined); // undefined = still checking
  const [toast, setToast] = useState<Toast | null>(null);

  // True when this device was signed in and the session has ended (shown on the sign-in screen).
  const [ended, setEnded] = useState(false);
  useEffect(() => { void currentUser().then(u => { setEnded(sessionEnded()); setUser(u); }); }, []);
  // The server ended the session (expired, or signed out elsewhere): ask to sign in again.
  // This device's copy is kept, so unsynced changes upload after signing back in.
  useEffect(() => {
    const onEnded = () => { setEnded(true); setUser(null); };
    addEventListener(SIGNED_OUT_EVENT, onEnded);
    return () => removeEventListener(SIGNED_OUT_EVENT, onEnded);
  }, []);
  // One store per user: the account syncs through the API; the demo stays in this browser.
  const store = useMemo(() => (user ? new Store(user.demo ? localBackend : apiBackend, "giftpixie:" + user.id) : null), [user]);
  useEffect(() => () => store?.stop(), [store]);

  const showToast = useCallback((text: string, undo?: () => void) => setToast({ id: Date.now(), text, undo }), []);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 7000); return () => clearTimeout(t); }, [toast]);

  return (
    <>
      {user?.demo && (
        <p className="preview-note" role="note">
          Demo: your lists are saved in this browser only.{" "}
          <button type="button" className="link" onClick={() => { leaveDemo(); setUser(null); }}>Create a free account</button> to keep them safe on all your devices.
        </p>
      )}
      {user === undefined ? <Shell><p className="empty">Loading…</p></Shell>
        : user === null ? <Welcome ended={ended} onSignedIn={u => { clearSessionEnded(); setEnded(false); setUser(u); }} onDemo={() => { setEnded(false); setUser(startDemo()); }} />
        : store ? <Tracker store={store} user={user} toast={showToast}
            onSignOut={async () => {
              if (user.demo) leaveDemo();
              else {
                try { await signOut(); } catch (e) { showToast(e instanceof AuthProblem ? e.message : "Couldn’t sign out. Check your connection and try again."); return; }
              }
              store.forgetDevice(); setUser(null);
            }}
            onDeleted={() => { store.forgetDevice(); setUser(null); showToast("Your account and its lists are deleted."); }} />
        : null}
      {toast && (
        <div className="toast" role="status" key={toast.id}>
          <span>{toast.text}</span>
          {toast.undo && <button onClick={() => { toast.undo!(); setToast(null); }}>Undo</button>}
        </div>
      )}
    </>
  );
}

function Shell({ title = "GiftPixie", right, children }: { title?: string; right?: React.ReactNode; children: React.ReactNode }) {
  return (
    <>
      <header className="band"><div className="wrap"><div className="top"><Brand />{right}</div><h1>{title === "GiftPixie" ? "Your little gift-giving assistant" : title}</h1></div></header>
      <main><div className="wrap">{children}</div></main>
    </>
  );
}

function Welcome({ ended, onSignedIn, onDemo }: { ended: boolean; onSignedIn: (u: User) => void; onDemo: () => void }) {
  return (
    <Shell>
      <div className="hero">
        <h2>Every gift, every budget, one place.</h2>
        <HeroArt />
        <p>Set a budget for each person, keep gift ideas with estimated costs, and see what you’ve spent and what’s left, on every device.</p>
      </div>
      {ended && (
        <p className="session-note" role="status">
          You’ve been signed out, so sign in again to get back to your lists. They’re safe in your account, and anything on this device that hadn’t synced will upload once you’re signed in.
        </p>
      )}
      <SignIn onSignedIn={onSignedIn} onDemo={onDemo} />
    </Shell>
  );
}

function Tracker({ store, user, toast, onSignOut, onDeleted }: { store: Store; user: User; toast: (t: string, undo?: () => void) => void; onSignOut: () => Promise<void>; onDeleted: () => void }) {
  const st = useSyncExternalStore(store.subscribe, store.getSnapshot);
  const [ui, setUi] = useState<{ tab: string; view: "people" | "where" }>(() => {
    try { return { tab: "all", view: "people", ...JSON.parse(localStorage.getItem(UI_KEY) || "{}") }; } catch { return { tab: "all", view: "people" }; }
  });
  const [open, setOpen] = useState<Open | null>(null);
  const [restore, setRestore] = useState<AppData | null>(null);
  // Lists from the demo (or the early preview) on this device, offered once after signing in.
  const [found, setFound] = useState(() => (user.demo || demoOffered(user.id) ? null : demoData()));
  const lastNotice = useRef(0);

  useEffect(() => { try { localStorage.setItem(UI_KEY, JSON.stringify(ui)); } catch { /* ignore */ } }, [ui]);
  useEffect(() => { if (st.notice && st.notice.id !== lastNotice.current) { lastNotice.current = st.notice.id; toast(st.notice.text); } }, [st.notice, toast]);

  const data = st.data;
  const list = data ? data.lists[data.current] : undefined;
  useEffect(() => {
    const root = document.documentElement, look = lookFor(list?.skin);
    root.dataset.skin = look.id;
    root.style.setProperty("--occ", look.stripe[0]);
    root.style.setProperty("--occ2", look.stripe[1]);
  }, [list?.skin]);

  const close = useCallback(() => setOpen(null), []);
  const actions: Actions | null = useMemo(() => (data && list ? {
    data, list, close, toast: (t: string) => toast(t),
    update: fn => store.update(fn),
    remove: fn => { const before = data; store.update(fn); toast("Deleted.", () => store.replace(before)); },
  } : null), [data, list, store, close, toast]);

  const askRestore = () => pickBackup(d => { setOpen(null); setRestore(d); }, () => toast("That file isn’t a GiftPixie backup."));
  const doRestore = () => { const before = st.data; store.replace(restore!); setUi(u => ({ ...u, tab: "all" })); toast("Backup restored.", before ? () => store.replace(before) : undefined); };

  // Wait until the account's lists have loaded, so the offer knows what's already there.
  const offer = found && (st.phase === "empty" || st.phase === "ready") ? addLists(data ?? { v: 1, current: "", lists: {} }, found) : null;
  const importDemo = () => {
    if (!offer) return;
    // A new, empty account opens on the first added list.
    const { data: merged, added } = offer;
    store.replace({ ...merged, current: merged.lists[merged.current] ? merged.current : added[0].id });
    markDemoOffered(user.id); setFound(null);
    toast(offer.added.length === 1 ? `${listLabel(offer.added[0])} is now in your account.` : "Your lists are now in your account.");
  };
  const declineDemo = () => { markDemoOffered(user.id); setFound(null); };

  const toggle = (g: Gift, p: Person) => {
    const needsPrice = !g.bought && g.actual == null && g.est == null;
    store.update(d => {
      const x = findIn(d.lists[d.current], g.id).gift!;
      x.bought = !x.bought;
      if (x.bought && x.actual == null && x.est != null) x.actual = x.est;
    });
    if (needsPrice) setOpen({ kind: "gift", personId: p.id, giftId: g.id, focusActual: true });
  };

  const account = <button className="acct" onClick={() => setOpen({ kind: "account" })}>Account</button>;
  // Sync status: quiet when all is well (still read out by screen readers); shown only when the
  // device can't reach the account, so people know their changes are waiting to sync.
  const syncState = st.sync === "Saved" ? "saved" : st.sync.startsWith("Offline") ? "offline" : st.sync ? "busy" : "idle";
  const syncText = (
    <span className="sync" data-sync={syncState} role="status">
      <span className="sr-only">{st.sync}</span>
    </span>
  );

  let body: React.ReactNode;
  if (st.phase === "loading" && !data) body = <Shell right={<div className="who">{syncText}{account}</div>}><p className="empty">Loading your lists…</p></Shell>;
  else if (st.phase === "error" && !data) body = <Shell right={<div className="who">{account}</div>}><p className="empty">Couldn’t reach your lists. Check your connection and reload.</p></Shell>;
  else if (!data || !list) body = <Shell right={<div className="who">{account}</div>}><NewListSetup onCreate={l => store.replace(newData(l))} onRestore={askRestore} /></Shell>;
  else {
    const tab = ui.tab !== "all" && list.groups.some(g => g.id === ui.tab) ? ui.tab : "all";
    const shown = tab === "all" ? list.groups : list.groups.filter(g => g.id === tab);
    // With only one group, skip group tabs and headings: just people.
    const flat = list.groups.length === 1;
    body = (
      <>
        <header className="band"><div className="wrap">
          <div className="top"><Brand skin={list.skin} /><div className="who">{syncText}{account}</div></div>
          <h1><button className="lname" onClick={() => setOpen({ kind: "lists" })} aria-label={`${listLabel(list)}. Switch or start a list`}><span className="lname-text">{listTitle(list)}{list.year && <span className="yr-sub">{list.year}</span>}</span><span className="lists-tag" aria-hidden="true"><svg viewBox="0 0 16 16"><rect x="4" y="1.5" width="10.5" height="9" rx="2" fill="none" stroke="currentColor" strokeWidth="1.6" /><rect x="1.5" y="5" width="10.5" height="9" rx="2" fill="#fff" stroke="currentColor" strokeWidth="1.6" /></svg>Lists</span></button></h1>
          <Totals s={totalStats(allPeople(list))} />
        </div></header>
        {st.rescued && (
          <div className="offline-note rescued" role="alert">
            <p>Your lists were changed on another device, and that newer version replaced changes made here before they synced. Download this device’s version to keep a copy; you can restore it later from Account.</p>
            <span>
              <button type="button" className="btn" onClick={() => { downloadBackup(st.rescued!, "giftpixie-changes-from-this-device.json"); }}>Download them</button>
              <button type="button" className="link" onClick={() => store.dismissRescued()}>Dismiss</button>
            </span>
          </div>
        )}
        {syncState === "offline" && <p className="offline-note" role="note">{st.sync.includes("will sync")
          ? "You’re offline. Your changes are saved on this device and will sync when you’re back online."
          : "You’re offline. Showing the lists saved on this device."}</p>}
        <nav className="bar"><div className="wrap">
          {flat ? (
            <div className="flatbar"><button className="tab add" onClick={() => setOpen({ kind: "group" })}>+ Group</button></div>
          ) : (
            <ScrollRow label="Groups" active={tab === "all" ? 0 : list.groups.findIndex(g => g.id === tab) + 1}>
              <button className="tab" aria-pressed={tab === "all"} onClick={() => setUi({ ...ui, tab: "all" })}>Everyone</button>
              {list.groups.map(g => <button key={g.id} className="tab" aria-pressed={tab === g.id} onClick={() => setUi({ ...ui, tab: g.id })}>{g.name}</button>)}
              <button className="tab add" onClick={() => setOpen({ kind: "group" })}>+ Group</button>
            </ScrollRow>
          )}
          <div className="seg" role="group" aria-label="View">
            <button aria-pressed={ui.view === "people"} onClick={() => setUi({ ...ui, view: "people" })}>By person</button>
            <button aria-pressed={ui.view === "where"} onClick={() => setUi({ ...ui, view: "where" })}>Where it is</button>
          </div>
        </div></nav>
        <main><div className="wrap">
          {ui.view === "where" ? <WhereView groups={shown} />
            : shown.length ? shown.map(g => <GroupSection key={g.id} group={g} open={setOpen} toggle={toggle} flat={flat} />)
            : <p className="empty">No groups yet. Add one with “+ Group”.</p>}
        </div></main>
      </>
    );
  }

  return (
    <>
      {body}
      {open?.kind === "account" && (
        <Sheet title="Account" onClose={close}>
          <p className="note">{user.demo ? "You’re trying GiftPixie without an account. Your lists are saved in this browser only." : <>Signed in as <b>{user.email}</b></>}</p>
          {data && <button type="button" className="btn wide" onClick={() => downloadBackup(data)}>Download a backup</button>}
          <button type="button" className="btn wide" onClick={askRestore}>Restore from a backup file</button>
          {user.demo
            ? <button type="button" className="btn wide pri" onClick={() => { close(); void onSignOut(); }}>Create an account or sign in</button>
            : <>
                <button type="button" className="btn wide" onClick={() => {
                  if (store.hasUnsaved() && !confirm("Some changes haven’t saved to your account yet and would be lost if you sign out now.\n\nTo keep them, choose Cancel, make sure you’re online, wait a moment for them to save, then sign out.\n\nSign out anyway?")) return;
                  close(); void onSignOut();
                }}>Sign out</button>
                <button type="button" className="btn wide del" onClick={() => setOpen({ kind: "delete" })}>Delete my account…</button>
              </>}
        </Sheet>
      )}
      {offer && offer.added.length > 0 && !open && !restore && <ImportSheet adding={offer.added} skipping={offer.skipped} onAdd={importDemo} onDecline={declineDemo} />}
      {open?.kind === "delete" && <DeleteAccountSheet email={user.email} data={data} onClose={close} onDeleted={onDeleted} />}
      {actions && open?.kind === "gift" && <GiftSheet key={open.giftId ?? "new"} a={actions} personId={open.personId} giftId={open.giftId} focusActual={open.focusActual} />}
      {actions && open?.kind === "person" && <PersonSheet a={actions} groupId={open.groupId} personId={open.personId} />}
      {actions && open?.kind === "group" && <GroupSheet a={actions} groupId={open.groupId} onCreated={id => setUi(u => ({ ...u, tab: id }))} />}
      {actions && open?.kind === "lists" && <ListsSheet a={actions} onNew={() => setOpen({ kind: "newlist" })} />}
      {actions && open?.kind === "newlist" && (
        <NewListSheet existing={Object.values(actions.data.lists)} onClose={close}
          onCreate={l => { store.update(d => { d.lists[l.id] = l; d.current = l.id; }); setUi(u => ({ ...u, tab: "all" })); toast(`Started ${listLabel(l)}.`); }} />
      )}
      {restore && <RestoreSheet data={restore} onRestore={doRestore} onClose={() => setRestore(null)} />}
    </>
  );
}

