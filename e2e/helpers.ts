import { expect, test as base, type Locator, type Page } from "@playwright/test";

/**
 * Every test runs on a fixed date (Monday, December 7, 2026, 10 a.m.) so that
 * "which year does a new list start on" is the same whenever the tests run.
 */
export const TODAY = new Date(2026, 11, 7, 10, 0, 0);

/**
 * Collects browser errors so a test fails if the app logs any.
 * Expected refusals from the server (4xx: a wrong code, or another device saved first) are
 * answers the app handles, which browsers also log; server faults (5xx) still fail the test.
 */
function watchErrors(page: Page) {
  const errors: string[] = [];
  const expected = /^Failed to load resource: (the server responded with a status of 4\d\d|net::ERR_INTERNET_DISCONNECTED|WebKit encountered an internal error|The Internet connection appears to be offline)/;
  page.on("pageerror", e => errors.push(e.message));
  page.on("console", m => { if (m.type() === "error" && !expected.test(m.text())) errors.push(m.text()); });
  return errors;
}

/**
 * `test` with fixtures:
 *   app     a fresh browser on the welcome screen's demo ("Try it without an account"): most tests use this
 *   welcome a fresh browser on the welcome screen, signed out
 * Both fail the test on any browser error.
 */
export const test = base.extend<{ app: Page; welcome: Page }>({
  welcome: async ({ page }, use) => {
    const errors = watchErrors(page);
    await page.clock.setFixedTime(TODAY);
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Sign in or create an account" })).toBeVisible();
    await use(page);
    expect(errors, "errors in the browser console").toEqual([]);
  },
  app: async ({ welcome }, use) => {
    await welcome.getByRole("button", { name: "Try it without an account" }).click();
    await expect(welcome.getByText("Demo: your lists are saved in this browser only.")).toBeVisible();
    await use(welcome);
  },
});
export { expect };

export const dialog = (page: Page) => page.getByRole("dialog");

/** Pick an occasion on the occasion grid (first-run screen or the "New list" pop-up). */
export async function pickOccasion(page: Page, label: string) {
  await page.getByRole("group", { name: "Occasion" }).getByRole("button", { name: label, exact: true }).click();
}

export interface ListOptions {
  /** "people" for "Just people", "groups" for "In groups"; leave out to keep the occasion's default. */
  organize?: "people" | "groups";
  people?: string[];
  groups?: string[];
  year?: string;
  name?: string;
  occasionName?: string;
}

/** Fill in the list details (after an occasion has been picked). */
export async function fillListDetails(page: Page, o: ListOptions) {
  if (o.occasionName !== undefined) await page.getByLabel("What’s the occasion?").fill(o.occasionName);
  if (o.organize === "people") await page.getByRole("radio", { name: /Just people/ }).click();
  if (o.organize === "groups") await page.getByRole("radio", { name: /In groups/ }).click();
  if (o.people) await page.getByLabel("Who are you buying for? One per line").fill(o.people.join("\n"));
  if (o.groups) await page.getByLabel("Name your groups, one per line").fill(o.groups.join("\n"));
  if (o.year !== undefined) await page.getByLabel("Year", { exact: true }).fill(o.year);
  if (o.name !== undefined) await page.getByLabel("List name").fill(o.name);
}

/** First-run: pick an occasion, fill in the details and create the list. */
export async function startFirstList(page: Page, occasion: string, o: ListOptions = {}) {
  await pickOccasion(page, occasion);
  await fillListDetails(page, o);
  await page.getByRole("button", { name: "Create list" }).click();
  await expect(listButton(page)).toBeVisible();
}

/** The list name button in the header, which opens "Your lists". */
export const listButton = (page: Page) => page.getByRole("button", { name: /Switch or start a list$/ });

/** A big total in the header: "Left to spend", "Spent so far", "Total budget", "Left if I buy my ideas". */
export const stat = (page: Page, label: string) => page.locator(".stats .stat", { hasText: label }).locator("b");

/** A person's card. */
export const card = (page: Page, person: string) =>
  page.locator("article.card", { has: page.getByRole("button", { name: person, exact: true }) });

/** A number on a person's card: "Spent", "Left" or "With ideas". */
export const cardNum = (c: Locator, label: string) => c.locator(".nums span", { hasText: label }).locator("b");

