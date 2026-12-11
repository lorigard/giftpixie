import { useState } from "react";
import type { AppData, GiftList } from "../lib/types";
import { findIn, hasList, listLabel, listTitle, nextYearList, parseMoney, uid } from "../lib/gifts";
import { lookFor } from "../lib/looks";
import { Field, Sheet } from "./Sheet";

export interface Actions {
  list: GiftList;
  data: AppData;
  update: (fn: (d: AppData) => void) => void;
  remove: (fn: (d: AppData) => void) => void; // like update, with an Undo toast
  close: () => void;
  toast: (text: string) => void;
}
const cur = (d: AppData) => d.lists[d.current];
const str = (n: number | null) => (n == null ? "" : String(n));

function Suggestions({ data }: { data: AppData }) {
  const where = new Set<string>(), store = new Set<string>();
  for (const l of Object.values(data.lists)) for (const g of l.groups) for (const p of g.people) for (const x of p.gifts) {
    if (x.where) where.add(x.where);
    if (x.store) store.add(x.store);
  }
  return <>
    <datalist id="dlWhere">{[...where].map(w => <option key={w} value={w} />)}</datalist>
    <datalist id="dlStore">{[...store].map(w => <option key={w} value={w} />)}</datalist>
  </>;
}

export function GiftSheet({ a, personId, giftId, focusActual }: { a: Actions; personId: string; giftId?: string; focusActual?: boolean }) {
  const { person } = findIn(a.list, personId);
  const gift = giftId ? findIn(a.list, giftId).gift : undefined;
  const [f, setF] = useState({
    item: gift?.item ?? "", est: str(gift?.est ?? null), actual: str(gift?.actual ?? null), bought: gift?.bought ?? false,
    store: gift?.store ?? "", where: gift?.where ?? "", link: gift?.link ?? "",
  });
  if (!person) return null;
  const set = (k: keyof typeof f) => (v: string) => setF(s => ({ ...s, [k]: v, ...(k === "actual" && v.trim() ? { bought: true } : {}) }));
  const save = () => {
    if (!f.item.trim()) return false;
    a.update(d => {
      const p = findIn(cur(d), personId).person!;
      const est = parseMoney(f.est);
      let actual = parseMoney(f.actual);
      if (f.bought && actual == null && est != null) actual = est;
      const next = { item: f.item.trim(), est, actual, bought: f.bought, store: f.store.trim(), where: f.where.trim(), link: f.link.trim() };
      const existing = giftId ? p.gifts.find(x => x.id === giftId) : undefined;
      if (existing) Object.assign(existing, next); else p.gifts.push({ id: uid(), ...next });
    });
  };
  const del = gift && (() => { a.remove(d => { const p = findIn(cur(d), personId).person!; p.gifts = p.gifts.filter(x => x.id !== giftId); }); a.close(); });
  return (
    <Sheet title={(gift ? "Gift for " : "New gift for ") + person.name} onClose={a.close} onSave={save} onDelete={del || undefined}>
      <Suggestions data={a.data} />
      <Field id="fItem" label="Gift" value={f.item} onChange={set("item")} required autoComplete="off" />
      <div className="two">
        <Field id="fEst" label="Estimated cost" value={f.est} onChange={set("est")} inputMode="decimal" placeholder="$0" />
        <Field id="fAct" label="Actual cost" value={f.actual} onChange={set("actual")} inputMode="decimal" placeholder="$0" autoFocus={focusActual} />
      </div>
      <label className="cb"><input type="checkbox" checked={f.bought} onChange={e => setF(s => ({ ...s, bought: e.target.checked }))} /> Bought it</label>
      <div className="two">
        <Field id="fStore" label="Store" value={f.store} onChange={set("store")} list="dlStore" placeholder="Costco" />
        <Field id="fWhere" label="Shipped to / stored at" value={f.where} onChange={set("where")} list="dlWhere" placeholder="In closet" />
      </div>
      <Field id="fLink" label="Link to item" value={f.link} onChange={set("link")} type="url" placeholder="https://…" />
    </Sheet>
  );
}

