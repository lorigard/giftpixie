import { expect, test } from "vitest";
import { OCCASIONS, addLists, byLocation, defaultYear, easter, occasionDay, occasionPassed, isAppData, money, newData, newList, newListProblem, hasList, listLabel, listTitle, nextYearList, parseMoney, personStats, suggestName, totalStats } from "../src/lib/gifts";
import { LOOKS, lookFor } from "../src/lib/looks";
import type { Gift, Person } from "../src/lib/types";

const gift = (p: Partial<Gift>): Gift => ({ id: Math.random().toString(), item: "x", est: null, actual: null, bought: false, store: "", where: "", link: "", ...p });
const ava: Person = { id: "a", name: "Ava", budget: 400, gifts: [gift({ actual: 12, bought: true }), gift({ actual: 17, bought: true }), gift({ actual: 400, bought: true, where: "at Ava's" }), gift({ actual: 8, bought: true })] };
const ben: Person = { id: "b", name: "Ben", budget: 400, gifts: [gift({ actual: 360, bought: true, where: "in closet" }), gift({ est: 25 }), gift({})] };

test("over and under budget: Ava -$37, Ben $40", () => {
  expect(personStats(ava).left).toBe(-37);
  expect(personStats(ben).left).toBe(40);
  const t = totalStats([ava, ben]);
  expect([t.budget, t.spent, t.left, t.after, t.n]).toEqual([800, 797, 3, -22, 2]);
});

test("money parsing and formatting", () => {
  expect(parseMoney("$1,234.567")).toBe(1234.57);
  expect(parseMoney("")).toBeNull();
  expect(parseMoney("abc")).toBeNull();
  expect(money(-37)).toBe("−$37");
  expect(money(12.5)).toBe("$12.50");
});

test("next year copies people and budgets, optionally ideas", () => {
  const l = newList({ occasion: "christmas", year: "2026", grouped: true, groups: ["Our Family"] });
  l.groups[0].people.push(ben);
  const n = nextYearList(l, true);
  expect([n.name, n.year]).toEqual(["Christmas", "2027"]);
  expect(n.groups[0].people[0].budget).toBe(400);
  expect(n.groups[0].people[0].gifts.length).toBe(2);
  expect(nextYearList(l, false).groups[0].people[0].gifts.length).toBe(0);
});

test("where view groups bought gifts by location, ignoring case", () => {
  const p: Person = { ...ben, gifts: [gift({ bought: true, where: "In closet" }), gift({ bought: true, where: "in closet" }), gift({ bought: true })] };
  const w = byLocation([{ id: "g", name: "G", people: [p] }]);
  expect(w.map(x => [x.name, x.rows.length])).toEqual([["In closet", 2], ["Location not set", 1]]);
});

test("backup check", () => {
  expect(isAppData(newData(newList({ occasion: "christmas", year: "2026", grouped: true, groups: ["A"] })))).toBe(true);
  expect(isAppData({ lists: {} })).toBe(false);
  expect(isAppData(null)).toBe(false);
});

test("the list name follows what the user entered", () => {
  const bday = OCCASIONS.birthday;
  expect(suggestName(bday, false, ["Emma"])).toBe("Emma's Birthday");
  expect(suggestName(bday, false, [" Emma ", "", "Jake"])).toBe("Emma & Jake's Birthday");
  expect(suggestName(bday, false, ["Emma", "Jake", "Ana"])).toBe("Birthdays");
  expect(suggestName(bday, false, [])).toBe("Birthdays");
  expect(suggestName(bday, true, ["Emma"])).toBe("Birthdays");
  expect(suggestName(OCCASIONS.christmas, true, [])).toBe("Christmas");
});

test("new lists: groups as entered, or one group of people; typed names win", () => {
  const g = newList({ occasion: "christmas", year: "2027", grouped: true, groups: ["Kids", " ", ""] });
  expect([g.name, g.skin, g.groups.map(x => x.name)]).toEqual(["Christmas", "christmas", ["Kids"]]);
  const p = newList({ occasion: "graduation", year: "2027", grouped: false, people: ["Emma", ""] });
  expect([p.name, p.groups.length, p.groups[0].people.map(x => x.name)]).toEqual(["Emma's Graduation", 1, ["Emma"]]);
  const c = newList({ occasion: "custom", customLabel: "Secret Santa", year: "2027", grouped: false, people: [], look: "christmas" });
  expect([c.name, c.skin]).toEqual(["Secret Santa", "christmas"]);
  expect(newList({ occasion: "wedding", year: "2027", grouped: false, people: ["Sarah", "Tom"], name: " Our Big Day " }).name).toBe("Our Big Day");
});

