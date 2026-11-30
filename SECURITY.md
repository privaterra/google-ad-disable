# Security

## What this project runs with

The script runs inside your signed-in Google Account settings tab, with everything your session can
do there. Read `google-ad-disable.js` before you run it, and only take it from this repository.

By design it:

- makes no network requests of its own and sends nothing anywhere;
- loads no remote code and uses no `eval`;
- builds its panel without `innerHTML`, so page text is only ever shown as text;
- runs only on `myadcenter.google.com`, `adssettings.google.com`, `myactivity.google.com` and
  `myaccount.google.com`, and on the settings pages of Gmail, Photos, YouTube and Search (the
  script checks the address itself), and only links to `https` addresses on `google.com` and `youtube.com`;
- in Gmail, never records text from outside the settings, so a failure report cannot carry your mail;
- never deletes: every click that changes something goes through one function, which refuses any
  control labelled delete, remove, clear or erase (tested). The one setting whose effect is a
  deletion by Google, face groups in Google Photos, is its own task, off unless you tick it;
- as an extension, asks for `storage`, `activeTab` and `scripting`, and nothing else.

It has no runtime dependencies. The only library is Playwright, used by the tests.

## Inherited from fb-ad-disable

The engine comes from fb-ad-disable 1.8.1, with the fixes of its security review of November 2026:

| Area | What is in place |
| --- | --- |
| CSV export | Every cell is quoted, control characters become spaces, and a cell that starts with a formula sign after any spaces gets an apostrophe in front. Tested with a connected app named like a formula. |
| Saved run | Validated before use: known tasks and levels only, report links must be `https` on Google's or YouTube's sites. Tested. |
| Console mode | A run read from `window.name` (how a pasted script crosses from one Google site to another) is never started by itself: the menu shows **Resume it**. |
| Backup files | A file to import is untrusted: only known fields and keys are kept, lengths are capped, dates in the future are pulled back, and nothing becomes an object property named after page text. Tested with a hostile file. |

## Review of November 2026 (Gmail, Photos, YouTube and Search pages)

Running on services people use every day, not only on settings sites, widens what a page load can set off. What the review found and what was changed:

| Area | Finding | What is in place now |
| --- | --- | --- |
| A tab opened during a run | A Gmail, YouTube, Photos or Search tab opened while a run was moving between pages could pick the run up and start clicking in it. | A run carries on by itself only on the site it was going to, or on one of the four Google Account settings sites. Tested. |
| Other Gmail pages | The script is loaded on all of Gmail, because its settings are part of the inbox page. On a Gmail page it does not work on (an attachment view, a pop-out) it showed an alert. | Silent on any page it does not work on, in the extension and the userscript; only the console version says where to go. Tested. |
| Text in the log from Gmail | "What the page showed" could hold text from Gmail's settings tab, which includes your signature and vacation reply. | In Gmail only the controls and their state are recorded, never page text; outside the settings, nothing. |
| Email addresses in the log | An address cut short in a button's name (the account button) got past the filter. | Removed however it ends; the account button is left out. Tested. |
| Saved run | The value a step keeps across Gmail's reload was stored as it came. | Only the one key the script writes is kept, as a string of at most 300 characters. Tested. |
| Clicks that open a row or a choice | Only clicks that change a setting were checked against "delete", "remove", "clear" and "erase". | Every click that opens a row, a section or a choice is checked too. |
| CI and releases | `actions/checkout` left the job's GitHub token in `.git`, readable by every later step, including `npm ci`, the tests and the release build. | `persist-credentials: false` on every checkout. The release uses its token only through `GH_TOKEN` for `gh`. |

Not changed, and worth doing: pin the GitHub Actions to commit SHAs instead of major tags (`actions/checkout@v7`), so a moved tag cannot change what runs with `contents: write` in the release job. Dependabot keeps SHA pins current too.

## Removal tasks

Removing linked apps, signing out devices, removing payment methods and the Gmail removals go against the rule the script started with, "never delete". They are kept apart from it:

- Each is its own task, off unless you tick it (Gmail security is ticked by choosing Max, and can be unticked), and the menu marks it "Removes things".
- They go through one function, separate from the one every other click goes through. It clicks only a control whose whole name is one of the task's removals ("Remove access", "Delete link", "Stop using Sign in with Google", "Sign out", "Remove", Gmail's "delete"), then a confirmation from the task's own list, and refuses any control that would delete activity, history or data. Every other click still refuses anything labelled delete, remove, clear or erase. Tested with a "Delete all your data in this app" decoy.
- "Sign out of all other devices" signs out nothing when the page does not show which device is this one. Tested.
- A dry run lists everything that would be removed, and removes nothing. Tested.
- Addresses read in Gmail are masked in the report and the log.

## Keeping it current

- **Locked versions.** `package-lock.json` pins every library. CI installs exactly those with `npm ci`.
- **Updates.** Dependabot checks npm and the GitHub Actions used here every week and opens a pull request for each update. CI tests it.
- **Advisories.** `npm audit` runs on every push, every pull request, and weekly. It fails the build when a published advisory affects a library in use. The weekly run also tests against the newest release of every library, ahead of the lockfile.
- **Code scanning.** CodeQL analyses the JavaScript (`security-extended` queries) on every push, every pull request and weekly; findings appear under Security → Code scanning. It was removed while the repository was private, where code scanning needs GitHub Code Security, and restored once it became public.

Two switches in the repository's settings complete this and cannot be set from the code:
**Dependabot alerts** and **Dependabot security updates**, under Settings → Advanced Security.

To check by hand:

```bash
npm ci
```

```bash
npm audit
```

```bash
npm outdated
```

## Backup files

A backup file (**Export to file**) is plain JSON with your settings, the names of the topics and
brands set to "fewer ads", and the run history. Treat it like any export of your own data.
