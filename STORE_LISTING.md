# Chrome Web Store listing

Everything the [Chrome Web Store Developer Dashboard](https://chrome.google.com/webstore/devconsole) asks for, ready to copy, tab by tab. It matches version 0.3.1.

Keep this file, [PRIVACY.md](PRIVACY.md) and the dashboard in step: Google treats a difference between the privacy policy, the dashboard's disclosures and what the extension does as a policy violation.

## Before you submit

- [ ] A Chrome Web Store developer account (one-time registration fee, 2-step verification on the Google account, a verified contact email, and the trader / non-trader declaration in the account settings).
- [ ] This version merged into `main`, so that the privacy policy URL below opens the published policy.
- [ ] The item name changed so it does not start with "Google" (see **Trademark risk** below).
- [ ] At least one run on a live account that changes settings, with its log checked: 0.3.1's removal tasks have not yet removed anything on a live account, and a reviewer will try it on a real account.
- [ ] The package built: `npm run build` writes `dist/google-ad-disable-<version>.zip`. Or download that zip from the [release](https://github.com/privaterra/google-ad-disable/releases/latest).
- [ ] The images in `store/` up to date: `npm run store-assets` draws them again from the current script.

Then: Dashboard → **Add new item** → upload the zip → fill in the tabs below → **Submit for review**.

## Package

`dist/google-ad-disable-0.3.1.zip`, built by `npm run build`. It holds only what the extension uses:

| File | Purpose |
| --- | --- |
| `manifest.json` | Manifest V3. Name, version, permissions, content script matches, icons. |
| `background.js` | Service worker: the toolbar icon opens the menu. |
| `google-ad-disable.js` | The script (the content script). |
| `icons/icon-16.png`, `icon-32.png`, `icon-48.png`, `icon-128.png` | Extension and toolbar icons. |
| `LICENSE`, `README.md`, `PRIVACY.md` | Licence, documentation, privacy policy. |

No minified, obfuscated or remotely loaded code: the reviewer sees the same `google-ad-disable.js` as this repository.

## Store listing tab

### Product details

**Item name** (from `manifest.json`, at most 75 characters):

```text
Google Ad Disable & Privacy Hardener
```

> **Trademark risk: change the name before you submit.** "Google" is Google's trademark, and the Chrome Web Store's policies and Google's brand guidelines do not allow a product name that suggests it comes from, or is endorsed by, Google. Using a Google name descriptively, after "for", is the accepted pattern. Before the first submission, change `name` in `manifest.json` to, for example, `Ad & Privacy Hardener for Google Account` (39 characters), rebuild, and upload that zip. The repository and the script can keep their names. The description already says the extension is not affiliated with Google.

**Summary** (from `manifest.json` `description`, at most 132 characters):

```text
Turn off personalized ads, limit what Google uses for ads, and tighten your Google Account activity settings from one menu.
```

**Description** (at most 16,000 characters; plain text):

```text
This extension works through your Google Account's own settings pages for you, in your own browser, while you are signed in. Choose what to tighten, press Start, and get a report of every step. It clicks the same controls you would click by hand, never deletes anything, and sends nothing anywhere.

WHAT IT DOES
• Personalized ads: turned off in My Ad Center, so ads on Search, YouTube and Discover, and Google's ads on partner sites and apps, are no longer based on your activity and profile. You still see ads; they are just not personalized.
• What Google uses for ads, limited: personalized ads on partner sites off in this browser; "Help advertisers select ads for you" off; your activity on sites and apps, your YouTube History and the areas where you've used Google no longer used for ads; the categories Google inferred about you (relationship status, education, household income…) switched off; the sensitive categories limited (alcohol, dating, gambling, pregnancy and parenting, weight loss); your name and photo kept out of ads; your phone number not used for ads.
• Topics and brands (optional, while personalized ads stay on): "fewer ads" for every topic and brand My Ad Center lists for you, remembered so later runs only handle new ones.
• Gemini: Gemini Apps history turned off, so new chats are not kept in your account.
• Gmail smart features (optional): Gmail's and Google Workspace's smart features turned off, so your email, chats and calls are not used to personalize Gmail and Google's other products.
• Google Photos face groups (optional): Face Groups turned off. Google then deletes your face groups and their labels, which is why this one only runs when you tick it.
• Gmail security (ticked with the Max level): delegates, extra "Send mail as" addresses and forwarding addresses removed; forwarding and POP download disabled; Chat off and Meet hidden; vacation responder off; language set to English (US).
• Security review: reads 2-Step Verification, passkeys, recovery phone and email, and Security Checkup, and turns them into recommendations in the report.
• Removal tasks (each optional, off unless you tick it): remove all linked apps, sign out of all other devices (never this one), remove all payment methods. A dry run lists everything first.
• The report starts with a summary of the run and recommendations to make your account more private and more secure.
• Connected apps: lists the third-party apps and services with access to your account, so you can remove the ones you no longer use. It never removes anything itself.
• Activity history, by level:
  – Moderate: Web & App Activity, Search history and YouTube History deleted automatically after 3 months; contact info saved from interactions off; people cannot find you by your phone number; YouTube subscriptions and saved playlists private; your birthday and gender visible to you only.
  – Max: everything in Moderate, and those histories and Timeline turned off, and personalized recommendations in Search off.
  – Both list the settings no extension can change for you (Chrome's third-party cookies, profile discovery…), with where to find them.

HOW IT WORKS
• Click the toolbar icon. It opens My Ad Center and a menu on the page: tick the tasks, pick a level, press Start.
• Dry run: visits every page and reports what it would change, without changing anything. Recommended for the first run.
• A progress bar, a live table and a log show how far it is.
• The report lists every step as Changed, Already set, Dry run or Needs manual check, with a link to the page and what to set when you have to do it by hand.
• It never deletes your history: where Google offers "Turn off" and "Turn off and delete activity", it only ever takes "Turn off". It removes things only in the tasks you tick for that, and only with the exact button each removal uses.
• It never loosens a setting and never guesses: a control it cannot read is left alone and reported.
• Export the table as CSV, save the log, and export a backup file to move your data to another browser.

YOUR DATA
• No server, no account, no analytics, no ads. Nothing is sent to the developer or to anyone else.
• What it reads and remembers stays in your browser's storage. "Forget them" in the menu clears the database; removing the extension deletes everything.
• It runs only on myadcenter.google.com, adssettings.google.com, myactivity.google.com and myaccount.google.com, and on the settings pages of Gmail, Google Photos, YouTube, Search and Google Pay, and does nothing until you open its menu. In Gmail it only ever reads the settings, never your mail.
• Open source under the MIT licence: https://github.com/privaterra/google-ad-disable

GOOD TO KNOW
• Google changes its pages often. The extension finds controls by their English text, so set your Google Account to English for the run. A step it cannot complete is listed as "Needs manual check".
• Google may ask you to verify it's you before some pages. Do it, and the run carries on.
• Turning off personalized ads deletes the topics, brands and categories Google kept for ads. Turning off a history (level Max) stops the features that use it, such as recommendations and Maps history; nothing already saved is deleted.

Not affiliated with or endorsed by Google LLC. Google, Gemini, YouTube and Chrome are trademarks of Google LLC.
```

**Category:** Make Chrome Yours → **Privacy & Security**

**Language:** English (United States)

### Graphic assets

All images are in [`store/`](store/), drawn by `npm run store-assets` from the real panel running against the test pages. The mock Google pages behind the panel are hidden, so nothing in the images imitates Google's pages. Google's own logo and product icons are not used anywhere.

| Field | File | Size | Required |
| --- | --- | --- | --- |
| Store icon | `store/icon-128.png` (the same as `icons/icon-128.png`) | 128×128 PNG, artwork inside the 96×96 centre, transparent around it | Yes |
| Screenshot 1 | `store/screenshot-1-menu.png`: "Choose what to tighten" | 1280×800 | Yes, at least one |
| Screenshot 2 | `store/screenshot-2-ads.png`: "Ads based on less of you" | 1280×800 | |
| Screenshot 3 | `store/screenshot-3-topics.png`: "Topics and brands: fewer ads" | 1280×800 | |
| Screenshot 4 | `store/screenshot-4-activity.png`: "Activity history: auto-delete or off" | 1280×800 | |
| Screenshot 5 | `store/screenshot-5-levels.png`: "Default, Moderate or Max" | 1280×800 | |
| Small promo tile | `store/promo-small-440x280.png` | 440×280 | No |
| Marquee promo tile | `store/promo-marquee-1400x560.png` | 1400×560 | No |
| YouTube video | none | | No |

Upload the screenshots in the order above: the store shows them in upload order.

### Additional fields

| Field | Value |
| --- | --- |
| Official URL | Leave empty. It only accepts a site verified in Google Search Console. |
| Homepage URL | `https://github.com/privaterra/google-ad-disable` |
| Support URL | `https://github.com/privaterra/google-ad-disable/issues` |
| Mature content | Off |

## Privacy practices tab

### Single purpose

```text
Changes the user's own Google Account ad and privacy settings for them. At the user's request, it works through Google's account settings pages (My Ad Center, Ad settings, My Activity, Google Account) in the user's browser and clicks the same controls the user would click by hand (personalized ads, the data used for ads, topics and brands, activity history and auto-delete, Gemini history), then reports what it changed. It never deletes data.
```

### Permission justifications

The dashboard lists each permission from `manifest.json`. Paste the matching text.

**storage**

```text
Keeps, in chrome.storage.local only: the run in progress, so it continues when the run moves to another of Google's settings pages; the user's chosen options; when each task last ran and how it ended; and, if the user leaves the option on, the names of the topics and brands already set to "fewer ads", so later runs skip them. Nothing is transmitted. The user can clear the database with "Forget them" in the menu, and removing the extension deletes all of it.
```

**activeTab**

```text
Used only when the user clicks the toolbar icon on a Google settings tab that was open before the extension was installed, so the content script is not in it yet. activeTab gives temporary access to that one tab so the extension's own script can be loaded and its menu opened. No other tab is accessed.
```

**scripting**

```text
Used together with activeTab, only in the case above: chrome.scripting.executeScript loads the extension's own packaged file google-ad-disable.js into the current tab. It never runs remote or dynamically built code.
```

**Host permissions** (the content script's matches: `https://myadcenter.google.com/*`, `https://adssettings.google.com/*`, `https://myactivity.google.com/*`, `https://myaccount.google.com/*`, `https://mail.google.com/mail/u/*`, `https://photos.google.com/settings*`, `https://photos.google.com/u/*/settings*`, `https://www.youtube.com/account_privacy*`, `https://www.google.com/search-personalization*`, `https://pay.google.com/gp/w/home/paymentmethods*`, `https://payments.google.com/payments/u/*/payment_methods*`)

```text
The extension's single purpose is to change the user's Google Account ad and privacy settings. Most are on four hosts: myadcenter.google.com (My Ad Center: personalized ads, topics, brands, sensitive categories, ad categories), adssettings.google.com (partner ad settings), myactivity.google.com (Web & App Activity, Search history, YouTube History, Timeline, Gemini history, auto-delete) and myaccount.google.com (shared endorsements, phone number, contact info, birthday and gender visibility, connected apps). Some privacy settings are only on another service's own settings page, and the matches are limited to those pages: Gmail's smart features and security settings (mail.google.com/mail/u/*: Gmail's settings are part of the inbox page, so the script is loaded there but stays idle and never reads mail), Google Photos face groups (photos.google.com/settings), YouTube's subscription and playlist privacy (www.youtube.com/account_privacy), Search personalization (www.google.com/search-personalization) and, for the optional removal of payment methods, Google Pay's payment methods (pay.google.com/gp/w/home/paymentmethods, and payments.google.com/payments/u/*/payment_methods, the page Google Pay shows that list in). The content script stays idle until the user opens its menu. It needs to read the settings pages to find the controls and to click them.
```

### Remote code

Select **No, I am not using remote code.** All code is in the package; the extension loads no script from the network and does not use `eval` or `new Function`.

### Data usage

The dashboard asks which kinds of user data the extension collects. Google counts data that is only processed or stored on the user's device as well, so two boxes apply.

| Data type | Tick | Why |
| --- | --- | --- |
| Personally identifiable information | **Yes** | The phone number page shows your number, which is used to open its options; the ad categories Google inferred about you (for example relationship status) are named in the log kept in the browser. |
| Health information | No | The sensitive ad categories (for example weight loss) are switched to "limited" by name; nothing about you is read from them. |
| Financial and payment information | **Yes** | Only if the user ticks "Remove all payment methods": the payment methods' names as Google shows them (for example "Visa •••• 4242") are read to remove them and listed in the report kept in the browser. |
| Authentication information | No | It never reads passwords, cookies or login data. |
| Personal communications | No | It does not open email, chats or Gemini conversations. On Gmail it only reads the settings tab, and never records text from anywhere else in Gmail. |
| Location | No | It only switches Timeline off; it never reads location history. |
| Web history | No | It never reads your search, YouTube or browsing history; it only switches those histories off or sets their auto-delete period. |
| User activity | No | It does not record your clicks, keystrokes or scrolling; it only makes its own clicks. |
| Website content | **Yes** | It reads the text of Google's settings pages: setting states, the names of topics, brands, ad categories and connected apps. |

Tick all three certifications:

- [x] I do not sell or transfer user data to third parties, outside of the approved use cases.
- [x] I do not use or transfer user data for purposes that are unrelated to my item's single purpose.
- [x] I do not use or transfer user data to determine creditworthiness or for lending purposes.

### Privacy policy URL

```text
https://github.com/privaterra/google-ad-disable/blob/main/PRIVACY.md
```

It opens once this version is merged into `main`. The policy includes the Limited Use statement that the User Data Policy asks for.

## Distribution tab

| Field | Value |
| --- | --- |
| Payments | Free |
| Visibility | **Public**. Or **Unlisted** first, to try the published item from a link before anyone can find it. |
| Regions | All regions |

## Notes for the reviewer

If the dashboard offers a place for test instructions, paste:

```text
The extension needs a signed-in Google Account; any personal account works. To try it without changing anything: click the extension's toolbar icon (it opens https://myadcenter.google.com/home and a menu on the page), tick "Dry run", keep the default tasks, and press Start. The extension visits the settings pages and reports what it would change. Source code, with the same google-ad-disable.js as in the package: https://github.com/privaterra/google-ad-disable
```

## After it is published

- Link the store page from the README and from [INSTALL.md](INSTALL.md).
- For each new version: bump the version (see Publishing a release in the README), `npm run build`, then Dashboard → the item → **Package** → **Upload new package**, and submit for review. Update the screenshots when the panel has changed, and this file when the permissions, the data the extension reads, or the privacy policy change.
- Answer reviews and support questions from the dashboard's support hub, or point them to the GitHub issues.
