import { addGift, addPerson, card, dialog, emailedCode, expect, listButton, signIn, startFirstList, test, testEmail, toast } from "./helpers";

// Sign-in needs the local server's code helper, so these run only against a local build.
test.skip(!!process.env.BASE_URL, "Sign-in tests need the local server (real emails on the live site).");

const openAccount = (page: import("@playwright/test").Page) => page.getByRole("button", { name: "Account", exact: true }).click();

test.describe("accounts", () => {
  test("sign up with an emailed code, and lists are kept in the account", async ({ welcome: page }) => {
    const email = testEmail("signup");
    await signIn(page, email);
    await expect(page.getByRole("heading", { name: "What are you shopping for?" })).toBeVisible();
    await expect(page.getByText("Demo:")).toHaveCount(0);
    await startFirstList(page, "Birthdays", { organize: "people", people: ["Emma"] });
    await expect(page.locator('[data-sync="saved"]')).toHaveCount(1);

    await page.reload();
    await expect(card(page, "Emma")).toBeVisible();
    await openAccount(page);
    await expect(dialog(page)).toContainText(`Signed in as ${email}`);
  });

  test("offline: a bar says changes are waiting, and they sync when back online", async ({ welcome: page, context }) => {
    await signIn(page, testEmail("offline"));
    await startFirstList(page, "Christmas", { organize: "people", people: ["Emma"] });
    await expect(page.locator('[data-sync="saved"]')).toHaveCount(1);
    await expect(page.locator(".offline-note")).toHaveCount(0);
    await context.setOffline(true);
    await addGift(page, "Emma", "Sled", { est: "40" });
    await expect(page.locator(".offline-note")).toHaveText("You’re offline. Your changes are saved on this device and will sync when you’re back online.");
    // Signing out offline is refused (the server wouldn't hear about it), after the unsynced-changes warning.
    page.once("dialog", d => { expect(d.message()).toContain("make sure you’re online"); void d.accept(); });
    await openAccount(page);
    await dialog(page).getByRole("button", { name: "Sign out" }).click();
    await expect(toast(page)).toContainText("You’re offline. Connect to the internet to sign out.");
    await expect(listButton(page)).toBeVisible();
    await context.setOffline(false);
    await page.evaluate(() => dispatchEvent(new Event("online")));
    await expect(page.locator(".offline-note")).toHaveCount(0);
    await expect(page.locator('[data-sync="saved"]')).toHaveCount(1);
    await page.reload();
    await expect(page.getByText("Sled")).toBeVisible();
  });

  test("when a session ends, the sign-in screen says why, and the lists come back", async ({ welcome: page, context }) => {
    const email = testEmail("ended");
    await signIn(page, email);
    await startFirstList(page, "Easter", { organize: "people", people: ["Mia"] });
    await expect(page.locator('[data-sync="saved"]')).toHaveCount(1);
    await expect(page.locator(".session-note")).toHaveCount(0);
    await context.clearCookies(); // as if 60 days passed without opening the app
    await page.reload();
    await expect(page.locator(".session-note")).toContainText("You’ve been signed out");
    await signIn(page, email);
    await expect(page.locator(".session-note")).toHaveCount(0);
    await expect(card(page, "Mia")).toBeVisible();
  });

  test("wrong codes, a new code and a different email", async ({ welcome: page }) => {
    const email = testEmail("codes");
    await page.getByRole("button", { name: "Email me a code" }).click();
    await expect(page.getByRole("alert")).toHaveText("Enter your email address.");
    await page.getByLabel("Email").fill(email);
    await page.getByRole("button", { name: "Email me a code" }).click();
    await expect(page.getByText(`We sent a 6-digit code to ${email}`)).toBeVisible();

    const first = await emailedCode(page, email);
    const wrong = first === "111111" ? "222222" : "111111";
    await page.getByLabel("Code").fill(wrong);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.getByRole("alert")).toHaveText("That code isn’t right. Check it and try again.");

    await page.getByRole("button", { name: "Send a new code" }).click();
    await expect(page.getByRole("status").filter({ hasText: "We sent a new code." })).toBeVisible();
    await page.getByRole("button", { name: "Use a different email" }).click();
    await expect(page.getByLabel("Email")).toHaveValue(email);
  });

  test("two devices share lists; a stale device gets the newer copy instead of overwriting", async ({ welcome: phone, browser }) => {
    test.slow(); // two browsers, two sign-ins
    const email = testEmail("sync");
    await signIn(phone, email);
    await startFirstList(phone, "Christmas", { organize: "people", people: ["Emma"] });
    await expect(phone.locator('[data-sync="saved"]')).toHaveCount(1);

    // A second device signs in and sees the same list.
    const laptopContext = await browser.newContext();
    const laptop = await laptopContext.newPage();
    await laptop.goto("/");
    await signIn(laptop, email);
    await expect(card(laptop, "Emma")).toBeVisible();

    // The laptop adds a gift; the phone, not yet refreshed, adds a person.
    // (Each "device" is brought to the front first: Safari's engine pauses pages in the background.)
    await addGift(laptop, "Emma", "Sled", { est: "40" });
    await expect(laptop.locator('[data-sync="saved"]')).toHaveCount(1);
    await phone.bringToFront();
    await addPerson(phone, "Jake");
    await expect(toast(phone)).toContainText("changed on another device");
    await expect(phone.getByText("Sled")).toBeVisible();
    // The phone's own version (with Jake) is kept and can be downloaded, then dismissed.
    const kept = phone.locator(".rescued");
    await expect(kept).toContainText("Download this device’s version to keep a copy");
    const download = phone.waitForEvent("download");
    await kept.getByRole("button", { name: "Download them" }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe("giftpixie-changes-from-this-device.json");
    const saved = JSON.parse(await (await import("node:fs/promises")).readFile(await file.path(), "utf8"));
    expect(JSON.stringify(saved.data)).toContain("Jake");
    await kept.getByRole("button", { name: "Dismiss" }).click();
    await expect(kept).toHaveCount(0);

    // Coming back to the laptop shows the latest copy.
    await laptop.bringToFront();
    await laptop.reload();
    await expect(laptop.getByText("Sled")).toBeVisible();
    await laptopContext.close();
  });

  test("lists from the demo can be brought into a new account", async ({ app: page }) => {
    await startFirstList(page, "Birthdays", { organize: "people", people: ["Emma"] });
    await addGift(page, "Emma", "Kite", { est: "15" });
    await page.getByRole("button", { name: "Create a free account" }).click();
    await signIn(page, testEmail("import"));

    await expect(page.getByRole("heading", { name: "Bring your lists into your account?" })).toBeVisible();
    await expect(page.getByRole("listitem").filter({ hasText: "Emma's Birthday 2026" })).toBeVisible();
    await page.getByRole("button", { name: "Add them to my account" }).click();
    await expect(toast(page)).toContainText("Emma's Birthday 2026 is now in your account.");
    await expect(page.locator('[data-sync="saved"]')).toHaveCount(1);
    await page.reload();
    await expect(page.getByText("Kite")).toBeVisible();
  });

  test("'No thanks' skips the demo lists and isn't asked again", async ({ app: page }) => {
    await startFirstList(page, "Easter");
    await page.getByRole("button", { name: "Create a free account" }).click();
    await signIn(page, testEmail("fresh"));
    await dialog(page).getByRole("button", { name: "No thanks" }).click();
    await expect(page.getByRole("heading", { name: "What are you shopping for?" })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", { name: "What are you shopping for?" })).toBeVisible();
    await expect(dialog(page)).toHaveCount(0);
  });

  test("an account that already has lists adds the device's other lists, skipping same name and year", async ({ welcome: phone, browser }) => {
    test.slow(); // two browsers, two sign-ins
    // The account already has Christmas 2026, made on another device.
    const email = testEmail("merge");
    await signIn(phone, email);
    await startFirstList(phone, "Christmas", { groups: ["Family", "Friends"] });
    await expect(phone.locator('[data-sync="saved"]')).toHaveCount(1);

    // This laptop tried the demo first: its own Christmas 2026, and a birthday list.
    const laptopContext = await browser.newContext();
    const laptop = await laptopContext.newPage();
    await laptop.clock.setFixedTime(new Date(2026, 11, 7, 10));
    await laptop.goto("/");
    await laptop.getByRole("button", { name: "Try it without an account" }).click();
    await startFirstList(laptop, "Christmas", { groups: ["Kids"] });
    await listButton(laptop).click();
    await dialog(laptop).getByRole("button", { name: "+ New list" }).click();
    await laptop.getByRole("group", { name: "Occasion" }).getByRole("button", { name: "Birthdays", exact: true }).click();
    await laptop.getByRole("radio", { name: /Just people/ }).click();
    await laptop.getByLabel("Who are you buying for? One per line").fill("Lou");
    await dialog(laptop).getByRole("button", { name: "Create list" }).click();
    await addGift(laptop, "Lou", "Candle warmer", { actual: "13" });

    await laptop.getByRole("button", { name: "Create a free account" }).click();
    await signIn(laptop, email);
    const offer = dialog(laptop);
    await expect(offer.getByRole("heading", { name: "Bring your lists into your account?" })).toBeVisible();
    await expect(offer.getByRole("listitem")).toHaveText(["Lou's Birthday 2026"]);
    await expect(offer).toContainText("Already in your account, so left as is: Christmas 2026.");
    await offer.getByRole("button", { name: "Add them to my account" }).click();
    await expect(toast(laptop)).toContainText("Lou's Birthday 2026 is now in your account.");
    await expect(laptop.locator('[data-sync="saved"]')).toHaveCount(1);

    // Both lists are now in the account, on every device.
    await phone.bringToFront();
    await phone.reload();
    await listButton(phone).click();
    await expect(dialog(phone).getByRole("button", { name: "Lou's Birthday" })).toBeVisible();
    await expect(dialog(phone).getByRole("button", { name: "Christmas", exact: true })).toBeVisible();
    await laptopContext.close();
  });

  test("sign out, then sign back in to the same lists", async ({ welcome: page }) => {
    const email = testEmail("signout");
    await signIn(page, email);
    await startFirstList(page, "Hanukkah", { organize: "people", people: ["Ana"] });
    await expect(page.locator('[data-sync="saved"]')).toHaveCount(1);
    await openAccount(page);
    await dialog(page).getByRole("button", { name: "Sign out" }).click();
    await expect(page.getByRole("heading", { name: "Sign in or create an account" })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", { name: "Sign in or create an account" })).toBeVisible();

    await signIn(page, email);
    await expect(listButton(page)).toHaveAccessibleName("Ana's Hanukkah 2026. Switch or start a list");
  });

  test("delete the account with a fresh code; its lists go with it", async ({ welcome: page }) => {
    const email = testEmail("delete");
    await signIn(page, email);
    await startFirstList(page, "Wedding", { organize: "people", people: ["Sam"] });
    await expect(page.locator('[data-sync="saved"]')).toHaveCount(1);

    await openAccount(page);
    await dialog(page).getByRole("button", { name: "Delete my account…" }).click();
    await expect(dialog(page).getByRole("heading", { name: "Delete your account?" })).toBeVisible();
    await expect(dialog(page).getByRole("button", { name: "Download a backup" })).toBeVisible();
    await dialog(page).getByRole("button", { name: "Email me a code" }).click();
    await expect(dialog(page).getByLabel("Code")).toBeVisible(); // the new code has been sent
    await dialog(page).getByLabel("Code").fill(await emailedCode(page, email));
    await dialog(page).getByRole("button", { name: "Delete my account" }).click();
    await expect(toast(page)).toContainText("Your account and its lists are deleted.");
    await expect(page.getByRole("heading", { name: "Sign in or create an account" })).toBeVisible();

    // Signing up again with the same email starts with nothing.
    await signIn(page, email);
    await expect(page.getByRole("heading", { name: "What are you shopping for?" })).toBeVisible();
  });

  test("the lists API refuses anyone not signed in, and other websites", async ({ request }) => {
    expect((await request.get("/api/lists")).status()).toBe(401);
    const put = await request.put("/api/lists", { data: { baseUpdatedAt: 0, data: {} }, headers: { origin: "https://evil.example" } });
    expect(put.status()).toBe(403);
    expect((await request.get("/api/lists")).headers()["cache-control"]).toBe("no-store");
  });
});
