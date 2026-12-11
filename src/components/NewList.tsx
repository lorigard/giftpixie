import { useState } from "react";
import { OCCASIONS, defaultYear, listNameFor, occasionPassed, newList, newListProblem, type NewListInput } from "../lib/gifts";
import { LOOKS } from "../lib/looks";
import type { GiftList, OccasionId } from "../lib/types";
import { Sheet } from "./Sheet";

const ORDER = Object.keys(OCCASIONS) as OccasionId[];
const thisYear = () => String(new Date().getFullYear());

/** State for starting a list: pick an occasion, then who it's for, the year and the name. */
function useNewList(existing: GiftList[]) {
  const [occasion, setOccasionRaw] = useState<OccasionId | null>(null);
  const [customLabel, setCustomLabel] = useState("");
  const [year, setYear] = useState(thisYear());
  const [typedName, setTypedName] = useState(""); // blank = use the suggested name
  const [look, setLook] = useState("brand");
  const [grouped, setGrouped] = useState(true);
  const [groups, setGroups] = useState("");
  const [people, setPeople] = useState("");
  const [problem, setProblem] = useState<string | null>(null);

  const setOccasion = (id: OccasionId | null) => {
    setOccasionRaw(id);
    setProblem(null);
    if (id) { setGroups(OCCASIONS[id].groups.join("\n")); setGrouped(OCCASIONS[id].grouped); setLook(OCCASIONS[id].look); setYear(defaultYear(id)); }
  };

  const input = (): NewListInput | null => occasion && ({
    occasion, customLabel, year, name: typedName, look: occasion === "custom" ? look : undefined,
    grouped, groups: groups.split("\n"), people: people.split("\n"),
  });
  const current = input();
  const suggested = current ? listNameFor({ ...current, name: "" }) : "";

  /** The new list, or null (with a problem shown) if something needs fixing. */
  const build = (): GiftList | null => {
    if (!current) return null;
    const p = newListProblem(current, existing);
    setProblem(p);
    return p ? null : newList(current);
  };

  const passed = !!occasion && occasionPassed(occasion, year);

  return { passed, occasion, setOccasion, customLabel, setCustomLabel, year, setYear, typedName, setTypedName, suggested, look, setLook, grouped, setGrouped, groups, setGroups, people, setPeople, problem, build };
}

type NewListState = ReturnType<typeof useNewList>;

function OccasionGrid({ s }: { s: NewListState }) {
  return (
    <div className="occgrid" role="group" aria-label="Occasion">
      {ORDER.map(id => (
        <button type="button" key={id} className="occ" onClick={() => s.setOccasion(id)}>
          <img src={`/pixie/${OCCASIONS[id].look}.webp`} alt="" width={52} height={50} />
          <span>{OCCASIONS[id].label}</span>
        </button>
      ))}
    </div>
  );
}

