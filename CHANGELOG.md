# Changelog

Notable changes to this project. Versions follow [semantic versioning](https://semver.org/).
Each release on GitHub carries the section for its version.

## [Unreleased]

### Added

- **Release announcements**: an optional `announcements/<version>.md` is put at the top of that version's release notes, above its changelog section. CI now builds the release files on every push, so a missing changelog section or an empty announcement is caught before release.

## [0.3.1] - 2026-11-30

Fixes from the first live run of 0.3.0, in which Secure Gmail's settings worked. **These fixes have not been tried on a live account yet: start with a dry run, and read the list of linked apps it would remove before a real run.**

### Fixed, from the dry run of 0.3.1

- **Sign out of all other devices** took a session for this device because its page said "This session was used only briefly, and not recently": it only counts a short label now ("This device", "Your current session", "Current session", "Current device"), never words inside a sentence. When the list does not say which session is this one, it reads **every** session's page, not just up to the first match, and exactly one must say so, or nothing is signed out.
- It names the session it keeps as this device and quotes the label that made it decide ("kept as this device: … (“…”)"), in the dry run and the real run, and logs one line per session read ("session 3: Mac OS · Ontario, Canada · 32 minutes ago"), so you can check them in a dry run before a real one. The name comes from the page's heading (it was blank).
- **Payment methods**: Google Pay draws the list in a frame from payments.google.com, which the script cannot work in, and that address shows only an error when opened by itself. The step now says so, removes nothing, and points you to pay.google.com. No new site permission.
- **Personalized recommendations in Search**: Google's redesigned page ("Search Services Personalization") has no switch while it is off, only an "Off" button and the words "you get non-personalized recommendations". The step now reads those words as already off, and clicks nothing.
- **The log no longer records a page's query string**: on the device pages it held a sign-in token (`rapt=…`). If you shared a log from an earlier dry run, it held one too; it expires, and signing out and back in ends it.

### Fixed, from the first live run of 0.3.0

- **Face groups** now stays off: Photos' confirmation is "Delete all face groups?" with a **"Delete face groups"** button, which the script refused as a deletion. The face-groups task, which you tick knowing it deletes them, may now click exactly that button, through the removal guard.
- **Remove all linked apps** removed nothing: each app's page has **"Delete all"**, then **"Confirm"**. "Delete all" is now one of the removals (its whole label only; "Delete all your data…" is still refused), and a removal kept behind "See details" is opened first. The first app with no removal button found has its page written to the log.
- **Sign out of all other devices**: exactly one session must match, and the first session page opened is written to the log, to learn Google's wording.
- **Payment methods**: the message names the frame Google Pay draws the list in.

## [0.3.0] - 2026-11-30

From the feedback on 0.2.0, the log of its first live run and a dry run of these additions. **The fixes from that dry run have not been tried on a live account yet, and the removal tasks have only had dry runs: start with a dry run, and read what it would remove.**

### Added

- **Secure Gmail's settings** (ticked when you choose Max): removes delegates ("Grant access to your account"), extra "Send mail as" addresses and forwarding addresses; disables forwarding and POP download; turns Chat off and hides Meet; turns the vacation responder off; sets Gmail's language to English (US). Lists Gmail add-ons to uninstall by hand. IMAP cannot be turned off since January 2025.
- **Review security & sign-in** (read only): 2-Step Verification, passkeys, recovery phone and email, and Security Checkup's recommended actions.
- **Removal tasks**, each off unless ticked and marked "Removes things": **remove all linked apps** (myaccount.google.com/linkedapps), **sign out of all other devices** (never this one, and nothing when the page does not say which one it is), **remove all payment methods** (pay.google.com).
- **Max** also turns off YouTube History's two subsettings (the videos you watch, your searches on YouTube) and stops **location sharing** with other people, and lists **Results about you** to set up by hand.
- **The report starts with a summary** of the run and **recommendations** to make the account more private and more secure. Copy report and the saved log include both.

### Fixed, from the dry run of these additions

- **Gmail's forwarding, POP, Chat, Meet and vacation responder** were not found: options are now found by their own label among the tab's radio buttons, in the group that holds the setting's other choice, instead of under a section label. Meet is a pair of radio buttons. With no forwarding address, Gmail shows no forwarding choice: "nothing is forwarded". With POP off, neither "Enable POP" choice is ticked and there is no "Disable POP": "POP is disabled".
- **Sign out of all other devices**: the device list does not mark this device. Each session's own page is now opened, reading only, until one says it is this device; the others are signed out only then, and nothing is signed out when none does. Sessions are told apart by their page's address, since many share a name.
- **Payment methods**: Google Pay shows the list inside a frame no extension page script can reach. The step now says so and sends you to remove them by hand.
- **Location sharing**: "You aren't sharing your real-time location with anyone" is read as already set.
- **Face groups**: the script waits for the confirmation to appear and logs what the page showed if none does. A change that the last run already reported (so did not stay) now needs a manual check instead of counting as changed.

### Fixed, from the first live run

- **YouTube History** was not turned off: the script now follows "Saving your watch history" to the history's controls page and uses its "Turn off" button.
- **YouTube auto-delete** showed "no period" after being set: "Auto-delete (3 months)" is now read.
- **Face groups** was switched off but not confirmed: confirmations drawn as `alertdialog` (Google Photos) are now found.
- **Connected apps** listed the page footer (Privacy, Terms, About).
- Reading a setting's state stops at the setting's own part of the page, so text elsewhere (or in scripts) cannot be taken for it.

## [0.2.0] - 2026-11-30

The first published release. It adds the settings 0.1.0 could only list for you to change by hand, with the fixes from three dry runs on a live account and a security review. **No run that changes settings has been made on a live account yet: start with a dry run.**

### Added

- **Turn off Gmail smart features** (off by default): both Google Workspace smart features, then "Smart features in Gmail, Chat, and Meet" with Gmail's "Turn off and reload". The step carries on after the reload and reports the result.
- **Turn off face groups in Google Photos** (off by default, because Google then deletes your face groups and their labels).
- **YouTube privacy** (Moderate, Max): "Keep all my subscriptions private" and, where YouTube still shows it, "Keep all my saved playlists private".
- **About me** (Moderate, Max): who can see your birthday and your gender set to "Only you". Work, education, places and contact info stay in the list to do by hand.
- **Search personalization** (Max): "Personalized Recommendations in Search services" off, on `www.google.com/search-personalization` or, for accounts not moved yet, on My Activity.
- The script now also runs on those settings pages: `mail.google.com/mail/u/*`, `photos.google.com/settings`, `www.youtube.com/account_privacy` and `www.google.com/search-personalization`. It checks the address itself, and in Gmail never records text from outside the settings.
- YouTube's toggle buttons (`aria-pressed`) are read and switched like any other switch.

### Fixed, from the first live dry run

- **Email addresses in the log**: an address cut short in a button's name (the account button) got past the filter. Addresses are now removed however they end, and the account button is left out of "what the page showed".
- **My Activity's side menu** was taken for a pop-up: it is drawn as a dialog. A dialog holding nothing but links no longer counts as one, so the page itself is read (and shown in the log). A pop-up with no controls also shows the page under it.
- **History state on the 2026 My Activity pages** is read from the line under the title ("Not saving your YouTube history"). Auto-delete on a history that is off ("Not applicable") is "Nothing to do" instead of a change.
- **Photos face groups**: the line "Manage preferences for Face Groups" was taken for the switch. The section's own "Show more" is opened first, and the switch is then found by its exact name.
- **About me**: the visibility choices are buttons whose name carries the state ("Only you, selected"); they are now read and picked.
- **Search personalization**: the switch is called "Personalize Search".
- **Connected apps**: read from the 2026 page ("Review your linked apps"), stopping before the suggested apps of "Discover & link apps".

### Security

- A run carries on by itself only on the site it was going to (or one of the four Google Account settings sites): a Gmail, YouTube, Photos or Search tab opened during a run can no longer take it over.
- No alert on Gmail pages the script does not work on (attachment views, pop-outs) in the extension and the userscript.
- In Gmail, "what the page showed" holds only the controls and their state, never page text such as your signature or vacation reply.
- The value kept across Gmail's reload is checked like the rest of a saved run.
- Clicks that open a row, a section or a choice refuse anything labelled delete, remove, clear or erase, like clicks that change a setting.
- CI and release workflows no longer leave the GitHub token in the checkout (`persist-credentials: false`).
- CodeQL code scanning runs again (on every push, every pull request and weekly), now that the repository is public. It had been removed while the repository was private, where it could not upload its results.

### Fixed, from the second live dry run

- **Partner ad settings** are no longer opened once the run has found personalized ads off: there is nothing to set there then, and the page goes through `googleads.g.doubleclick.net`, which ad blockers stop ("This site can’t be reached"), at a cost of about a minute.
- **Timeline** goes straight to the Google Account's activity controls: `myactivity.google.com/activitycontrols/location` no longer exists.
- **Auto-delete** of a history that is off (Search history included) is "Nothing to do".
- The log names a switch by the label next to it when the switch has no name of its own (Photos).

## [0.1.0]

Never published as a release. The first version: the engine of [fb-ad-disable](https://github.com/privaterra/fb-ad-disable) 1.8.1, with tasks for Google's ad and account settings. Written from Google's help pages and recent reporting (November 2026) and tested against mock pages built from them. **Not run on a live account yet.**

### Added

- **Turn off personalized ads** in My Ad Center.
- **Limit what Google uses for ads**: personalized ads on partner sites (this browser), "Help advertisers select ads for you", the activity, YouTube History and areas used for ads, the categories used to show you ads (each switched off), the five sensitive categories limited, shared endorsements, and the phone number's "Better ads & Google services".
- **Topics and brands: fewer ads** (experimental, off by default): a count and a bar, one log line and one table row per entry, remembered and skipped by later runs.
- **Turn off Gemini history**, with the AI settings to change by hand (Workspace smart features, Personal Intelligence).
- **List apps with access to your account**, read only, in the report and its CSV.
- **Activity and account privacy level**: Moderate sets auto-delete to 3 months for Web & App Activity, Search history (where the account has the 2026 split) and YouTube History, and turns off contact info saved from interactions and discovery by phone number. Max also turns those histories and Timeline off. Both list what has to be done by hand (Chrome third-party cookies, About me, Search personalization, profile discovery, YouTube privacy, My Activity verification, Photos face groups).
- **Rules**: never delete (only ever "Turn off", and any click on something labelled delete, remove, clear or erase is refused), never lengthen an auto-delete period, never turn anything on, never guess at a control it cannot read.
- From fb-ad-disable: the menu, dry run, the run that carries on across page loads and sites, the report with "what the page showed", the log, CSV export with formula protection, remembered entries, the backup file, and the three ways to run (extension, userscript, console).
- Chrome extension with its own icons, the privacy policy, INSTALL.md, and STORE_LISTING.md with everything the Chrome Web Store dashboard asks for.

[0.3.1]: https://github.com/privaterra/google-ad-disable/releases/tag/v0.3.1
[0.3.0]: https://github.com/privaterra/google-ad-disable/releases/tag/v0.3.0
[0.2.0]: https://github.com/privaterra/google-ad-disable/releases/tag/v0.2.0
[0.1.0]: https://github.com/privaterra/google-ad-disable/commit/4e954e3
