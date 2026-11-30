# Installing google-ad-disable

There are three ways to run the same script, `google-ad-disable.js`. The Chrome extension is the most convenient: a full run moves between Google's four settings sites (`myadcenter`, `adssettings`, `myactivity` and `myaccount` on `google.com`), and the settings pages of Gmail, Photos, YouTube and Search when those steps are chosen, and only the extension and the userscript carry on through those page loads without your help.

| | Chrome extension | Userscript | DevTools console |
| --- | --- | --- | --- |
| Install | Load the release zip (or from the Chrome Web Store, once published) | Tampermonkey or Violentmonkey | Nothing to install |
| Opens with | The toolbar icon | The userscript manager's menu | Pasting the script |
| Survives page loads | Yes | Yes | No: run it again after each one |
| Updates | Load the newer zip | Install the newer file | Paste the newer file |
| Best for | Everything | Everything | One task at a time |

Before your first run, read [Before you start](README.md#before-you-start): set your Google Account to English, and tick **Dry run** the first time.

## Option 1: Chrome extension (recommended)

### From the Chrome Web Store

The extension is not published on the Chrome Web Store yet. When it is, its page will be linked here and in the README: click **Add to Chrome**, then continue from step 5 below. [STORE_LISTING.md](STORE_LISTING.md) has what the listing needs.

### From a release, or from this repository (load unpacked)

1. From the [latest release](https://github.com/privaterra/google-ad-disable/releases/latest), download `google-ad-disable-<version>.zip`, and if you like [check it](#checking-a-download). Until the first release is published, clone this repository or download it as a zip from the green **Code** button instead.
2. Unzip it into a folder you will keep. Chrome loads the extension from that folder each time it starts, so do not delete it.
3. In Chrome, open `chrome://extensions` and turn on **Developer mode** (top right).
4. Click **Load unpacked** and select the folder that contains `manifest.json`.
5. Pin the extension (puzzle-piece icon → pin), so its shield icon stays in the toolbar.
6. Make sure you are signed in to your Google Account in Chrome.
7. Click the **Google Ad Disable** icon. On any other site it opens [My Ad Center](https://myadcenter.google.com/) and then the menu; on one of Google's settings sites it opens the menu straight away, at the top right of the page.
8. Choose your tasks and level, tick **Dry run** the first time, and press **Start**.
9. Leave the tab in the foreground and do not click in it until the report appears. If Google asks you to verify it's you, do it; the run carries on.

Chrome may show a banner about extensions in developer mode when it starts. That is normal for an extension loaded this way.

### Permissions it asks for

| Permission | Why |
| --- | --- |
| Read and change your data on `myadcenter.google.com`, `adssettings.google.com`, `myactivity.google.com` and `myaccount.google.com` | To work through Google's ad and account settings pages. |
| Read and change your data on `mail.google.com`, `photos.google.com`, `www.youtube.com`, `www.google.com`, `pay.google.com` and `payments.google.com` | Only their settings pages: Gmail (`/mail/u/…`, whose settings are part of the inbox page: the script stays idle there and never reads your mail), `photos.google.com/settings`, `www.youtube.com/account_privacy`, `www.google.com/search-personalization` `pay.google.com/gp/w/home/paymentmethods` and `payments.google.com/payments/u/…/payment_methods`. Not Search results, YouTube videos or any other page. |
| Storage | To keep the run in progress, the topics and brands handled, the run history and your options, in your browser only. |
| Active tab and scripting | To load the script into one of those settings tabs that was already open when the extension was installed. |

Nothing is sent anywhere: see the [privacy policy](PRIVACY.md).

## Option 2: Userscript (Tampermonkey or Violentmonkey)

1. Install [Tampermonkey](https://www.tampermonkey.net/) or [Violentmonkey](https://violentmonkey.github.io/) in Chrome.
2. Open `google-ad-disable.user.js` from the [latest release](https://github.com/privaterra/google-ad-disable/releases/latest) and confirm when the manager offers to install it. (Or: manager icon → **Create a new script**, delete the template, paste the whole content of `google-ad-disable.js`, and save.)
3. Open [My Ad Center](https://myadcenter.google.com/), signed in.
4. Manager icon → **Open Google Ad Disable**.
5. Choose your options and press **Start**.

The userscript does not update by itself. Install the newer file from a later release when you want it.

## Option 3: Paste into the DevTools console (nothing to install)

1. Open [My Ad Center](https://myadcenter.google.com/), signed in.
2. Press `F12` (or `Ctrl+Shift+J`; on a Mac `Cmd+Option+J`) and select the **Console** tab.
3. Chrome blocks pasting into the console the first time: type `allow pasting` and press Enter. Read `google-ad-disable.js` before you paste it: never paste code you have not read into a page where you are signed in.
4. Paste the whole content of `google-ad-disable.js` and press Enter. The menu appears.
5. Choose your options and press **Start**.
6. **When the page changes, the menu disappears**, because a pasted script does not survive a page load. Paste the script again (or press `↑` then Enter in the console); when the run has just moved to another of Google's settings sites, the menu asks first: click **Resume it**. Repeat until the report appears.

To avoid pasting each time, save the script once under **Sources → Snippets → New snippet** and run it with `Ctrl+Enter`.

## Updating

| Installed as | To update |
| --- | --- |
| Extension from a release | Unzip the newer zip over the same folder (or into a new one and load that instead), then click the reload arrow on the extension's card in `chrome://extensions`. |
| Extension from the Chrome Web Store | Chrome updates it by itself. |
| Userscript | Install `google-ad-disable.user.js` from the newer release. |
| Console | Paste the newer `google-ad-disable.js`. |

Your remembered topics and brands, history and options are kept across updates, because they are stored in the browser, not in the folder. To move them to another browser, use **Export to file** in the menu, then **Import from file** in the other browser.

## Uninstalling and removing your data

- **Extension:** `chrome://extensions` → **Remove**. This also deletes everything it stored. To keep a copy first, click **Export to file** in the menu.
- **Userscript:** delete the script in Tampermonkey or Violentmonkey. Its stored values go with it.
- **Console:** the data is in the storage of the Google site you pasted it on. Click **Forget them** in the menu to clear the database, or clear site data for that site in Chrome's settings.

The settings the script changed stay changed. To undo one, change it back on Google's page; the report links each one.

## Checking a download

Each release has `SHA256SUMS.txt`. Put it in the same folder as the files you downloaded and run:

```bash
sha256sum -c SHA256SUMS.txt
```

On a Mac, use `shasum -a 256 -c SHA256SUMS.txt`. Each file should say `OK`. The files are built from the tagged commit by the Release workflow, after the tests pass.