function Details({ s }: { s: NewListState }) {
  const o = OCCASIONS[s.occasion!];
  const custom = s.occasion === "custom";
  return (
    <>
      <p className="picked">
        <img src={`/pixie/${custom ? s.look : o.look}.webp`} alt="" width={42} height={40} />
        <b>{custom ? s.customLabel.trim() || "Your own occasion" : o.label}</b>
        <button type="button" className="link" onClick={() => s.setOccasion(null)}>Change</button>
      </p>
      {custom && <>
        <div className="f">
          <label htmlFor="nlOcc">What’s the occasion?</label>
          <input id="nlOcc" value={s.customLabel} onChange={e => s.setCustomLabel(e.target.value)} placeholder="e.g. Secret Santa" />
        </div>
        <div className="f">
          <span className="flabel" id="nlLook">Look</span>
          <div className="lookgrid" role="radiogroup" aria-labelledby="nlLook">
            {LOOKS.map(l => (
              <button type="button" key={l.id} role="radio" aria-checked={s.look === l.id} aria-label={l.label} title={l.label} className="lookpick" onClick={() => s.setLook(l.id)}>
                <img src={`/pixie/${l.id}.webp`} alt="" width={40} height={38} />
              </button>
            ))}
          </div>
        </div>
      </>}
      <div className="f">
        <span className="flabel" id="nlOrg">How do you want to organize it?</span>
        <div className="orgpick" role="radiogroup" aria-labelledby="nlOrg">
          <button type="button" role="radio" aria-checked={!s.grouped} onClick={() => s.setGrouped(false)}>
            <b>Just people</b><span>One simple list of everyone you’re buying for.</span>
            <span className="orgex" aria-hidden="true"><i>👤 Emma</i><i>👤 Jake</i><i>👤 Grandma</i></span>
          </button>
          <button type="button" role="radio" aria-checked={s.grouped} onClick={() => s.setGrouped(true)}>
            <b>In groups</b><span>People sorted into groups. Handy for long lists.</span>
            <span className="orgex" aria-hidden="true"><em>📁 Family</em><i className="in">👤 Emma</i><i className="in">👤 Jake</i><em>📁 Friends</em><i className="in">👤 Sam</i></span>
          </button>
        </div>
      </div>
      {s.grouped ? (
        <div className="f">
          <label htmlFor="nlGroups">Name your groups, one per line</label>
          <textarea id="nlGroups" rows={3} value={s.groups} onChange={e => s.setGroups(e.target.value)} placeholder={"e.g. Family\nFriends"} />
          <span className="hint">Just the group names for now. <b>You’ll add people to each group next</b>, on your list.</span>
        </div>
      ) : (
        <div className="f">
          <label htmlFor="nlPeople">Who are you buying for? One per line</label>
          <textarea id="nlPeople" rows={3} value={s.people} onChange={e => s.setPeople(e.target.value)} placeholder={"e.g. Emma\nJake"} />
          <span className="hint">You can add more people or change these later.</span>
        </div>
      )}
      <div className="namerow">
        <div className="f">
          <label htmlFor="nlName">List name</label>
          <input id="nlName" value={s.typedName || s.suggested} onChange={e => s.setTypedName(e.target.value)} />
        </div>
        <div className="f"><label htmlFor="nlYear">Year</label><input id="nlYear" value={s.year} onChange={e => s.setYear(e.target.value)} inputMode="numeric" maxLength={4} /></div>
      </div>
      <div className="f">
        <span className="hint">
          {s.typedName
            ? <>Your own name. <button type="button" className="link" onClick={() => s.setTypedName("")}>Use “{s.suggested}” instead</button></>
            : "Fills in from what you enter above. Type to change it."}
        </span>
      </div>
      {s.passed && s.occasion && <p className="hint passed" role="status">{OCCASIONS[s.occasion].label} {s.year.trim()} has already passed. That’s fine if you’re keeping track of past gifts.</p>}
      {s.problem && <p className="problem" role="alert">{s.problem}</p>}
    </>
  );
}

/** Pop-up for starting another list. */
export function NewListSheet({ existing, onCreate, onClose }: { existing: GiftList[]; onCreate: (l: GiftList) => void; onClose: () => void }) {
  const s = useNewList(existing);
  const save = () => { const l = s.build(); if (!l) return false; onCreate(l); };
  return (
    <Sheet title={s.occasion ? "New list" : "What's the occasion?"} onClose={onClose} onSave={s.occasion ? save : undefined} saveLabel="Create list">
      {s.occasion ? <Details s={s} /> : <OccasionGrid s={s} />}
    </Sheet>
  );
}

/** First-run screen: the same steps on the page instead of in a pop-up. */
export function NewListSetup({ onCreate, onRestore }: { onCreate: (l: GiftList) => void; onRestore: () => void }) {
  const s = useNewList([]);
  return (
    <form className="setup card" onSubmit={e => { e.preventDefault(); const l = s.build(); if (l) onCreate(l); }}>
      <h3>{s.occasion ? "Start your list" : "What are you shopping for?"}</h3>
      {s.occasion ? <Details s={s} /> : <OccasionGrid s={s} />}
      <div className="acts">
        <button type="button" className="link" onClick={onRestore}>Restore from a backup file</button>
        {s.occasion && <span><button type="button" className="btn" onClick={() => s.setOccasion(null)}>Cancel</button> <button className="btn pri">Create list</button></span>}
      </div>
    </form>
  );
}
