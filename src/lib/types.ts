export type OccasionId =
  | "christmas" | "hanukkah" | "valentines" | "easter" | "mothers" | "fathers" | "birthday"
  | "wedding" | "anniversary" | "babyshower" | "graduation" | "custom";

export interface Gift {
  id: string;
  item: string;
  est: number | null;    // estimated cost while it's an idea
  actual: number | null; // what it really cost once bought
  bought: boolean;
  store: string;
  where: string;         // shipped to / stored at
  link: string;
}

export interface Person {
  id: string;
  name: string;
  budget: number;
  gifts: Gift[];
}

export interface Group {
  id: string;
  name: string;
  people: Person[];
}

/** One list: a yearly occasion in one year ("Christmas 2026") or a single event ("Sarah & Tom's Wedding"). */
export interface GiftList {
  id: string;
  occasion: OccasionId;
  skin: string;  // look id (see looks.ts)
  year: string;  // the list's year; for single events, the year it was started
  name: string;
  groups: Group[];
}

export interface AppData {
  v: 1;
  current: string;
  lists: Record<string, GiftList>;
}

export interface Stats {
  budget: number;
  spent: number;
  ideas: number; // estimated cost of ideas not bought yet
  left: number;  // budget - spent
  after: number; // left if every idea is bought
  n: number;     // number of ideas not bought yet
}
