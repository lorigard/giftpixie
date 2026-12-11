import type { Gift, Group, Person, Stats } from "../lib/types";
import { byLocation, money, personStats, safeUrl, totalStats } from "../lib/gifts";

export type Open =
  | { kind: "gift"; personId: string; giftId?: string; focusActual?: boolean }
  | { kind: "person"; groupId: string; personId?: string }
  | { kind: "group"; groupId?: string }
  | { kind: "lists" } | { kind: "newlist" } | { kind: "account" } | { kind: "delete" };

export function Meter({ s, id }: { s: Stats; id?: string }) {
  const tot = Math.max(s.budget, s.spent + s.ideas, 1);
  const sp = Math.min(100, (s.spent / tot) * 100);
  const pl = Math.min(100 - sp, (s.ideas / tot) * 100);
  return (
    <div id={id} className={"meter" + (s.spent > s.budget ? " over" : "")} role="img" aria-label={`${money(s.spent)} spent of ${money(s.budget)}`}>
      <i className="s" style={{ width: sp + "%" }} /><i className="p" style={{ width: pl + "%" }} />
    </div>
  );
}

export function Totals({ s }: { s: Stats }) {
  return (
    <>
      <div className="stats">
        <div className="stat big"><span>Left to spend</span><b className={s.left < 0 ? "over" : ""}>{money(s.left)}</b></div>
        <div className="stat"><span>Spent so far</span><b>{money(s.spent)}</b></div>
        <div className="stat"><span>Total budget</span><b>{money(s.budget)}</b></div>
        <div className="stat"><span>Left if I buy my ideas</span><b className={s.after < 0 ? "over" : ""}>{money(s.after)}</b></div>
      </div>
      <Meter s={s} />
      <div className="key"><span><i className="k1" />Bought</span><span><i className="k2" />Ideas not bought yet (estimated)</span><span><i className="k3" />Still free</span></div>
    </>
  );
}

/** One group of people. `flat` hides the group heading, for lists that have only one group. */
export function GroupSection({ group, open, toggle, flat = false }: { group: Group; open: (o: Open) => void; toggle: (g: Gift, p: Person) => void; flat?: boolean }) {
  const s = totalStats(group.people);
  if (flat) return (
    <section className="grp">
      {group.people.length ? (
        <div className="cards">
          {group.people.map(p => <PersonCard key={p.id} person={p} group={group} open={open} toggle={toggle} />)}
          <button className="card addperson" onClick={() => open({ kind: "person", groupId: group.id })}>+ Add a person</button>
        </div>
      ) : (
        <p className="empty">Who are you buying for? <button className="btn pri" onClick={() => open({ kind: "person", groupId: group.id })}>+ Add a person</button></p>
      )}
    </section>
  );
  return (
    <section className="grp">
      <div className="ghead">
        <h2>{group.name}</h2>
        <span className="gsum">{money(s.spent)} spent of {money(s.budget)} · <span className={s.left < 0 ? "neg" : ""}>{money(s.left)} left</span></span>
        <button className="link" onClick={() => open({ kind: "person", groupId: group.id })}>+ Person</button>
        <button className="link" onClick={() => open({ kind: "group", groupId: group.id })}>Rename</button>
      </div>
      {group.people.length ? (
        <div className="cards">{group.people.map(p => <PersonCard key={p.id} person={p} group={group} open={open} toggle={toggle} />)}</div>
      ) : (
        <p className="empty">No one in {group.name} yet. <button className="link" onClick={() => open({ kind: "person", groupId: group.id })}>Add a person</button></p>
      )}
    </section>
  );
}

function PersonCard({ person, group, open, toggle }: { person: Person; group: Group; open: (o: Open) => void; toggle: (g: Gift, p: Person) => void }) {
  const s = personStats(person);
  const edit = () => open({ kind: "person", groupId: group.id, personId: person.id });
  const gifts = [...person.gifts].sort((a, b) => Number(a.bought) - Number(b.bought));
  return (
    <article className="card">
      <div className="chead">
        <button className="pname" onClick={edit} title="Edit name and budget">{person.name}</button>
        <button className="pbud" onClick={edit} aria-label={`Edit ${person.name}'s budget, ${money(s.budget)}`}>Budget {money(s.budget)} <span aria-hidden="true">✎</span></button>
      </div>
      <Meter s={s} />
      <div className="nums">
        <span>Spent <b>{money(s.spent)}</b></span>
        <span>Left <b className={s.left < 0 ? "neg" : ""}>{money(s.left)}</b></span>
        {s.n > 0 && <span>With ideas <b className={s.after < 0 ? "neg" : ""}>{money(s.after)}</b></span>}
      </div>
      <ul>{gifts.map(g => <GiftRow key={g.id} gift={g} onToggle={() => toggle(g, person)} onEdit={() => open({ kind: "gift", personId: person.id, giftId: g.id })} />)}</ul>
      <button className="addg" onClick={() => open({ kind: "gift", personId: person.id })}>+ Add a gift</button>
    </article>
  );
}

function GiftRow({ gift, onToggle, onEdit }: { gift: Gift; onToggle: () => void; onEdit: () => void }) {
  const meta = [gift.store, gift.where].filter(Boolean).join(" · ");
  const url = safeUrl(gift.link);
  return (
    <li className={"gift" + (gift.bought ? " bought" : "")}>
      <button className="chk" onClick={onToggle} aria-pressed={gift.bought} aria-label={"Bought: " + gift.item}>
        <span><svg viewBox="0 0 16 16"><path d="M3 8.5l3 3 7-7" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
      </button>
      <button className="gbody" onClick={onEdit}>
        <span className="gname">{gift.item}</span>
        {meta && <span className="gmeta">{meta}</span>}
      </button>
      <span className="amt">
        {gift.bought ? money(gift.actual) : gift.est != null ? <><span className="est">{money(gift.est)}</span><small>estimate</small></> : <small>no estimate</small>}
      </span>
      {url && <span className="gmeta glink"><a href={url} target="_blank" rel="noopener noreferrer">View item ↗</a></span>}
    </li>
  );
}

export function WhereView({ groups }: { groups: Group[] }) {
  const places = byLocation(groups);
  if (!places.length) return <p className="empty" style={{ marginTop: 28 }}>Nothing bought yet. Once you tick a gift as bought, this view shows where each one is.</p>;
  return (
    <section className="grp where">
      <div className="ghead"><h2>Where everything is</h2><span className="gsum">Bought gifts grouped by where they were shipped or stored</span></div>
      <div className="cards">
        {places.map(w => (
          <div className="card" key={w.name}>
            <h3>{w.name} <span className="gsum">· {w.rows.length}</span></h3>
            {w.rows.map(r => <div className="wrow" key={r.gift.id}><span>{r.gift.item}</span><span>{r.person.name}</span></div>)}
          </div>
        ))}
      </div>
    </section>
  );
}
