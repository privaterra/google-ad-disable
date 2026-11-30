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

## Keeping it current

- **Locked versions.** `package-lock.json` pins every library. CI installs exactly those with `npm ci`.
- **Updates.** Dependabot checks npm and the GitHub Actions used here every week and opens a pull request for each update. CI tests it.
- **Advisories.** `npm audit` runs on every push, every pull request, and weekly. It fails the build when a published advisory affects a library in use. The weekly run also tests against the newest release of every library, ahead of the lockfile.
- **Code scanning.** CodeQL analyses the JavaScript on every push and weekly.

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
