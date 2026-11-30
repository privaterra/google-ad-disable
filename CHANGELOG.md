# Changelog

Notable changes to this project. Versions follow [semantic versioning](https://semver.org/).
Each release on GitHub carries the section for its version.

## [0.1.0]

The first version: the engine of [fb-ad-disable](https://github.com/privaterra/fb-ad-disable) 1.8.1, with tasks for Google's ad and account settings. Written from Google's help pages and recent reporting (November 2026) and tested against mock pages built from them. **Not run on a live account yet.**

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

[0.1.0]: https://github.com/privaterra/google-ad-disable/compare/main...dev