test("new list checks: occasion name, year, and duplicate names", () => {
  const xmas = newList({ occasion: "christmas", year: "2026", grouped: true, groups: ["A"] });
  expect(newListProblem({ occasion: "custom", year: "2026", grouped: true }, [])).toMatch(/occasion called/);
  expect(newListProblem({ occasion: "christmas", year: "26", grouped: true }, [])).toMatch(/four-digit/);
  expect(newListProblem({ occasion: "christmas", year: "2026", grouped: true }, [xmas])).toMatch(/already have Christmas 2026/);
  expect(newListProblem({ occasion: "christmas", year: "2027", grouped: true }, [xmas])).toBeNull();
});

test("next year keeps the name and moves the year", () => {
  const l = newList({ occasion: "birthday", year: "2026", grouped: false, people: ["Emma"] });
  expect([nextYearList(l, false).name, nextYearList(l, false).year]).toEqual(["Emma's Birthday", "2027"]);
  const old = { ...l, name: "Christmas 2026" }; // lists made before the year moved out of the name
  expect(nextYearList(old, false).name).toBe("Christmas");
});

test("older names drop their year for display; duplicates compare name and year", () => {
  expect(listTitle({ name: "Christmas 2026", year: "2026" })).toBe("Christmas");
  expect(listTitle({ name: "Class of 2026", year: "2027" })).toBe("Class of 2026");
  expect(listTitle({ name: "Christmas", year: "2026" })).toBe("Christmas");
  expect(listLabel({ name: "Christmas", year: "2026" })).toBe("Christmas 2026");
  const lists = [newList({ occasion: "christmas", year: "2026", grouped: true }), { ...newList({ occasion: "birthday", year: "2026", grouped: true }), name: "Birthdays 2026" }];
  expect(hasList(lists, " christmas ", "2026")).toBe(true);
  expect(hasList(lists, "Birthdays", "2026")).toBe(true);
  expect(hasList(lists, "Christmas", "2027")).toBe(false);
});

test("every occasion has a look, and unknown looks fall back to plain", () => {
  for (const o of Object.values(OCCASIONS)) expect(LOOKS.some(l => l.id === o.look)).toBe(true);
  expect(lookFor("nope").id).toBe("brand");
  expect(lookFor(undefined).id).toBe("brand");
});

test("new lists start on the next time the occasion comes around", () => {
  const dec7 = new Date(2026, 11, 7);
  expect(defaultYear("valentines", dec7)).toBe("2027");
  expect(defaultYear("christmas", dec7)).toBe("2026");
  expect(defaultYear("christmas", new Date(2026, 11, 26))).toBe("2027");
  expect(defaultYear("birthday", dec7)).toBe("2026");
  expect(defaultYear("valentines", new Date(2026, 1, 14))).toBe("2026");
  expect(easter(2026)).toEqual([4, 5]);
  expect(easter(2027)).toEqual([3, 28]);
  expect(occasionDay("mothers", 2027)).toEqual([5, 9]);
  expect(occasionDay("fathers", 2027)).toEqual([6, 20]);
  expect(occasionPassed("valentines", "2026", dec7)).toBe(true);
  expect(occasionPassed("valentines", "2027", dec7)).toBe(false);
  expect(occasionPassed("wedding", "2020", dec7)).toBe(false);
});

test("adding lists from another copy skips same name and year, and keeps the current list", () => {
  const xmas = newList({ occasion: "christmas", year: "2026", grouped: true, groups: ["Family"] });
  const mine = newData(xmas);
  const bday = newList({ occasion: "birthday", year: "2026", grouped: false, people: ["Lou"] });
  const otherXmas = newList({ occasion: "christmas", year: "2026", grouped: true, groups: ["Friends"] });
  const theirs = { v: 1 as const, current: bday.id, lists: { [bday.id]: bday, [otherXmas.id]: otherXmas } };
  const r = addLists(mine, theirs);
  expect(r.added.map(l => l.name)).toEqual(["Lou's Birthday"]);
  expect(r.skipped.map(l => l.name)).toEqual(["Christmas"]);
  expect(r.data.current).toBe(xmas.id);
  expect(Object.keys(r.data.lists)).toHaveLength(2);
  expect(r.added[0].id).not.toBe(bday.id);
  expect(mine.lists).not.toHaveProperty(r.added[0].id); // the original is untouched
});