/** Fill a pop-up's fields by label, then press its main button (default "Save"). */
export async function fillSheet(page: Page, fields: Record<string, string>, save = "Save") {
  const d = dialog(page);
  for (const [label, value] of Object.entries(fields)) await d.getByLabel(label, { exact: true }).fill(value);
  await d.getByRole("button", { name: save, exact: true }).click();
  await expect(d).toBeHidden();
}

/** Add a person with the "+ Add a person" button of a just-people list. */
export async function addPerson(page: Page, name: string, budget = "") {
  await page.getByRole("button", { name: "+ Add a person" }).click();
  await fillSheet(page, { Name: name, "Budget for this person": budget });
}

/** Set a person's budget from their card. */
export async function setBudget(page: Page, person: string, budget: string) {
  await card(page, person).getByRole("button", { name: new RegExp(`^Edit ${person}'s budget`) }).click();
  await fillSheet(page, { "Budget for this person": budget });
}

export interface GiftOptions { est?: string; actual?: string; bought?: boolean; store?: string; where?: string; link?: string }

/** Add a gift from a person's card. */
export async function addGift(page: Page, person: string, item: string, o: GiftOptions = {}) {
  await card(page, person).getByRole("button", { name: "+ Add a gift" }).click();
  const d = dialog(page);
  await expect(d.getByRole("heading", { name: `New gift for ${person}` })).toBeVisible();
  await d.getByLabel("Gift", { exact: true }).fill(item);
  if (o.est) await d.getByLabel("Estimated cost").fill(o.est);
  if (o.actual) await d.getByLabel("Actual cost").fill(o.actual);
  if (o.bought) await d.getByLabel("Bought it").check();
  if (o.store) await d.getByLabel("Store", { exact: true }).fill(o.store);
  if (o.where) await d.getByLabel("Shipped to / stored at").fill(o.where);
  if (o.link) await d.getByLabel("Link to item").fill(o.link);
  await d.getByRole("button", { name: "Save", exact: true }).click();
  await expect(d).toBeHidden();
}

/** The "Bought" tick box for a gift. */
export const boughtBox = (page: Page, item: string) => page.getByRole("button", { name: `Bought: ${item}`, exact: true });

/** The pop-up message at the bottom of the screen. */
export const toast = (page: Page) => page.locator(".toast");

/**
 * True when the page is wider than the screen (sideways scrolling, or a phone zooming out to fit).
 * Compares with the device's screen width, because phones widen the page's own idea of its width to fit.
 */
export const overflowsSideways = async (page: Page) => {
  const screen = page.viewportSize()!.width;
  return page.evaluate(w => document.documentElement.scrollWidth > w + 1, screen);
};

/**
 * A group tab. On small screens the tabs show a page at a time between ‹ › buttons,
 * so this pages through them until the tab is showing.
 */
export async function groupTab(page: Page, name: string): Promise<Locator> {
  const tab = page.getByRole("group", { name: "Groups" }).getByRole("button", { name, exact: true });
  const earlier = page.getByRole("button", { name: "Show earlier groups" });
  const more = page.getByRole("button", { name: "Show more groups" });
  if (await tab.isVisible()) return tab;
  while (await earlier.isVisible() && await earlier.isEnabled()) await earlier.click();
  while (!(await tab.isVisible()) && await more.isVisible() && await more.isEnabled()) await more.click();
  await expect(tab).toBeVisible();
  return tab;
}

/** True when an open pop-up is wider than its own box (content cut off or sideways scrolling). */
export const sheetOverflows = (page: Page) =>
  dialog(page).evaluate(el => el.scrollWidth > el.clientWidth + 1);

/** A made-up email address no other test uses. */
export const testEmail = (tag: string) => `e2e-${tag}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}@example.com`;

/** The code the local server would have emailed (local runs only; see worker/index.ts). */
export async function emailedCode(page: Page, email: string): Promise<string> {
  let code = "";
  await expect(async () => {
    const r = await page.request.get(`/api/dev/code?email=${encodeURIComponent(email)}`);
    expect(r.ok()).toBe(true);
    code = (await r.json()).code;
  }).toPass({ timeout: 5000 });
  return code;
}

/** Sign in (or sign up) from the welcome screen. */
export async function signIn(page: Page, email: string) {
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Email me a code" }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible();
  await page.getByLabel("Code").fill(await emailedCode(page, email));
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeHidden();
}