export function PersonSheet({ a, groupId, personId }: { a: Actions; groupId: string; personId?: string }) {
  const person = personId ? findIn(a.list, personId).person : undefined;
  const [name, setName] = useState(person?.name ?? "");
  const [budget, setBudget] = useState(str(person?.budget ?? null));
  const [to, setTo] = useState(groupId);
  const save = () => {
    if (!name.trim()) return false;
    a.update(d => {
      const l = cur(d);
      const target = l.groups.find(g => g.id === to) ?? l.groups.find(g => g.id === groupId)!;
      if (person) {
        const from = l.groups.find(g => g.id === groupId)!;
        const p = from.people.find(x => x.id === personId)!;
        p.name = name.trim(); p.budget = parseMoney(budget) || 0;
        if (target !== from) { from.people = from.people.filter(x => x !== p); target.people.push(p); }
      } else target.people.push({ id: uid(), name: name.trim(), budget: parseMoney(budget) || 0, gifts: [] });
    });
  };
  const del = person && (() => { a.remove(d => { const g = cur(d).groups.find(x => x.id === groupId)!; g.people = g.people.filter(x => x.id !== personId); }); a.close(); });
  return (
    <Sheet title={person ? "Edit " + person.name : "Add a person"} onClose={a.close} onSave={save} onDelete={del || undefined}>
      <Field id="fName" label="Name" value={name} onChange={setName} required autoComplete="off" />
      <Field id="fBud" label="Budget for this person" value={budget} onChange={setBudget} inputMode="decimal" placeholder="$0" />
      {a.list.groups.length > 1 && <div className="f">
        <label htmlFor="fGrp">Group</label>
        <select id="fGrp" value={to} onChange={e => setTo(e.target.value)}>{a.list.groups.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
      </div>}
    </Sheet>
  );
}

export function GroupSheet({ a, groupId, onCreated }: { a: Actions; groupId?: string; onCreated: (id: string) => void }) {
  const group = groupId ? a.list.groups.find(g => g.id === groupId) : undefined;
  const [name, setName] = useState(group?.name ?? "");
  const save = () => {
    if (!name.trim()) return false;
    const id = uid();
    a.update(d => { if (group) cur(d).groups.find(g => g.id === groupId)!.name = name.trim(); else cur(d).groups.push({ id, name: name.trim(), people: [] }); });
    if (!group) onCreated(id);
  };
  const del = group && (() => { a.remove(d => { const l = cur(d); l.groups = l.groups.filter(g => g.id !== groupId); }); a.close(); });
  return (
    <Sheet title={group ? "Rename group" : "New group"} onClose={a.close} onSave={save} onDelete={del || undefined}>
      <Field id="fG" label="Group name" value={name} onChange={setName} required placeholder="e.g. Smith family" />
      {group && <p className="note">Deleting a group also deletes the people and gifts in it.</p>}
    </Sheet>
  );
}

export function ListsSheet({ a, onNew }: { a: Actions; onNew: () => void }) {
  const [carry, setCarry] = useState(true);
  const all = Object.values(a.data.lists);
  const years = [...new Set(all.map(l => l.year))].sort((x, y) => y.localeCompare(x));
  // Opens on the current list's year; the chips switch to another year's lists.
  const [year, setYear] = useState(a.list.year);
  const next = nextYearList(a.list, carry);
  const start = () => {
    if (hasList(all, next.name, next.year)) { a.toast(`You already have ${listLabel(next)}.`); return false; }
    a.update(d => { d.lists[next.id] = next; d.current = next.id; });
    a.toast(`Started ${listLabel(next)}.`);
  };
  // "Start next year" is about the list you're on, so it shows only while viewing that list's year.
  const onCurrentYear = year === a.list.year;
  return (
    <Sheet title="Your lists" onClose={a.close} onSave={onCurrentYear ? start : undefined} saveLabel={`Start ${next.year}`}>
      <div className="ylist"><button type="button" className="tab add" onClick={onNew}>+ New list</button></div>
      {years.length > 1 && (
        <div className="yearchips" role="group" aria-label="Year">
          {years.map(y => <button type="button" key={y} className="tab" aria-pressed={y === year} onClick={() => setYear(y)}>{y || "No year"}</button>)}
        </div>
      )}
      <section className="yeargroup" aria-label={`Lists for ${year || "no year"}`}>
        <div className="ylist">
          {all.filter(l => l.year === year).sort((p, q) => listTitle(p).localeCompare(listTitle(q))).map(l => (
            <button type="button" key={l.id} className="tab listpick" aria-pressed={l.id === a.list.id} onClick={() => { a.update(d => { d.current = l.id; }); a.close(); }}>
              <img src={`/pixie/${lookFor(l.skin).id}.webp`} alt="" width={26} height={25} />{listTitle(l)}
            </button>
          ))}
        </div>
      </section>
      {onCurrentYear && <>
        <h3 style={{ fontSize: 20 }}>Start {listLabel(next)}</h3>
        <p className="note">Copies every group, person and budget from {listLabel(a.list)} into a fresh list. What you bought stays in {listLabel(a.list)}.</p>
        <label className="cb"><input type="checkbox" checked={carry} onChange={e => setCarry(e.target.checked)} /> Bring over ideas I didn’t buy</label>
      </>}
    </Sheet>
  );
}

export function RestoreSheet({ data, onRestore, onClose }: { data: AppData; onRestore: () => void; onClose: () => void }) {
  const n = Object.keys(data.lists).length;
  return (
    <Sheet title="Restore this backup?" onClose={onClose} onSave={() => { onRestore(); }} saveLabel="Restore">
      <p className="note">It has {n} list{n === 1 ? "" : "s"} and replaces what’s in your account now.</p>
    </Sheet>
  );
}
