import { card, dialog, expect, fillListDetails, groupTab, listButton, overflowsSideways, pickOccasion, sheetOverflows, startFirstList, test, toast } from "./helpers";

test.describe("starting a list", () => {
  test("first visit offers every occasion and fits the screen", async ({ app }) => {
    await expect(app.getByRole("heading", { name: "What are you shopping for?" })).toBeVisible();
    const occasions = app.getByRole("group", { name: "Occasion" }).getByRole("button");
    await expect(occasions).toHaveText([
      "Christmas", "Hanukkah", "Valentine's Day", "Easter", "Mother's Day", "Father's Day",
      "Birthdays", "Wedding", "Anniversary", "Baby shower", "Graduation", "Your own",
    ]);
    expect(await overflowsSideways(app)).toBe(false);
  });

  test("Christmas starts in groups with suggested groups, named for the occasion", async ({ app }) => {
    await pickOccasion(app, "Christmas");
    await expect(app.getByRole("radio", { name: /In groups/ })).toBeChecked();
    await expect(app.getByLabel("Name your groups, one per line")).toHaveValue("Family\nFriends\nMisc");
    await expect(app.getByLabel("List name")).toHaveValue("Christmas");
    await expect(app.getByLabel("Year", { exact: true })).toHaveValue("2026");
    expect(await overflowsSideways(app)).toBe(false);

    await app.getByRole("button", { name: "Create list" }).click();
    await expect(listButton(app)).toHaveAccessibleName("Christmas 2026. Switch or start a list");
    await expect(app.locator("html")).toHaveAttribute("data-skin", "christmas");
    for (const tab of ["Everyone", "Family", "Friends", "Misc", "+ Group"]) await groupTab(app, tab);
    expect(await overflowsSideways(app)).toBe(false);
    for (const group of ["Family", "Friends", "Misc"])
      await expect(app.getByRole("heading", { name: group, level: 2 })).toBeVisible();
  });

  test("just people: the name follows who it's for, and the list has no group tabs", async ({ app }) => {
    await pickOccasion(app, "Birthdays");
    await fillListDetails(app, { organize: "people", people: ["Emma"] });
    await expect(app.getByLabel("List name")).toHaveValue("Emma's Birthday");
    await fillListDetails(app, { people: ["Emma", "Jake"] });
    await expect(app.getByLabel("List name")).toHaveValue("Emma & Jake's Birthday");
    await fillListDetails(app, { people: ["Emma", "Jake", "Ana"] });
    await expect(app.getByLabel("List name")).toHaveValue("Birthdays");
    await fillListDetails(app, { people: ["Emma", "Jake"] });

    await app.getByRole("button", { name: "Create list" }).click();
    await expect(listButton(app)).toHaveAccessibleName("Emma & Jake's Birthday 2026. Switch or start a list");
    await expect(card(app, "Emma")).toBeVisible();
    await expect(card(app, "Jake")).toBeVisible();
    await expect(app.getByRole("button", { name: "Everyone", exact: true })).toHaveCount(0);
    await expect(app.getByRole("button", { name: "+ Add a person" })).toBeVisible();
  });

  test("a typed name wins, and the suggestion can be brought back", async ({ app }) => {
    await pickOccasion(app, "Wedding");
    await fillListDetails(app, { people: ["Sarah", "Tom"] });
    await expect(app.getByLabel("List name")).toHaveValue("Sarah & Tom's Wedding");
    await fillListDetails(app, { name: "Our Big Day" });
    await app.getByRole("button", { name: "Use “Sarah & Tom's Wedding” instead" }).click();
    await expect(app.getByLabel("List name")).toHaveValue("Sarah & Tom's Wedding");
    await fillListDetails(app, { name: "Our Big Day" });
    await app.getByRole("button", { name: "Create list" }).click();
    await expect(listButton(app)).toHaveAccessibleName("Our Big Day 2026. Switch or start a list");
  });

  test("an occasion that has passed starts next year, and a past year gets a gentle note", async ({ app }) => {
    await pickOccasion(app, "Valentine's Day");
    await expect(app.getByLabel("Year", { exact: true })).toHaveValue("2027");
    await expect(app.getByText("has already passed")).toHaveCount(0);
    await fillListDetails(app, { year: "2026" });
    await expect(app.getByRole("status").filter({ hasText: "Valentine's Day 2026 has already passed." })).toBeVisible();
  });

  test("your own occasion needs a name and a look", async ({ app }) => {
    await pickOccasion(app, "Your own");
    await app.getByRole("button", { name: "Create list" }).click();
    await expect(app.getByRole("alert")).toHaveText("What's the occasion called?");
    await fillListDetails(app, { occasionName: "Secret Santa" });
    await expect(app.getByLabel("List name")).toHaveValue("Secret Santa");
    await app.getByRole("radiogroup", { name: "Look" }).getByRole("radio").nth(1).click();
    await app.getByRole("button", { name: "Create list" }).click();
    await expect(listButton(app)).toHaveAccessibleName("Secret Santa 2026. Switch or start a list");
  });

  test("the year must have four digits", async ({ app }) => {
    await pickOccasion(app, "Christmas");
    await fillListDetails(app, { year: "26" });
    await app.getByRole("button", { name: "Create list" }).click();
    await expect(app.getByRole("alert")).toHaveText("Enter a four-digit year.");
  });

  test("Cancel goes back to the occasions", async ({ app }) => {
    await pickOccasion(app, "Easter");
    await app.getByRole("button", { name: "Cancel" }).click();
    await expect(app.getByRole("heading", { name: "What are you shopping for?" })).toBeVisible();
  });

  test("a second list from the lists pop-up; the same name and year can't be used twice", async ({ app }) => {
    await startFirstList(app, "Christmas");
    await listButton(app).click();
    await dialog(app).getByRole("button", { name: "+ New list" }).click();
    await expect(dialog(app).getByRole("heading", { name: "What's the occasion?" })).toBeVisible();
    await pickOccasion(app, "Christmas");
    expect(await sheetOverflows(app), "the pop-up fits the screen").toBe(false);
    await dialog(app).getByRole("button", { name: "Create list" }).click();
    await expect(dialog(app).getByRole("alert")).toHaveText("You already have Christmas 2026.");

    await fillListDetails(app, { organize: "people", people: ["Grandma"] });
    await expect(app.getByLabel("List name")).toHaveValue("Grandma's Christmas");
    await dialog(app).getByRole("button", { name: "Create list" }).click();
    await expect(dialog(app)).toBeHidden();
    await expect(toast(app)).toContainText("Started Grandma's Christmas 2026.");
    await expect(listButton(app)).toHaveAccessibleName("Grandma's Christmas 2026. Switch or start a list");
  });
});
