import type { AppData, Gift, GiftList, Group, OccasionId, Person, Stats } from "./types";

export interface Occasion {
  /** Shown on the occasion picker. */
  label: string;
  /** For one or two people: "Emma's Birthday 2027". */
  one: string;
  /** For three or more people, or groups: "Birthdays 2027". */
  many: string;
  /** Default look id (see looks.ts). */
  look: string;
  /** Whether "In groups" is preselected (the user can choose either). */
  grouped: boolean;
  /** Suggested groups when the user chooses groups; they can change them. */
  groups: string[];
}

const occ = (label: string, look: string, grouped: boolean, groups: string[], one = label, many = label): Occasion => ({ label, one, many, look, grouped, groups });

/** Occasions offered when starting a list, in the order shown. */
export const OCCASIONS: Record<OccasionId, Occasion> = {
  christmas: occ("Christmas", "christmas", true, ["Family", "Friends", "Misc"]),
  hanukkah: occ("Hanukkah", "hanukkah", true, ["Family", "Friends"]),
  valentines: occ("Valentine's Day", "valentines", false, ["Family", "Friends"]),
  easter: occ("Easter", "easter", true, ["Kids", "Family"]),
  mothers: occ("Mother's Day", "mothers", false, ["Moms", "Grandmas"]),
  fathers: occ("Father's Day", "fathers", false, ["Dads", "Grandpas"]),
  birthday: occ("Birthdays", "birthday", true, ["Family", "Friends"], "Birthday", "Birthdays"),
  wedding: occ("Wedding", "wedding", false, ["Family", "Friends"], "Wedding", "Weddings"),
  anniversary: occ("Anniversary", "anniversary", false, ["Family", "Friends"], "Anniversary", "Anniversaries"),
  babyshower: occ("Baby shower", "babyshower", false, ["Family", "Friends"], "Baby Shower", "Baby Showers"),
  graduation: occ("Graduation", "graduation", false, ["Family", "Friends"], "Graduation", "Graduations"),
  custom: occ("Your own", "brand", false, ["Family", "Friends"]),
};

export const isOccasion = (id: string): id is OccasionId => Object.hasOwn(OCCASIONS, id);

/** Easter Sunday (Gregorian), as [month 1-12, day]. */
export function easter(y: number): [number, number] {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  return [month, ((h + l - 7 * m + 114) % 31) + 1];
}

/** The nth Sunday of a month, as [month, day]. */
function nthSunday(y: number, month: number, n: number): [number, number] {
  const first = new Date(y, month - 1, 1).getDay();
  return [month, 1 + ((7 - first) % 7) + 7 * (n - 1)];
}

/**
 * The day an occasion falls on in a given year, for occasions with a set date.
 * Hanukkah moves around late November to December, so it counts as over at the end of December.
 * Birthdays, weddings and the like have no set date.
 */
export function occasionDay(id: OccasionId, y: number): [number, number] | null {
  switch (id) {
    case "christmas": return [12, 25];
    case "hanukkah": return [12, 31];
    case "valentines": return [2, 14];
    case "easter": return easter(y);
    case "mothers": return nthSunday(y, 5, 2);
    case "fathers": return nthSunday(y, 6, 3);
    default: return null;
  }
}

/** True when the occasion's day in that year is before today. */
export function occasionPassed(id: OccasionId, year: string, today = new Date()): boolean {
  const y = parseInt(year, 10);
  const day = /^\d{4}$/.test(year.trim()) ? occasionDay(id, y) : null;
  if (!day) return false;
  return new Date(y, day[0] - 1, day[1]) < new Date(today.getFullYear(), today.getMonth(), today.getDate());
}

/** The year a new list should start on: this year, or next year if the occasion has already passed. */
export function defaultYear(id: OccasionId, today = new Date()): string {
  const y = String(today.getFullYear());
  return occasionPassed(id, y, today) ? String(today.getFullYear() + 1) : y;
}

export const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

