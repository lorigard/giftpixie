import { readFile, writeFile } from "node:fs/promises";
import type { Page } from "@playwright/test";
import { addGift, card, cardNum, dialog, expect, listButton, startFirstList, stat, test, toast } from "./helpers";

/** A made-up backup in the same shape the app downloads (older lists kept the year in the name). */
const SAMPLE_BACKUP = {
  app: "giftpixie",
  exportedAt: "Sat Nov 28 2026",
  data: {
    v: 1,
    current: "l1",
    lists: {
      l1: {
        id: "l1", occasion: "christmas", skin: "christmas", year: "2025", name: "Christmas 2025",
        groups: [{
          id: "g1", name: "Family",
          people: [{
            id: "p1", name: "Test Person", budget: 200,
            gifts: [{ id: "x1", item: "Scarf", est: 30, actual: null, bought: false, store: "", where: "", link: "" }],
          }],
        }],
      },
    },
  },
};

/** Choose a file in the app's "Restore from a backup file" picker. */
async function restoreFile(page: Page, open: () => Promise<void>, path: string) {
  const chooser = page.waitForEvent("filechooser");
  await open();
  await (await chooser).setFiles(path);
}

const openAccount = (page: Page) => page.getByRole("button", { name: "Account", exact: true }).click();

test.describe("lists", () => {
  test("switch between lists, grouped by year", async ({ app }) => {
    await startFirstList(app, "Christmas", { organize: "people", people: ["Emma"] });
    await listButton(app).click();
    await dialog(app).getByRole("button", { name: "+ New list" }).click();
    await app.getByRole("group", { name: "Occasion" }).getByRole("button", { name: "Valentine's Day", exact: true }).click();
    await dialog(app).getByRole("button", { name: "Create list" }).click();
    await expect(listButton(app)).toHaveAccessibleName("Valentine's Day 2027. Switch or start a list");

    await listButton(app).click();
    const sheet = dialog(app);
    // Year chips, newest first; the panel opens on the current list's year.
    const years = sheet.getByRole("group", { name: "Year" }).getByRole("button");
    await expect(years).toHaveText(["2027", "2026"]);
    await expect(years.filter({ hasText: "2027" })).toHaveAttribute("aria-pressed", "true");
    await expect(sheet.getByRole("button", { name: "Valentine's Day" })).toHaveAttribute("aria-pressed", "true");
    await expect(sheet.getByRole("button", { name: "Emma's Christmas" })).toHaveCount(0);
    await years.filter({ hasText: "2026" }).click();
    await expect(sheet.getByRole("button", { name: "Valentine's Day" })).toHaveCount(0);
    // "Start next year" belongs to the current list, so it's hidden while browsing another year.
    await expect(sheet.getByRole("heading", { name: /^Start / })).toHaveCount(0);
    await expect(sheet.getByRole("button", { name: /^Start \d{4}$/ })).toHaveCount(0);
    await years.filter({ hasText: "2027" }).click();
    await expect(sheet.getByRole("heading", { name: "Start Valentine's Day 2028" })).toBeVisible();
    await years.filter({ hasText: "2026" }).click();
    await sheet.getByRole("button", { name: "Emma's Christmas" }).click();
    await expect(dialog(app)).toBeHidden();
    await expect(listButton(app)).toHaveAccessibleName("Emma's Christmas 2026. Switch or start a list");
    await expect(card(app, "Emma")).toBeVisible();
  });

  test("start next year copies people and budgets, and unbought ideas if asked", async ({ app }) => {
    await startFirstList(app, "Christmas", { groups: ["Family"] });
    const family = app.locator("section.grp");
    await family.getByRole("button", { name: "+ Add a person" }).click();
    await dialog(app).getByLabel("Name", { exact: true }).fill("Emma");
    await dialog(app).getByLabel("Budget for this person").fill("100");
    await dialog(app).getByRole("button", { name: "Save", exact: true }).click();
    await addGift(app, "Emma", "Bought bike", { actual: "60" });
    await addGift(app, "Emma", "Idea: helmet", { est: "25" });

    await listButton(app).click();
    await expect(dialog(app).getByRole("heading", { name: "Start Christmas 2027" })).toBeVisible();
    await expect(dialog(app).getByRole("checkbox", { name: /Bring over ideas/ })).toBeChecked();
    await dialog(app).getByRole("button", { name: "Start 2027" }).click();
    await expect(toast(app)).toContainText("Started Christmas 2027.");
    await expect(listButton(app)).toHaveAccessibleName("Christmas 2027. Switch or start a list");
    await expect(stat(app, "Total budget")).toHaveText("$100");
    await expect(stat(app, "Spent so far")).toHaveText("$0");
    await expect(app.getByText("Idea: helmet")).toBeVisible();
    await expect(app.getByText("Bought bike")).toHaveCount(0);

    // Starting 2028 from 2027 without ideas.
    await listButton(app).click();
    await dialog(app).getByRole("checkbox", { name: /Bring over ideas/ }).uncheck();
    await dialog(app).getByRole("button", { name: "Start 2028" }).click();
    await expect(listButton(app)).toHaveAccessibleName("Christmas 2028. Switch or start a list");
    await expect(card(app, "Emma")).toBeVisible();
    await expect(app.getByText("Idea: helmet")).toHaveCount(0);

    // 2026 still has what was bought; starting 2027 again is refused.
    await listButton(app).click();
    await dialog(app).getByRole("group", { name: "Year" }).getByRole("button", { name: "2026" }).click();
    await dialog(app).getByRole("button", { name: "Christmas", exact: true }).click();
    await expect(app.getByText("Bought bike")).toBeVisible();
    await listButton(app).click();
    await dialog(app).getByRole("button", { name: "Start 2027" }).click();
    await expect(toast(app)).toContainText("You already have Christmas 2027.");
    await expect(dialog(app)).toBeVisible();
  });
});

