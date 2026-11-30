# Changelog

Notable changes to this project. Versions follow [semantic versioning](https://semver.org/).
Each release on GitHub carries the section for its version.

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

[0.2.0]: https://github.com/privaterra/google-ad-disable/releases/tag/v0.2.0
[0.1.0]: https://github.com/privaterra/google-ad-disable/commit/4e954e3
