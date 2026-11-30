# Privacy policy

**Google Ad Disable & Privacy Hardener** (google-ad-disable), the Chrome extension and userscript in this repository.
Last updated: 30 November 2026.

## In short

- The extension works only on Google's own account settings sites, in your browser, while you are signed in, and clicks the same controls you would click by hand.
- It has **no server**. It does not send anything to the developer or to anyone else. It contains no analytics, no tracking, no ads and no code loaded from the internet.
- What it reads and writes is kept **in your browser only**, and you can delete it at any time.
- It **never deletes** anything from your Google Account. Where Google offers "Turn off and delete activity", it only ever chooses "Turn off".

## What the extension reads

While a run is in progress, the extension reads the text of the Google settings pages it opens, in order to find the controls to click and to report what it did. That includes:

- the names of settings and their current state (for example "On", "Off", "Deleting activity older than 18 months");
- the names of the ad topics and brands My Ad Center lists for you, if you run that task;
- the names of the ad categories Google lists for you, which can include what Google inferred about you (for example relationship status or household income), while it switches them off;
- the names of the third-party apps and services connected to your account, if you run that task;
- on the phone number page, the phone number shown there, to open its options;
- on Gmail, only the settings tabs (General, Accounts, Forwarding and POP/IMAP, Chat and Meet): never your inbox, messages or contacts. The addresses of delegates, "Send mail as" and forwarding are read to remove them, and appear in the report masked (a***@example.com); on Google Photos, only its settings page, never your photos;
- if you tick the removal tasks: the names of your linked apps, the names of the devices you are signed in on, and the payment methods' names as Google shows them (for example "Visa •••• 4242"), to remove them and list them in the report;
- if you tick "Review security & sign-in": whether 2-Step Verification, passkeys, a recovery phone and a recovery email are set, and what Security Checkup recommends, for the report's recommendations;
- when a step fails, a short extract of the text on screen at that moment, with email addresses and long numbers removed, so that you can see why.

It does not read your search, YouTube, location or Gemini history, your email, your contacts, your photos or your password. It runs on `myadcenter.google.com`, `adssettings.google.com`, `myactivity.google.com` and `myaccount.google.com`, and on these settings pages only: Gmail (`mail.google.com/mail/u/…`, whose settings are part of the inbox page; it stays idle there unless a run needs the settings), `photos.google.com/settings`, `www.youtube.com/account_privacy`, `www.google.com/search-personalization`, `pay.google.com/gp/w/home/paymentmethods` and `payments.google.com/payments/u/…/payment_methods`.

## What the extension stores, and where

Everything is stored in your browser's storage for the extension (`chrome.storage.local`), or in your userscript manager's storage if you use the userscript:

| What | Why | Kept until |
| --- | --- | --- |
| The run in progress: chosen options, the current step, the log, the results so far | So a run can continue after Google loads another page | The next run replaces it |
| The database of topics and brands set to "fewer ads" (name, result, time) | So later runs can skip them (option "Remember processed topics and brands") | You click **Forget them** in the menu, or remove the extension |
| Run history: when each task last ran and how it ended | Shown in the menu as "Last run …" | You remove the extension |
| Your chosen options | So the menu opens with them next time | You remove the extension |

The names of ad categories and connected apps appear in the log and the report of a run, not in the database.

If you paste the script into the DevTools console instead of installing it, this data is stored in the browser storage of the Google site you pasted it on (`localStorage` and `sessionStorage`), because a pasted script has no storage of its own.

Removing the extension from `chrome://extensions` deletes everything it stored.

## Files you choose to save

The menu and the report have buttons to **save the log**, **export a CSV** of the topics, brands and apps handled, **copy** the report or log to your clipboard, and **export** a backup file of your settings, database and history. Nothing is saved or copied unless you click one of these buttons. The files go where you save them; the extension does not send them anywhere. A backup file you import is checked, and only the fields the extension knows are kept.

## What is sent, and to whom

- **To the developer: nothing.** There is no server and no telemetry.
- **To Google:** only what any visit to its settings pages sends. The extension opens Google's settings pages in your tab and clicks their controls; Google receives those page loads and setting changes exactly as if you had made them yourself.
- **To third parties: nothing.** The data is not sold, shared, transferred or used for advertising, profiling or credit decisions.

## Permissions

| Permission | Used for |
| --- | --- |
| Access to `myadcenter.google.com`, `adssettings.google.com`, `myactivity.google.com` and `myaccount.google.com` | Running the script on Google's ad and account settings pages. |
| Access to `mail.google.com/mail/u/*`, `photos.google.com/settings`, `www.youtube.com/account_privacy`, `www.google.com/search-personalization`, `pay.google.com/gp/w/home/paymentmethods` and `payments.google.com/payments/u/*/payment_methods` | Gmail's smart features and security settings, Photos' face groups, YouTube's privacy switches, Search personalization and payment methods, which are only on those services' own settings pages. |
| `storage` | Keeping the run in progress, the database, the run history and your options, as described above. |
| `activeTab` and `scripting` | When you click the toolbar icon on one of those settings tabs that was open before the extension was installed, loading the script into that tab so its menu can open. |

## Limited Use

The use of information received by this extension complies with the [Chrome Web Store User Data Policy](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq), including the Limited Use requirements. Data is used only to provide the extension's single purpose, changing your own Google Account ad and privacy settings for you, and the features shown in its menu and report. It is never transferred to anyone, never used for advertising, and never read by a person other than you.

## Children

The extension is meant for people who manage their own Google Account. It collects nothing from anyone. Google does not offer some of these settings on accounts of people under 18.

## Changes to this policy

Changes are published in this file, in the repository, and listed in the [changelog](CHANGELOG.md). The date at the top says when it last changed.

## Contact

Questions or concerns: open an issue at <https://github.com/privaterra/google-ad-disable/issues>. Security reports: see [SECURITY.md](SECURITY.md).

This extension is not affiliated with or endorsed by Google LLC.
