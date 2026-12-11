# GiftPixie UI tests

Automated checks that the app still works after a change. A robot opens the app in real browser engines, clicks through it like a person would, and checks what appears on screen. These tests don't judge design or flow. That still needs a person.

## Running them

From the repository root:

```powershell
npm run test:e2e --workspace @income-lab/gift-pixie        # builds the app and tests it locally
npm run test:e2e:live --workspace @income-lab/gift-pixie   # tests the deployed site (giftplanner.helloloucreative.com)
```

- The whole run takes about 1–2 minutes. Each test prints `ok` or `x`, and the run ends with a passed/failed count.
- To run one browser, add `-- --project=iphone-safari` (or `desktop-chrome`, `android-chrome`). To run one file, add `-- new-list`.
- After a failure, open the report with `npx playwright show-report` from `apps/gift-pixie`. It has a screenshot and a step-by-step trace for each failed test.
- First time on a new computer, install the test browsers with `npx playwright install chromium webkit`.

Recommended routine: run the local tests before every deploy, then run the live tests right after deploying.

## Ground rules

- **Made-up data only.** Every test starts with a fresh, empty browser and adds its own made-up people and gifts. Local runs use the real server code on a fresh local database (`scripts/local-server.js`), and sign-in uses made-up `@example.com` addresses whose codes the local server hands to the test instead of emailing them. Live runs use the no-account demo only, so they never create accounts or touch anyone's lists.
- **Fixed date.** Tests run as if today were December 7, 2026, so date rules (such as "Valentine's Day has passed, start 2027") give the same result every day.
- **Three screens.** Most tests use the no-account demo, which works the same way. Every test runs on desktop Chrome, iPhone 15 (Safari's engine, WebKit) and Pixel 7 (Android Chrome).
- **No errors allowed.** A test fails if the app logs any error in the browser console.
- Tests find things the way a person does, by visible text and labels, so they keep working when the styling changes.

## What's covered

| Area | File | Checks |
| --- | --- | --- |
| Starting a list | `new-list.spec.ts` | All 12 occasions shown. Christmas defaults to groups (Family, Friends, Misc). "Just people" names the list from the people ("Emma's Birthday", "Emma & Jake's Birthday", "Birthdays"). A typed name wins, and "Use … instead" brings the suggestion back. An occasion that has passed defaults to next year, and picking a past year shows a gentle note. "Your own" needs a name. The year must have 4 digits. Cancel goes back. Duplicate name + year is refused. A second list can be added from the lists pop-up. |
| Money and gifts | `tracking.spec.ts` | Budgets, estimates and purchases add up on each card and in the header totals (left to spend, spent, total budget, left if I buy my ideas). Ticking "bought" uses the estimate, or asks for a price if there isn't one. Over budget shows a negative amount. Edit, delete and undo for gifts and people. A gift needs a name, and Cancel or Escape changes nothing. |
| Groups | `tracking.spec.ts` | Add a group (it opens on its own tab), add people to it, move a person between groups, rename a group, delete it and undo. A "just people" list can grow into groups. |
| Where it is | `tracking.spec.ts` | Bought gifts are grouped by place, capitals are ignored, and ideas stay out. |
| Saving | `tracking.spec.ts` | Lists, gifts and the chosen view are still there after a reload. |
| Lists | `lists-and-backup.spec.ts` | The lists pop-up groups lists by year, and you can switch between lists. Start next year copies people and budgets, and unbought ideas only when ticked. Bought gifts stay in the old year. The same year can't be started twice. |
| Backups | `lists-and-backup.spec.ts` | Download a backup, restore it (and undo the restore), restore on first visit, restore an older-format backup, and refuse a file that isn't a backup. |
| Accounts | `accounts.spec.ts` | Sign up with an emailed code and lists are kept. Wrong code, new code, different email. Two devices share lists, and a device with an old copy gets the newer one instead of overwriting. Demo lists offered after sign-in: added to a new account, added to an account that already has lists (skipping same name and year), or declined and not asked again. Sign out and back in. Delete the account with a fresh code. The lists API refuses signed-out requests and other websites. (Local runs only.) |
| Layout | several | The page never scrolls sideways on phones, including with more group tabs than fit, and pop-ups fit the screen. |

## Not covered yet (check by hand)

- How things look: colors, occasion looks, the pixie animation, dark mode.
- Installing as an app (Add to Home Screen) and working offline.
- Real iPhones and Android phones. The tests use the same browser engines at phone screen sizes, which catches most problems but not every quirk of a real device.
- Real sign-in emails (Resend delivery, spam folders) and sign-in on the live site.

## Adding tests

When a feature is added or a bug is fixed, add or extend a test in the matching file. Shared steps (start a list, add a person, add a gift, read a total) are in `helpers.ts`. Tests should describe what a user sees and does, not how the code works.