/** "$1,234.50" or "12" -> number with cents; blank or junk -> null. */
export function parseMoney(v: string | number | null | undefined): number | null {
  const n = parseFloat(String(v ?? "").replace(/[$,\s]/g, ""));
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}

export function money(v: number | null | undefined): string {
  const x = v || 0;
  const a = Math.abs(x);
  return (x < 0 ? "−" : "") + "$" + a.toLocaleString("en-US", { minimumFractionDigits: a % 1 ? 2 : 0, maximumFractionDigits: 2 });
}

export const safeUrl = (u: string) => (/^https?:\/\//i.test(u || "") ? u : "");

export function personStats(p: Person): Stats {
  let spent = 0, ideas = 0, n = 0;
  for (const g of p.gifts) {
    if (g.bought) spent += g.actual || 0;
    else { ideas += g.est || 0; n++; }
  }
  const budget = p.budget || 0;
  return { budget, spent, ideas, left: budget - spent, after: budget - spent - ideas, n };
}

export function totalStats(people: Person[]): Stats {
  const t: Stats = { budget: 0, spent: 0, ideas: 0, left: 0, after: 0, n: 0 };
  for (const p of people) {
    const s = personStats(p);
    (Object.keys(t) as (keyof Stats)[]).forEach(k => { t[k] += s[k]; });
  }
  return t;
}

export const allPeople = (l: GiftList) => l.groups.flatMap(g => g.people);

export function findIn(l: GiftList, id: string): { group?: Group; person?: Person; gift?: Gift } {
  for (const group of l.groups) {
    if (group.id === id) return { group };
    for (const person of group.people) {
      if (person.id === id) return { group, person };
      for (const gift of person.gifts) if (gift.id === id) return { group, person, gift };
    }
  }
  return {};
}

/** Name of the single hidden group in a "just people" list (shown only if more groups are added). */
export const PEOPLE_GROUP = "People";

const lines = (xs: string[]) => xs.map(x => x.trim()).filter(Boolean);

/**
 * The list name that follows from what the user entered (the year is kept
 * separately): one person "Emma's Birthday", two "Emma & Jake's Birthday",
 * three or more people, or groups, "Birthdays".
 */
export function suggestName(o: { one: string; many: string }, grouped: boolean, people: string[]): string {
  const who = grouped ? [] : lines(people);
  const base = who.length === 1 ? `${who[0]}'s ${o.one}`
    : who.length === 2 ? `${who[0]} & ${who[1]}'s ${o.one}`
    : o.many;
  return base.trim();
}

/** A list's name without its year. Older lists stored "Christmas 2026"; the year now lives on its own. */
export function listTitle(l: Pick<GiftList, "name" | "year">): string {
  const y = l.year.trim();
  const n = l.name.trim();
  if (y && n.endsWith(" " + y)) return n.slice(0, -y.length).trim();
  return n || y;
}

/** Name and year together, for messages: "Christmas 2026". */
export function listLabel(l: Pick<GiftList, "name" | "year">): string {
  return [listTitle(l), l.year.trim()].filter(Boolean).join(" ");
}

/** True when a list with this name and year already exists. */
export function hasList(existing: GiftList[], name: string, year: string): boolean {
  const key = (n: string, y: string) => `${n.trim().toLowerCase()}|${y.trim()}`;
  return existing.some(l => key(listTitle(l), l.year) === key(name, year));
}

export interface NewListInput {
  occasion: OccasionId;
  /** The occasion's name for "Your own", e.g. "Secret Santa". */
  customLabel?: string;
  year: string;
  /** Leave blank to use the suggested name. */
  name?: string;
  /** Look id; defaults to the occasion's look. */
  look?: string;
  grouped: boolean;
  /** Group names when grouped. */
  groups?: string[];
  /** People's names when not grouped. */
  people?: string[];
}

/** The occasion's naming words, using the typed name for "Your own". */
export function occasionWords(input: Pick<NewListInput, "occasion" | "customLabel">) {
  if (input.occasion !== "custom") return OCCASIONS[input.occasion];
  const t = (input.customLabel ?? "").trim();
  return { one: t, many: t };
}

/** The name a new list will get: what the user typed, or the suggestion. */
export function listNameFor(input: NewListInput): string {
  return (input.name ?? "").trim() || suggestName(occasionWords(input), input.grouped, input.people ?? []);
}

/** A fresh list: groups as entered, or one group holding the people entered. */
export function newList(input: NewListInput): GiftList {
  const o = OCCASIONS[input.occasion];
  const groups = input.grouped
    ? (lines(input.groups ?? []).length ? lines(input.groups ?? []) : ["Family"]).map(n => ({ id: uid(), name: n, people: [] as Person[] }))
    : [{ id: uid(), name: PEOPLE_GROUP, people: lines(input.people ?? []).map(n => ({ id: uid(), name: n, budget: 0, gifts: [] })) }];
  return { id: uid(), occasion: input.occasion, skin: input.look ?? o.look, year: input.year.trim(), name: listNameFor(input), groups };
}

/** Why a new list can't be created, or null if it can. */
export function newListProblem(input: NewListInput, existing: GiftList[]): string | null {
  if (input.occasion === "custom" && !(input.customLabel ?? "").trim()) return "What's the occasion called?";
  if (!/^\d{4}$/.test(input.year.trim())) return "Enter a four-digit year.";
  const name = listNameFor(input);
  if (!name) return "Give this list a name.";
  if (hasList(existing, name, input.year)) return `You already have ${name} ${input.year.trim()}.`;
  return null;
}

export function newData(list: GiftList): AppData {
  return { v: 1, current: list.id, lists: { [list.id]: list } };
}

/** Next year's list: same groups, people and budgets; optionally the ideas not bought. */
export function nextYearList(l: GiftList, carryIdeas: boolean): GiftList {
  const year = String((parseInt(l.year, 10) || new Date().getFullYear()) + 1);
  return {
    id: uid(), occasion: l.occasion, skin: l.skin, year, name: listTitle(l),
    groups: l.groups.map(g => ({
      id: uid(), name: g.name,
      people: g.people.map(p => ({
        id: uid(), name: p.name, budget: p.budget,
        gifts: carryIdeas ? p.gifts.filter(x => !x.bought).map(x => ({ ...x, id: uid() })) : [],
      })),
    })),
  };
}

/** Bought gifts grouped by where they are, e.g. "In closet". */
export function byLocation(groups: Group[]) {
  const m = new Map<string, { name: string; rows: { gift: Gift; person: Person }[] }>();
  for (const g of groups) for (const person of g.people) for (const gift of person.gifts) {
    if (!gift.bought) continue;
    const name = gift.where.trim() || "Location not set";
    const key = name.toLowerCase();
    if (!m.has(key)) m.set(key, { name, rows: [] });
    m.get(key)!.rows.push({ gift, person });
  }
  return [...m.values()].sort((a, b) => a.name.localeCompare(b.name));
}

/**
 * Adds lists from another copy (a backup, or the demo on this device) to `into`.
 * Lists with the same name and year as one already there are skipped, so nothing is duplicated
 * or overwritten. Added lists get fresh ids. Returns the result and what was added or skipped.
 */
export function addLists(into: AppData, from: AppData): { data: AppData; added: GiftList[]; skipped: GiftList[] } {
  const data = structuredClone(into);
  const added: GiftList[] = [], skipped: GiftList[] = [];
  for (const l of Object.values(from.lists)) {
    if (hasList(Object.values(data.lists), listTitle(l), l.year)) { skipped.push(l); continue; }
    const copy = { ...structuredClone(l), id: uid() };
    data.lists[copy.id] = copy;
    added.push(copy);
  }
  return { data, added, skipped };
}

/** Checks a restored backup has the right shape. */
export function isAppData(d: unknown): d is AppData {
  const x = d as AppData;
  return !!x && typeof x === "object" && !!x.lists && typeof x.lists === "object" && typeof x.current === "string" && !!x.lists[x.current] && Array.isArray(x.lists[x.current].groups);
}