test.describe("backups", () => {
  test("download a backup, then restore it after changes (with undo)", async ({ app }, testInfo) => {
    await startFirstList(app, "Birthdays", { organize: "people", people: ["Emma"] });
    await addGift(app, "Emma", "Kite", { est: "15" });

    await openAccount(app);
    await expect(dialog(app)).toContainText("Your lists are saved in this browser only.");
    const download = app.waitForEvent("download");
    await dialog(app).getByRole("button", { name: "Download a backup" }).click();
    const file = testInfo.outputPath("backup.json");
    await (await download).saveAs(file);
    expect((await download).suggestedFilename()).toBe("giftpixie-backup.json");
    const saved = JSON.parse(await readFile(file, "utf8"));
    expect(saved.app).toBe("giftpixie");
    expect(Object.keys(saved.data.lists)).toHaveLength(1);
    await dialog(app).getByRole("button", { name: "Close" }).click();

    // Change something, then restore the backup.
    await app.getByRole("button", { name: "Kite", exact: true }).click();
    await dialog(app).getByRole("button", { name: "Delete" }).click();
    await expect(app.getByText("Kite")).toHaveCount(0);

    await openAccount(app);
    await restoreFile(app, () => dialog(app).getByRole("button", { name: "Restore from a backup file" }).click(), file);
    await expect(dialog(app).getByRole("heading", { name: "Restore this backup?" })).toBeVisible();
    await expect(dialog(app)).toContainText("It has 1 list and replaces");
    await dialog(app).getByRole("button", { name: "Restore", exact: true }).click();
    await expect(toast(app)).toContainText("Backup restored.");
    await expect(app.getByText("Kite")).toBeVisible();

    await toast(app).getByRole("button", { name: "Undo" }).click();
    await expect(app.getByText("Kite")).toHaveCount(0);
  });

  test("restore on first visit, including an older backup", async ({ app }, testInfo) => {
    const file = testInfo.outputPath("sample.json");
    await writeFile(file, JSON.stringify(SAMPLE_BACKUP));
    await restoreFile(app, () => app.getByRole("button", { name: "Restore from a backup file" }).click(), file);
    await dialog(app).getByRole("button", { name: "Restore", exact: true }).click();
    // Older lists had the year in the name; it shows once, as the year badge.
    await expect(listButton(app)).toHaveAccessibleName("Christmas 2025. Switch or start a list");
    await expect(cardNum(card(app, "Test Person"), "With ideas")).toHaveText("$170");
  });

  test("a file that isn't a backup is refused", async ({ app }, testInfo) => {
    await startFirstList(app, "Christmas");
    const file = testInfo.outputPath("not-a-backup.json");
    await writeFile(file, JSON.stringify({ hello: "world" }));
    await openAccount(app);
    await restoreFile(app, () => dialog(app).getByRole("button", { name: "Restore from a backup file" }).click(), file);
    await expect(toast(app)).toContainText("That file isn’t a GiftPixie backup.");
    await expect(listButton(app)).toHaveAccessibleName("Christmas 2026. Switch or start a list");
  });
});
