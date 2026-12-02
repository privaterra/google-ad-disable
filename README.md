# google-ad-disable

[![CI](https://github.com/privaterra/google-ad-disable/actions/workflows/ci.yml/badge.svg)](https://github.com/privaterra/google-ad-disable/actions/workflows/ci.yml)
[Install](INSTALL.md) · [Changelog](CHANGELOG.md) · [Privacy policy](PRIVACY.md) · [Security](SECURITY.md) · [Chrome Web Store listing](STORE_LISTING.md)

A script for Google Chrome that works through your Google Account's own settings pages for you, while you are signed in, to:

- turn off **personalized ads**, so that ads on Search, YouTube and Discover, and Google's ads on partner sites and apps, stop being based on your activity and profile;
- **limit what Google uses for ads**: partner-site ads, "Help advertisers select ads for you", your activity, YouTube History and places, the categories Google inferred about you, the sensitive categories (alcohol, dating, gambling, pregnancy and parenting, weight loss), your name and photo in ads, and your phone number;
- while personalized ads stay on, set every **topic and brand** in My Ad Center to "fewer ads";
- turn off **Gemini history**, and, if you tick them, **Gmail's smart features** and **face groups in Google Photos**;
- **list the apps** connected to your account, so you can remove the ones you no longer use;
- tighten your **activity history and account privacy** to a level you choose: **Default**, **Moderate** (auto-delete after 3 months, YouTube subscriptions private, About me details visible to you only) or **Max** (histories turned off, personalized Search off).

You pick what to run from a menu, press **Start**, and get a report at the end.

<img src="store/screenshot-1-menu.png" alt="The google-ad-disable menu" width="640">

The script only clicks controls on Google's own settings pages, the same ones you would click by hand: the four Google Account settings sites (`myadcenter`, `adssettings`, `myactivity` and `myaccount` on `google.com`), and on four other services only their settings pages: Gmail (`mail.google.com/mail/u/…`, where the settings are part of the inbox page), Google Photos settings (`photos.google.com/settings`), YouTube's privacy settings (`www.youtube.com/account_privacy`) and Search personalization (`www.google.com/search-personalization`). For the removal tasks it also runs on Google Pay's payment methods pages (`pay.google.com/gp/w/home/paymentmethods`). It **never deletes your history**: where Google offers "Turn off" and "Turn off and delete activity", it only ever takes "Turn off". It removes things only in the tasks marked as removals below, and only when you tick them. It has no server and sends nothing anywhere: see the [privacy policy](PRIVACY.md).

It is the sister project of [fb-ad-disable](https://github.com/privaterra/fb-ad-disable), which does the same for Facebook, and shares its engine. See [How Google differs from Facebook](#how-google-differs-from-facebook).

> **Status: 0.3.1.** Everything below is tested against mock pages built from Google's help pages (November 2026), and dry runs and live runs on one account corrected the labels that differed. Secure Gmail's settings and the security review have worked on a live account. The fixes in 0.3.1 for face groups and the removal tasks (linked apps, devices) have not been tried live yet; removing payment methods has to be done by hand. Other accounts will show pages this one did not. Start with a **dry run**, and send the log of your first run (see [Reporting a problem](#troubleshooting)): that is how fb-ad-disable got from its first version to one that works on live pages.

## Before you start

- **Google changes its pages often.** The script finds controls by their visible English text. When it cannot complete a step it does not guess: the step is listed in the final report as "Needs manual check", with a link to the page and what to set. Expect several of those in this first version.
- **Set your Google Account's language to English** for the run (Google Account → Personal info → General preferences → Language).
- **Do a dry run first.** Tick *Dry run* in the menu: the script visits every page and reports what it would change, without changing anything.
- Use a desktop Chrome window, leave the tab in the foreground while it works, and do not click in it.
- **Google may ask you to verify it's you** (your password, or a prompt on your phone) before some pages. Do it: the tab comes back to the settings page and the run carries on by itself if that takes less than two minutes, or offers **Resume it** in the menu if it takes longer.
- **Turning things off has side effects**, which is the point, but know them: with personalized ads off, Google deletes the topics, brands and categories it kept for ads; with Web & App Activity, Search history or YouTube History off (level Max), recommendations, Maps history and "pick up where you left off" features stop.

## How to use it

The same script, `google-ad-disable.js`, runs three ways. [INSTALL.md](INSTALL.md) has the steps for each, how to update, and how to remove it with its data.

| Way | In short |
| --- | --- |
| **Chrome extension** (recommended) | Download `google-ad-disable-<version>.zip` from the [latest release](https://github.com/privaterra/google-ad-disable/releases/latest) (or clone this repository), unzip it, and in `chrome://extensions` turn on **Developer mode** and click **Load unpacked**. Then click the toolbar icon: it opens [My Ad Center](https://myadcenter.google.com/) and the menu. Not on the Chrome Web Store yet; [STORE_LISTING.md](STORE_LISTING.md) has everything the submission needs. |
| **Userscript** | Install `google-ad-disable.user.js` from a release in Tampermonkey or Violentmonkey, open [My Ad Center](https://myadcenter.google.com/), then **Open Google Ad Disable** from the manager's menu. |
| **DevTools console** | Paste `google-ad-disable.js` into the console on [My Ad Center](https://myadcenter.google.com/). Nothing to install, but the menu disappears at each page load and has to be started again; best for one task at a time. |

A full run moves between Google's settings sites, and Gmail, Photos, YouTube and Search for their settings; the extension and the userscript carry on through those page loads by themselves.

## The menu

### Ads, AI and connected apps

| Task | Default | What it does |
| --- | --- | --- |
| **Turn off personalized ads** | on | My Ad Center → Personalized ads → **Off**, then confirm. You still see ads, as many as before; they are no longer based on your activity and profile. |
| **Limit what Google uses for ads** | on | The ad data settings in the table below. Several only show while personalized ads are on; with them off, those steps say "Nothing to do". |
| **Topics and brands: fewer ads** (experimental) | off | Only while personalized ads stay on: "fewer ads" for every topic and brand My Ad Center lists. A count, a second progress bar, one log line and one table row per entry, remembered so later runs only handle new ones. |
| **Turn off Gemini history** | on | Gemini Apps → History → **Turn off** (never "Turn off and delete"). Lists the AI settings to change by hand. |
| **Turn off Gmail smart features** | off | Gmail → Settings → General: both Google Workspace smart features off (Save), then "Turn on smart features in Gmail, Chat, and Meet" unticked → **Turn off and reload**. Google stops using your email, chats and calls to personalize Gmail and its other products, and Personal Intelligence in Gemini and Search goes off with them. Also gone: inbox tabs (Promotions, Social…), Smart Compose, smart replies, package tracking, trip and bill cards. For the first account signed in in the browser (`/mail/u/0`). |
| **Turn off face groups in Google Photos** | off | Photos → Settings → Group similar faces → Show more → **Face Groups** off → **Turn off**. Google then **deletes** your face groups, its face models and the names you gave them (your photos stay). The only task that makes Google delete something you made, so it only runs when you tick it; at level Max it is otherwise listed for you to decide. |
| **List apps with access to your account** | on | Reads the third-party apps and services connected to your account and lists them in the report and its CSV. Changes nothing. |
| **Secure Gmail's settings** | off; ticked when you choose Max | Gmail → Settings: removes the people you granted access to your account (delegates), every "Send mail as" address but yours and every forwarding address; disables forwarding and POP download; turns Chat off and hides Meet; turns the vacation responder off; sets Gmail's language to English (US). Lists the add-ons to uninstall by hand. IMAP cannot be turned off since January 2025. |
| **Review security & sign-in** | on | Reads Security & sign-in (2-Step Verification, passkeys, recovery phone and email) and Security Checkup. Changes nothing; what to improve goes into the report's recommendations. |
| **Remove all linked apps** *(removal)* | off | Linked apps: for each app, "Remove access", "Delete link" or "Stop using Sign in with Google", then Confirm. You sign in to those apps again; their data on the apps' side is not deleted. |
| **Sign out of all other devices** *(removal)* | off | Your devices: signs out every device and session but this one. If the page does not say which one is this device, nothing is signed out. |
| **Remove all payment methods** *(removal)* | off | Google Pay → Payment methods: "Remove" for each card. A card that pays for a subscription stays and is reported. |

### Activity and account privacy level

| Setting | Default | Moderate | Max |
| --- | --- | --- | --- |
| Web & App Activity | unchanged | auto-delete after 3 months | auto-delete after 3 months, then **off** |
| Search history (new in 2026; on accounts that have it) | unchanged | auto-delete after 3 months | auto-delete after 3 months, then **off** |
| YouTube History | unchanged | auto-delete after 3 months | auto-delete after 3 months, then the videos you watch and your YouTube searches **off**, then the history **off** |
| Timeline (Location History) | unchanged | unchanged | **off** |
| Contact info saved from interactions | unchanged | off | off |
| People can find you by your phone number | unchanged | off | off |
| YouTube: keep all my subscriptions private | unchanged | on | on |
| YouTube: keep all my saved playlists private (where YouTube still shows it) | unchanged | on | on |
| About me: who can see your birthday, and your gender | unchanged | Only you | Only you |
| Personalized Recommendations in Search services | unchanged | unchanged | **off** |
| Location sharing with other people | unchanged | unchanged | **stopped** |
| Secure Gmail's settings (the task above) | not ticked | not ticked | **ticked** (you can untick it) |
| Listed for you to do by hand | none | Chrome third-party cookies, About me's other details (work, education, places, contact info) | the Moderate ones, and profile discovery, My Activity verification, Results about you, Google Photos face groups (unless its task is ticked) |

Rules the script keeps:

- **Never deletes your history.** "Turn off" pauses a history and keeps what is saved. A click on anything labelled delete, remove, clear or erase is refused by the script itself, whatever page it is on.
- **Removes only what you ticked.** The removal tasks (linked apps, devices, payment methods), "Secure Gmail's settings" and face groups are the only steps that remove anything. Each clicks only a button whose whole name is the removal it makes ("Remove access", "Sign out", "Remove", Gmail's "delete"), then the confirmation, and never one that deletes activity, history or data. Run a dry run first: it lists everything that would go.
- **Never loosens.** An auto-delete period that is already 3 months stays; a history that is already off stays off; nothing that shares more is ever turned on (the only switches it turns on are YouTube's "keep private" ones), and "Anyone" is never chosen.
- **Never guesses.** A switch whose meaning it cannot read, or a page that does not show whether a setting is on, is left alone and reported.

### Options

Dry run, remember and skip processed topics and brands, keep the full log, and speed. The **Saved data** section exports your settings, the database of topics and brands and the run history to a file, and imports one.

## What each task does

| Step | Page | What happens |
| --- | --- | --- |
| Personalized ads | `myadcenter.google.com/home` | **On** → **Turn off** → confirm **Turn off** → Got it. |
| Personalized ads on partner sites | `adssettings.google.com/partnerads` | Switch off, then confirm. Applies to this browser only (it works with third-party cookies). |
| Help advertisers select ads for you | same page | Switch off → **Confirm** → **Got it**. |
| Activity used to personalize ads | `myadcenter.google.com/controls` | Switch off "Activity on sites and apps", "Use YouTube History to personalize ads" and "Use areas to personalize ads", each with its confirmation. |
| Categories used to show you ads | same page | Opens each category (relationship status, education, industry, household income…) and switches it off. Google deletes what it inferred for that category. |
| Sensitive ad categories | `myadcenter.google.com/customize` → Sensitive | Switches on "limit" for alcohol, dating, gambling, pregnancy and parenting, and weight loss. A switch whose label does not say what it does is left alone. |
| Your name and photo in ads | `myaccount.google.com/shared-endorsements` | Unticks "Based upon my activity, Google may show my profile name, profile photo, and activity in shared endorsements in ads", then Save. |
| Phone number used for ads | `myaccount.google.com/phone` → your number | Switches off "Better ads & Google services". |
| Topics and brands | `myadcenter.google.com/customize` → Topics, Brands | "Fewer ads" (−) on each; "More ads" (+) is never touched. |
| Gemini Apps: History | `myactivity.google.com/product/gemini` | **On** → **Turn off**. |
| Apps with access to your account | `myaccount.google.com/connections` | Lists them. Never clicks "Remove access" (that is the "Remove all linked apps" task). |
| Linked apps (removal) | `myaccount.google.com/linkedapps` | Each app's page → "Delete all" (or "Remove access" / "Delete link" / "Stop using Sign in with Google", opening "See details" first where needed) → Confirm, back to the list. Carries on across the page loads. |
| Other devices (removal) | `myaccount.google.com/device-activity` | Finds this device: marked in the list, or else by opening each session's page (reading only) until one says so. Then each other session → Sign out → confirm. Nothing is signed out if none says it is this device. |
| Payment methods (removal) | `pay.google.com/gp/w/home/paymentmethods` | "Remove" next to each card → confirm. On many accounts Google Pay draws the list in a frame from payments.google.com, which the script cannot work in (and that address shows only an error when opened by itself): the step then says so, removes nothing, and you remove them by hand. |
| Gmail security | `mail.google.com/mail/u/0/#settings/accounts`, `/fwdandpop`, `/chat`, `/general` | Removals ("delete", "Remove …" → OK) apply at once; every other change is saved with **Save Changes**, and the step carries on if Gmail reloads. |
| Security review | `myaccount.google.com/security`, `/security-checkup` | Reads only. |
| Location sharing (Max) | `myaccount.google.com/locationsharing` | "Stop" next to each person. |
| Auto-delete (Moderate, Max) | each history's page on `myactivity.google.com` | **Auto-delete** → "Auto-delete activity older than" **3 months** → Next → Confirm. |
| History off (Max) | same pages | **On** → **Turn off** (or **Pause**) → confirm. Never "Turn off and delete activity". |
| Gmail smart features | `mail.google.com/mail/u/0/#settings/general` | Manage Workspace smart feature settings → both switches off → Save; then untick "Turn on smart features in Gmail, Chat, and Meet" → **Turn off and reload**. The step carries on after Gmail reloads. |
| Face groups | `photos.google.com/settings` | Group similar faces → Show more → Face Groups off → **Turn off**. |
| YouTube History subsettings (Max) | `myactivity.google.com/product/youtube/controls` | Unticks "Include the YouTube videos you watch" and "Include your searches on YouTube", then confirms. |
| YouTube privacy (Moderate, Max) | `www.youtube.com/account_privacy` | Switches on "Keep all my subscriptions private" and, where shown, "Keep all my saved playlists private". Saved as switched. |
| About me (Moderate, Max) | `myaccount.google.com/birthday`, `/gender` | "Choose who can see your …" → **Only you**, then Save if the page has one. |
| Search personalization (Max) | `www.google.com/search-personalization` (or `myactivity.google.com/search-personalization` on accounts not moved yet) | Switches off "Personalized Recommendations in Search services". Nothing is deleted. |

## How Google differs from Facebook

The two projects share the engine (menu, run that survives page loads, dry run, report, log, remembered entries, backup file, the three ways to run). What they set is different, because the two companies handle ads and privacy differently:

| | Facebook (fb-ad-disable) | Google (google-ad-disable) |
| --- | --- | --- |
| Main ad control | No master switch: one setting per data source, plus opt-outs advertiser by advertiser | One master switch, **Personalized ads**, for Search, YouTube, Discover and partner sites |
| Advertiser lists | "Audience-based advertising": advertisers that uploaded your contact details, each switched to "Don't allow" | No such list: Google does not show which advertisers uploaded your details (Customer Match). The controls are the master switch and the data sources |
| Topics | Ad topics "See less", one by one | Topics and brands "fewer ads", one by one, only while personalized ads are on |
| Sensitive topics | "Special topics": six switches | "Sensitive" categories: five switches to limit |
| What it learned about you | "Categories used to reach you" | "Categories used to show you ads", one page each |
| Data from other companies | "Activity from other businesses" (formerly off-Meta activity) | "Personalized ads on partner sites" and "Help advertisers select ads for you", on Ad settings |
| Privacy level sets | Who sees your posts, friends list, tags, who can find you | How long your activity history is kept (auto-delete), or whether it is kept at all |
| History | Off-Meta activity could be cleared | Never deleted by the script: only paused, or set to auto-delete |
| AI | Comment summaries and AI switches on settings pages | Gemini Apps history; Gmail and Workspace smart features (optional) |
| Sites | `facebook.com`, `accountscenter.facebook.com` | `myadcenter`, `adssettings`, `myactivity` and `myaccount` on `google.com`, plus the settings pages of Gmail, Photos, YouTube and Search |
| Rate limiting | Real: hundreds of advertiser pages in a row | Few pages per run; only the topics-and-brands task is long |

## What this cannot do

- **It does not reduce the number of ads.** It changes what they are based on.
- **Chrome's own settings** (`chrome://settings`), such as blocking third-party cookies, cannot be opened or changed by a web page or by this script. The report lists them for you. Chrome's Privacy Sandbox ad features (Ad topics, Site-suggested ads, Ad measurement) have been deprecated and removed from Chrome, so there is nothing left to switch off there.
- **Other Google services** are only touched on their settings pages: Gmail (its settings are part of the inbox page, so the extension is loaded on Gmail, where it stays idle and never reads your mail), Photos settings, YouTube's privacy page, Search personalization and Google Pay's payment methods. Chrome shows these sites in the extension's permissions. YouTube, Search and the rest of Google are not touched otherwise.
- **About me** has its own visibility page only for birthday and gender; work, education, places lived and contact info are listed for you to set by hand.
- **Partner-site ads are per browser.** That setting has to be changed in every browser you use.
- **Google Workspace (work or school) accounts** and accounts of people under 18 do not have some of these settings; those steps say "Nothing to do".
- **Data brokers and advertisers** that already hold your data are not affected. Use your regional privacy rights (GDPR, CCPA…) with them directly.

## How well tested is it

- The engine and every step are covered by automated tests that drive the real script in Chromium against mock Google pages: `npm test`. They include: a full Max run across the four sites; Secure Gmail's settings across Gmail's reloads, and a second run that finds it done; the removal tasks in a dry run and for real, never this device, never "Delete all your data", and nothing signed out when the page does not show which device is this one; the security review and the report's summary and recommendations; Gmail, Photos, YouTube, Search and About me, with Gmail's reload in the middle of the step and a dry run of them; a dry run that changes nothing; personalized ads already off; topics and brands with a second run that skips all of them; a menu that only offers "Turn off and delete activity" (the step is left for you, nothing is clicked); a setting missing from the account; console mode across sites; the Chrome extension; hostile backup files; and CSV formula injection.
- The mock pages are built from Google's help pages and recent reporting, as of November 2026: Gmail's smart features and "Turn off and reload", Photos' Face Groups behind "Show more", YouTube's toggle buttons, "Personalized Recommendations in Search services", "Choose who can see your birthday"; My Ad Center's three sections, the partner ad settings, the Search history settings that left Web & App Activity in mid-2026, Gemini's "History" (formerly "Gemini Apps Activity"), and the "Turn off" / "Turn off and delete" choice of every history setting. Nothing in them was seen on a signed-in page.
- **One live dry run so far** (November 2026, on an account with personalized ads already off) corrected the labels and page structures of My Activity's 2026 product pages, Photos settings, About me, Search personalization and connected apps. The mock pages now follow what it showed.
- **No live run that changes settings yet.** The first live runs will show which labels and page structures differ, as they did for fb-ad-disable. Send the log.

## Troubleshooting

- **Reporting a problem.** Use **Copy report** and paste it into an [issue](https://github.com/privaterra/google-ad-disable/issues); for more detail, **Save log** and attach the file. Both contain "what the page showed" for each failed step, with email addresses and long numbers removed. Read it before you post it: it can contain the names on your settings pages.
- **Many steps say "Needs manual check".** Check that your Google Account is in English, try *Slow* speed, and run again. Finished steps are quick the second time because they report "Already set".
- **"Verify it's you".** Complete it; the run carries on. If it does not, open the menu and click **Resume it**.
- **A label changed.** Labels live in the tables at the top of `google-ad-disable.js`: `L` (shared buttons), `ADS_OFF`, `AD_LIMITS`, `AD_ACTIVITY`, `AI`, `GMAIL`, `FACES`, `ABOUT` and `PRIVACY`. Each `row` entry is a list of lower-case text fragments; add the new wording next to the old one.
- **Another language.** Add a key next to `en` in `L`, and add the translated row text to the `row` lists.

## Security

- No network requests of its own, no remote code, no `eval`; the panel is built without `innerHTML`, so page text is only ever shown as text.
- Runs only on the four Google settings sites and on the settings pages of Gmail, Photos, YouTube, Search and Google Pay (checked by the script itself, not only by the manifest); links in the report are only ever `https` on `google.com` or `youtube.com`.
- In Gmail, the text recorded when a step fails is only ever taken from the settings, never from the inbox.
- A saved run and an imported backup file are checked before use: only known tasks, levels and fields are kept.
- CSV cells are quoted, and a cell that starts with a formula sign gets an apostrophe in front.
- Dependencies are locked and checked by `npm audit`; Dependabot and CodeQL run on the repository. See [SECURITY.md](SECURITY.md).

## Releases

Each [release](https://github.com/privaterra/google-ad-disable/releases) has `google-ad-disable-<version>.zip` (the extension, also what is uploaded to the Chrome Web Store), `google-ad-disable.user.js` (the userscript, also for the console) and `SHA256SUMS.txt`. To check a download, put it next to `SHA256SUMS.txt` and run:

```bash
sha256sum -c SHA256SUMS.txt
```

### Branches

| Branch | Holds |
| --- | --- |
| `main` | The released code, and the only branch releases are published from. |
| `dev` | The next version, while it is being put together. |

### Publishing a release

1. On `dev`, set the new version in `package.json`, `package-lock.json`, `manifest.json` and the two places in `google-ad-disable.js`.
2. In `CHANGELOG.md`, date the section for that version.
3. Optional: write an announcement in `announcements/<version>.md`. Release puts it at the top of the release notes, above the changelog section. Its first line, a `# Title`, is left out, because the release page already has a title.
4. Open a pull request from `dev` into `main` and merge it once CI passes.
5. Run **Release** from the Actions tab, on `main`.

## Development

```bash
npm install
```

```bash
npm test
```

```bash
npm run build
```

```bash
npm run store-assets
```

`npm run build` writes the release files to `dist/`. `npm run store-assets` draws the icons and the Chrome Web Store images from the current script against the mock pages.

| File | Purpose |
| --- | --- |
| `google-ad-disable.js` | The script: userscript header, settings tables, steps, engine, panel. |
| `manifest.json`, `background.js` | Chrome extension wrapper (the toolbar icon opens the menu). |
| `icons/`, `store/` | Extension icons; Chrome Web Store images. |
| `test/mock/` | Mock Google settings pages. |
| `test/run.test.js` | End-to-end tests (Playwright). |
| `scripts/release.js`, `scripts/store-assets.js` | Release build; icons and store images. |
| `announcements/` | Optional release announcements, one per version, put at the top of its release notes. |
| `INSTALL.md`, `PRIVACY.md`, `STORE_LISTING.md` | Installing; privacy policy; Chrome Web Store submission. |
| `CHANGELOG.md`, `SECURITY.md` | What changed; how the project is kept secure. |
| `.github/` | CI (tests, `npm audit`), CodeQL, Dependabot, Release. |

## Disclaimer

This is an unofficial tool, not affiliated with or endorsed by Google. Google, Gemini, YouTube and Chrome are trademarks of Google LLC. The script automates your own account's settings pages; use it at your own discretion and check the result.

## License

[MIT](LICENSE) © 2026 Privaterra
