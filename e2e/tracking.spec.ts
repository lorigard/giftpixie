import { addGift, addPerson, boughtBox, card, cardNum, dialog, expect, fillSheet, groupTab, listButton, overflowsSideways, setBudget, startFirstList, stat, test, toast } from "./helpers";

test.describe("tracking gifts and money", () => {
  test("budgets, ideas and purchases add up on the card and in the totals", async ({ app }) => {
    await startFirstList(app, "Birthdays", { organize: "people", people: ["Emma"] });
    await setBudget(app, "Emma", "100");
    await addPerson(app, "Jake", "$50.50");

    await expect(stat(app, "Total budget")).toHaveText("$150.50");
    await expect(stat(app, "Spent so far")).toHaveText("$0");

    await addGift(app, "Emma", "Lego set", { est: "40", store: "Target" });
    const emma = card(app, "Emma");
    await expect(emma.getByText("Target")).toBeVisible();
    await expect(cardNum(emma, "With ideas")).toHaveText("$60");
    await expect(stat(app, "Left if I buy my ideas")).toHaveText("$110.50");

    // Ticking bought uses the estimate as the price.
    await boughtBox(app, "Lego set").click();
    await expect(boughtBox(app, "Lego set")).toHaveAttribute("aria-pressed", "true");
    await expect(cardNum(emma, "Spent")).toHaveText("$40");
    await expect(cardNum(emma, "Left")).toHaveText("$60");
    await expect(stat(app, "Spent so far")).toHaveText("$40");
    await expect(stat(app, "Left to spend")).toHaveText("$110.50");

    // Ticking a gift with no price asks for what it cost.
    await addGift(app, "Jake", "Book");
    await boughtBox(app, "Book").click();
    await expect(dialog(app).getByRole("heading", { name: "Gift for Jake" })).toBeVisible();
    await fillSheet(app, { "Actual cost": "12.25" });
    await expect(cardNum(card(app, "Jake"), "Spent")).toHaveText("$12.25");
    await expect(stat(app, "Spent so far")).toHaveText("$52.25");

    // Going over budget shows a negative amount.
    await addGift(app, "Jake", "Scooter", { actual: "60" });
    await expect(cardNum(card(app, "Jake"), "Left")).toHaveText("−$21.75");
    await expect(cardNum(card(app, "Jake"), "Left")).toHaveClass(/neg/);

    expect(await overflowsSideways(app)).toBe(false);
  });

  test("editing and deleting a gift, with undo", async ({ app }) => {
    await startFirstList(app, "Birthdays", { organize: "people", people: ["Emma"] });
    await addGift(app, "Emma", "Puzzle", { est: "15", link: "https://example.com/puzzle" });
    await expect(card(app, "Emma").getByRole("link", { name: "View item ↗" })).toHaveAttribute("href", "https://example.com/puzzle");

    await app.getByRole("button", { name: "Puzzle", exact: true }).click();
    await fillSheet(app, { Gift: "Jigsaw puzzle" });
    await expect(app.getByRole("button", { name: "Jigsaw puzzle", exact: true })).toBeVisible();

    await app.getByRole("button", { name: "Jigsaw puzzle", exact: true }).click();
    await dialog(app).getByRole("button", { name: "Delete" }).click();
    await expect(app.getByRole("button", { name: "Jigsaw puzzle", exact: true })).toHaveCount(0);
    await expect(toast(app)).toContainText("Deleted.");
    await toast(app).getByRole("button", { name: "Undo" }).click();
    await expect(app.getByRole("button", { name: "Jigsaw puzzle", exact: true })).toBeVisible();
  });

  test("a gift needs a name; Cancel and Escape change nothing", async ({ app }) => {
    await startFirstList(app, "Birthdays", { organize: "people", people: ["Emma"] });
    await card(app, "Emma").getByRole("button", { name: "+ Add a gift" }).click();
    await dialog(app).getByRole("button", { name: "Save", exact: true }).click();
    await expect(dialog(app)).toBeVisible();
    await dialog(app).getByRole("button", { name: "Cancel" }).click();
    await expect(dialog(app)).toBeHidden();

    await card(app, "Emma").getByRole("button", { name: "+ Add a gift" }).click();
    await dialog(app).getByLabel("Gift", { exact: true }).fill("Never saved");
    await app.keyboard.press("Escape");
    await expect(dialog(app)).toBeHidden();
    await expect(app.getByText("Never saved")).toHaveCount(0);
  });

  test("deleting a person can be undone", async ({ app }) => {
    await startFirstList(app, "Birthdays", { organize: "people", people: ["Emma", "Jake"] });
    await card(app, "Jake").getByRole("button", { name: "Jake", exact: true }).click();
    await dialog(app).getByRole("button", { name: "Delete" }).click();
    await expect(card(app, "Jake")).toHaveCount(0);
    await toast(app).getByRole("button", { name: "Undo" }).click();
    await expect(card(app, "Jake")).toBeVisible();
  });

  test("groups: add, add people, move someone, rename and delete", async ({ app }) => {
    await startFirstList(app, "Christmas", { groups: ["Family", "Friends"] });
    const family = app.locator("section.grp", { has: app.getByRole("heading", { name: "Family", level: 2 }) });
    await family.getByRole("button", { name: "+ Person" }).click();
    await fillSheet(app, { Name: "Grandma", "Budget for this person": "75" });
    await expect(family.getByText("$0 spent of $75")).toBeVisible();

    // A new group opens on its own tab.
    await (await groupTab(app, "+ Group")).click();
    await fillSheet(app, { "Group name": "Neighbors" });
    await expect(await groupTab(app, "Neighbors")).toHaveAttribute("aria-pressed", "true");
    expect(await overflowsSideways(app), "more tabs than fit must not widen the page").toBe(false);
    await expect(app.getByRole("heading", { name: "Neighbors", level: 2 })).toBeVisible();
    await expect(app.getByRole("heading", { name: "Family", level: 2 })).toHaveCount(0);

    // Move Grandma to Friends.
    await (await groupTab(app, "Everyone")).click();
    await card(app, "Grandma").getByRole("button", { name: "Grandma", exact: true }).click();
    await dialog(app).getByLabel("Group").selectOption({ label: "Friends" });
    await dialog(app).getByRole("button", { name: "Save", exact: true }).click();
    const friends = app.locator("section.grp", { has: app.getByRole("heading", { name: "Friends", level: 2 }) });
    await expect(friends.getByRole("button", { name: "Grandma", exact: true })).toBeVisible();
    await expect(family.getByText("No one in Family yet.")).toBeVisible();

    // Rename, then delete (with undo).
    await friends.getByRole("button", { name: "Rename" }).click();
    await fillSheet(app, { "Group name": "Close friends" });
    await expect(app.getByRole("heading", { name: "Close friends", level: 2 })).toBeVisible();
    const close = app.locator("section.grp", { has: app.getByRole("heading", { name: "Close friends", level: 2 }) });
    await close.getByRole("button", { name: "Rename" }).click();
    await dialog(app).getByRole("button", { name: "Delete" }).click();
    await expect(app.getByRole("heading", { name: "Close friends", level: 2 })).toHaveCount(0);
    await toast(app).getByRole("button", { name: "Undo" }).click();
    await expect(close.getByRole("button", { name: "Grandma", exact: true })).toBeVisible();
  });

  test("a just-people list can grow into groups", async ({ app }) => {
    await startFirstList(app, "Birthdays", { organize: "people", people: ["Emma"] });
    await app.getByRole("button", { name: "+ Group" }).click();
    await fillSheet(app, { "Group name": "Cousins" });
    await (await groupTab(app, "Everyone")).click();
    await expect(app.getByRole("heading", { name: "People", level: 2 })).toBeVisible();
    await expect(card(app, "Emma")).toBeVisible();
  });

  test("'Where it is' groups bought gifts by place, ignoring capitals", async ({ app }) => {
    await startFirstList(app, "Birthdays", { organize: "people", people: ["Emma", "Jake"] });
    await app.getByRole("button", { name: "Where it is" }).click();
    await expect(app.getByText("Nothing bought yet.")).toBeVisible();
    await app.getByRole("button", { name: "By person" }).click();

    await addGift(app, "Emma", "Doll", { actual: "20", where: "Hall closet" });
    await addGift(app, "Jake", "Kite", { actual: "15", where: "hall closet" });
    await addGift(app, "Jake", "Drone", { actual: "80" });
    await addGift(app, "Jake", "Idea only", { est: "5" });

    await app.getByRole("button", { name: "Where it is" }).click();
    const places = app.locator(".where .card");
    await expect(places.locator("h3")).toHaveText(["Hall closet · 2", "Location not set · 1"]);
    await expect(places.first()).toContainText("Doll");
    await expect(places.first()).toContainText("Kite");
    await expect(app.getByText("Idea only")).toHaveCount(0);
  });

  test("everything is still there after a reload", async ({ app }) => {
    await startFirstList(app, "Birthdays", { organize: "people", people: ["Emma"] });
    await setBudget(app, "Emma", "100");
    await addGift(app, "Emma", "Bike", { actual: "90" });
    await app.getByRole("button", { name: "Where it is" }).click();
    await app.reload();
    await expect(listButton(app)).toHaveAccessibleName("Emma's Birthday 2026. Switch or start a list");
    await expect(app.getByRole("button", { name: "Where it is" })).toHaveAttribute("aria-pressed", "true");
    await app.getByRole("button", { name: "By person" }).click();
    await expect(cardNum(card(app, "Emma"), "Spent")).toHaveText("$90");
    await expect(stat(app, "Left to spend")).toHaveText("$10");
  });
});
