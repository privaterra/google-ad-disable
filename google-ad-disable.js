// ==UserScript==
// @name         Google Ad Disable & Privacy Hardener
// @namespace    https://github.com/privaterra/google-ad-disable
// @version      0.3.1
// @description  Turn off personalized ads, limit what Google uses for ads, and tighten your Google Account activity and privacy settings from one menu.
// @license      MIT
// @homepageURL  https://github.com/privaterra/google-ad-disable
// @supportURL   https://github.com/privaterra/google-ad-disable/issues
// @match        https://myadcenter.google.com/*
// @match        https://adssettings.google.com/*
// @match        https://myactivity.google.com/*
// @match        https://myaccount.google.com/*
// @match        https://mail.google.com/mail/u/*
// @match        https://photos.google.com/settings*
// @match        https://photos.google.com/u/*/settings*
// @match        https://www.youtube.com/account_privacy*
// @match        https://www.google.com/search-personalization*
// @match        https://pay.google.com/gp/w/home/paymentmethods*
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_deleteValue
// @grant        GM_registerMenuCommand
// @noframes
// @run-at       document-idle
// ==/UserScript==

/*
 * google-ad-disable
 *
 * One file, three ways to run it (see INSTALL.md):
 *   - Chrome extension  : load this folder unpacked; click the toolbar icon.
 *   - Userscript        : install in Tampermonkey / Violentmonkey; use its menu command.
 *   - DevTools console  : paste into the Console (or a Snippet) on myadcenter.google.com.
 *
 * The script only clicks controls on Google's own account settings pages (My Ad Center,
 * Ad settings, My Activity, Google Account), as you would by hand, while you are signed in.
 * It never deletes anything: where Google offers "Turn off" and "Turn off and delete", it
 * only ever takes "Turn off". It sends nothing anywhere. Google changes its pages often:
 * every step that cannot be completed is listed in the final report with a link and the
 * value to set by hand.
 */
(function () {
  'use strict';

  const VERSION = '0.3.1';
  const TAG = '[google-ad-disable]';
  const KEY = 'gAdDisableState';
  const MEMORY_KEY = 'gAdDisableItems';
  const HISTORY_KEY = 'gAdDisableHistory';
  const PREFS_KEY = 'gAdDisablePrefs';
  const BACKUP_FORMAT = 1;

  // The pages the script works on. Nowhere else: the four Google Account settings sites, and on
  // the other services only their settings pages. Gmail's settings are a part of the inbox page
  // (#settings/general), so on Gmail it is the inbox page.
  const HOSTS = /^(myadcenter|adssettings|myactivity|myaccount)\.google\.com$/;
  const ELSEWHERE = {
    'mail.google.com': /^\/mail\/u\/\d+\/?$/,
    'photos.google.com': /^(\/u\/\d+)?\/settings(\/|$)/,
    'www.youtube.com': /^\/account_privacy\/?$/,
    'www.google.com': /^\/search-personalization\/?$/,
    'pay.google.com': /^\/gp\/w\/home\/paymentmethods\/?$/,
  };
  const allowed = (loc) => HOSTS.test(loc.hostname) ||
    (Object.prototype.hasOwnProperty.call(ELSEWHERE, loc.hostname) && ELSEWHERE[loc.hostname].test(loc.pathname));

  if (window.top !== window) return;
  if (window.__gAdDisable) { window.__gAdDisable.open(); return; }
  if (!allowed(location)) {
    // The extension and the userscript are loaded on all of Gmail (its settings are part of the inbox
    // page), so most Gmail pages are not ones to work on: stay silent there. Only someone pasting the
    // script into the console on the wrong page is told where to go.
    const managed = (typeof chrome !== 'undefined' && !!(chrome.runtime && chrome.runtime.id)) || typeof GM_getValue === 'function';
    if (!managed) alert('google-ad-disable: open https://myadcenter.google.com (signed in to your Google Account) and run this script there.');
    return;
  }

  const IS_EXT = typeof chrome !== 'undefined' && !!(chrome.runtime && chrome.runtime.id && chrome.storage);
  const IS_GM = !IS_EXT && typeof GM_getValue === 'function';
  const MODE = IS_EXT ? 'extension' : IS_GM ? 'userscript' : 'console';

  const MAC = 'https://myadcenter.google.com';
  const ADSET = 'https://adssettings.google.com';
  const MYA = 'https://myactivity.google.com';
  const ACC = 'https://myaccount.google.com';

  // ---------------------------------------------------------------------------
  // Labels. Matching is case-insensitive on visible text. English is always
  // tried; entries for the page language (document.documentElement.lang) are
  // added to it. Add a language by adding a key next to `en`.
  // ---------------------------------------------------------------------------
  const L = {
    seeMore: { en: ['see more', 'show more', 'load more', 'view more'] },
    back: { en: ['back', 'go back'] },
    close: { en: ['close', 'cancel'] },
    confirm: { en: ['confirm', 'save', 'done', 'ok'] },
    gotIt: { en: ['got it', 'ok', 'done'] },
    turnOff: { en: ['turn off', 'pause'] },
    turnOn: { en: ['turn on'] },
    on: { en: ['on'] },
    off: { en: ['off', 'paused'] },
    next: { en: ['next'] },
    unavailable: { en: ['something went wrong', 'try again later', "this page isn't available", 'unusual traffic'] },
    // My Ad Center pages, once personalized ads are off.
    // My Activity's product pages (2026) say whether a history is kept: "Not saving your YouTube history".
    notSaving: { en: ['not saving*'] },
    saving: { en: ['saving your*', 'saving activity*', 'saving*'] },
    notApplicable: { en: ['auto-delete (not applicable)', 'not applicable'] },
    adsOff: { en: ['personalized ads are off', 'personalized ads is off', 'turn on personalized ads', "your ads aren't personalized"] },
  };
  const LANG = (document.documentElement.lang || 'en').slice(0, 2).toLowerCase();
  const t = (key) => [...L[key].en, ...((LANG !== 'en' && L[key][LANG]) || [])];

  // ---------------------------------------------------------------------------
  // What the script can do
  // ---------------------------------------------------------------------------
  const TASKS = [
    { id: 'adsoff', on: true, label: 'Turn off personalized ads',
      hint: 'My Ad Center → Personalized ads: Off. Ads on Search, YouTube and Discover, and Google’s ads on partner sites and apps, stop being based on your activity and profile. Google deletes the topics, brands and ad categories it kept for you. You still see ads; they are just not personalized.' },
    { id: 'adlimits', on: true, label: 'Limit what Google uses for ads',
      hint: 'Partner-site ads in this browser off · “Help advertisers select ads for you” off · your activity, YouTube History and places not used for ads · ad categories off · sensitive categories (alcohol, dating, gambling, pregnancy and parenting, weight loss) limited · your name and photo kept out of ads · your phone number not used for ads. Several of these only show while personalized ads are on.' },
    { id: 'topics', on: false, heavy: true, label: 'Topics and brands: fewer ads (experimental)',
      hint: 'Only while personalized ads stay on: picks “fewer ads” for every topic and brand My Ad Center lists for you. Remembered, so later runs only handle new ones.' },
    { id: 'ai', on: true, label: 'Turn off Gemini history',
      hint: 'Gemini Apps → History: Off, so new chats are not kept in your account or used to improve Google’s AI. Lists the AI settings you have to change by hand (Personal Intelligence, and Gmail’s smart features unless the next task is ticked).' },
    { id: 'gmail', on: false, label: 'Turn off Gmail smart features',
      hint: 'Gmail → Settings → General: “Smart features” off, and both Google Workspace smart features off, so Google does not use your email, chats and video calls to personalize Gmail, Chat, Meet and its other products. Also turns off the inbox tabs (Promotions, Social…), Smart Compose, smart replies, package tracking and trip and bill cards: the inbox goes back to one list. Gmail reloads itself after the change. For the first account signed in in this browser.' },
    { id: 'faces', on: false, label: 'Turn off face groups in Google Photos',
      hint: 'Google Photos → Settings → Group similar faces: Face Groups off, so Photos stops recognizing and grouping the faces in your photos. Google then deletes your face groups, the face models and the names you gave them; your photos are not touched. This is the one task that makes Google delete something you made, which is why it is off unless you tick it.' },
    { id: 'connections', on: true, label: 'List apps with access to your account',
      hint: 'Reads the third-party apps and services connected to your Google Account and lists them in the report, with a link to remove the ones you no longer use. Changes nothing.' },
    { id: 'gmailsec', on: false, label: 'Secure Gmail’s settings',
      hint: 'Gmail → Settings: removes everyone you granted access to your account (delegates) and every “Send mail as” address but your own, removes forwarding addresses and disables forwarding, disables POP download, turns Chat off and hides Meet, turns the vacation responder off and sets Gmail’s language to English (US). Lists the add-ons to remove by hand. Ticked for you when you choose the Max level. Gmail may ask you to confirm each removal. For the first account signed in in this browser.' },
    { id: 'security', on: true, label: 'Review security & sign-in',
      hint: 'Reads Google Account → Security & sign-in and Security Checkup: 2-Step Verification, passkeys, recovery phone and email, and the actions Google recommends. Changes nothing; what to improve goes into the report’s recommendations.' },
    { id: 'unlink', on: false, removes: true, label: 'Remove all linked apps (third-party connections)',
      hint: 'Removes every app and service linked to your Google Account: “Remove access”, “Delete link” and “Stop using Sign in with Google” for each one. You will have to sign in to those apps again, and features that need the link (smart home, assistants, AI tools) stop. Their data on the apps’ side is not deleted.' },
    { id: 'devices', on: false, removes: true, label: 'Sign out of all other devices',
      hint: 'Google Account → Your devices: signs out every device and session except the one you are using. If the page does not show which one is this device, nothing is signed out. You will have to sign in again on your phone, tablet and other computers.' },
    { id: 'payments', on: false, removes: true, label: 'Remove all payment methods',
      hint: 'Google Pay / Wallet → Payment methods: removes every card and account saved for payments. Subscriptions, Google Play and YouTube purchases that use them stop until you add a payment method again; a card in use for a subscription may not be removable.' },
  ];

  const LEVELS = [
    { id: 'default', label: 'Default',
      hint: 'Leave your activity history and account privacy settings exactly as they are.' },
    { id: 'moderate', label: 'Moderate',
      hint: 'Web & App Activity, Search history and YouTube History deleted automatically after 3 months · contact info saved from interactions off · people cannot find you by your phone number · your YouTube subscriptions and saved playlists private · About me: birthday, gender and other profile details visible to you only. Features that use your history keep working.' },
    { id: 'max', label: 'Max',
      hint: 'Everything in Moderate, and Web & App Activity, Search history, YouTube History (and its watch and search subsettings) and Timeline turned off (paused: nothing is deleted) · personalized results and recommendations in Search off · location sharing with other people stopped · “Secure Gmail’s settings” ticked. Recommendations and history-based features stop. Also lists the settings to tighten by hand.' },
  ];

  // How a setting is changed:
  //   history    - a history setting with "Turn off" / "Turn off and delete…": turned off, never deleted
  //   autodelete - "Auto-delete activity older than N months": never set to a longer period
  //   switch     - a switch or checkbox, set to `value`
  //   custom     - a function below
  // row: the label, newest wording first. steps: rows to open on the way to it.
  // optional: the setting is missing on some accounts (age, region, rollout); its absence is
  // reported as "Nothing to do", with `gone` as the reason.
  const ADS_OFF = { id: 'ads_personalized', title: 'Personalized ads', url: MAC + '/home', kind: 'history',
    row: ['personalized ads'], offText: 'Off: ads are no longer personalized',
    manual: 'My Ad Center → Personalized ads → Off, then confirm.' };

  const NOT_WHILE_OFF = 'not shown while personalized ads are off, and not needed';
  const AD_LIMITS = [
    { id: 'ad_partner_sites', title: 'Personalized ads on partner sites (this browser)', url: ADSET + '/partnerads', kind: 'switch', value: false,
      row: ['get personalized ads when you visit sites that partner with google', 'personalized ads on partner sites'], optional: true,
      gone: 'not shown: it is off when personalized ads are off', notWhileOff: true,
      manual: 'Ad settings → Partner ad settings → switch off personalized ads on partner sites, then confirm. The page first checks the ad cookie on googleads.g.doubleclick.net: if an ad blocker stops that, “This site can’t be reached” shows for a moment, or the page does not load.' },
    { id: 'ad_help_advertisers', title: 'Help advertisers select ads for you', url: ADSET + '/partnerads', kind: 'switch', value: false,
      row: ['help advertisers select ads for you'], optional: true,
      gone: 'not shown for your account', notWhileOff: true, manual: 'Ad settings → Partner ad settings → Related Google account controls → switch off “Help advertisers select ads for you”, then confirm.' },
    { id: 'ad_activity', title: 'Activity used to personalize ads', url: MAC + '/controls', kind: 'custom', custom: 'adActivity',
      manual: 'My Ad Center → Manage privacy → under “Activity used to personalize ads”, switch off activity on sites and apps, YouTube History and areas where you’ve used Google.' },
    { id: 'ad_categories', title: 'Categories used to show you ads', url: MAC + '/controls', kind: 'custom', custom: 'adCategories',
      manual: 'My Ad Center → Manage privacy → Categories used to show you ads → open each category and switch it off.' },
    { id: 'ad_sensitive', title: 'Sensitive ad categories', url: MAC + '/customize', kind: 'custom', custom: 'sensitive',
      manual: 'My Ad Center → Customize ads → Sensitive → switch on “limit” for alcohol, dating, gambling, pregnancy and parenting, and weight loss.' },
    { id: 'ad_endorsements', title: 'Your name and photo in ads (shared endorsements)', url: ACC + '/shared-endorsements', kind: 'switch', value: false,
      row: ['based upon my activity, google may show my profile name', 'shared endorsements in ads', 'show my profile name, profile photo, and activity'],
      confirm: ['save', 'done'], optional: true, gone: 'Google says this setting is not available for your account',
      manual: 'Google Account → People & sharing → Share recommendations in ads → untick the box, then Save.' },
    { id: 'ad_phone', title: 'Phone number used for ads', url: ACC + '/phone', kind: 'switch', value: false, phone: true,
      row: ['better ads & google services', 'better ads and google services', 'use your phone number for ads'], optional: true,
      gone: 'no phone number on the account, or the option is not shown', manual: 'Google Account → Personal info → Phone → your number → switch off “Better ads & Google services”.' },
  ];
  // "Activity used to personalize ads" in My Ad Center: each a switch, followed by a confirmation.
  const AD_ACTIVITY = [
    { name: 'Activity on sites and apps', row: ['use activity on sites and apps to personalize ads', 'activity on sites and apps', 'your activity on google services'] },
    { name: 'YouTube History', row: ['use youtube history to personalize ads', 'youtube history'] },
    { name: 'Areas where you’ve used Google', row: ['use areas to personalize ads', "areas where you've used google"] },
  ];
  const SENSITIVE = ['alcohol', 'dating', 'gambling', 'pregnancy and parenting', 'weight loss'];

  const AI = [
    { id: 'ai_gemini', title: 'Gemini Apps: History', url: MYA + '/product/gemini', kind: 'history',
      row: ['gemini apps activity', 'keep activity', 'history'], offText: 'Off: new chats are not kept in your account',
      manual: 'My Activity → Gemini Apps (or gemini.google.com → Settings → History) → Turn off. Choose “Turn off”, not “Turn off and delete”, unless you want your chats deleted.' },
  ];
  const AI_BY_HAND = [
    { id: 'ai_workspace', title: 'AI: smart features in Gmail, Chat and Meet', url: 'https://mail.google.com/mail/u/0/#settings/general',
      manual: 'Tick “Turn off Gmail smart features” in the menu to have this done, or: Gmail → Settings → See all settings → General: “Manage Workspace smart feature settings” → switch both off → Save, then untick “Turn on smart features in Gmail, Chat, and Meet” → Turn off and reload. This also turns off Gmail’s inbox tabs and smart suggestions.' },
    { id: 'ai_personal', title: 'AI: Gemini Personal Intelligence and connected apps', url: 'https://gemini.google.com/',
      manual: 'Gemini → Settings: check that Personal Intelligence and connected apps (Gmail, Drive, Photos…) are off unless you want Gemini to read them. They are off unless you turned them on.' },
  ];

  // Gmail → Settings → General. The Workspace smart features are two switches in a dialog of
  // their own, saved by its own Save; the Gmail checkbox is saved by the page's "Save Changes",
  // after which Gmail asks to reload.
  const GMAIL_URL = 'https://mail.google.com/mail/u/0/#settings/general';
  const GMAIL = {
    id: 'gmail_smart', title: 'Gmail: smart features', url: GMAIL_URL, kind: 'custom', custom: 'gmailSmart',
    manual: 'Gmail → Settings (gear) → See all settings → General: “Manage Workspace smart feature settings” → switch off both → Save; then untick “Turn on smart features in Gmail, Chat, and Meet” → “Turn off and reload”.',
    checkbox: { name: 'Smart features in Gmail, Chat and Meet', row: ['turn on smart features in gmail, chat, and meet', 'turn on smart features in gmail, chat and meet', 'smart features in gmail, chat, and meet', 'turn on smart features'] },
    manage: ['manage workspace smart feature settings', 'manage google workspace smart feature settings', 'manage smart feature settings'],
    workspace: [
      { name: 'Smart features in Google Workspace', row: ['smart features in google workspace', 'smart features in workspace'] },
      { name: 'Smart features in other Google products', row: ['smart features in other google products', 'smart features in other products'] },
    ],
    saveChanges: ['save changes'],
    reload: ['turn off and reload', 'save and reload'],
  };

  // Gmail → Settings, tab by tab. Each change is saved with the page's "Save Changes", after which
  // Gmail may reload; removals (delegates, "Send mail as", forwarding addresses) apply at once.
  // IMAP cannot be turned off since January 2025, so it is not listed.
  const GMAIL_BASE = 'https://mail.google.com/mail/u/0/';
  const GMAIL_SEC = [
    { id: 'gmailsec_delegates', title: 'Gmail: people with access to your account', tab: 'accounts', type: 'remove',
      section: ['grant access to your account'], what: 'delegate',
      manual: 'Gmail → Settings → Accounts (and Import) → Grant access to your account: “delete” next to each account, then confirm.' },
    { id: 'gmailsec_sendas', title: 'Gmail: other “Send mail as” addresses', tab: 'accounts', type: 'remove',
      section: ['send mail as'], what: 'address',
      manual: 'Gmail → Settings → Accounts (and Import) → Send mail as: “delete” next to every address but your own, then confirm.' },
    { id: 'gmailsec_fwd_addresses', title: 'Gmail: forwarding addresses', tab: 'fwdandpop', type: 'removeSelect',
      section: ['forwarding'], what: 'forwarding address',
      manual: 'Gmail → Settings → Forwarding and POP/IMAP → Forwarding: in the address list, choose “Remove …” for each address, then OK.' },
    { id: 'gmailsec_forwarding', title: 'Gmail: forwarding', tab: 'fwdandpop', type: 'radio',
      section: ['forwarding'], option: ['disable forwarding'], group: ['forward a copy of incoming mail to*'], done: 'Disable forwarding',
      // Gmail shows no forwarding choice at all until a forwarding address is added.
      absent: 'no forwarding address, so nothing is forwarded',
      manual: 'Gmail → Settings → Forwarding and POP/IMAP → Forwarding: “Disable forwarding” → Save Changes.' },
    { id: 'gmailsec_pop', title: 'Gmail: POP download', tab: 'fwdandpop', type: 'radio',
      section: ['pop download'], option: ['disable pop'], group: ['enable pop for*'], done: 'Disable POP',
      // POP off: neither "Enable POP" choice is ticked, and Gmail offers no "Disable POP".
      noneChecked: 'POP is disabled', absent: 'POP download is not offered',
      manual: 'Gmail → Settings → Forwarding and POP/IMAP → POP download: “Disable POP” → Save Changes.' },
    { id: 'gmailsec_chat', title: 'Gmail: Chat', tab: 'chat', type: 'radio',
      section: ['chat'], option: ['off'], group: ['google chat'], done: 'Off',
      manual: 'Gmail → Settings → Chat and Meet → Chat: “Off” → Save Changes. This also removes Spaces from Gmail.' },
    { id: 'gmailsec_meet', title: 'Gmail: Meet in the main menu', tab: 'chat', type: 'radio',
      section: ['meet'], option: ['hide the meet section in the main menu'], group: ['show the meet section in the main menu'], done: 'Hide the Meet section in the main menu',
      manual: 'Gmail → Settings → Chat and Meet → Meet: “Hide the Meet section in the main menu” → Save Changes.' },
    { id: 'gmailsec_vacation', title: 'Gmail: vacation responder', tab: 'general', type: 'radio',
      section: ['vacation responder'], option: ['vacation responder off'], group: ['vacation responder on'], done: 'Vacation responder off',
      manual: 'Gmail → Settings → General → Vacation responder: “Vacation responder off” → Save Changes.' },
    { id: 'gmailsec_language', title: 'Gmail: display language', tab: 'general', type: 'select',
      section: ['language'], row: ['gmail display language', 'display language'], option: ['english (us)'], done: 'English (US)',
      manual: 'Gmail → Settings → General → Language: Gmail display language “English (US)” → Save Changes.' },
  ];
  const GMAIL_ADDONS = { id: 'gmailsec_addons', title: 'Gmail: add-ons', url: 'https://workspace.google.com/marketplace/myapps',
    manual: 'Google Workspace Marketplace → Manage apps: ⋮ next to each add-on you do not use → Uninstall → Uninstall App. Add-ons your school or work installed can only be removed by them.' };

  // The removal tasks. Each opens a list, then each entry, and clicks only a button whose whole
  // name is one of `buttons`, then one of `confirm`. Anything else is left alone and reported.
  const LINKED = { id: 'unlink', title: 'Linked apps: removed', urls: [ACC + '/linkedapps', ACC + '/connections'],
    // "Delete all" (each app's page, 2026), then Confirm: the whole label only, never "Delete all your data…".
    buttons: ['delete all', 'remove access', 'delete link', 'stop using sign in with google', 'stop using', 'delete all connections you have with*'], details: ['see details', 'details'],
    confirm: ['confirm', 'remove', 'delete', 'stop using', 'ok'],
    manual: 'Google Account → Security & sign-in → Linked apps (myaccount.google.com/linkedapps): open each app → “Delete all” (or “Remove access”, “Delete link”, “Stop using Sign in with Google”) → Confirm.' };
  const DEVICES = { id: 'devices', title: 'Other devices: signed out', urls: [ACC + '/device-activity'],
    buttons: ['sign out'], confirm: ['sign out', 'confirm', 'ok'],
    // Labels only: "This session was used only briefly…" is about another session (live run, 0.3.1).
    current: ['this device', 'your current session', 'current session', 'current device'],
    manual: 'Google Account → Security & sign-in → Your devices → Manage all devices: open each device but this one → Sign out.' };
  // Google Pay may draw the list in a frame from payments.google.com, whose own address only shows an
  // error when opened by itself (live run, 0.3.1): the list in a frame is left to you.
  const PAYMENTS = { id: 'payments', title: 'Payment methods: removed', urls: ['https://pay.google.com/gp/w/home/paymentmethods'],
    buttons: ['remove'], confirm: ['remove', 'confirm', 'ok', 'yes'],
    manual: 'Google Wallet (wallet.google.com) or Google Pay (pay.google.com) → Payment methods: each card → Remove. A card that pays for a subscription has to be replaced there first.' };

  // Security & sign-in, read only: what it shows becomes recommendations in the report.
  const SECURITY = [
    { id: 'security_signin', title: 'Security & sign-in', url: ACC + '/security', custom: 'securitySignin',
      manual: 'Google Account → Security & sign-in: check 2-Step Verification, passkeys, and your recovery phone and email.' },
    { id: 'security_checkup', title: 'Security Checkup', url: ACC + '/security-checkup', custom: 'securityCheckup',
      manual: 'Google Account → Security Checkup: follow each recommended action.' },
  ];

  const PHOTOS_URL = 'https://photos.google.com/settings';
  const FACES = { id: 'photos_faces', title: 'Google Photos: face groups', url: PHOTOS_URL, kind: 'switch', value: false,
    row: ['face groups', 'face grouping'], reveal: { near: ['group similar faces'], open: ['show more', 'see more'] }, confirm: ['turn off'], waitConfirm: true, removeConfirm: ['delete face groups'], optional: true,
    gone: 'face grouping is not offered for your account or in your country',
    manual: 'Google Photos → Settings → next to “Group similar faces”, Show more → switch off “Face Groups”, then “Turn off”. Google deletes your face groups, the face models and the names you gave them.' };

  // Account privacy, by level.
  const WAA = [MYA + '/activitycontrols/webandapp', ACC + '/activitycontrols'];
  const SEARCH = [MYA + '/search-services/settings'];
  const YOUTUBE = [MYA + '/activitycontrols/youtube', ACC + '/activitycontrols'];
  const YOUTUBE_CONTROLS = [MYA + '/product/youtube/controls', MYA + '/activitycontrols/youtube'];
  // myactivity.google.com/activitycontrols/location is gone (404) since Timeline moved to devices.
  const TIMELINE = [ACC + '/activitycontrols'];
  const YT_PRIVACY = 'https://www.youtube.com/account_privacy';
  // Google's help now links the first; accounts not moved to the 2026 Search settings yet have the second.
  const SEARCH_PERS = ['https://www.google.com/search-personalization', MYA + '/search-personalization'];
  // "Only you": never less private than whatever it replaces.
  const ONLY_YOU = ['only you', 'only visible to you'];
  const ABOUT = [
    { id: 'birthday', name: 'Birthday', urls: [ACC + '/birthday'],
      row: ['choose who can see your birthday', 'who can see your birthday'] },
    { id: 'gender', name: 'Gender', urls: [ACC + '/gender'],
      row: ['choose who can see your gender', 'who can see your gender'] },
  ];
  const SEARCH_GONE = 'Search history is still part of Web & App Activity on this account, which is set above';
  const PRIVACY = [
    { id: 'waa_autodelete', title: 'Web & App Activity: auto-delete', urls: WAA, kind: 'autodelete', row: ['web & app activity'], moderate: 3, max: 3 },
    { id: 'search_autodelete', title: 'Search history: auto-delete', urls: SEARCH, kind: 'autodelete', row: ['search history', 'search services history'],
      optional: true, gone: SEARCH_GONE, moderate: 3, max: 3 },
    { id: 'youtube_autodelete', title: 'YouTube History: auto-delete', urls: YOUTUBE, kind: 'autodelete', row: ['youtube history'], moderate: 3, max: 3 },
    { id: 'waa', title: 'Web & App Activity', urls: WAA, kind: 'history', row: ['web & app activity'], max: false },
    { id: 'search_history', title: 'Search history', urls: SEARCH, kind: 'history', row: ['search history', 'search services history'],
      optional: true, gone: SEARCH_GONE, max: false },
    // YouTube History's two subsettings (its own controls page): what you watch, and what you search for.
    { id: 'youtube_watch', title: 'YouTube History: videos you watch', urls: YOUTUBE_CONTROLS, kind: 'switch',
      row: ['include the youtube videos you watch', 'include the videos you watch on youtube'], confirm: ['turn off', 'pause'], optional: true,
      gone: 'not shown: YouTube History is off, so nothing is saved', max: false },
    { id: 'youtube_search', title: 'YouTube History: your searches on YouTube', urls: YOUTUBE_CONTROLS, kind: 'switch',
      row: ['include your searches on youtube', 'include your youtube searches'], confirm: ['turn off', 'pause'], optional: true,
      gone: 'not shown: YouTube History is off, so nothing is saved', max: false },
    { id: 'youtube_history', title: 'YouTube History', urls: YOUTUBE, kind: 'history', row: ['youtube history'], max: false },
    { id: 'timeline', title: 'Timeline (Location History)', urls: TIMELINE, kind: 'history', row: ['timeline', 'location history'],
      optional: true, gone: 'Timeline is kept on your devices only, not in your account', max: false },
    { id: 'contact_interactions', title: 'Contact info saved from interactions', urls: [ACC + '/people-and-sharing'], kind: 'switch',
      steps: [['contact info saved from interactions']], row: ['save contact info when you interact with people', 'contact info saved from interactions'],
      moderate: false, max: false },
    { id: 'phone_discovery', title: 'People can find you by your phone number', urls: [ACC + '/phone'], kind: 'switch', phone: true,
      row: ['let people find you by phone number', 'help others discover you by phone number', 'find you by your phone number'],
      optional: true, gone: 'no phone number on the account, or the option is not shown', moderate: false, max: false },
    // YouTube → Settings → Privacy. Saved as soon as they are switched.
    { id: 'youtube_subscriptions', title: 'YouTube: keep your subscriptions private', urls: [YT_PRIVACY], kind: 'switch',
      row: ['keep all my subscriptions private', 'keep my subscriptions private'], optional: true,
      gone: 'not shown: you may have no YouTube channel yet, so there is nothing public to hide',
      moderate: true, max: true },
    { id: 'youtube_playlists', title: 'YouTube: keep your saved playlists private', urls: [YT_PRIVACY], kind: 'switch',
      row: ['keep all my saved playlists private', 'keep my saved playlists private'], optional: true,
      gone: 'not shown: YouTube now sets the privacy of each playlist on the playlist itself',
      moderate: true, max: true },
    // About me: who can see each detail of your profile. "Only you" is never less private than what it replaces.
    ...ABOUT.map((f) => ({ id: 'about_' + f.id, title: `About me: ${f.name}`, urls: f.urls, kind: 'choice',
      row: f.row, steps: f.steps, optional: true, gone: f.gone || `no ${f.name.toLowerCase()} on your profile, or it has no visibility setting`,
      manual: `Google Account → Personal info → ${f.name} → who can see it: “Only you”.`, moderate: ONLY_YOU, max: ONLY_YOU })),
    { id: 'search_personalization', title: 'Personalized recommendations in Search', urls: SEARCH_PERS, kind: 'switch',
      row: ['personalize search', 'personalized recommendations in search services', 'personalized recommendations in search', 'personalized results in search', 'personalized results', 'personal results'],
      // Since late 2026 the page has no switch while it is off: an "Off" button and this sentence.
      offWhen: ['you get non-personalized recommendations'],
      optional: true, gone: 'not offered for your account',
      manual: 'google.com/search-personalization → switch off “Personalize Search” (in your Google Account: Data & privacy → Personalized Recommendations in Search services). Nothing is deleted.', max: false },
    // Location sharing (Google Maps): stop sharing with everyone. Stopping deletes nothing.
    { id: 'location_sharing', title: 'Location sharing with other people', urls: [ACC + '/locationsharing'], kind: 'custom', custom: 'stopSharing',
      optional: true, gone: 'the page shows no one you share your location with',
      manual: 'Google Account → People & sharing → Location sharing → Manage location sharing: “Stop” next to each person (or in Google Maps → your profile → Location sharing).', max: true },
  ];
  // What no script can change from these pages: listed in the report, with where to do it.
  const BY_HAND = [
    { id: 'about_other', title: 'About me: work, education, places and contact info', url: ACC + '/profile', moderate: true, max: true,
      manual: 'Google Account → Personal info → Go to About me: for work, education, places lived and contact info, set who can see each one to “Only you”. Birthday and gender are set above.' },
    { id: 'chrome_cookies', title: 'Chrome: block third-party cookies', url: '', moderate: true, max: true,
      manual: 'In Chrome: Settings → Privacy and security → Third-party cookies → “Block third-party cookies” (chrome://settings/cookies). Web pages and this script cannot open Chrome’s own settings.' },
    { id: 'profile_discovery', title: 'Profile discovery', url: ACC + '/personal-info', max: true,
      manual: 'Google Account → Personal info → Your profiles → See profiles → Profile discovery settings → switch off “Profile discovery”.' },
    { id: 'activity_verification', title: 'My Activity: extra verification', url: MYA + '/myactivity', max: true,
      manual: 'My Activity → “Manage My Activity verification” → “Require extra verification” → Save, so your full history needs your password to view.' },
    { id: 'results_about_you', title: 'Results about you', url: MYA + '/results-about-you', max: true,
      manual: 'Results about you → Get started: enter your name, phone numbers, home address and email, and choose how to be told. Google then watches Search for results that show them and lets you ask for their removal. It needs your details typed in, so no script does it for you.' },
    { id: 'photos_faces', title: 'Google Photos: face groups', url: 'https://photos.google.com/settings', max: true,
      manual: 'If you do not want Google Photos to group faces: tick “Turn off face groups in Google Photos” in the menu, or Photos → Settings → next to “Group similar faces”, Show more → switch off “Face Groups”. This deletes your face groups and labels.' },
  ];

  // Every setting label, so that reading one row never runs into the next.
  const ROWS = [...ADS_OFF.row, ...AD_LIMITS.flatMap((x) => x.row || []), ...AD_ACTIVITY.flatMap((x) => x.row),
    ...AI.flatMap((x) => x.row), ...PRIVACY.flatMap((x) => x.row || []), ...FACES.row, ...GMAIL.checkbox.row,
    ...GMAIL.workspace.flatMap((x) => x.row), 'auto-delete'];

  // ---------------------------------------------------------------------------
  // State (survives page loads) and storage
  // ---------------------------------------------------------------------------
  const parse = (s) => { try { return JSON.parse(s); } catch (e) { return null; } };

  // Storage that outlives a run and a browser restart.
  const durable = IS_EXT ? {
    get: async (k) => (await chrome.storage.local.get(k))[k] || null,
    set: (k, v) => chrome.storage.local.set({ [k]: v }),
  } : IS_GM ? {
    get: async (k) => { const s = await GM_getValue(k, ''); return s ? parse(s) : null; },
    set: async (k, v) => { await GM_setValue(k, JSON.stringify(v)); },
  } : { // console: localStorage, which is separate for www and accountscenter
    get: async (k) => { try { return parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set: async (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } },
  };

  // The run in progress.
  const store = IS_EXT || IS_GM ? { get: () => durable.get(KEY), set: (v) => durable.set(KEY, v) } : {
    // Console: sessionStorage is per origin, window.name carries the state across
    // the www <-> accountscenter hop. The most recently written copy wins.
    get: async () => {
      let a = null, b = null;
      try { a = parse(sessionStorage.getItem(KEY)); } catch (e) { /* storage blocked */ }
      if ((window.name || '').startsWith(KEY + ':')) b = parse(window.name.slice(KEY.length + 1));
      const pick = a && b ? ((a.savedAt || 0) >= (b.savedAt || 0) ? a : b) : a || b;
      fromWindowName = !!pick && pick === b;
      return pick;
    },
    set: async (v) => {
      const s = JSON.stringify(v);
      try { sessionStorage.setItem(KEY, s); } catch (e) { /* storage blocked */ }
      try { window.name = KEY + ':' + s; } catch (e) { /* ignore */ }
    },
  };


  // The database of topics and brands handled: { "topic:<name>" | "brand:<name>": entry }.
  const memory = {
    load: async () => {
      const m = await durable.get(MEMORY_KEY);
      return m && typeof m === 'object' && !Array.isArray(m) ? m : {};
    },
    save: (m) => durable.set(MEMORY_KEY, m),
  };

  // A link or an address is only used when it is https on Google's own sites (or YouTube's).
  // Addresses kept in the saved run are checked too: a saved run is data, not something to trust.
  function safeUrl(value) {
    try {
      const u = new URL(String(value));
      return u.protocol === 'https:' && /(^|\.)(google\.com|youtube\.com)$/.test(u.hostname) ? u.href : '';
    } catch (e) { return ''; }
  }

  // The options of a run, rebuilt from whatever was stored or imported. null when they are not ours.
  function cleanOptions(o) {
    if (!o || typeof o !== 'object' || !Array.isArray(o.tasks)) return null;
    const taskIds = TASKS.map((x) => x.id);
    if (!o.tasks.every((x) => taskIds.includes(x)) || !LEVELS.some((x) => x.id === o.level)) return null;
    return {
      tasks: [...new Set(o.tasks)], level: o.level, dryRun: !!o.dryRun,
      delay: Math.min(10000, Math.max(20, Number(o.delay) || 1500)),
      remember: !!o.remember, skipKnown: !!o.skipKnown, saveLog: !!o.saveLog,
    };
  }

  // A saved run is only accepted when it has the shape this script writes. In console mode the
  // saved run travels in window.name, which any site the tab visited before could have set.
  function sane(st) {
    if (!st || typeof st !== 'object' || Array.isArray(st)) return null;
    st.opts = cleanOptions(st.opts);
    if (!st.opts) return null;
    st.idx = Math.max(0, Math.floor(Number(st.idx)) || 0);
    st.running = st.running === true;
    st.adsOff = st.adsOff === true;
    st.results = (Array.isArray(st.results) ? st.results : []).slice(0, 500)
      .filter((r) => r && typeof r === 'object' && ['changed', 'already', 'dry', 'manual', 'info'].includes(r.status))
      .map((r) => ({ ...r, url: safeUrl(r.url) }));
    st.log = (Array.isArray(st.log) ? st.log : []).filter((x) => typeof x === 'string').slice(-20000);
    // What a step left for itself across Gmail's reload: only the key this script writes.
    const carry = {};
    for (const id of CARRY_IDS) {
      const c = st.carry && typeof st.carry === 'object' && !Array.isArray(st.carry) && Object.prototype.hasOwnProperty.call(st.carry, id) ? st.carry[id] : null;
      if (c && typeof c === 'object' && typeof c.detail === 'string') carry[id] = { detail: c.detail.slice(0, 300) };
    }
    st.carry = carry;
    // Progress of the removal tasks, and the recommendations read so far: rebuilt from what this script writes.
    const names = (v) => (Array.isArray(v) ? v : []).filter((x) => typeof x === 'string').slice(0, 200).map((x) => x.slice(0, 120));
    const prog = {};
    for (const id of ['unlink', 'devices']) {
      const p = st.prog && typeof st.prog === 'object' && !Array.isArray(st.prog) && Object.prototype.hasOwnProperty.call(st.prog, id) ? st.prog[id] : null;
      const str = (v) => (typeof v === 'string' ? v.slice(0, 200) : '');
      if (p && typeof p === 'object') prog[id] = { removed: names(p.removed), failed: names(p.failed), current: str(p.current), done: names(p.done), scanned: names(p.scanned),
        mine: str(p.mine), mineName: str(p.mineName), mineWhy: str(p.mineWhy), phase: ['scan', 'out'].includes(p.phase) ? p.phase : '', conflict: p.conflict === true, scanDone: p.scanDone === true };
    }
    st.prog = prog;
    st.recs = names(st.recs).slice(0, 40).map((x) => x.slice(0, 300));
    st.startedAt = Number.isFinite(st.startedAt) ? st.startedAt : 0;
    st.records = (Array.isArray(st.records) ? st.records : []).filter((r) => r && typeof r === 'object').slice(0, 5000);
    for (const key of ['alias', 'renav', 'alt', 'altSeen', 'altWhy', 'renavAt', 'reloads', 'adv']) {
      if (st[key] != null && (typeof st[key] !== 'object' || Array.isArray(st[key]))) st[key] = {};
    }
    return st;
  }

  // Steps whose own last click can reload the page (Gmail's "Turn off and reload" and "Save Changes").
  const CARRY_IDS = ['gmail_smart', 'gmailsec_forwarding', 'gmailsec_pop', 'gmailsec_chat', 'gmailsec_meet', 'gmailsec_vacation', 'gmailsec_language'];
  let fromWindowName = false; // console mode: the saved run was read from window.name
  let state = null;
  let units = [];
  let stopRequested = false;
  let busy = false;

  // Topics and brands handled, with what happened: kept in this browser only (and in a backup file
  // when you save one). "confirmed" is what makes a later run skip one: the page showed it as done.
  // While the script runs it is a Map, not a plain object: keys come from the page, a saved run or a
  // backup file, and a Map takes any key (even "__proto__") as plain data.
  let lastUnits = new Map(); // what the last finished or stopped run reported for each step
  let book = new Map();
  const bookFrom = (entries) => new Map(Object.entries(entries));
  let bookDirty = false;
  const confirmedIn = (entries) => Object.values(entries).filter((e) => e && e.confirmed !== false).length;

  const save = async () => {
    state.savedAt = Date.now();
    await store.set(state);
    if (bookDirty) { bookDirty = false; await memory.save(Object.fromEntries(book)); }
  };

  // Google answers with these when it will not serve a page for now.
  const LIMITED = /something went wrong|try again later|unusual traffic|too many requests/i;
  const LIMIT_NOTE = 'Google showed an error page. That can be a temporary limit after many of its pages were opened in a short time: wait a while before running this task again';

  class Abort extends Error {}
  class DryRun extends Error {}
  class Renav extends Error { constructor(message, progress = 0) { super(message); this.progress = progress; } }
  class RowMissing extends Error {}

  // ---------------------------------------------------------------------------
  // DOM helpers
  // ---------------------------------------------------------------------------
  const norm = (s) => (s || '').replace(/[‘’ʼ]/g, "'").replace(/\s+/g, ' ').trim().toLowerCase();
  const visible = (el) => !!el && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
  const ownText = (el) => {
    let s = '';
    for (const n of el.childNodes) if (n.nodeType === 3) s += n.nodeValue;
    return norm(s);
  };
  // A needle that ends in * matches as a prefix whatever the mode.
  const hit = (text, needles, mode) => !!text && needles.some((n) =>
    n.endsWith('*') ? text.startsWith(n.slice(0, -1)) : mode === 'exact' ? text === n : mode === 'starts' ? text.startsWith(n) : text.includes(n));

  // Confirmations are drawn as "alertdialog" on some pages (Google Photos): those count as dialogs too.
  const dialogs = () => [...document.querySelectorAll('[role="dialog"],[role="alertdialog"]')].filter(visible);
  // A dialog really is in front when a point inside it belongs to it. A page can keep other,
  // hidden dialogs in the page (chat windows), so "the last one" is not reliable.
  function inFront(d) {
    const r = d.getBoundingClientRect();
    const left = Math.max(r.left, 0), right = Math.min(r.right, innerWidth);
    const top = Math.max(r.top, 0), bottom = Math.min(r.bottom, innerHeight);
    if (right - left < 2 || bottom - top < 2) return false; // off screen
    return [[0.5, 0.5], [0.25, 0.25], [0.75, 0.75]].some(([fx, fy]) => {
      const at = document.elementsFromPoint(left + (right - left) * fx, top + (bottom - top) * fy).find((e) => e.id !== 'google-ad-disable-panel');
      return !!at && d.contains(at);
    });
  }
  // A "dialog" holding nothing but links is a side menu (My Activity draws its navigation that way),
  // not a pop-up waiting for an answer: it never counts as the one in front.
  const answerable = (d) => d.getAttribute('aria-modal') === 'true' ||
    !!d.querySelector('[role="button"],button,[role="switch"],[role="radio"],[role="checkbox"],[role="menuitem"],input,select');
  const topLayer = () => dialogs().filter((d) => inFront(d) && answerable(d)).pop() || null;
  // The same test for a control or a row: is it what a person would see and click there, or is it
  // covered by something drawn over it? A pop-up can leave covered pages in the document.
  const shown = (el) => visible(el) && inFront(el.closest('[role="button"],button,a,[role="link"]') || el);
  // Not in view because the area it sits in was scrolled, which is not the same as covered: part of
  // it lies outside what its scrolling areas (and the window) show.
  // `cache` (a Map) saves working out the same area again for the next element in it.
  const scrolledOut = (el, cache) => {
    if (!visible(el)) return false;
    const area = (p) => {
      if (!p || p === document.documentElement) return [0, innerHeight];
      if (cache && cache.has(p)) return cache.get(p);
      let [top, bottom] = area(p.parentElement);
      if (/auto|scroll|hidden|overlay|clip/.test(getComputedStyle(p).overflowY)) {
        const a = p.getBoundingClientRect();
        top = Math.max(top, a.top);
        bottom = Math.min(bottom, a.bottom);
      }
      if (cache) cache.set(p, [top, bottom]);
      return [top, bottom];
    };
    const r = el.getBoundingClientRect();
    const [top, bottom] = area(el.parentElement);
    return r.top < top - 1 || r.bottom > bottom + 1;
  };

  function searchText(root, needles, mode) {
    const out = [];
    const seen = new Set();
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const el = n.parentElement;
      if (!el || seen.has(el) || /^(SCRIPT|STYLE|NOSCRIPT)$/.test(el.tagName)) continue;
      seen.add(el);
      if (hit(ownText(el), needles, mode) && visible(el)) out.push(el);
    }
    if (!out.length) {
      for (const el of root.querySelectorAll('[aria-label]')) {
        if (hit(norm(el.getAttribute('aria-label')), needles, mode) && visible(el)) out.push(el);
      }
    }
    if (!out.length && mode !== 'exact') {
      // The label may be split over several nodes: take the smallest element whose whole text matches.
      for (const el of root.querySelectorAll('span,div,label,h1,h2,h3,h4,p,a')) {
        if (el.textContent.length > 400 || !hit(norm(el.textContent), needles, mode) || !visible(el)) continue;
        if (![...el.children].some((c) => hit(norm(c.textContent), needles, mode))) out.push(el);
      }
    }
    return out;
  }

  // Elements whose own visible text (or aria-label) matches. The topmost dialog is
  // searched first; the rest of the page only if the dialog has no match.
  function findText(needles, { root, mode = 'exact' } = {}) {
    if (root) return searchText(root, needles, mode);
    const layer = topLayer();
    const found = layer ? searchText(layer, needles, mode) : [];
    return found.length ? found : searchText(document.body, needles, mode);
  }

  // The label of a setting: for each wording in turn an exact match, then one that starts
  // with it, then one that contains it. A heading or a description never wins over the row.
  function findRow(needles, modes = ['exact', 'starts', 'includes']) {
    for (const mode of modes) {
      for (const n of needles) {
        const el = findText([n], { mode })[0];
        if (el) return el;
      }
    }
    return null;
  }

  const findLabel = (needles, root = document) =>
    [...root.querySelectorAll('[aria-label]')].filter((el) => needles.includes(norm(el.getAttribute('aria-label'))) && visible(el));

  const check = () => { if (stopRequested) throw new Abort('Stopped'); };
  const sleep = async (ms) => { check(); await new Promise((r) => setTimeout(r, ms)); check(); };

  function domQuiet(idle = 400, max = 4000) {
    return new Promise((resolve) => {
      let timer = setTimeout(done, idle);
      const cap = setTimeout(done, max);
      const mo = new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(done, idle); });
      mo.observe(document.documentElement, { childList: true, subtree: true });
      function done() { mo.disconnect(); clearTimeout(timer); clearTimeout(cap); resolve(); }
    });
  }

  // Pause after an action: a fixed delay (the "speed" option), then until the page stops changing.
  const settle = async () => { await sleep(state.opts.delay); await domQuiet(Math.min(400, Math.max(50, state.opts.delay))); check(); };

  async function waitFor(fn, timeout = 10000, what = 'element', every = 150) {
    const end = Date.now() + timeout;
    for (;;) {
      const v = fn();
      if (v) return v;
      if (Date.now() > end) throw new Error(`could not find ${what}`);
      await sleep(every);
    }
  }

  function click(el) {
    try { el.scrollIntoView({ block: 'center' }); } catch (e) { /* ignore */ }
    el.click();
  }

  // A click that changes a setting. In dry-run mode nothing is clicked. Nothing that deletes or
  // removes is ever clicked: Google offers "Turn off and delete activity" next to "Turn off", and
  // "Remove access" next to an app's name. Those are for you to choose, by hand.
  // "Auto-delete" is a period for future deletion, chosen on purpose by the Moderate and Max levels.
  const DESTRUCTIVE = /(?<!auto[- ])\b(delete|deleting|remove|clear|erase)\b/i;
  function act(el, what) {
    const label = say(el);
    if (DESTRUCTIVE.test(label)) throw new Error(`refused to click “${label}”: it deletes or removes something`);
    if (state.opts.dryRun) throw new DryRun(what);
    log('  → ' + what);
    click(el);
  }

  // The one exception: a removal you asked for by ticking its task (linked apps, devices, payment
  // methods, the Gmail security steps). Only a control whose whole name is one of `allowed` is
  // clicked, and never one that deletes activity or history.
  const NEVER = /\b(activity|history|account|all of your|everything|data)\b/i;
  function removeAct(el, allowed, what) {
    const label = norm(say(el)).replace(/,.*$/, '');
    if (!hit(label, allowed, 'exact')) throw new Error(`refused to click “${say(el)}”: not one of the removals this task makes`);
    if (NEVER.test(label) && !/^(remove access|delete link|stop using)/.test(label)) throw new Error(`refused to click “${say(el)}”: it would delete more than this task removes`);
    if (state.opts.dryRun) throw new DryRun(what);
    log('  → ' + what);
    click(el);
  }

  const say = (el) => (el.getAttribute('aria-label') || el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 70);
  // Elements that appeared after the last row clicks: the pop-up a row opened.
  let fresh = [];

  // Clicks a row and reports whether a new dialog or page opened.
  async function openRow(el) {
    const label = say(el);
    if (DESTRUCTIVE.test(label)) throw new Error(`refused to click “${label}”: it deletes or removes something`);
    const before = dialogs().length + '|' + location.href;
    const url = location.href;
    const added = [];
    const collect = (muts) => { for (const m of muts) for (const n of m.addedNodes) if (n.nodeType === 1) added.push(n); };
    const mo = new MutationObserver(collect);
    mo.observe(document.body, { childList: true, subtree: true });
    try {
      click(el);
      await settle();
    } finally {
      collect(mo.takeRecords());
      mo.disconnect();
    }
    if (location.href === url) fresh.push(...added.filter((n) => n.isConnected && !n.contains(el)));
    return before !== dialogs().length + '|' + location.href;
  }

  const OPTION_SEL = '[role="radio"],[role="menuitemradio"],[role="option"],[role="menuitem"],[role="checkbox"],label';
  const GROUP_SEL = '[role="dialog"],[role="menu"],[role="listbox"],[role="radiogroup"]';
  // YouTube's settings switches are toggle buttons: aria-pressed, or a `checked` attribute.
  const SWITCH_SEL = '[role="switch"],[role="checkbox"],input[type="checkbox"],tp-yt-paper-toggle-button';

  const floating = (el) => {
    for (let p = el; p && p !== document.body; p = p.parentElement) {
      if (/^(fixed|absolute)$/.test(getComputedStyle(p).position)) return true;
    }
    return false;
  };

  // Options are only ever picked inside a dialog, menu or radio group, or inside a pop-up
  // that the row just opened, so a same-named link elsewhere on the page ("Friends") can
  // never be clicked.
  const findOption = (needles, mode) => findText(needles, { mode }).filter((el) =>
    el.closest(OPTION_SEL) || el.closest(GROUP_SEL) || (fresh.some((n) => n.contains(el)) && floating(el)));

  function checkedState(el) {
    const holder = el.closest('[role="radio"],[role="menuitemradio"],[role="option"],[role="checkbox"],[role="switch"]');
    if (holder) {
      const v = holder.getAttribute('aria-checked') ?? holder.getAttribute('aria-selected');
      if (v != null) return v === 'true';
    }
    const label = el.closest('label');
    const input = label && label.querySelector('input');
    if (input) return input.checked;
    // The control can sit next to the text instead of around it: the only one in the smallest
    // container around the text is this option's. Two of them means the whole group was reached.
    for (let p = el.parentElement, i = 0; p && p !== document.body && i < 6; p = p.parentElement, i++) {
      const found = p.querySelectorAll('[aria-checked],[aria-selected],input[type="radio"],input[type="checkbox"]');
      if (found.length > 1) break;
      if (found.length === 1) {
        const c = found[0];
        return c.matches('input') ? c.checked : (c.getAttribute('aria-checked') ?? c.getAttribute('aria-selected')) === 'true';
      }
    }
    return null;
  }

  // Selects an option, and reads back what the page then shows:
  //   - shown as selected before: nothing is clicked;
  //   - shown as selected after the click, or the pop-up closed: changed;
  //   - still shown as not selected after the click: changed, with `off` set;
  //   - the page shows no state at all: changed, with `unread` set, because the script cannot tell
  //     whether the option was selected already.
  // With `off` or `unread`, `shown` is what the pop-up looked like, for the log.
  async function choose(needles, mode = 'exact', timeout = 8000) {
    const find = () => findOption(needles, mode)[0];
    await waitFor(find, timeout, `option “${needles[0]}”`);
    return pick(find);
  }

  // The same for an option that is already found. `find` returns it afresh each time: the page may
  // have drawn it again.
  async function pick(find) {
    let el = find();
    if (!el) throw new Error('the option is no longer there');
    const name = say(el);
    const selected = () => { const o = find(); return !!o && checkedState(o) === true; };
    // A pop-up can open before it knows the current choice, with nothing selected yet. Clicking
    // then reports a change on every run. So while no option at all shows as selected, the pop-up
    // gets a moment to show which one is.
    const anySelected = () => {
      const o = find();
      const group = (o && o.closest('[role="radiogroup"],[role="menu"],[role="listbox"],[role="dialog"]')) || topLayer() || document.body;
      return group.querySelector('[aria-checked="true"],[aria-selected="true"],input:checked') !== null;
    };
    if (!selected() && !anySelected()) await waitFor(anySelected, 2500, 'the current choice', 250).catch(() => null);
    if (selected()) return { status: 'already', detail: name };
    el = find() || el;
    const was = snapshot(); // what the pop-up showed before the change, for the log
    act(el, `select “${name}”`);
    await settle();
    const now = find();
    const picked = now ? checkedState(now) : null;
    if (picked === true || !now) return { status: 'changed', detail: name, was };
    return { status: 'changed', detail: name, was, [picked === false ? 'off' : 'unread']: true, shown: snapshot() };
  }

  async function confirmIf(needles = t('confirm')) {
    const layer = topLayer();
    if (!layer) return false;
    const btn = findText(needles, { root: layer }).filter((el) => !el.closest('[aria-disabled="true"],[disabled]')).pop();
    if (!btn) return false;
    act(btn, `confirm with “${say(btn)}”`);
    await settle();
    return true;
  }

  const switchOn = (sw) => {
    if (sw.matches('input')) return sw.checked;
    const v = sw.getAttribute('aria-checked') ?? sw.getAttribute('aria-pressed');
    return v != null ? v === 'true' : sw.hasAttribute('checked') || sw.hasAttribute('active');
  };
  const switchesIn = (root) => [...root.querySelectorAll(SWITCH_SEL)].filter(visible);

  // The switch that belongs to the row containing `el`, if there is one: first the only switch
  // inside a shared container, then the one on the same line of the screen.
  function switchNear(el) {
    for (let p = el, i = 0; p && p !== document.body && i < 12; p = p.parentElement, i++) {
      const found = switchesIn(p);
      if (found.length > 1 || p.textContent.length > 600) break;
      if (found.length === 1) return found[0];
    }
    const r = el.getBoundingClientRect();
    const y = r.top + r.height / 2;
    const near = switchesIn(document.body)
      .map((sw) => { const b = sw.getBoundingClientRect(); return { sw, d: Math.abs(b.top + b.height / 2 - y) }; })
      .filter((x) => x.d <= Math.max(28, r.height))
      .sort((a, b) => a.d - b.d);
    return near.length && (near.length === 1 || near[1].d > near[0].d * 2 + 4) ? near[0].sw : null;
  }

  // What a switch controls: its accessible name, or the text of the row around it.
  function switchLabel(sw) {
    const named = sw.getAttribute('aria-label') ||
      (sw.getAttribute('aria-labelledby') || '').split(/\s+/).map((id) => (document.getElementById(id) || {}).textContent || '').join(' ');
    if (clip(named, 160).length > 3) return clip(named, 160);
    for (let p = sw.parentElement, i = 0; p && p !== document.body && i < 12; p = p.parentElement, i++) {
      if (clip(p.textContent, 400).length > 5) return clip(spacedText(p), 160);
    }
    return '';
  }
  // The text of an element with its pieces kept apart ("Face Groups · See photos…", not "Face GroupsSee photos…").
  function spacedText(el) {
    const parts = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) { const x = clip(n.nodeValue, 200); if (x) parts.push(x); }
    return parts.join(' · ');
  }

  async function setSwitch(sw, on, title) {
    const detail = on ? 'On' : 'Off';
    if (switchOn(sw) === on) return { status: 'already', detail };
    act(sw, `turn ${detail.toLowerCase()} “${say(sw) || clip(switchLabel(sw), 60) || title || 'switch'}”`);
    await settle();
    return { status: 'changed', detail };
  }

  async function closeLayers() {
    for (let i = 0; i < 3; i++) {
      const layer = topLayer();
      if (!layer) return;
      const btn = findLabel(t('close'), layer).pop() || findLabel(t('back'), layer).pop();
      if (btn) click(btn);
      else layer.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
      await settle();
      if (topLayer() === layer) return;
    }
  }

  // ---------------------------------------------------------------------------
  // Navigation
  // ---------------------------------------------------------------------------
  const sameUrl = (a, b) => a.origin === b.origin &&
    a.pathname.replace(/\/+$/, '') === b.pathname.replace(/\/+$/, '') &&
    [...b.searchParams].every(([k, v]) => a.searchParams.get(k) === v);

  function at(url) {
    const here = new URL(location.href);
    if (sameUrl(here, new URL(url))) return true;
    const alias = state.alias[url]; // where Google redirected this URL to last time
    return !!alias && sameUrl(here, new URL(alias));
  }

  async function hardNav(unit) {
    state.navFor = unit.id;
    state.navAt = Date.now();
    await save();
    log(`Opening ${unit.url}`);
    if (MODE === 'console') log('If this panel disappears, run the script again: it continues from here.');
    location.assign(unit.url);
    await new Promise(() => {}); // the page unloads
  }

  async function goto(unit) {
    if (!unit.url) return;
    if (state.navFor === unit.id) { // just arrived for this unit; accept wherever Google sent us
      state.navFor = null;
      if (!state.navKeep && !at(unit.url)) state.alias[unit.url] = location.origin + location.pathname + location.search;
      state.navKeep = false;
      await settle();
      return;
    }
    if (at(unit.url)) return;
    const want = new URL(unit.url);
    const link = [...document.querySelectorAll('a[href]')].find((a) => {
      try { return sameUrl(new URL(a.href), want) && visible(a); } catch (e) { return false; }
    });
    if (link) { // in-page navigation keeps the script alive
      state.navFor = unit.id;
      state.navAt = Date.now();
      await save();
      click(link);
      await waitFor(() => at(unit.url), 8000).catch(() => null);
      if (at(unit.url)) { state.navFor = null; await settle(); return; }
    }
    await hardNav(unit);
  }

  // ---------------------------------------------------------------------------
  // Records, CSV, time estimate
  // ---------------------------------------------------------------------------
  const CSV_COLUMNS = ['task', 'name', 'result', 'action', 'remembered', 'error', 'processed_at', 'dry_run'];

  const clip = (s, n) => (s || '').replace(/\s+/g, ' ').trim().slice(0, n);

  // The first piece of text in an element: a list entry's name without its status line.
  function firstText(el) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const text = clip(n.nodeValue, 80);
      if (text.length > 1) return text;
    }
    return clip(el.textContent, 80);
  }

  // One row of the table of topics, brands and connected apps: shown as the run goes, and in the
  // report. With a key, the entry also goes into the database (unless this is a dry run, which
  // leaves no trace, or remembering is off). `confirmed` says whether the page showed it as done.
  function record(rec, key, confirmed) {
    const row = { ...rec, processed_at: new Date().toISOString(), dry_run: state.opts.dryRun ? 'yes' : 'no' };
    if (key && state.opts.remember && !state.opts.dryRun) {
      const text = (v, n) => clip(v == null ? '' : String(v), n);
      book.set(key, { task: row.task, name: text(row.name, 200), result: text(row.result, 80), at: Date.now(), confirmed: !!confirmed });
      bookDirty = true;
      if (confirmed) row.remembered = 'yes';
    }
    state.records.push(row);
    ui.advertiserRow(row);
    return row;
  }

  // "  [ 12/215] Name → result"
  const advLine = (rec, n, total) => `  [${String(n).padStart(String(total).length)}/${total}] ${rec.name}` +
    ` → ${rec.result}${rec.remembered ? ', remembered' : ''}${rec.error ? ': ' + rec.error : ''}`;

  // Every value in the file comes from Google's pages, and brands and app developers choose their own names.
  // A spreadsheet runs a cell as a formula when it starts with = + - or @ (and their full-width
  // forms), which can leak data or start a program. So:
  //   - a cell that starts with one of those, after any leading spaces, gets an apostrophe in
  //     front, which makes a spreadsheet show it as text;
  //   - control characters, tabs and line breaks become spaces, so a value cannot open a new
  //     cell or line however the file is read;
  //   - every cell is quoted, so a ";" or a tab inside a value cannot split it into a second
  //     cell where the spreadsheet's list separator is not a comma.
  function csvCell(value) {
    let text = value == null ? '' : String(value);
    text = text.replace(/[\u0000-\u001f\u007f\u2028\u2029]+/g, ' ');
    if (/^\s*[=+\-@\uff1d\uff0b\uff0d\uff20]/.test(text)) text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
  }

  function toCsv(rows, columns = CSV_COLUMNS) {
    return '\uFEFF' + [columns, ...rows.map((r) => columns.map((c) => r[c]))]
      .map((r) => r.map(csvCell).join(',')).join('\r\n') + '\r\n';
  }

  // Time per entry of a list, per task, measured as the run goes.
  function tick(id, startedAt) {
    const a = state.timing.adv[id] || (state.timing.adv[id] = { ms: 0, n: 0 });
    a.ms += Date.now() - startedAt;
    a.n++;
  }

  // Remaining time from the pace so far: other steps at their average, list entries at theirs.
  function eta() {
    const tm = state.timing;
    const guess = state.opts.delay * 4 + 2500;
    const perUnit = tm.units ? tm.unitMs / tm.units : guess;
    let ms = 0, unknown = false;
    for (let i = state.idx; i < units.length; i++) {
      const u = units[i];
      if (!u.advertisers) { ms += perUnit; continue; }
      const p = state.adv[u.id], a = tm.adv[u.id];
      if (!p) { unknown = true; continue; } // not counted yet
      ms += Math.max(0, p.total - p.done) * (a && a.n ? a.ms / a.n : guess);
    }
    ui.eta(ms, unknown);
  }

  // What is on screen when a step fails, for the log: enough to correct a label, with
  // email addresses and long numbers removed.
  // `front`: only what a person sees there now (or would after scrolling), not the covered pages
  // of a pop-up: under an opened entry lies its whole list, which would fill the snapshot.
  function snapshot(front, pageOnly) {
    // In Gmail only the settings are ever read: never the inbox, which holds your email.
    if (location.hostname === 'mail.google.com' && !/^#settings\//.test(location.hash)) return `Gmail page ${location.hash.split('/')[0] || ''}, not its settings: not recorded`;
    const layer = pageOnly ? null : topLayer();
    const root = layer || document.querySelector('[role="main"]') || document.body;
    const KIND = '[role]:not([role="main"]):not([role="dialog"]):not([role="none"]):not([role="presentation"]),a,button,h1,h2,h3,h4,label';
    const texts = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const textAllowed = location.hostname !== 'mail.google.com';
    for (let n = textAllowed ? walker.nextNode() : null; n && texts.length < 60; n = walker.nextNode()) {
      const el = n.parentElement;
      const text = clip(n.nodeValue, 70);
      if (text.length < 3 || !el || /^(SCRIPT|STYLE|NOSCRIPT)$/.test(el.tagName) || !visible(el)) continue;
      if (front && !shown(el) && !scrolledOut(el, front)) continue;
      const holder = el.closest(KIND);
      const kind = holder ? `‹${holder.getAttribute('role') || holder.tagName.toLowerCase()}›` : '';
      if (!texts.some((x) => x.startsWith(text))) texts.push(text + kind);
    }
    if (front && texts.length < 3) return snapshot(null, pageOnly); // nothing passes for "in front": show everything
    const named = [...root.querySelectorAll('[role="button"][aria-label],button[aria-label],a[aria-label]')].filter(visible)
      .filter((el) => !/^google account\b/i.test(el.getAttribute('aria-label') || '')).slice(0, 8)
      .map((el) => `button “${clip(el.getAttribute('aria-label'), 30)}”`);
    const controls = [...root.querySelectorAll(`[role="radio"],[role="menuitemradio"],input[type="radio"],${SWITCH_SEL}`)]
      .filter(visible).slice(0, 15)
      // An option that carries its own text is named by it; a bare switch by the label next to it.
      .map((el) => `${el.getAttribute('role') || el.type || el.tagName.toLowerCase()} ${switchOn(el) ? 'on' : 'off'} “${
        clip(el.getAttribute('aria-label') || (/^(radio|menuitemradio|option)$/.test(el.getAttribute('role') || '') && el.textContent) || switchLabel(el), 40)}”`);
    // A pop-up with no controls of its own (a side menu) says little: the page under it is added.
    const under = layer && !controls.length ? ' || under it: ' + snapshot(front, true) : '';
    return (`${layer ? 'pop-up on' : 'page'} ${location.pathname} | text: ${texts.join(' · ')} | controls: ${[...controls, ...named].join(', ') || 'none'}` + under)
      .replace(/[\w.+-]+@[\w.-]*/g, '[email]').replace(/\+?\d[\d\s().-]{6,}\d/g, '[number]').slice(0, under ? 5000 : 2500);
  }

  // ---------------------------------------------------------------------------
  // Tasks
  // ---------------------------------------------------------------------------
  const describe = (v) => (typeof v === 'boolean' ? (v ? 'On' : 'Off') : typeof v === 'number' ? `auto-delete after ${v} months`
    : Array.isArray(v) ? `“${v[0]}”` : String(v));
  const BTN = '[role="button"],button,[role="link"],a[href],[role="menuitem"],[role="menuitemradio"],[role="option"],[role="tab"]';
  const clickable = (el) => (el && (el.closest(BTN) || el)) || null;
  const visibleIn = (list) => list.filter(visible);

  // The part of the page a setting's controls live in: from its label up to the first container
  // that holds a control, never so far up that it holds another setting's label.
  function scopeOf(label) {
    const own = norm(label.textContent);
    const marks = findText(ROWS.filter((x) => x !== own && !own.includes(x)), { root: document.body })
      .filter((el) => !label.contains(el) && !el.contains(label));
    let best = label;
    for (let p = label, i = 0; p && p !== document.body && i < 10; p = p.parentElement, i++) {
      if (i && (p.textContent.length > 3000 || marks.some((x) => p.contains(x)))) break;
      best = p;
      if (switchesIn(p).length || stateButton(p) || visibleIn(findText([...t('turnOff'), ...t('turnOn')], { root: p })).length) return p;
    }
    return best;
  }

  // A button that shows the current state ("On", "Off", "Paused") and opens the choice: its whole
  // text is the state, so a row such as "Auto-delete · Off" is not one.
  function stateButton(root) {
    const words = [...t('on'), ...t('off')];
    return visibleIn(findText(words, { root })).map((el) => el.closest(BTN))
      .find((b) => b && (words.includes(norm(b.textContent)) || words.includes(norm(b.getAttribute('aria-label'))))) || null;
  }
  const singleSwitch = (root) => { const list = switchesIn(root); return list.length === 1 ? list[0] : null; };

  // On (true), off (false), or not shown (null), from what the setting's part of the page shows.
  function readState(scope) {
    const sw = singleSwitch(scope);
    if (sw) return switchOn(sw);
    if (visibleIn(findText(t('turnOff'), { root: scope })).length) return true;
    if (visibleIn(findText(t('turnOn'), { root: scope })).length) return false;
    const btn = stateButton(scope);
    if (btn) return t('on').includes(norm(btn.getAttribute('aria-label')) || norm(firstText(btn)));
    return null;
  }

  // The page the step is on, once its own rows are reached: the rows to open on the way first.
  async function walk(steps = []) {
    for (const step of steps) {
      const el = await waitFor(() => findRow(step), 6000, 'row', 300).catch(() => null);
      if (el) { await openRow(clickable(el)); await waitFor(() => !findRow(step) || !shown(findRow(step)), 3000).catch(() => null); }
    }
  }

  // The "Show more" of a section: the only one in the smallest container around the section's label.
  function revealButton(reveal) {
    const near = findRow(reveal.near, ['exact', 'starts']);
    for (let p = near, i = 0; p && p !== document.body && i < 8; p = p.parentElement, i++) {
      const found = [...p.querySelectorAll(BTN)].filter((b) => visible(b) &&
        hit(norm(b.getAttribute('aria-label') || b.textContent), reveal.open, 'exact'));
      if (found.length > 1) return null; // the whole list of sections was reached
      if (found.length === 1) return found[0];
    }
    return null;
  }

  async function rowOf(s) {
    await walk(s.steps);
    // A row folded away behind "Show more" is only taken by its exact label (Photos also has a line
    // "Manage preferences for Face Groups"), until its section's own "Show more" has been opened.
    const modes = s.reveal ? ['exact'] : undefined;
    let row = await waitFor(() => findRow(s.row, modes), s.reveal ? 4000 : 10000, 'row', 300).catch(() => null);
    if (!row && s.reveal) {
      const open = await waitFor(() => revealButton(s.reveal), 6000, '“Show more”', 300).catch(() => null);
      if (open) {
        await openRow(open);
        row = await waitFor(() => findRow(s.row, ['exact', 'starts']), 8000, 'row', 300).catch(() => null);
      }
    }
    if (!row) throw new RowMissing(`could not find “${s.title}”`);
    return row;
  }

  // "Got it", "OK": the last dialog of a change, which only says it is done.
  async function dismiss() {
    for (let i = 0; i < 2; i++) {
      const layer = topLayer();
      const btn = layer && visibleIn(findText(t('gotIt'), { root: layer })).pop();
      if (!btn) return;
      click(clickable(btn));
      await settle();
    }
  }

  // Turns a history setting (or Personalized ads, or Gemini's History) off. Google offers two
  // ways: "Turn off", and "Turn off and delete activity". Only the first is ever clicked; the
  // second deletes, and act() refuses anything that deletes anyway.
  async function turnOff(s) {
    if (s.id === 'ads_personalized' && adsAreOff()) { state.adsOff = true; return { status: 'already', detail: s.offText }; }
    const row = await rowOf(s);
    const now = historyState(s, row);
    if (now === false) {
      if (s.id === 'ads_personalized') state.adsOff = true;
      return { status: 'already', detail: s.offText || 'Off' };
    }
    if (now === null) {
      const e = new Error('the page does not show whether it is on or off: not changed');
      e.seen = snapshot(new Map());
      throw e;
    }
    const was = snapshot(new Map());
    const scope = scopeOf(row);
    const sw = singleSwitch(scope);
    const direct = visibleIn(findText(t('turnOff'), { root: scope }))[0] || (!savingLink() && pageButton('turnOff'));
    const first = sw || clickable(direct) || stateButton(scope) || savingLink();
    if (!first) throw new Error('found how it is set, but no control to change it');
    if (sw || direct) act(first, `turn off “${s.title}”`);
    else {
      if (state.opts.dryRun) throw new DryRun(`turn off “${s.title}”`);
      if (DESTRUCTIVE.test(say(first))) throw new Error(`refused to click “${say(first)}”: it deletes or removes something`);
      // "Saving your watch history" is a link to the history's controls page. If it loads a new page,
      // the run picks this step up again there, as after any other page change of its own.
      if (first.matches('a[href]')) {
        try {
          if (new URL(first.href).pathname !== location.pathname) { state.navFor = s.id; state.navAt = Date.now(); state.navKeep = true; await save(); }
        } catch (e) { /* not an address */ }
      }
      log(`  → open “${say(first)}”`);
      click(first); // opens the choice; changes nothing yet
    }
    await settle();
    // Then a menu ("Turn off" / "Turn off and delete activity") and a confirmation, in any order.
    const off = () => { const r = findRow(s.row); return !!r && historyState(s, r) === false; };
    const clicked = new Set([first]);
    for (let i = 0; i < 4 && !off(); i++) {
      const roots = [topLayer(), ...document.querySelectorAll('[role="menu"],[role="listbox"]')].filter((x) => x && visible(x));
      // No menu or dialog: the link opened the history's own controls page, with a "Turn off" button on it.
      const onPage = () => visibleIn(findText(t('turnOff'), { root: document.querySelector('[role="main"]') || document.body }))
        .filter((el) => !dialogs().some((d) => d.contains(el)));
      const next = [...roots.flatMap((r) => findText([...t('turnOff'), 'confirm'], { root: r })), ...(roots.length ? [] : onPage())].map(clickable)
        .find((el) => visible(el) && !clicked.has(el));
      if (!next) break;
      clicked.add(next);
      act(next, `confirm with “${say(next)}”`);
      await settle();
    }
    await dismiss();
    if (!(await waitFor(off, 4000).catch(() => false))) {
      const e = new Error('“Turn off” was clicked, but the page still shows it as on');
      e.seen = snapshot(new Map());
      throw e;
    }
    if (s.id === 'ads_personalized') state.adsOff = true;
    return { status: 'changed', detail: s.offText || 'Off', was };
  }

  // "Not saving your YouTube history" / "Saving your Web & App Activity": the line My Activity's
  // product pages show under the title, a link that opens the history's controls. Only read on the
  // page's main part, and only as a whole line, so a sentence that merely mentions saving is not one.
  const statusLines = (words) => visibleIn(findText(words, { root: document.querySelector('[role="main"]') || document.body, mode: 'starts' }))
    .filter((el) => norm(el.textContent).length < 80 && !dialogs().some((d) => d.contains(el)));
  const savingLink = () => clickable(statusLines(t('saving')).find((el) => !hit(norm(el.textContent), t('notSaving'), 'starts')) || null);
  // A history's own controls page (YouTube History's, 2026): one "Turn off" or "Turn on" button on
  // the page, set apart from the title by the subsettings. Only taken when there is exactly one.
  const pageButton = (key) => {
    const list = visibleIn(findText(t(key), { root: document.querySelector('[role="main"]') || document.body }))
      .filter((el) => !dialogs().some((d) => d.contains(el))).map(clickable);
    return list.length === 1 ? list[0] : null;
  };
  function historyState(s, row) {
    const now = readState(scopeOf(row));
    if (now !== null) return now;
    if (statusLines(t('notSaving')).length) return false;
    if (savingLink()) return true;
    if (pageButton('turnOff')) return true;
    if (pageButton('turnOn')) return false;
    return null;
  }

  const adsAreOff = () => !!state.adsOff || findText(t('adsOff'), { mode: 'includes' }).some(visible);

  // "Auto-delete activity older than N months". A shorter period than `months` is left as it is.
  async function autoDelete(s, months) {
    const historyRow = await rowOf(s); // the history setting is on this page
    const find = () => findRow(['auto-delete', 'auto delete', 'choose an auto-delete option']);
    const label = await waitFor(find, 8000, 'auto-delete', 300).catch(() => null);
    if (!label) throw new RowMissing(`could not find “Auto-delete” for ${s.title}`);
    const period = () => {
      for (let p = find(), i = 0; p && i < 5; p = p.parentElement, i++) {
        if (p.textContent.length > 600) break; // past the setting's own part of the page
        const m = norm(p.textContent).match(/older than (\d+) months|auto-delete \((\d+) months?\)/);
        if (m) return Number(m[1] || m[2]);
      }
      return 0; // off, or not shown
    };
    const was = period();
    if (was && was <= months) return { status: 'already', detail: `deleting activity older than ${was} months` };
    const notApplicable = () => {
      for (let p = find(), i = 0; p && i < 4 && p.textContent.length <= 600; p = p.parentElement, i++) if (hit(norm(p.textContent), t('notApplicable'), 'includes')) return true;
      return false;
    };
    if (!was && (notApplicable() || statusLines(t('notSaving')).length || historyState(s, historyRow) === false)) {
      return { status: 'info', detail: 'the history is off, so nothing is saved to auto-delete' };
    }
    const now = was ? `now ${was} months` : 'now off';
    if (state.opts.dryRun) throw new DryRun(`set auto-delete to ${months} months (${now})`);
    await openRow(clickable(label));
    const layer = () => topLayer() || document.body;
    // The choice "Auto-delete activity older than", then the period, then Next and Confirm.
    const choice = findOption(['auto-delete activity older than*', 'auto-delete activity older than', 'delete activity older than*'], 'exact')[0];
    if (choice) await pick(() => findOption(['auto-delete activity older than*', 'auto-delete activity older than', 'delete activity older than*'], 'exact')[0]);
    const want = `${months} months`;
    const select = [...layer().querySelectorAll('select')].find(visible);
    if (select) {
      const opt = [...select.options].find((o) => norm(o.textContent) === want);
      if (!opt) throw new Error(`the period list has no “${want}”`);
      log(`  → choose “${want}”`);
      select.value = opt.value;
      select.dispatchEvent(new Event('input', { bubbles: true }));
      select.dispatchEvent(new Event('change', { bubbles: true }));
      await settle();
    } else {
      const box = [...layer().querySelectorAll('[role="combobox"],[aria-haspopup="listbox"]')].find(visible);
      if (box) { click(box); await settle(); }
      await choose([want]);
    }
    for (const step of [t('next'), t('confirm')]) {
      const btn = visibleIn(findText(step, { root: layer() })).map(clickable).filter((el) => !el.closest('[aria-disabled="true"],[disabled]')).pop();
      if (btn) { act(btn, `confirm with “${say(btn)}”`); await settle(); }
    }
    await dismiss();
    const after = await waitFor(() => period() || null, 4000).catch(() => 0);
    if (after !== months) {
      const e = new Error(`auto-delete was set, but the page then showed ${after ? after + ' months' : 'no period'}`);
      e.seen = snapshot(new Map());
      throw e;
    }
    return { status: 'changed', detail: `deleting activity older than ${months} months (was ${was ? was + ' months' : 'off'})`, was: '' };
  }

  // A switch or checkbox. On the phone number page the options are behind the number itself.
  async function applySwitch(s, value) {
    let row = s.phone ? await waitFor(() => findRow(s.row), 2500, 'row', 300).catch(() => null) : null;
    if (!row && s.phone) { // the options of a phone number are on the number's own page
      const number = await waitFor(() => [...document.querySelectorAll(BTN)].find((el) => visible(el) &&
        /\+?\d[\d\s().-]{6,}\d/.test(el.textContent) && el.textContent.length < 80), 6000).catch(() => null);
      if (!number) throw new RowMissing(`could not find “${s.title}”`);
      await openRow(clickable(number));
    }
    // A page that says in words that it is off (offWhen) needs no switch.
    const offNow = () => value === false && s.offWhen && findText(s.offWhen, { mode: 'includes' }).some(visible);
    if (!row) row = await rowOf(s).catch((e) => { if (offNow()) return null; throw e; });
    const sw = row && (switchNear(row) || singleSwitch(scopeOf(row)));
    if (!sw && offNow()) return { status: 'already', detail: 'Off (the page says you get non-personalized recommendations)' };
    if (!sw) throw new Error(`found “${s.title}”, but no switch next to it`);
    const r = await setSwitch(sw, value, s.title);
    if (r.status !== 'changed') return r;
    const words = [...(s.confirm || []), ...t('turnOff'), ...t('confirm')];
    const removal = s.removeConfirm || [];
    // Some confirmations take a moment to appear (Google Photos' "Delete all face groups?").
    if (s.waitConfirm) {
      const shown = await waitFor(() => { const l = topLayer(); return l && visibleIn(findText([...words, ...removal], { root: l, mode: 'exact' })).length; }, 5000, 'the confirmation', 250).catch(() => null);
      if (!shown) log(`  no confirmation appeared; the page showed: ${snapshot(new Map())}`);
    }
    // A setting whose own confirmation deletes (face groups: "Delete face groups"), in a task you
    // ticked knowing it does: exactly that button, through the removal guard.
    const layer = removal.length && topLayer();
    const del = layer && visibleIn(findText(removal, { root: layer, mode: 'exact' })).map(clickable).filter(enabled).pop();
    if (del) {
      removeAct(del, removal, `confirm with “${say(del)}”`);
      await settle();
    } else if (!(await confirmIf(words)) && s.confirm) {
      // A page with its own Save button, not a dialog.
      const btn = visibleIn(findText(s.confirm)).map(clickable).filter((el) => !el.closest('[aria-disabled="true"],[disabled]')).pop();
      if (btn) { act(btn, `confirm with “${say(btn)}”`); await settle(); }
    }
    await dismiss();
    const back = await waitFor(() => { const again = findRow(s.row); const now = again && (switchNear(again) || singleSwitch(scopeOf(again))); return now && switchOn(now) === value; }, 4000).catch(() => false);
    if (!back) {
      const e = new Error(`switched ${value ? 'on' : 'off'}, but the page then showed it as ${value ? 'off' : 'on'}`);
      e.seen = snapshot(new Map());
      throw e;
    }
    return r;
  }

  // My Ad Center → Manage privacy → Activity used to personalize ads.
  async function adActivity() {
    await waitFor(() => findRow(AD_ACTIVITY.flatMap((x) => x.row)) || adsAreOff(), 10000).catch(() => null);
    const notes = [], changed = [], would = [];
    for (const item of AD_ACTIVITY) {
      check();
      const row = findRow(item.row);
      if (!row) continue;
      try {
        const r = await applySwitch({ ...item, title: item.name }, false);
        (r.status === 'changed' ? changed : notes).push(r.status === 'changed' ? item.name : `${item.name}: off`);
      } catch (e) {
        if (!(e instanceof DryRun)) throw e;
        would.push(item.name);
      }
    }
    if (!changed.length && !notes.length && !would.length) {
      if (adsAreOff()) return { status: 'info', detail: NOT_WHILE_OFF };
      throw new RowMissing('could not find “Activity used to personalize ads”');
    }
    if (would.length) return { status: 'dry', detail: `would turn off: ${would.join(' · ')}${notes.length ? `; ${notes.join(' · ')}` : ''}` };
    return changed.length ? { status: 'changed', detail: `turned off: ${changed.join(' · ')}${notes.length ? `; ${notes.join(' · ')}` : ''}` }
      : { status: 'already', detail: notes.join(' · ') };
  }

  // My Ad Center → Manage privacy → Categories used to show you ads: each category has its own
  // page with a switch. Turning one off deletes what Google inferred for it.
  async function adCategories() {
    const HEAD = ['categories used to show you ads', 'categories used to personalize your ads', 'categories used to personalize ads'];
    const head = await waitFor(() => findRow(HEAD) || (adsAreOff() ? 'off' : null), 10000).catch(() => null);
    if (head === 'off' || (!head && adsAreOff())) return { status: 'info', detail: NOT_WHILE_OFF };
    if (!head) throw new RowMissing('could not find “Categories used to show you ads”');
    const items = () => {
      const start = findRow(HEAD);
      if (!start) return [];
      const after = (el) => start.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING;
      const heads = [...document.querySelectorAll('h1,h2,h3,[role="heading"]')].filter((el) => visible(el) && after(el) && !el.contains(start));
      const end = heads[0];
      return [...document.querySelectorAll('a[href],[role="link"],[role="button"]')].filter((el) => visible(el) && after(el) &&
        (!end || (el.compareDocumentPosition(end) & Node.DOCUMENT_POSITION_FOLLOWING)) && firstText(el).length > 1 && el.textContent.length < 120 &&
        !t('back').includes(norm(firstText(el))));
    };
    const names = [...new Set(items().map((el) => firstText(el)))];
    if (!names.length) return { status: 'info', detail: 'no categories are listed for your account' };
    const off = [], changed = [], would = [], failed = [];
    for (const name of names) {
      check();
      const el = items().find((x) => firstText(x) === name);
      if (!el) { failed.push(name); continue; }
      const inline = switchNear(el);
      if (inline && !el.contains(inline) && singleSwitch(el.parentElement) === inline) { // the switch is in the list itself
        if (!switchOn(inline)) { off.push(name); continue; }
        try { act(inline, `turn off “${name}”`); await settle(); await confirmIf([...t('turnOff'), ...t('confirm')]); await dismiss(); changed.push(name); } catch (e) {
          if (!(e instanceof DryRun)) throw e;
          would.push(name);
        }
        continue;
      }
      await openRow(el);
      const sw = await waitFor(() => singleSwitch(topLayer() || document.querySelector('[role="main"]') || document.body), 5000).catch(() => null);
      if (!sw) failed.push(name);
      else if (!switchOn(sw)) off.push(name);
      else {
        try {
          act(sw, `turn off “${name}”`);
          await settle();
          await confirmIf([...t('turnOff'), ...t('confirm')]);
          await dismiss();
          changed.push(name);
        } catch (e) {
          if (!(e instanceof DryRun)) throw e;
          would.push(name);
        }
      }
      // Back to the list: the page's own Back, or the browser's.
      if (!(await waitFor(() => findRow(HEAD), 300).catch(() => null))) {
        const back = visibleIn(findLabel(t('back'))).pop();
        if (back) click(back); else history.back();
        await settle();
        await waitFor(() => findRow(HEAD), 6000).catch(() => null);
      }
    }
    const parts = [];
    if (would.length) parts.push(`${would.length} would be turned off (${would.join(' · ')})`);
    if (changed.length) parts.push(`${changed.length} turned off (${changed.join(' · ')})`);
    if (off.length) parts.push(`${off.length} already off`);
    if (failed.length) parts.push(`${failed.length} could not be read (${failed.join(' · ')}): check those by hand`);
    const status = would.length ? 'dry' : failed.length && !changed.length ? 'manual' : changed.length ? 'changed' : 'already';
    return { status, detail: parts.join(', ') };
  }

  // My Ad Center → Customize ads → Sensitive: a switch per category. Google's help says to "select
  // the toggle next to each topic you'd like to limit", so on means limited, unless the switch's
  // own name says otherwise ("Allow", "Show"). A switch whose meaning cannot be read is left alone.
  async function sensitive() {
    const tab = await waitFor(() => visibleIn(findText(['sensitive'])).map(clickable)[0] || (adsAreOff() ? 'off' : null), 10000).catch(() => null);
    if (tab === 'off' || (!tab && adsAreOff())) return { status: 'info', detail: NOT_WHILE_OFF };
    if (!tab) throw new RowMissing('could not find the “Sensitive” tab');
    click(tab);
    await settle();
    await waitFor(() => findRow(SENSITIVE), 6000).catch(() => null);
    const limited = [], changed = [], would = [], unclear = [], missing = [];
    for (const name of SENSITIVE) {
      check();
      const row = findRow([name]);
      const sw = row && switchNear(row);
      if (!sw) { missing.push(name); continue; }
      const means = norm(sw.getAttribute('aria-label') || '');
      const want = /\ballow|\bshow\b|\bsee more\b/.test(means) ? false : /limit|fewer|less|block/.test(means) || !means ? true : null;
      if (want === null) { unclear.push(name); continue; }
      if (switchOn(sw) === want) { limited.push(name); continue; }
      try {
        act(sw, `limit ads about “${name}”`);
        await settle();
        await confirmIf();
        changed.push(name);
      } catch (e) {
        if (!(e instanceof DryRun)) throw e;
        would.push(name);
      }
    }
    if (missing.length === SENSITIVE.length) throw new RowMissing('the “Sensitive” tab shows none of the sensitive categories');
    const parts = [];
    if (would.length) parts.push(`would limit ${would.join(' · ')}`);
    if (changed.length) parts.push(`limited ${changed.join(' · ')}`);
    if (limited.length) parts.push(`${limited.length} already limited`);
    if (unclear.length) parts.push(`not changed, the switch does not say what it does: ${unclear.join(' · ')}`);
    if (missing.length) parts.push(`not shown: ${missing.join(' · ')}`);
    const status = would.length ? 'dry' : unclear.length ? 'manual' : changed.length ? 'changed' : 'already';
    return { status, detail: parts.join(', ') };
  }

  // My Ad Center → Customize ads → Topics and Brands: "fewer ads" for each one. Works like a list
  // of advertisers: a count and a bar, one line and one table row per entry, and remembered.
  const FEWER = /\bfewer\b|\bless\b|^[−–-]$|\bminus\b/;
  async function runFewer() {
    await waitFor(() => findText(['topics', 'brands']).some(visible) || adsAreOff(), 10000).catch(() => null);
    if (adsAreOff()) return { status: 'info', detail: NOT_WHILE_OFF };
    const prog = state.adv.topics || (state.adv.topics = { done: 0, total: 0, skipped: 0, noun: 'Topics and brands' });
    const count = state.topicsCount || (state.topicsCount = { changed: 0, same: 0, dry: 0, known: 0, failed: 0 });
    const done = new Set(state.topicsDone || []);
    const control = (el) => FEWER.test(norm(el.getAttribute('aria-label') || '')) || FEWER.test(norm(el.textContent));
    for (const tab of ['topics', 'brands']) {
      check();
      const tabEl = visibleIn(findText([tab])).map(clickable).find((el) => el.matches('[role="tab"],[role="button"],button,a[href]'));
      if (!tabEl) continue;
      click(tabEl);
      await settle();
      for (let i = 0; i < 30; i++) { // the whole list first, so the bar has its total
        const more = visibleIn(findText(t('seeMore'))).map(clickable)[0];
        if (!more) break;
        click(more);
        await settle();
      }
      const buttons = () => [...document.querySelectorAll('[role="button"],button')].filter((b) => visible(b) && control(b));
      const nameOf = (b) => {
        const card = b.closest('[role="listitem"],li') || b.parentElement;
        return clip(firstText(card === b ? b.parentElement : card).replace(/^(show )?(fewer|more) ads( about)?\s*/i, ''), 80);
      };
      const names = [...new Set(buttons().map(nameOf).filter(Boolean))];
      prog.total = Math.max(prog.total, done.size + names.filter((n) => !done.has(`${tab}:${norm(n)}`)).length);
      ui.advertisers(prog);
      for (const name of names) {
        check();
        const key = `${tab}:${norm(name)}`;
        if (done.has(key)) continue;
        const started = Date.now();
        const b = buttons().find((x) => nameOf(x) === name);
        const kind = tab === 'topics' ? 'topic' : 'brand';
        let result, outcome;
        const known = state.opts.skipKnown && (book.get(`${kind}:${norm(name)}`) || {}).confirmed === true;
        if (!b) { outcome = 'failed'; result = 'failed'; } else if (known) { outcome = 'known'; result = 'skipped (remembered from an earlier run)'; } else if (b.getAttribute('aria-pressed') === 'true' || /fewer ads$/.test(norm(b.closest('[role="listitem"],li')?.textContent || ''))) {
          outcome = 'same'; result = 'already “fewer ads”';
        } else {
          try {
            act(b, `fewer ads: ${name}`);
            await settle();
            const now = buttons().find((x) => nameOf(x) === name);
            outcome = !now || now.getAttribute('aria-pressed') !== 'false' ? 'changed' : 'failed';
            result = outcome === 'changed' ? 'set to “fewer ads”' : '“fewer” clicked, not shown as set afterwards';
          } catch (e) {
            if (!(e instanceof DryRun)) throw e;
            outcome = 'dry'; result = 'would be set to “fewer ads” (dry run)';
          }
        }
        count[outcome === 'same' ? 'same' : outcome] = (count[outcome === 'same' ? 'same' : outcome] || 0) + 1;
        if (outcome === 'known') prog.skipped = (prog.skipped || 0) + 1;
        done.add(key);
        state.topicsDone = [...done];
        prog.done = done.size;
        prog.total = Math.max(prog.total, prog.done);
        const rec = record({ task: kind, name, result, action: outcome === 'changed' ? 'clicked “fewer ads”' : 'none', remembered: outcome === 'known' ? 'yes' : undefined },
          outcome === 'known' ? null : `${kind}:${norm(name)}`, outcome === 'changed' || outcome === 'same');
        if (outcome !== 'known') log(advLine(rec, prog.done, prog.total));
        tick('topics', started);
        ui.advertisers(prog);
        eta();
        await save();
      }
    }
    if (!done.size) {
      const e = new Error('no topics or brands with a “fewer ads” control were found');
      e.seen = snapshot(new Map());
      throw e;
    }
    if (count.known) log(`  ${count.known} topics and brands skipped: remembered from earlier runs`);
    const tail = (count.same ? `, ${count.same} already “fewer ads”` : '') + (count.known ? `, ${count.known} skipped as remembered` : '') +
      (count.failed ? `, ${count.failed} could not be handled` : '');
    if (state.opts.dryRun) return { status: 'dry', detail: `${count.dry} topics and brands would be set to “fewer ads”${tail}` };
    return { status: count.changed ? 'changed' : 'already', detail: `${count.changed} topics and brands set to “fewer ads”${tail}` };
  }

  // The 2026 page, "Review your linked apps": one link per app, between that heading and the next
  // one ("Discover & link apps", whose links are suggestions, not apps you use).
  function linkedApps() {
    const start = findRow(['review your linked apps', 'your connections to third-party apps & services', 'your connections to third-party apps and services'], ['exact', 'starts']) ||
      findRow(['linked apps'], ['exact']);
    if (!start) return [];
    const after = (a, b) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
    const end = [...document.querySelectorAll('h1,h2,h3,[role="heading"]')].find((h) => visible(h) && after(start, h) && !h.contains(start));
    const SKIP = /^(learn|discover|see all|show|view|manage|sign-in settings|help|privacy|terms|about)\b/;
    // An app's link stays on the Google Account; the page's footer (Privacy, Terms, About) does not count.
    const ownPage = (a) => { try { return new URL(a.href).hostname === location.hostname; } catch (e) { return false; } };
    return [...new Set([...document.querySelectorAll('a[href]')].filter((a) => visible(a) && after(start, a) && (!end || after(a, end)) &&
      ownPage(a) && !a.closest('footer,[role="contentinfo"]'))
      .map((a) => firstText(a)).filter((x) => x.length > 1 && x.length < 80 && !SKIP.test(norm(x))))];
  }

  // Google Account → Security → Your connections to third-party apps & services. Read only.
  async function connections() {
    const APP = 'a[href*="/connections/link"],a[href*="/connections/overview"],a[href*="/permissions/"],a[href*="connections/app"]';
    const NONE = ["you don't have any connections", 'no connections', "you haven't connected"];
    await waitFor(() => document.querySelector(APP) || linkedApps().length || findText(NONE, { mode: 'includes' }).some(visible), 10000).catch(() => null);
    for (let i = 0; i < 10; i++) { // "See all", "Show more"
      const more = visibleIn(findText([...t('seeMore'), 'see all connections', 'see all'])).map(clickable)[0];
      if (!more || more.matches('a[href]')) break;
      click(more);
      await settle();
    }
    let names = [...new Set([...document.querySelectorAll(APP)].filter(visible).map((a) => firstText(a)).filter((x) => x.length > 1))];
    if (!names.length) names = linkedApps();
    if (!names.length) {
      if (findText(NONE, { mode: 'includes' }).some(visible)) return { status: 'info', detail: 'no third-party apps or services are connected to your account' };
      throw new RowMissing('could not read the list of connected apps');
    }
    for (const name of names) record({ task: 'connection', name, result: 'has access', action: 'none' });
    return { status: 'manual', detail: `${names.length} app${names.length > 1 ? 's and services have' : ' or service has'} access to your account: ${names.slice(0, 40).join(' · ')}${names.length > 40 ? ' …' : ''}. Remove the ones you no longer use` };
  }

  // A choice among options (About me: "Only you", "Anyone"): the row opens it, the option is picked,
  // then saved or confirmed if the page asks.
  async function applyChoice(s, value) {
    const row = await rowOf(s);
    const buttons = choiceButtons(row, value);
    if (buttons) return chooseButton(s, row, value, buttons);
    if (!findOption(value, 'exact')[0]) await openRow(clickable(row));
    const r = await choose(value, 'exact');
    if (r.status !== 'changed') return { status: 'already', detail: describe(value) };
    const words = [...(s.confirm || []), ...t('confirm')];
    if (!(await confirmIf(words))) {
      const btn = visibleIn(findText(words)).map(clickable).filter((el) => !el.closest('[aria-disabled="true"],[disabled]')).pop();
      if (btn) { act(btn, `confirm with “${say(btn)}”`); await settle(); }
    }
    await dismiss();
    if (r.off) {
      const e = new Error(`“${r.detail}” was chosen, but the page then showed another choice`);
      e.seen = r.shown;
      throw e;
    }
    return { status: 'changed', detail: describe(value), was: r.was };
  }

  // Choices drawn as a row of plain buttons ("Only you", "Your organization", "Anyone") whose state
  // is in their name: "Only you, selected" / "Anyone, unselected", or aria-pressed. Found in the
  // smallest container under the question that holds all of them.
  const buttonPicked = (b) => {
    const v = b.getAttribute('aria-pressed') ?? b.getAttribute('aria-checked') ?? b.getAttribute('aria-selected');
    if (v != null) return v === 'true';
    const name = norm(b.getAttribute('aria-label') || '');
    return /,\s*selected$/.test(name) ? true : /,\s*(unselected|not selected)$/.test(name) ? false : null;
  };
  const buttonName = (b) => norm(firstText(b)) || norm(b.getAttribute('aria-label') || '').replace(/,\s*(un|not )?selected$/, '');
  function choiceButtons(row, value) {
    for (let p = row.parentElement, i = 0; p && p !== document.body && i < 6; p = p.parentElement, i++) {
      const list = [...p.querySelectorAll('[role="button"],button')].filter((b) => visible(b) && b.textContent.length < 60);
      const want = list.filter((b) => value.includes(buttonName(b)));
      if (want.length === 1 && list.filter((b) => buttonPicked(b) !== null).length >= 2) return { want: want[0], list };
      if (p.textContent.length > 1500) break;
    }
    return null;
  }
  async function chooseButton(s, row, value, { want }) {
    const name = say(want).replace(/,\s*(un|not )?selected$/i, '');
    if (buttonPicked(want)) return { status: 'already', detail: describe(value) };
    act(want, `select “${name}”`);
    await settle();
    await dismiss();
    const again = findRow(s.row);
    const now = again && choiceButtons(again, value);
    if (!now || !buttonPicked(now.want)) {
      const e = new Error(`“${name}” was clicked, but the page then did not show it as selected`);
      e.seen = snapshot(new Map());
      throw e;
    }
    return { status: 'changed', detail: describe(value) };
  }

  // Gmail → Settings → General: the Workspace smart features (a dialog with two switches and its own
  // Save), then the "Smart features" checkbox, saved with "Save Changes", after which Gmail asks
  // to reload. Before that last click the result is kept in the saved run: the step runs again
  // after the reload, checks the page, and reports it.
  async function gmailSmart() {
    const G = GMAIL;
    const carried = state.carry[G.id];
    if (!/^#settings\/general\b/.test(location.hash)) { location.hash = '#settings/general'; await settle(); }
    const box = () => { const row = findRow(G.checkbox.row); return row && (switchNear(row) || singleSwitch(scopeOf(row))); };
    await waitFor(() => box() || findRow(G.manage), 20000, 'Gmail’s settings', 400).catch(() => null);
    const changed = [], would = [], off = [], missing = [];
    if (carried && typeof carried === 'object') { // back after Gmail's reload
      delete state.carry[G.id];
      const sw = box();
      if (sw && switchOn(sw)) {
        const e = new Error('“Save Changes” was clicked and Gmail reloaded, but smart features still show as on');
        e.seen = snapshot(new Map());
        throw e;
      }
      return { status: 'changed', detail: clip(String(carried.detail || 'turned off'), 300) };
    }
    // The Workspace smart features.
    const manage = findRow(G.manage);
    if (!manage) missing.push('Google Workspace smart features');
    else {
      await openRow(clickable(manage));
      await waitFor(() => topLayer(), 5000).catch(() => null);
      let dirty = false;
      for (const item of G.workspace) {
        check();
        const row = findRow(item.row);
        const sw = row && (switchNear(row) || singleSwitch(scopeOf(row)));
        if (!sw) { missing.push(item.name); continue; }
        if (!switchOn(sw)) { off.push(item.name); continue; }
        if (state.opts.dryRun) { would.push(item.name); continue; }
        act(sw, `turn off “${item.name}”`);
        await settle();
        if (switchOn(sw)) { missing.push(`${item.name} (did not switch off)`); continue; }
        changed.push(item.name);
        dirty = true;
      }
      const layer = topLayer();
      const saveBtn = layer && visibleIn(findText(['save', 'done'], { root: layer })).map(clickable).filter((el) => !el.closest('[aria-disabled="true"],[disabled]')).pop();
      if (dirty && saveBtn) { act(saveBtn, `confirm with “${say(saveBtn)}”`); await settle(); } else if (dirty) missing.push('the Save button of the Workspace dialog');
      await closeLayers();
    }
    // The Gmail checkbox.
    const sw = box();
    const parts = () => [would.length && `would turn off: ${would.join(' · ')}`, changed.length && `turned off: ${changed.join(' · ')}`,
      off.length && `already off: ${off.join(' · ')}`, missing.length && `not found: ${missing.join(' · ')}`].filter(Boolean).join('; ');
    if (!sw) missing.push(G.checkbox.name);
    else if (!switchOn(sw)) off.push(G.checkbox.name);
    else if (state.opts.dryRun) would.push(G.checkbox.name);
    else {
      changed.push(G.checkbox.name);
      state.carry[G.id] = { detail: parts() }; // the next click may already reload Gmail
      await save();
      act(sw, `untick “${G.checkbox.name}”`);
      await settle();
      // Gmail asks at once to "Turn off and reload". If it does not, the page's "Save Changes" saves it.
      const reloadBtn = () => { const layer = topLayer(); return layer && visibleIn(findText(G.reload, { root: layer })).map(clickable).pop(); };
      if (!(await waitFor(reloadBtn, 3000).catch(() => null))) {
        const btn = visibleIn(findText(G.saveChanges)).map(clickable).filter((el) => !el.closest('[aria-disabled="true"],[disabled]')).pop();
        if (!btn) { delete state.carry[G.id]; throw new Error('unticked “Smart features”, but Gmail offered neither “Turn off and reload” nor “Save Changes”: check it by hand'); }
        act(btn, `confirm with “${say(btn)}”`);
        await settle();
      }
      const reload = reloadBtn();
      if (reload) { act(reload, `confirm with “${say(reload)}”`); await settle(); }
      await sleep(4000); // Gmail reloads now; the step goes on after the reload
      delete state.carry[G.id]; // it did not reload: check the page as it is
      if (box() && switchOn(box())) {
        const e = new Error('“Save Changes” was clicked, but smart features still show as on');
        e.seen = snapshot(new Map());
        throw e;
      }
    }
    if (!changed.length && !would.length && !off.length) throw new RowMissing('could not find Gmail’s smart features settings');
    const status = would.length ? 'dry' : missing.length ? 'manual' : changed.length ? 'changed' : 'already';
    return { status, detail: parts() };
  }

  // ---------------------------------------------------------------------------
  // Gmail security, removal tasks, location sharing, security review
  // ---------------------------------------------------------------------------
  const mainRoot = () => document.querySelector('[role="main"]') || document.body;
  const enabled = (el) => !el.closest('[aria-disabled="true"],[disabled]');
  // The first email address in an element, read one piece of text at a time, so that the next word
  // on the page ("edit info") is never taken for part of the address.
  function emailIn(el) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const m = n.nodeValue.match(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/);
      if (m) return m[0];
    }
    return '';
  }
  // Addresses in the report and the log keep their first letter and their domain: a***@example.com.
  const maskEmail = (text) => String(text || '').replace(/([\w.+-])[\w.+-]*@([\w-]+\.[\w.-]+)/g, '$1***@$2');
  // What a step kept across a page reload of its own (Gmail's "Save Changes"), taken once.
  const takeCarry = (id) => { const c = state.carry[id]; delete state.carry[id]; return c && typeof c === 'object' ? c : null; };
  // A recommendation for the report, from what a step read. Kept with the run.
  const recommend = (text) => { if (!state.recs.includes(text)) state.recs.push(text); };

  // Gmail → Settings → a tab, and the section asked for in it.
  async function gmailTab(tab, section) {
    const want = '#settings/' + tab;
    if (location.hash !== want) { location.hash = want; await settle(); }
    return waitFor(() => findRow(section, ['exact', 'starts']) || (location.hash === want && settingsInputs().length), 15000, `Gmail’s “${tab}” settings`, 400).catch(() => null);
  }
  // A section of a Gmail settings tab: the table row its label starts.
  function sectionBox(section) {
    const label = findRow(section, ['exact', 'starts']);
    if (!label) return null;
    const row = label.closest('tr');
    if (row) return row;
    let box = label;
    for (let p = label.parentElement, i = 0; p && p !== document.body && i < 4 && p.textContent.length < 3000; p = p.parentElement, i++) box = p;
    return box;
  }
  // The input a label stands for: inside it, or named by its "for".
  const inputOf = (el) => {
    const label = el.closest('label');
    if (label && label.htmlFor) return document.getElementById(label.htmlFor);
    if (label) return label.querySelector('input,select');
    return el.closest('tr,div') && el.closest('tr,div').querySelector('input[type="radio"],input[type="checkbox"]');
  };
  // The visible radio buttons and checkboxes of the settings tab, and the text each one stands for.
  const settingsInputs = () => [...document.querySelectorAll('input[type="radio"],input[type="checkbox"]')].filter(visible);
  function labelOf(input) {
    if (input.id) {
      const l = [...document.querySelectorAll('label[for]')].find((x) => x.htmlFor === input.id);
      if (l) return norm(l.textContent);
    }
    const wrap = input.closest('label');
    if (wrap) return norm(wrap.textContent);
    if (input.getAttribute('aria-label')) return norm(input.getAttribute('aria-label'));
    let text = '';
    for (let n = input.nextSibling; n && text.length < 160; n = n.nextSibling) {
      if (n.nodeType === 1 && n.matches('input')) break;
      text += n.textContent;
    }
    return norm(text);
  }
  // A choice among Gmail's radio buttons, found by its own label ("Disable POP"), in the group (same
  // name) that also holds `group` ("Enable POP for…"), so that a bare "Off" is never another setting's.
  function gmailRadio(s) {
    const radios = settingsInputs().filter((r) => r.type === 'radio');
    const inGroup = (r) => radios.some((o) => o !== r && o.name === r.name && hit(labelOf(o), s.group, 'starts'));
    const input = radios.find((r) => hit(labelOf(r), s.option, 'exact') && (!s.group || inGroup(r)));
    if (input) return { input, done: input.checked === true };
    const group = radios.filter((r) => hit(labelOf(r), s.group || [], 'starts'));
    const siblings = radios.filter((r) => group.some((g) => g.name === r.name));
    if (group.length && s.noneChecked && siblings.every((r) => !r.checked)) return { input: null, done: true, note: s.noneChecked };
    if (!group.length && s.absent) return { input: null, done: true, note: s.absent };
    return null;
  }
  // The current state of a Gmail setting: { input, done } or null when not on the page.
  function gmailRead(s) {
    if (s.type === 'radio') return gmailRadio(s);
    const box = sectionBox(s.section);
    if (!box) return null;
    if (s.type === 'select') {
      const sel = [...box.querySelectorAll('select')].find(visible);
      if (!sel) return null;
      const opt = [...sel.options].find((o) => hit(norm(o.textContent), s.option, 'exact'));
      if (!opt) return null;
      return { input: sel, opt, done: sel.value === opt.value };
    }
    const label = visibleIn(findText(s.row, { root: box, mode: 'starts' }))[0];
    const input = label && inputOf(label);
    if (!input) return null;
    return { input, done: s.type === 'radio' ? input.checked === true : input.checked === s.value };
  }
  // "Save Changes" at the bottom of the tab. Gmail may reload after it: what was done is kept for the
  // step to report when it runs again after the reload.
  async function gmailSave(id, detail) {
    const btn = visibleIn(findText(['save changes'], { root: document.body, mode: 'exact' })).map(clickable).filter(enabled).pop();
    if (!btn) throw new Error('changed, but found no “Save Changes” button: nothing was saved');
    state.carry[id] = { detail };
    await save();
    act(btn, 'confirm with “Save Changes”');
    await settle();
    await sleep(2500);
    delete state.carry[id];
    await save();
  }
  async function gmailSetting(s) {
    const carried = takeCarry(s.id);
    if (!(await gmailTab(s.tab, s.section))) throw new RowMissing(`could not find “${s.title}”`);
    const r = await waitFor(() => gmailRead(s), 8000, s.title, 400).catch(() => null);
    if (!r) throw new RowMissing(`could not find “${s.done}” for ${s.title}`);
    if (r.done) return carried ? { status: 'changed', detail: s.done } : { status: 'already', detail: r.note || s.done };
    if (carried) {
      const e = new Error('“Save Changes” was clicked and Gmail reloaded, but the setting shows unchanged');
      e.seen = snapshot(new Map());
      throw e;
    }
    if (state.opts.dryRun) throw new DryRun(`set “${s.done}”`);
    if (s.type === 'select') {
      log(`  → choose “${s.done}”`);
      r.input.value = r.opt.value;
      r.input.dispatchEvent(new Event('input', { bubbles: true }));
      r.input.dispatchEvent(new Event('change', { bubbles: true }));
    } else act(r.input, `${s.type === 'radio' ? 'select' : 'tick'} “${s.done}”`);
    await settle();
    await gmailSave(s.id, s.done);
    await gmailTab(s.tab, s.section);
    if (!(await waitFor(() => { const x = gmailRead(s); return x && x.done; }, 8000).catch(() => false))) {
      const e = new Error('“Save Changes” was clicked, but the setting shows unchanged');
      e.seen = snapshot(new Map());
      throw e;
    }
    return { status: 'changed', detail: s.done };
  }
  // Clicks the confirmation a removal opens, if it opens one.
  async function confirmRemoval(words) {
    const layer = topLayer();
    const ok = layer && visibleIn(findText(words, { root: layer, mode: 'exact' })).map(clickable).filter(enabled).pop();
    if (ok) { removeAct(ok, words, `confirm with “${say(ok)}”`); await settle(); }
    await dismiss();
  }
  const GMAIL_DELETE = ['delete', 'remove'];
  const GMAIL_OK = ['ok', 'delete', 'remove', 'confirm', 'yes', 'proceed'];
  // Gmail: every "delete" in a section (delegates, "Send mail as"). Your own address has none.
  async function gmailRemove(s) {
    if (!(await gmailTab(s.tab, s.section))) throw new RowMissing(`could not find “${s.title}”`);
    const dels = () => { const box = sectionBox(s.section); return box ? visibleIn(findText(GMAIL_DELETE, { root: box, mode: 'exact' })).map(clickable).filter(enabled) : []; };
    const nameOf = (b) => {
      for (let p = b.parentElement, i = 0; p && i < 4; p = p.parentElement, i++) {
        const found = emailIn(p);
        if (found) return maskEmail(found);
      }
      return 'one entry';
    };
    const first = dels();
    if (!first.length) return { status: 'already', detail: s.what === 'delegate' ? 'no one else has access' : 'no other addresses' };
    if (state.opts.dryRun) {
      const names = first.map(nameOf);
      for (const name of names) record({ task: 'gmail', name, result: 'would be removed (dry run)', action: 'none' });
      return { status: 'dry', detail: `would remove ${names.length} ${s.what}${names.length > 1 ? (s.what.endsWith('s') ? 'es' : 's') : ''}: ${names.join(' · ')}` };
    }
    const removed = [];
    for (let i = 0; i < 20; i++) {
      check();
      const list = dels();
      if (!list.length) break;
      const name = nameOf(list[0]);
      removeAct(list[0], GMAIL_DELETE, `remove ${s.what} ${name}`);
      await settle();
      await confirmRemoval(GMAIL_OK);
      if (!(await waitFor(() => dels().length < list.length, 6000).catch(() => false))) {
        const e = new Error(`“delete” was clicked for ${name}, but it is still listed${removed.length ? ` (removed before it: ${removed.join(' · ')})` : ''}`);
        e.seen = snapshot(new Map());
        throw e;
      }
      removed.push(name);
      record({ task: 'gmail', name, result: 'removed', action: `removed ${s.what}` });
    }
    return { status: 'changed', detail: `removed ${removed.length}: ${removed.join(' · ')}` };
  }
  // Gmail: forwarding addresses are removed from the address list ("Remove someone@example.com"), then OK.
  async function gmailRemoveSelect(s) {
    if (!(await gmailTab(s.tab, s.section))) throw new RowMissing(`could not find “${s.title}”`);
    const sel = () => { const box = sectionBox(s.section); return box && [...box.querySelectorAll('select')].find((x) => visible(x) && [...x.options].some((o) => /^remove\b.*@/i.test(o.textContent.trim()))); };
    const opts = () => { const x = sel(); return x ? [...x.options].filter((o) => /^remove\b.*@/i.test(o.textContent.trim())) : []; };
    const nameOf = (o) => maskEmail(o.textContent.trim().replace(/^remove\s+/i, ''));
    if (!opts().length) return { status: 'already', detail: 'no forwarding addresses' };
    if (state.opts.dryRun) {
      const names = opts().map(nameOf);
      for (const name of names) record({ task: 'gmail', name, result: 'would be removed (dry run)', action: 'none' });
      return { status: 'dry', detail: `would remove ${names.length} forwarding address${names.length > 1 ? 'es' : ''}: ${names.join(' · ')}` };
    }
    const removed = [];
    for (let i = 0; i < 20; i++) {
      check();
      const list = opts();
      if (!list.length) break;
      const name = nameOf(list[0]);
      log(`  → remove forwarding address ${name}`);
      const x = sel();
      x.value = list[0].value;
      x.dispatchEvent(new Event('change', { bubbles: true }));
      await settle();
      await confirmRemoval(GMAIL_OK);
      if (!(await waitFor(() => opts().length < list.length, 6000).catch(() => false))) {
        const e = new Error(`“Remove” was chosen for ${name}, but it is still listed`);
        e.seen = snapshot(new Map());
        throw e;
      }
      removed.push(name);
      record({ task: 'gmail', name, result: 'removed', action: 'removed forwarding address' });
    }
    return { status: 'changed', detail: `removed ${removed.length}: ${removed.join(' · ')}` };
  }

  // Every removal button the task allows on this page, each with its confirmation. Returns how many.
  async function removeOnPage(cfg, name) {
    let n = 0;
    const opened = new Set();
    for (let i = 0; i < 10; i++) {
      check();
      const root = topLayer() || mainRoot();
      const btn = visibleIn(findText(cfg.buttons, { root, mode: 'exact' })).map(clickable)
        .filter((b) => enabled(b) && (root !== mainRoot() || !dialogs().some((d) => d.contains(b))))[0];
      if (!btn) {
        // Linked apps keep their removal behind "See details" (one per kind of link).
        const more = cfg.details && visibleIn(findText(cfg.details, { root, mode: 'exact' })).map(clickable).find((b) => enabled(b) && !opened.has(say(b) + b.textContent));
        if (!more) break;
        opened.add(say(more) + more.textContent);
        log(`  → open “${say(more)}”: ${name}`);
        await openRow(more);
        continue;
      }
      removeAct(btn, cfg.buttons, `${say(btn)}: ${name}`);
      await settle();
      await confirmRemoval(cfg.confirm);
      n++;
    }
    return n;
  }
  // Follows a link of the list. When it loads a new page, the run picks this step up again there.
  async function follow(el, id) {
    try {
      const u = new URL(el.href);
      if (u.pathname !== location.pathname || u.search !== location.search) { state.navFor = id; state.navAt = Date.now(); state.navKeep = true; await save(); }
    } catch (e) { /* not a link */ }
    click(el);
    await settle();
  }
  async function backTo(url, id) {
    if (location.href.split('#')[0] === url) return;
    state.navFor = id; state.navAt = Date.now(); state.navKeep = true;
    await save();
    location.assign(url);
    await new Promise(() => {}); // the page unloads
  }
  const progOf = (id) => state.prog[id] || (state.prog[id] = { removed: [], failed: [], current: '', done: [], scanned: [], mine: '', phase: '' });

  // Linked apps: open each, remove every link with it, back to the list.
  const linkedAppLinks = () => {
    const names = new Set(linkedApps());
    return [...document.querySelectorAll('a[href]')].filter((a) => visible(a) && names.has(firstText(a)));
  };
  async function unlinkApps() {
    const cfg = LINKED, prog = progOf(cfg.id);
    const listUrl = units[state.idx].url;
    const NONE = ["you don't have any", 'no linked apps', 'no connections', "you haven't connected", "you haven't linked"];
    // The list is the step's own address (an emptied list may say nothing at all), or a page that lists apps.
    const listPath = new URL(listUrl).pathname.replace(/\/+$/, '');
    const onList = () => location.pathname.replace(/\/+$/, '') === listPath ||
      (!!findRow(['review your linked apps', 'your connections to third-party apps & services', 'your connections to third-party apps and services'], ['exact', 'starts']) &&
        (linkedApps().length > 0 || findText(NONE, { mode: 'includes' }).some(visible)));
    await waitFor(() => onList() || findText(cfg.buttons, { mode: 'exact' }).some(visible), 10000).catch(() => null);
    for (let round = 0; round < 80; round++) {
      check();
      if (onList()) {
        const apps = linkedAppLinks().filter((a) => !prog.removed.includes(firstText(a)) && !prog.failed.includes(firstText(a)));
        if (state.opts.dryRun) {
          const names = [...new Set(apps.map(firstText))];
          for (const name of names) record({ task: 'linked app', name, result: 'would be removed (dry run)', action: 'none' });
          return names.length ? { status: 'dry', detail: `would remove ${names.length} linked app${names.length > 1 ? 's' : ''}: ${names.join(' · ')}` }
            : { status: 'already', detail: 'no linked apps' };
        }
        if (!apps.length) break;
        prog.current = firstText(apps[0]);
        await save();
        await follow(apps[0], cfg.id);
        continue;
      }
      // An app's own page.
      const name = prog.current || firstText(document.querySelector('h1') || mainRoot());
      const n = await removeOnPage(cfg, name);
      // The first app the script cannot remove: what its page shows goes into the log.
      if (!n && !prog.failed.length) log(`  no removal button for ${name}; the page showed: ${snapshot(new Map())}`);
      (n ? prog.removed : prog.failed).push(name);
      record({ task: 'linked app', name, result: n ? 'removed' : 'could not be removed: no removal button found', action: n ? `${n} link${n > 1 ? 's' : ''} removed` : 'none' });
      prog.current = '';
      await save();
      await backTo(listUrl, cfg.id);
      await waitFor(onList, 10000).catch(() => null);
    }
    if (!prog.removed.length && !prog.failed.length) return { status: 'already', detail: 'no linked apps' };
    const detail = `${prog.removed.length} removed${prog.removed.length ? ` (${prog.removed.join(' · ')})` : ''}${prog.failed.length ? `; could not be removed: ${prog.failed.join(' · ')}` : ''}`;
    return { status: prog.failed.length ? 'manual' : 'changed', detail };
  }

  // Your devices: every device and session but this one. Nothing is signed out when the page does not
  // say which one this is.
  async function signOutDevices() {
    const cfg = DEVICES, prog = progOf(cfg.id);
    const listUrl = units[state.idx].url;
    const listPath = new URL(listUrl).pathname.replace(/\/+$/, '');
    // A marker counts only as a short label of its own ("This device"), never inside a sentence.
    const labels = (root) => findText(cfg.current, { root, mode: 'includes' }).filter((el) => visible(el) && norm(el.textContent).length <= 40);
    const isCurrent = (el) => labels(el).length > 0;
    // The words that made a session this device, quoted in the report so you can check them.
    const whyCurrent = (el) => clip(labels(el).map((x) => x.textContent)[0] || '', 60);
    const kept = () => (prog.mine ? `; kept as this device: ${prog.mineName || 'one session'}${prog.mineWhy ? ` (“${prog.mineWhy}”)` : ''}` : '');
    const pageIsCurrent = () => labels(mainRoot()).length > 0;
    // A session page's name is its first heading with text ("Mac OS"); an empty <h1> comes first on some.
    const pageName = () => clip([...mainRoot().querySelectorAll('h1,h2,[role="heading"]')].filter(visible).map(firstText).find((t2) => t2 && t2.length > 1) || firstText(mainRoot()), 80);
    // A session is known by its page's address: many share a name ("Mac OS", "macOS").
    const keyOf = (a) => { try { return new URL(a.href).pathname.replace(/\/+$/, ''); } catch (e) { return ''; } };
    const entries = () => {
      const seen = new Map();
      for (const a of mainRoot().querySelectorAll('a[href]')) {
        if (!visible(a)) continue;
        let u;
        try { u = new URL(a.href); } catch (e) { continue; }
        const key = keyOf(a);
        if (u.hostname !== location.hostname || !key.startsWith(listPath + '/') || seen.has(key)) continue;
        seen.set(key, a);
      }
      return [...seen.values()];
    };
    const holder = (a) => a.closest('li,[role="listitem"]') || a;
    const nameOf = (a) => clip([...holder(a).querySelectorAll('a[href]')].filter((x) => keyOf(x) === keyOf(a)).map(firstText).join(', ') || firstText(a), 80);
    const onList = () => location.pathname.replace(/\/+$/, '') === listPath;
    await waitFor(() => !onList() || entries().length || findRow(['your devices', 'where you’re signed in', "where you're signed in"]), 10000).catch(() => null);
    for (let round = 0; round < 80; round++) {
      check();
      if (onList()) {
        const all = entries();
        // Exactly one session may be this device; two marked is no answer.
        const marked = all.filter((a) => isCurrent(holder(a)) || isCurrent(a));
        if (marked.length > 1 || prog.conflict) {
          const e = new Error(`${marked.length > 1 ? marked.length : 'several'} sessions look like this device: nothing was signed out`);
          e.seen = snapshot(new Map());
          throw e;
        }
        if (marked.length === 1 && !prog.mine) {
          prog.mine = keyOf(marked[0]);
          prog.mineName = nameOf(marked[0]);
          prog.mineWhy = whyCurrent(holder(marked[0])) || whyCurrent(marked[0]);
          log(`  this device: ${prog.mineName} (the list says “${prog.mineWhy}”)`);
        }
        // The list does not say which one is this device: every session's own page is opened, reading
        // only, and exactly one must say so. Nothing is signed out before that.
        if (!prog.mine || prog.scanned.length) {
          const next = all.find((a) => !prog.scanned.includes(keyOf(a)) && !prog.done.includes(keyOf(a)));
          if (next && !prog.scanDone) {
            prog.current = keyOf(next); prog.phase = 'scan';
            await save();
            await follow(next, cfg.id);
            continue;
          }
          if (!prog.mine) {
            const e = new Error(`none of the ${all.length} sessions says it is this device: nothing was signed out`);
            e.seen = snapshot(new Map());
            throw e;
          }
          if (!prog.scanDone) { prog.scanDone = true; await save(); }
        }
        const others = all.filter((a) => keyOf(a) !== prog.mine && !prog.done.includes(keyOf(a)) && !/signed out/.test(norm(holder(a).textContent)));
        if (state.opts.dryRun) {
          const names = others.map(nameOf);
          for (const name of names) record({ task: 'device', name, result: 'would be signed out (dry run)', action: 'none' });
          return names.length ? { status: 'dry', detail: `would sign out ${names.length}: ${names.join(' · ')}${kept()}` } : { status: 'already', detail: `signed in on this device only${kept()}` };
        }
        if (!others.length) break;
        prog.current = keyOf(others[0]); prog.phase = 'out';
        await save();
        await follow(others[0], cfg.id);
        continue;
      }
      // A session's own page.
      const key = prog.current || location.pathname.replace(/\/+$/, '');
      const name = pageName();
      if (prog.phase === 'scan') {
        // The first session page opened: what it shows goes into the log, to learn Google's wording.
        if (!prog.scanned.length) log(`  the first session's page showed: ${snapshot(new Map())}`);
        prog.scanned.push(key);
        // One line per session, so you can tell them apart: "Mac OS · Ontario, Canada · 32 minutes ago".
        log(`  session ${prog.scanned.length}: ${clip(spacedText(mainRoot()).split(' · ').slice(0, 3).join(' · '), 120)}${pageIsCurrent() ? ' ← this device' : ''}`);
        if (pageIsCurrent()) {
          if (prog.mine && prog.mine !== key) prog.conflict = true;
          else {
            prog.mine = key;
            prog.mineName = name;
            prog.mineWhy = whyCurrent(mainRoot());
            log(`  this device: ${prog.mineName} (its page says “${prog.mineWhy}”)`);
          }
        }
      } else if (key === prog.mine || pageIsCurrent()) {
        prog.done.push(key); prog.failed.push(name);
        record({ task: 'device', name, result: 'this device: kept', action: 'none' });
      } else {
        const n = await removeOnPage(cfg, name);
        prog.done.push(key);
        (n ? prog.removed : prog.failed).push(name);
        record({ task: 'device', name, result: n ? 'signed out' : 'could not be signed out: no “Sign out” button', action: n ? 'signed out' : 'none' });
      }
      prog.current = ''; prog.phase = '';
      await save();
      await backTo(listUrl, cfg.id);
      await waitFor(() => entries().length, 10000).catch(() => null);
    }
    const notOut = prog.failed.length;
    if (!prog.removed.length && !notOut) return { status: 'already', detail: `signed in on this device only${kept()}` };
    return { status: prog.removed.length ? 'changed' : 'manual', detail: `${prog.removed.length} signed out${prog.removed.length ? ` (${prog.removed.join(' · ')})` : ''}${notOut ? `; not signed out: ${prog.failed.join(' · ')}` : ''}${kept()}` };
  }

  // Payment methods: "Remove" next to each card, then the confirmation.
  async function removePayments() {
    const cfg = PAYMENTS;
    const NONE = ['no payment methods', "you don't have any payment methods", 'add a payment method'];
    const buttons = () => visibleIn(findText(cfg.buttons, { root: mainRoot(), mode: 'exact' })).map(clickable).filter((b) => enabled(b) && !dialogs().some((d) => d.contains(b)));
    // The card's own text, without the buttons next to it: "Visa •••• 4242".
    const nameOf = (b) => {
      for (let p = b.parentElement, i = 0; p && i < 5; p = p.parentElement, i++) {
        const parts = spacedText(p).split(' · ').filter((x) => !hit(norm(x), [...cfg.buttons, 'edit', 'details'], 'exact'));
        const text = clip(parts.join(' '), 200);
        if (/\d{4}|visa|mastercard|amex|american express|discover|paypal|bank/i.test(text)) return clip(text, 60);
      }
      return 'a payment method';
    };
    await waitFor(() => buttons().length || findText(NONE, { mode: 'includes' }).some(visible), 12000).catch(() => null);
    if (!buttons().length) {
      if (findText(NONE, { mode: 'includes' }).some(visible)) return { status: 'already', detail: 'no payment methods saved' };
      // Google Pay draws the list inside a frame from another address, which no extension page script can reach.
      const frames = [...document.querySelectorAll('iframe')].filter(visible).map((f) => { try { const u = new URL(f.src); return u.hostname + u.pathname; } catch (e) { return ''; } }).filter(Boolean);
      throw new Error(frames.length ? 'Google Pay shows your payment methods inside a frame this script cannot work in: remove them by hand'
        : 'found no payment methods with a “Remove” button');
    }
    if (state.opts.dryRun) {
      const names = buttons().map(nameOf);
      for (const name of names) record({ task: 'payment method', name, result: 'would be removed (dry run)', action: 'none' });
      return { status: 'dry', detail: `would remove ${names.length}: ${names.join(' · ')}` };
    }
    const removed = [], kept = [];
    for (let i = 0; i < 20; i++) {
      check();
      const list = buttons().filter((b) => !kept.includes(nameOf(b)));
      if (!list.length) break;
      const name = nameOf(list[0]);
      removeAct(list[0], cfg.buttons, `remove ${name}`);
      await settle();
      await confirmRemoval(cfg.confirm);
      const gone = await waitFor(() => buttons().length < list.length + kept.length, 6000).catch(() => false);
      (gone ? removed : kept).push(name);
      record({ task: 'payment method', name, result: gone ? 'removed' : 'still listed: it may pay for a subscription', action: gone ? 'removed' : 'none' });
    }
    return { status: kept.length ? 'manual' : 'changed', detail: `${removed.length} removed${removed.length ? ` (${removed.join(' · ')})` : ''}${kept.length ? `; still listed: ${kept.join(' · ')}` : ''}` };
  }

  // Location sharing: "Stop" next to each person. Stopping deletes nothing.
  async function stopSharing() {
    const STOP = ['stop', 'stop sharing'];
    const NOT = ['not sharing', "isn't sharing", "you're not sharing", "aren't sharing", 'no one can see your location'];
    const buttons = () => visibleIn(findText(STOP, { root: mainRoot(), mode: 'exact' })).map(clickable).filter((b) => enabled(b) && !dialogs().some((d) => d.contains(b)));
    await waitFor(() => buttons().length || findText(NOT, { mode: 'includes' }).some(visible), 8000).catch(() => null);
    if (!buttons().length) {
      if (findText(NOT, { mode: 'includes' }).some(visible)) return { status: 'already', detail: 'you share your location with no one' };
      throw new RowMissing('found no location sharing to stop');
    }
    const names = [];
    for (let i = 0; i < 20; i++) {
      const list = buttons();
      if (!list.length) break;
      const who = clip(firstText(list[0].closest('li,[role="listitem"],tr') || list[0].parentElement), 60);
      act(list[0], `stop sharing your location with ${who}`);
      await settle();
      await confirmIf([...STOP, ...t('confirm')]);
      if (!(await waitFor(() => buttons().length < list.length, 6000).catch(() => false))) throw new Error(`“Stop” was clicked for ${who}, but the sharing is still listed`);
      names.push(who);
    }
    return { status: 'changed', detail: `stopped sharing with ${names.length}: ${names.join(' · ')}` };
  }

  // Security & sign-in, read only. Each finding that can be improved becomes a recommendation.
  // The text of one item of the page (its link, list entry or row), with its pieces kept apart.
  function rowText(needles) {
    const label = findRow(needles, ['exact', 'starts']);
    if (!label) return null;
    const item = label.closest('a,li,[role="listitem"],[role="link"],tr,[role="row"]');
    if (item) return norm(spacedText(item));
    let el = label;
    for (let p = label.parentElement, i = 0; p && i < 2 && p.textContent.length < 200; p = p.parentElement, i++) el = p;
    return norm(spacedText(el));
  }
  async function securitySignin() {
    await waitFor(() => findRow(['2-step verification', 'how you sign in to google'], ['exact', 'starts']), 12000).catch(() => null);
    const found = [], better = [];
    const tsv = rowText(['2-step verification']);
    if (tsv === null) throw new RowMissing('could not find “2-Step Verification”');
    if (/\boff\b|turn on|not on/.test(tsv)) { found.push('2-Step Verification: off'); better.push('Turn on 2-Step Verification, with a passkey or the Google prompt on your phone rather than text messages.'); }
    else if (/\bon\b|since/.test(tsv)) found.push('2-Step Verification: on');
    const pk = rowText(['passkeys and security keys', 'passkeys']);
    if (pk !== null) {
      if (/start using passkeys|create a passkey|\b0 passkeys|no passkeys|use passkeys/.test(pk)) { found.push('passkeys: none'); better.push('Create a passkey: it signs you in with your phone or computer’s screen lock and cannot be phished.'); }
      else found.push('passkeys: set');
    }
    const phone = rowText(['recovery phone']);
    if (phone !== null) {
      if (/\badd\b/.test(phone)) { found.push('recovery phone: none'); better.push('Add a recovery phone, so you can get back into your account if you lose your password.'); }
      else found.push('recovery phone: set');
    }
    const mail = rowText(['recovery email']);
    if (mail !== null) {
      if (/\badd\b/.test(mail)) { found.push('recovery email: none'); better.push('Add a recovery email at another provider.'); }
      else found.push('recovery email: set');
    }
    for (const b of better) recommend(b);
    return { status: better.length ? 'manual' : 'already', detail: `${found.join(' · ')}${better.length ? '. See the recommendations' : ''}` };
  }
  async function securityCheckup() {
    const ACT = ['recommended actions', 'you have security tips', 'security issues found', 'recommended action'];
    const OK = ['no issues found', 'your account is protected', 'no recommended actions', 'protected'];
    await waitFor(() => findText([...ACT, ...OK], { mode: 'includes' }).some(visible), 12000).catch(() => null);
    if (findText(ACT, { mode: 'includes' }).some(visible)) {
      const heads = [...mainRoot().querySelectorAll('h2,h3,[role="heading"]')].filter(visible).map((h2) => clip(h2.textContent, 60))
        .filter((x) => x && !hit(norm(x), [...ACT, 'security checkup'], 'includes')).slice(0, 8);
      recommend(`Open Security Checkup and follow its recommended actions${heads.length ? ` (${heads.join(' · ')})` : ''}.`);
      return { status: 'manual', detail: `Google recommends actions${heads.length ? `: ${heads.join(' · ')}` : ''}` };
    }
    if (findText(OK, { mode: 'includes' }).some(visible)) return { status: 'already', detail: 'no recommended actions' };
    throw new RowMissing('could not read Security Checkup');
  }

  const CUSTOM = { adActivity, adCategories, sensitive, gmailSmart, stopSharing, securitySignin, securityCheckup };

  function buildUnits(o) {
    const units = [];
    const on = (id) => o.tasks.includes(id);
    // The address to use now, and whether another one is left to try if the row is not there.
    const where = (id, urls) => { const i = Math.min(state.alt[id] || 0, urls.length - 1); return { url: urls[i], next: i < urls.length - 1 }; };
    const setting = (s, value = s.value) => ({
      id: s.id, title: s.title, optional: s.optional, gone: s.gone, notWhileOff: s.notWhileOff, ...where(s.id, s.urls || [s.url]),
      manual: s.manual || `Set to ${describe(value)}.`,
      run: () => (s.kind === 'custom' ? CUSTOM[s.custom](s) : s.kind === 'history' ? turnOff(s) : s.kind === 'autodelete' ? autoDelete(s, value)
        : s.kind === 'choice' ? applyChoice(s, value) : applySwitch(s, value)),
    });
    if (on('adsoff')) units.push(setting(ADS_OFF, false));
    if (on('adlimits')) for (const s of AD_LIMITS) units.push(setting(s));
    if (on('topics')) units.push({ id: 'topics', advertisers: true, noun: 'topics and brands', title: 'Topics and brands: fewer ads', url: MAC + '/customize',
      manual: 'My Ad Center → Customize ads → Topics and Brands → choose “fewer ads” (−) for each one.', run: runFewer });
    if (on('ai')) {
      for (const s of AI) units.push(setting(s, false));
      for (const item of AI_BY_HAND) if (!(item.id === 'ai_workspace' && on('gmail'))) units.push({ ...item, byHand: true });
    }
    if (on('gmail')) units.push(setting(GMAIL));
    if (on('faces')) units.push(setting(FACES));
    if (on('connections') && !on('unlink')) units.push({ id: 'connections', title: 'Apps with access to your account', url: ACC + '/connections',
      manual: 'Google Account → Security → Your connections to third-party apps & services: open an app you no longer use → Remove access (or Delete link / Stop using Sign in with Google).', run: connections });
    const remover = (cfg, run) => ({ id: cfg.id, title: cfg.title, ...where(cfg.id, cfg.urls), manual: cfg.manual, removes: true, run });
    if (on('unlink')) units.push(remover(LINKED, unlinkApps));
    if (on('devices')) units.push(remover(DEVICES, signOutDevices));
    if (on('payments')) units.push(remover(PAYMENTS, removePayments));
    if (on('gmailsec')) {
      for (const s of GMAIL_SEC) units.push({ id: s.id, title: s.title, url: GMAIL_BASE + '#settings/' + s.tab, manual: s.manual,
        run: () => (s.type === 'remove' ? gmailRemove(s) : s.type === 'removeSelect' ? gmailRemoveSelect(s) : gmailSetting(s)) });
      units.push({ ...GMAIL_ADDONS, byHand: true });
    }
    if (on('security')) for (const s of SECURITY) units.push({ id: s.id, title: s.title, url: s.url, manual: s.manual, run: () => CUSTOM[s.custom](s) });
    if (o.level !== 'default') {
      for (const s of PRIVACY) if (s[o.level] !== undefined) {
        units.push({ ...setting(s, s[o.level]), manual: s.kind === 'history'
          ? `My Activity → ${s.title} → Turn off → choose “Turn off” (not “Turn off and delete activity”).`
          : s.kind === 'autodelete' ? `My Activity → ${s.title.replace(': auto-delete', '')} → Auto-delete → “Auto-delete activity older than” ${s[o.level]} months → Next → Confirm.`
            : s.manual || `Set to ${describe(s[o.level])}.` });
      }
      for (const item of BY_HAND) if (item[o.level] && !(item.id === 'photos_faces' && on('faces'))) units.push({ ...item, byHand: true });
    }
    // The menu section a step belongs to, for the "last run" notes.
    for (const u of units) {
      u.task = u.id === 'ads_personalized' ? 'adsoff' : u.id.startsWith('ad_') ? 'adlimits' : u.id.startsWith('ai_') ? 'ai'
        : ['topics', 'connections', 'unlink', 'devices', 'payments'].includes(u.id) ? u.id : u.id === GMAIL.id ? 'gmail'
          : u.id.startsWith('gmailsec_') ? 'gmailsec' : u.id.startsWith('security_') ? 'security' : u.id === FACES.id && on('faces') ? 'faces' : 'privacy';
    }
    return units;
  }

  // ---------------------------------------------------------------------------
  // Runner
  // ---------------------------------------------------------------------------
  function log(msg) {
    console.log(TAG, msg);
    if (!state) return;
    const line = `${new Date().toTimeString().slice(0, 8)} ${msg}`;
    const cap = state.opts.saveLog ? 20000 : 300;
    state.log.push(line);
    if (state.log.length > cap) state.log.splice(0, state.log.length - cap);
    ui.log(line);
  }

  async function runQueue() {
    if (busy) return;
    busy = true;
    stopRequested = false;
    book = bookFrom(await memory.load());
    bookDirty = false;
    lastUnits = new Map(Object.entries((cleanHistory(await durable.get(HISTORY_KEY)) || {}).units || {}));
    units = buildUnits(state.opts);
    ui.showRun();
    try {
      while (state.idx < units.length) {
        const unit = units[state.idx];
        const arriving = state.navFor === unit.id;
        if (!arriving) state.unitStart = Date.now();
        ui.step(state.idx, units.length, unit.title);
        eta();
        let res;
        fresh = [];
        // The step's line in the log: once, and before the step loads its page. Written after the
        // page load it was lost for every step that starts with one.
        if (state.headed !== state.idx) {
          state.headed = state.idx;
          log(`${state.idx + 1}/${units.length} ${unit.title}`);
        }
        if (unit.byHand) {
          res = { status: 'manual', detail: 'can only be done by hand' };
        } else if (unit.notWhileOff && state.adsOff) { // this run found personalized ads off: the page is not even opened
          res = { status: 'info', detail: NOT_WHILE_OFF };
        } else {
          try {
            await goto(unit);
            res = await unit.run();
          } catch (e) {
            if (e instanceof Abort) throw e;
            if (e instanceof Renav) { // reload the page, as long as each reload gets further than the last
              if (e.progress > (state.renavAt[unit.id] ?? -1)) { state.renavAt[unit.id] = e.progress; state.renav[unit.id] = 0; }
              if ((state.renav[unit.id] = (state.renav[unit.id] || 0) + 1) <= 2) await hardNav(unit);
            }
            const tried = state.altSeen[unit.id] || (state.altSeen[unit.id] = []);
            if (e instanceof RowMissing && unit.next) { // Google may keep this row on another page
              tried.push(snapshot());
              state.alt[unit.id] = (state.alt[unit.id] || 0) + 1;
              log('  not on this page, trying the next one');
              await closeLayers();
              units = buildUnits(state.opts);
              // The address bar can already show the next address while the page is still the old one: load it for real.
              if (at(units[state.idx].url)) await hardNav(units[state.idx]);
              continue;
            }
            if (state.altWhy[unit.id] && e instanceof RowMissing) e.message = state.altWhy[unit.id];
            const seen = [...tried, e.seen || snapshot()].join(' || ').slice(0, 6000);
            if (e instanceof DryRun) res = { status: 'dry', detail: 'would ' + e.message };
            else if (e instanceof RowMissing && unit.optional) res = { status: 'info', detail: unit.gone || 'this setting is not shown for your account', seen };
            else res = { status: 'manual', detail: e.message, seen };
          }
        }
        // A setting that the last run changed to the very same value has not stayed changed, or the
        // page gives the script no way to tell. Either way it is worth a look by hand.
        const plain = clip(res.detail, 200);
        const prev = lastUnits.get(unit.id);
        if (res.status === 'changed' && !state.opts.dryRun && !res.again && !unit.advertisers &&
            prev && prev.status === 'changed' && prev.detail === plain) {
          res.detail = `${res.detail}. The last run reported this same change: the choice may not be staying, or the page does not show it. Check it by hand`;
          res.repeat = true;
          res.status = 'manual';
        }
        log(`  ${STATUS[res.status].text}${res.detail ? ': ' + res.detail : ''}`);
        if (res.seen) log(`  the page showed: ${res.seen}`);
        // Google's "try again later" pages, wherever they turned up in this step.
        // So is a page that stayed blank.
        res.limited = res.status !== 'info' && (!!res.limited || LIMITED.test(`${res.detail || ''} ${res.seen || ''}`) ||
          /\| text:\s*\| controls: none/.test(res.seen || ''));
        if (res.limited) log(`  ${LIMIT_NOTE}.`);
        if (!unit.advertisers) { // list steps are timed per entry instead
          state.timing.unitMs += Date.now() - (state.unitStart || Date.now());
          state.timing.units++;
        }
        ui.advertisers(null);
        state.results.push({ id: unit.id, task: unit.task, title: unit.title, url: unit.url, manual: unit.manual, status: res.status,
          detail: res.detail || '', plain, seen: res.seen || '', limited: !!res.limited });
        state.idx++;
        state.navFor = null;
        await save();
        await closeLayers().catch((e) => { if (e instanceof Abort) throw e; });
      }
      log('Finished.');
      state.finished = true;
    } catch (e) {
      if (!(e instanceof Abort)) { log('Stopped by an unexpected error: ' + e.message); console.error(TAG, e); } else log('Stopped.');
      const unit = units[state.idx];
      if (unit) { // the report says where the run was cut short, with the counts so far
        const sofar = unit.advertisers && state.adv[unit.id] ? ` (${state.adv[unit.id].done} of ${state.adv[unit.id].total} ${unit.noun || 'entries'} looked at)` : '';
        state.results.push({ id: unit.id, task: unit.task, title: unit.title, url: unit.url, manual: unit.manual, status: 'manual',
          detail: `stopped before this step finished${sofar}`, seen: unit.id === 'lists' ? state.listsSeen || '' : '' });
      }
    }
    state.running = false;
    state.navFor = null;
    busy = false;
    await save();
    await saveHistory().catch((e) => console.error(TAG, e));
    ui.showReport();
  }

  // When each section was last run and how it went, kept in this browser for the menu.
  async function saveHistory() {
    const hist = (await durable.get(HISTORY_KEY)) || { tasks: {} };
    const now = Date.now();
    const groups = {};
    for (const r of state.results) (groups[r.task || 'privacy'] = groups[r.task || 'privacy'] || []).push(r);
    const WORDS = [['changed', 'changed'], ['dry', 'would change'], ['already', 'already set'], ['manual', 'need a manual check'], ['info', 'nothing to do']];
    for (const [task, rs] of Object.entries(groups)) {
      const n = (st) => rs.filter((r) => r.status === st).length;
      hist.tasks[task] = {
        at: now,
        dryRun: !!state.opts.dryRun,
        level: task === 'privacy' ? state.opts.level : '',
        limited: rs.some((r) => r.limited),
        note: rs.length === 1 ? `${STATUS[rs[0].status].text}${rs[0].detail ? ': ' + clip(rs[0].detail, 140) : ''}`
          : WORDS.filter(([st]) => n(st)).map(([st, word]) => `${n(st)} ${word}`).join(', '),
      };
    }
    if (!state.opts.dryRun) { // what each step reported, for the next run to compare with
      const units = new Map(Object.entries((cleanHistory(hist) || {}).units || {}));
      for (const r of state.results) units.set(r.id, { at: now, status: r.status, detail: clip(r.plain == null ? r.detail : r.plain, 200) });
      hist.units = Object.fromEntries(units);
    }
    hist.last = { at: now, dryRun: !!state.opts.dryRun, finished: !!state.finished, version: VERSION };
    await durable.set(HISTORY_KEY, hist);
  }

  async function start(opts) {
    if (document.querySelector('a[href*="accounts.google.com/ServiceLogin"],a[href*="accounts.google.com/signin"]') && !document.querySelector('a[href*="accounts.google.com/SignOutOptions"],a[aria-label*="Google Account"]')) {
      alert('google-ad-disable: sign in to your Google Account first, then start again.');
      return;
    }
    state = upgrade({ v: 2, running: true, startedAt: Date.now(), opts, idx: 0, navFor: null, navAt: 0, alias: {}, renav: {}, results: [], log: [],
      runId: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}` });
    markTab();
    prefs = opts;
    await durable.set(PREFS_KEY, opts);
    log(`google-ad-disable ${VERSION} · ${MODE} mode${opts.dryRun ? ' · DRY RUN (nothing will be changed)' : ''}`);
    await save();
    runQueue();
  }

  // Fields added after 1.0.0, so a run saved by an older version can still be resumed.
  function upgrade(st) {
    st.adv = st.adv || {};
    st.alt = st.alt || {};
    st.altSeen = st.altSeen || {};
    st.altWhy = st.altWhy || {};
    st.renavAt = st.renavAt || {};
    st.reloads = st.reloads || {};
    st.carry = st.carry || {};
    st.prog = st.prog || {};
    st.recs = st.recs || [];
    st.timing = st.timing || { unitMs: 0, units: 0, adv: {} };
    st.records = st.records || [];
    return st;
  }

  // Marks this tab as the one doing the run, so only it picks the run up after a reload.
  const TAB_KEY = KEY + 'Tab';
  const markTab = () => { try { sessionStorage.setItem(TAB_KEY, String(state.runId)); } catch (e) { /* storage blocked */ } };
  const isRunTab = (st) => { try { return !!st.runId && sessionStorage.getItem(TAB_KEY) === String(st.runId); } catch (e) { return false; } };

  // reloaded: the page reloaded in the middle of a step, which the script did not ask for.
  async function resume(reloaded = false) {
    upgrade(state);
    const here = buildUnits(state.opts)[state.idx];
    if (reloaded && here && state.carry[here.id]) { // the step's own last click reloads the page
      log('The page reloaded after the change, as it does; checking the result.');
      reloaded = false;
      state.navFor = null;
    }
    if (reloaded) {
      const n = state.reloads[state.idx] = (state.reloads[state.idx] || 0) + 1;
      log(`The page reloaded during step ${state.idx + 1}; ${n > 2 ? 'skipping it' : 'trying it again'}.`);
      if (n > 2) { // do not loop on a step that reloads the page every time
        const unit = buildUnits(state.opts)[state.idx];
        if (unit) state.results.push({ id: unit.id, task: unit.task, title: unit.title, url: unit.url, manual: unit.manual, status: 'manual', detail: 'the page kept reloading', seen: '' });
        state.idx++;
      }
      state.navFor = null;
    }
    state.running = true;
    state.navAt = 0; // claim the run so no other tab resumes it
    markTab();
    await save();
    runQueue();
  }

  const STATUS = {
    changed: { icon: '✅', text: 'Changed' },
    already: { icon: '☑️', text: 'Already set' },
    dry: { icon: '👁', text: 'Dry run' },
    manual: { icon: '⚠️', text: 'Needs manual check' },
    info: { icon: 'ℹ️', text: 'Nothing to do' },
  };

  // A short account of the run: what it looked at, what it changed, what is left.
  function summaryLines() {
    const rs = state.results, n = (st) => rs.filter((r) => r.status === st).length;
    const titles = (pick) => rs.filter(pick).map((r) => r.title);
    const lines = [state.opts.dryRun
      ? `${rs.length} steps looked at (dry run): ${n('dry')} would change, ${n('already')} already set, ${n('info')} nothing to do, ${n('manual')} need a manual check.`
      : `${rs.length} steps looked at: ${n('changed')} changed, ${n('already')} already set, ${n('info')} nothing to do, ${n('manual')} need a manual check.`];
    const changed = titles((r) => r.status === (state.opts.dryRun ? 'dry' : 'changed'));
    if (changed.length) lines.push(`${state.opts.dryRun ? 'Would change' : 'Changed'}: ${changed.join(' · ')}.`);
    const failed = titles((r) => r.status === 'manual' && r.detail !== 'can only be done by hand' && !/^security_/.test(r.id) && r.id !== 'connections');
    if (failed.length) lines.push(`Could not be completed, check by hand: ${failed.join(' · ')}.`);
    const byHand = titles((r) => r.detail === 'can only be done by hand');
    if (byHand.length) lines.push(`Left for you to do by hand: ${byHand.join(' · ')}.`);
    const removed = (state.records || []).filter((r) => /^(removed|signed out)/.test(r.result)).length;
    if (removed) lines.push(`Removed or signed out: ${removed} (listed in the table).`);
    if (rs.some((r) => r.limited)) lines.push('Google showed error pages during the run: wait a while before running again.');
    if (state.startedAt) {
      const s2 = Math.max(0, Math.round((Date.now() - state.startedAt) / 1000));
      lines.push(`Took ${s2 >= 60 ? `${Math.floor(s2 / 60)} min ${s2 % 60} s` : `${s2} s`}.`);
    }
    return lines;
  }

  // What would make the account more private and more secure, from what the run saw.
  function recommendations() {
    const recs = [...state.recs];
    const done = (id) => state.results.find((r) => r.id === id);
    const apps = done('connections');
    if (apps && apps.status === 'manual') recs.push('Review the apps linked to your account and remove the ones you no longer use, or tick “Remove all linked apps”.');
    if (!state.opts.tasks.includes('security')) recs.push('Tick “Review security & sign-in” for 2-Step Verification, passkey and recovery checks.');
    if (state.opts.level !== 'max') recs.push('Choose the Max level to turn your activity histories off and secure Gmail’s settings.');
    if (!state.opts.tasks.includes('devices')) recs.push('Check Google Account → Your devices for sessions you do not recognize, or tick “Sign out of all other devices”.');
    if (state.results.some((r) => r.id === 'chrome_cookies')) recs.push('Block third-party cookies in Chrome (chrome://settings/cookies).');
    recs.push('Run this again every few months: Google adds settings, and some come back on after updates.');
    return [...new Set(recs)];
  }

  function reportText() {
    const lines = [`google-ad-disable ${VERSION} report${state.opts.dryRun ? ' (dry run)' : ''}`, '', 'Summary', ...summaryLines().map((x) => `- ${x}`), '',
      'Recommendations', ...recommendations().map((x) => `- ${x}`), '', 'Steps'];
    for (const r of state.results) {
      lines.push(`${STATUS[r.status].icon} ${r.title}: ${STATUS[r.status].text}${r.detail ? ' (' + r.detail + ')' : ''}`);
      if (r.status === 'manual') lines.push(`     ${r.manual} ${r.url}`);
      if (r.limited) lines.push(`     ${LIMIT_NOTE}.`);
      if (r.seen) lines.push(`     The page showed: ${r.seen}`);
    }
    return lines.join('\n');
  }

  function logText() {
    return [`google-ad-disable ${VERSION} log`, `Saved: ${new Date().toISOString()}`, `Mode: ${MODE}`,
      `Options: ${JSON.stringify(state.opts)}`, '', reportText(), '', 'Log', '---', ...state.log].join('\n') + '\n';
  }

  const fileStamp = () => new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');

  // ---------------------------------------------------------------------------
  // Backup file: everything this browser keeps, to carry to another browser or
  // to bring back after the saved data is lost (a reinstall, a new profile).
  //
  //   { app: "google-ad-disable", format: 1, version, exportedAt,
  //     options:     the settings of the menu,
  //     items:       the database of topics and brands,
  //     history:     when each section last ran and how it went }
  //
  // A file to import is data from outside: every part is rebuilt from the fields
  // this script knows, with lengths capped, and anything else is dropped.
  // ---------------------------------------------------------------------------
  let prefs = null; // the options last used or imported: what the menu starts from

  const short = (v, n) => clip(typeof v === 'string' ? v : '', n);
  const past = (v) => (Number.isFinite(v) && v > 0 ? Math.min(v, Date.now()) : 0);

  function cleanItems(input) {
    const out = [];
    if (!input || typeof input !== 'object' || Array.isArray(input)) return {};
    for (const [key, e] of Object.entries(input)) {
      if (out.length >= 20000) break;
      // The two kinds of key this script writes. Nothing else, so no "__proto__" either.
      if (key.length > 400 || !(key.startsWith('topic:') || key.startsWith('brand:'))) continue;
      if (!e || typeof e !== 'object' || Array.isArray(e)) continue;
      out.push([key, { task: key.startsWith('topic:') ? 'topic' : 'brand', name: short(e.name, 200), result: short(e.result, 80),
        at: past(e.at), confirmed: e.confirmed !== false }]);
    }
    return Object.fromEntries(out); // each key becomes the object's own entry, whatever it is called
  }

  function cleanHistory(input) {
    if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
    const given = input.tasks && typeof input.tasks === 'object' ? input.tasks : {};
    const tasks = {};
    for (const id of [...TASKS.map((x) => x.id), 'privacy']) {
      const e = Object.prototype.hasOwnProperty.call(given, id) ? given[id] : null;
      if (!e || typeof e !== 'object' || !past(e.at)) continue;
      tasks[id] = { at: past(e.at), dryRun: !!e.dryRun, level: LEVELS.some((x) => x.id === e.level) ? e.level : '',
        limited: !!e.limited, note: short(e.note, 300) };
    }
    const l = input.last;
    const last = l && typeof l === 'object' && past(l.at)
      ? { at: past(l.at), dryRun: !!l.dryRun, finished: !!l.finished, version: short(l.version, 20) } : null;
    // What each step reported: { id: { at, status, detail } }, for ids shaped like this script's.
    const units = [];
    const given2 = input.units && typeof input.units === 'object' && !Array.isArray(input.units) ? input.units : {};
    for (const [id, e] of Object.entries(given2)) {
      if (units.length >= 200) break;
      if (!/^[a-z][a-z0-9_]{0,40}$/.test(id) || !e || typeof e !== 'object' || !past(e.at) || !['changed', 'already', 'dry', 'manual', 'info'].includes(e.status)) continue;
      units.push([id, { at: past(e.at), status: e.status, detail: short(e.detail, 200) }]);
    }
    return last || Object.keys(tasks).length ? { last, tasks, units: Object.fromEntries(units) } : null;
  }

  async function exportData() {
    return JSON.stringify({
      app: 'google-ad-disable', format: BACKUP_FORMAT, version: VERSION, exportedAt: new Date().toISOString(),
      options: prefs || (state && state.opts) || null,
      items: cleanItems(await memory.load()),
      history: cleanHistory(await durable.get(HISTORY_KEY)),
    }, null, 2) + '\n';
  }

  // Merges a backup file into what this browser keeps. For an entry or a section that both
  // have, the more recent entry stays. The settings in the file replace the menu's.
  async function importData(text) {
    if (typeof text !== 'string' || text.length > 20e6) throw new Error('the file is too large to be a backup');
    const data = parse(text);
    if (!data || typeof data !== 'object' || data.app !== 'google-ad-disable') throw new Error('it is not a google-ad-disable backup file');
    if (!(data.format >= 1 && data.format <= BACKUP_FORMAT)) throw new Error('it was made by a newer version of google-ad-disable: update first');

    const options = cleanOptions(data.options);
    if (options) { prefs = options; await durable.set(PREFS_KEY, options); }

    const incoming = cleanItems(data.items);
    const mine = bookFrom(await memory.load());
    let added = 0;
    for (const [key, e] of Object.entries(incoming)) {
      const have = mine.get(key);
      if (!have) added++;
      if (!have || e.at > (have.at || 0)) mine.set(key, e);
    }
    await memory.save(Object.fromEntries(mine));
    book = mine;

    const history = cleanHistory(data.history);
    if (history) {
      const cur = cleanHistory(await durable.get(HISTORY_KEY)) || { last: null, tasks: {}, units: {} };
      for (const [id, e] of Object.entries(history.tasks)) if (!cur.tasks[id] || e.at > cur.tasks[id].at) cur.tasks[id] = e;
      const units = new Map(Object.entries(cur.units || {}));
      for (const [id, e] of Object.entries(history.units || {})) if (!units.has(id) || e.at > units.get(id).at) units.set(id, e);
      cur.units = Object.fromEntries(units);
      if (history.last && (!cur.last || history.last.at > cur.last.at)) cur.last = history.last;
      await durable.set(HISTORY_KEY, cur);
    }
    return { options: !!options, items: Object.keys(incoming).length, added, history: !!history };
  }

  // ---------------------------------------------------------------------------
  // Panel UI (shadow DOM, built without innerHTML)
  // ---------------------------------------------------------------------------
  function h(tag, props, ...kids) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
      else if (k === 'class') el.className = v;
      else if (k === 'href' && !/^blob:/.test(v) && !safeUrl(v)) continue; // never a javascript: or foreign link
      else if (v === true) el.setAttribute(k, '');
      else if (v !== false && v != null) el.setAttribute(k, v);
    }
    for (const kid of kids.flat()) if (kid != null && kid !== false) el.append(kid);
    return el;
  }

  const CSS = `
    :host { all: initial; }
    .panel { position: fixed; top: 12px; right: 12px; width: 372px; max-height: calc(100vh - 24px); z-index: 2147483647;
      display: flex; flex-direction: column; box-sizing: border-box; border-radius: 12px; overflow: hidden;
      font: 13px/1.45 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
      background: #fff; color: #1c1e21; border: 1px solid #d0d4da; box-shadow: 0 8px 30px rgba(0,0,0,.28); }
    header { display: flex; align-items: center; gap: 8px; padding: 10px 12px; background: #0f4c47; color: #fff; }
    header b { flex: 1; font-size: 14px; }
    header small { opacity: .7; }
    header button { background: none; border: 0; color: #fff; font-size: 18px; line-height: 1; cursor: pointer; padding: 2px 6px; }
    .body { padding: 12px; overflow: auto; }
    h3 { margin: 12px 0 6px; font-size: 11px; letter-spacing: .06em; text-transform: uppercase; color: #5b6570; }
    h3:first-child { margin-top: 0; }
    label.opt { display: grid; grid-template-columns: 20px 1fr; gap: 2px 6px; padding: 5px 0; cursor: pointer; }
    label.opt input { margin: 2px 0 0; }
    label.opt > span { font-weight: 600; }
    label.opt em { grid-column: 2; font-style: normal; color: #5b6570; font-size: 12px; }
    .last { color: #2f6ea3 !important; }
    .last:empty { display: none; }
    .warn { display: block; color: #b3261e !important; font-weight: 600; }
    .row { display: flex; align-items: center; gap: 8px; margin-top: 8px; }
    select { font: inherit; padding: 3px 6px; }
    .btns { display: flex; gap: 8px; margin-top: 12px; flex-wrap: wrap; }
    button.b { font: inherit; font-weight: 600; padding: 7px 14px; border-radius: 6px; border: 1px solid #b9c0c8; background: #f1f3f5; color: #1c1e21; cursor: pointer; }
    button.b.primary { background: #0f4c47; border-color: #0f4c47; color: #fff; }
    button.b.danger { background: #b3261e; border-color: #b3261e; color: #fff; }
    .note { margin-top: 10px; padding: 8px 10px; border-radius: 6px; background: #fff4d6; color: #5c4300; font-size: 12px; }
    .note.ok { background: #dff3e6; color: #17472b; }
    .note .btns { margin-top: 8px; }
    .bar { height: 6px; border-radius: 3px; background: #e3e6ea; overflow: hidden; margin: 8px 0; }
    .bar i { display: block; height: 100%; width: 0; background: #2f7d5b; transition: width .3s; }
    .bar.adv i { background: #2f6ea3; }
    .cap { display: flex; justify-content: space-between; gap: 8px; color: #5b6570; font-size: 12px; }
    [hidden] { display: none !important; }
    .scroll { max-height: 180px; overflow: auto; margin-top: 6px; }
    .rows { max-height: 150px; }
    pre { height: 160px; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    th, td { text-align: left; padding: 3px 8px 3px 0; border-bottom: 1px solid #e3e6ea; vertical-align: top; }
    th { position: sticky; top: 0; background: #fff; }
    button.link { background: none; border: 0; padding: 0; margin-left: 6px; color: #0b5cad; font: inherit; cursor: pointer; text-decoration: underline; }
    .step { font-weight: 600; }
    .sub { color: #5b6570; font-size: 12px; min-height: 1.4em; }
    pre { margin: 8px 0 0; padding: 8px; overflow: auto; border-radius: 6px; background: #f1f3f5; color: #1c1e21;
      font: 11px/1.45 ui-monospace, Menlo, Consolas, monospace; white-space: pre-wrap; word-break: break-word; }
    ul { list-style: none; margin: 0; padding: 0; }
    li { padding: 6px 0; border-bottom: 1px solid #e3e6ea; }
    li:last-child { border-bottom: 0; }
    li div, li details { color: #5b6570; font-size: 12px; }
    li details { word-break: break-word; }
    summary { cursor: pointer; }
    a { color: #0b5cad; }
    @media (prefers-color-scheme: dark) {
      .panel { background: #1f2328; color: #e6e8eb; border-color: #3a4048; }
      h3, label.opt em, .sub, li div, li details, .cap { color: #9aa4af; }
      th, td { border-color: #3a4048; }
      th { background: #1f2328; }
      button.link { color: #7db8f0; }
      .last { color: #7db8f0 !important; }
      .warn { color: #ff8a80 !important; }
      button.b { background: #2c323a; border-color: #454d57; color: #e6e8eb; }
      button.b.primary { background: #2f6ea3; border-color: #2f6ea3; }
      pre { background: #15181c; color: #d5d9de; }
      .bar { background: #3a4048; }
      li { border-color: #3a4048; }
      .note { background: #4a3a10; color: #f3dfa6; }
      .note.ok { background: #173d27; color: #bfe8cd; }
      a { color: #7db8f0; }
    }`;

  const ui = (() => {
    let host, root, body, logEl, stepEl, subEl, barEl, pctEl, etaEl, advBox, advLabel, advBar, rowsBox, rowsBody, ticker;
    let imported = null; // what the last import did, shown at the top of the menu
    let cur = { i: 0, n: 1 };
    let left = null; // { ms, unknown, at }

    function mount() {
      if (host && host.isConnected) return;
      host = h('div', { id: 'google-ad-disable-panel' });
      root = host.attachShadow({ mode: 'open' });
      try {
        const sheet = new CSSStyleSheet();
        sheet.replaceSync(CSS);
        root.adoptedStyleSheets = [sheet];
      } catch (e) {
        root.append(h('style', null, CSS));
      }
      body = h('div', { class: 'body' });
      root.append(h('div', { class: 'panel', role: 'region', 'aria-label': 'google-ad-disable' },
        h('header', null, h('b', null, 'Google Ad Disable'), h('small', null, 'v' + VERSION),
          h('button', { title: 'Close', onclick: close }, '×')),
        body));
      document.documentElement.append(host);
    }

    const fill = (...kids) => {
      clearInterval(ticker);
      body.replaceChildren(...kids.flat().filter((k) => k != null && k !== false));
    };

    function close() {
      if (busy) stopRequested = true;
      clearInterval(ticker);
      if (host) host.remove();
    }

    // Saves text as a file. The link lives in the shadow root so the page never sees the click.
    function download(name, text, type) {
      const url = URL.createObjectURL(new Blob([text], { type }));
      const a = h('a', { href: url, download: name, hidden: true });
      root.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
    }

    function copyButton(name, label, text) {
      const b = h('button', { class: 'b', name, onclick: async () => {
        try { await navigator.clipboard.writeText(text()); b.textContent = 'Copied'; } catch (e) { console.log(text()); b.textContent = 'Printed to console'; }
      } }, label);
      return b;
    }

    // Always offered. The "Save logs" option decides how much of the log is kept, not whether it can be saved.
    const logButtons = () => [
      copyButton('copylog', 'Copy log', logText),
      h('button', { class: 'b', name: 'savelog', onclick: () => download(`google-ad-disable-log-${fileStamp()}.txt`, logText(), 'text/plain') }, 'Save log'),
    ];

    function showMenu() {
      mount();
      const saved = prefs || (state && state.opts);
      const pref = (key, fallback) => (saved && saved[key] !== undefined ? saved[key] : fallback);
      const option = (name, on, label, ...hint) => h('label', { class: 'opt' },
        h('input', { type: 'checkbox', name, checked: !!on }), h('span', null, label), h('em', null, hint));
      const HEAVY = ' Opens many Google pages in a row: run too often, Google may answer with an error page for a while.';
      const taskBoxes = TASKS.map((task) => {
        const input = h('input', { type: 'checkbox', name: 'task', value: task.id,
          checked: saved ? saved.tasks.includes(task.id) : task.on });
        return h('label', { class: 'opt' }, input, h('span', null, task.label),
          task.removes ? h('em', { class: 'warn' }, 'Removes things, and cannot be undone from here. Do a dry run first.') : null,
          h('em', null, task.hint + (task.heavy ? HEAVY : '')),
          h('em', { class: 'last', 'data-last': task.id }));
      });
      // When this browser last ran the script, and how each section went then.
      const ago = (at) => {
        const m = Math.round((Date.now() - at) / 60e3);
        return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 48 * 60 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`;
      };
      const when = (at) => `${new Date(at).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })} (${ago(at)})`;
      const lastRun = h('div', { class: 'sub', id: 'lastrun' });
      const showHistory = async () => {
        const hist = await durable.get(HISTORY_KEY);
        if (!hist || !hist.last) { lastRun.textContent = 'Not run in this browser yet.'; return; }
        lastRun.textContent = `Last run: ${when(hist.last.at)}${hist.last.dryRun ? ', dry run' : ''}${hist.last.finished ? '' : ', stopped early'}`;
        for (const el of body.querySelectorAll('[data-last]')) {
          const was = hist.tasks[el.dataset.last];
          if (!was) continue;
          el.replaceChildren(...[
            was.limited ? h('b', { class: 'warn' }, `⚠ Google showed an error page here ${ago(was.at)} (“Something went wrong” or similar). Wait a while before running this again.`) : null,
            `Last run ${when(was.at)}${was.dryRun ? ', dry run' : ''}${was.level ? `, level ${was.level}` : ''}: ${was.note}`,
          ].filter(Boolean));
        }
      };
      showHistory();
      const level = saved ? saved.level : 'default';
      const levelBoxes = LEVELS.map((lv) => h('label', { class: 'opt' },
        h('input', { type: 'radio', name: 'level', value: lv.id, checked: lv.id === level, onchange: () => {
          // Max includes securing Gmail's settings: its box is ticked, and can be unticked again.
          const box = body.querySelector('input[name="task"][value="gmailsec"]');
          if (lv.id === 'max' && box) box.checked = true;
        } }),
        h('span', null, lv.label), h('em', null, lv.hint)));
      const speed = h('select', { name: 'speed' },
        [['600', 'Fast'], ['1500', 'Normal'], ['3000', 'Slow']].map(([v, name]) =>
          h('option', { value: v, selected: String(saved ? saved.delay : 1500) === v }, name)));

      // How many topics and brands earlier runs remembered, with a way to forget them.
      const known = h('span', { id: 'known' });
      // Saved data: what this browser keeps, a file to carry it elsewhere, and a prompt to import
      // one when nothing is saved here (a new browser, or the extension loaded from a new folder).
      const dataLine = h('div', { class: 'sub', id: 'saved' });
      const picker = h('input', { type: 'file', name: 'importfile', accept: '.json,application/json', hidden: true, onchange: async () => {
        const file = picker.files && picker.files[0];
        if (!file) return;
        try {
          const got = await importData(await file.text());
          imported = { ok: true, text: `Imported ${file.name}: ${[got.options ? 'settings' : '', `${got.items} remembered topic${got.items === 1 ? '' : 's'} and brands (${got.added} new here)`, got.history ? 'run history' : ''].filter(Boolean).join(', ')}.` };
        } catch (e) {
          imported = { ok: false, text: `Could not import ${file.name}: ${e.message}.` };
        }
        showMenu(); // again, now from the imported settings
      } });
      const importButton = () => h('button', { class: 'b', name: 'import', type: 'button', onclick: () => picker.click() }, 'Import from file');
      const firstTime = h('div', { class: 'note', id: 'firsttime', hidden: true },
        'Nothing is saved in this browser yet. If you saved your data to a file after an earlier run, import it before you start: it brings back your settings and the topics and brands already handled.',
        h('div', { class: 'btns' }, importButton()));
      const showKnown = async () => {
        const entries = await memory.load();
        const hist = await durable.get(HISTORY_KEY);
        const all = Object.keys(entries).length;
        const n = confirmedIn(entries);
        known.replaceChildren(` ${n} remembered${MODE === 'console' ? ' on this site' : ''}.`,
          all ? h('button', { class: 'link', name: 'forget', type: 'button',
            onclick: async (e) => { e.preventDefault(); await memory.save({}); book = new Map(); showKnown(); } }, 'Forget them') : '');
        const topicCount = Object.keys(entries).filter((k) => k.startsWith('topic:')).length;
        const brandCount = all - topicCount;
        dataLine.textContent = all ? `${topicCount} topic${topicCount === 1 ? '' : 's'} and ${brandCount} brand${brandCount === 1 ? '' : 's'} in the database, ${confirmedIn(entries)} of them done.`
          : 'No topics or brands in the database yet.';
        firstTime.hidden = !!(all || (hist && hist.last) || imported);
      };
      showKnown();

      const on = (name) => body.querySelector(`input[name="${name}"]`).checked;
      const go = () => {
        const tasks = [...body.querySelectorAll('input[name="task"]:checked')].map((i) => i.value);
        const lv = body.querySelector('input[name="level"]:checked').value;
        if (!tasks.length && lv === 'default') { alert('Select at least one task or a privacy level.'); return; }
        start({ tasks, level: lv, dryRun: on('dry'), delay: Number(speed.value),
          remember: on('remember'), skipKnown: on('skipKnown'), saveLog: on('saveLog') });
      };

      const unfinished = state && state.running && !busy;
      fill(
        unfinished ? h('div', { class: 'note' }, `An unfinished run was found (step ${state.idx + 1}). `,
          h('div', { class: 'btns' }, h('button', { class: 'b primary', name: 'resume', onclick: resume }, 'Resume it'))) : null,
        firstTime,
        imported ? h('div', { class: imported.ok ? 'note ok' : 'note', id: 'importmsg' }, imported.text) : null,
        lastRun,
        h('h3', null, 'Ads, AI and connected apps'), taskBoxes,
        h('h3', null, 'Activity and account privacy level'), h('div', { class: 'sub last', 'data-last': 'privacy' }), levelBoxes,
        h('h3', null, 'Options'),
        option('dry', pref('dryRun', false), 'Dry run', 'Visit every page and report what would change, without changing anything.'),
        option('remember', pref('remember', true), 'Remember processed topics and brands',
          'Keep a list, in this browser only, of the topics and brands confirmed as “fewer ads”.'),
        option('skipKnown', pref('skipKnown', true), 'Skip remembered topics and brands',
          'Only handle topics and brands that are new since earlier runs.', known),
        option('saveLog', pref('saveLog', true), 'Keep the full log',
          'Keep every log line of the run, not only the last 300. Copy log and Save log are always there, during the run and in the report.'),
        h('div', { class: 'row' }, 'Speed', speed),
        h('h3', null, 'Saved data'),
        h('div', { class: 'sub' }, 'Your settings, the database of topics and brands and the run history are kept in this browser. A file lets you keep a copy, or move them to another browser.'),
        dataLine,
        h('div', { class: 'btns' },
          h('button', { class: 'b', name: 'export', type: 'button',
            onclick: async () => download(`google-ad-disable-backup-${fileStamp()}.json`, await exportData(), 'application/json') }, 'Export to file'),
          importButton(), picker),
        h('div', { class: 'btns' }, h('button', { class: 'b primary', name: 'start', onclick: go }, 'Start')),
        h('div', { class: 'note' }, 'This tab is driven automatically while the run is in progress. Leave it in the foreground and do not click in it.',
          MODE === 'console' ? ' Console mode: when the page reloads and this panel disappears, run the script again to continue.' : ''));
    }

    const duration = (ms) => (ms < 45e3 ? 'under a minute' : ms < 3600e3 ? `about ${Math.round(ms / 60e3)} min`
      : `about ${Math.floor(ms / 3600e3)} h ${Math.round((ms % 3600e3) / 60e3)} min`);

    function paintEta() {
      if (!etaEl || !left) return;
      const ms = Math.max(0, left.ms - (Date.now() - left.at));
      etaEl.textContent = `Time left: ${duration(ms)}${left.unknown ? ', plus topics and brands not counted yet' : ''}`;
    }

    // Overall bar: finished steps plus the share of the current list step.
    function paintBar(part = 0) {
      const pct = Math.round(((cur.i + Math.min(1, part)) / cur.n) * 100);
      barEl.style.width = pct + '%';
      pctEl.textContent = pct + '%';
    }

    // One line of the table: the topic, brand or app, and what happened.
    const mark = (r) => (/failed|could not|still listed/.test(r.result) ? '⚠️' : /^would/.test(r.result) ? '👁' : /^skipped/.test(r.result) ? '⏭'
      : /^(set to|removed|signed out)/.test(r.result) ? '✅' : /has access/.test(r.result) ? '🔑' : '☑️');
    const KIND = { topic: 'Topic', brand: 'Brand', connection: 'App', 'linked app': 'App', device: 'Device', 'payment method': 'Payment', gmail: 'Gmail' };
    const advRow = (r) => h('tr', { title: r.error || '' }, h('td', null, r.name), h('td', null, KIND[r.task] || ''),
      h('td', null, `${mark(r)} ${r.result}${r.remembered && !/^skipped/.test(r.result) ? ' · remembered' : ''}`));
    const advHead = (what = 'Name') => h('thead', null, h('tr', null, h('th', null, what), h('th', null, 'Kind'), h('th', null, 'Result')));

    // The second bar, shown only while a list is being worked through. null hides it.
    function paintAdvertisers(p) {
      if (!advBox) return;
      advBox.hidden = !p;
      if (!p) return;
      const skipped = p.skipped || 0;
      advBar.style.width = (p.total ? Math.round((p.done / p.total) * 100) : 0) + '%';
      advLabel.textContent = `${p.noun || 'Entries'}: ${p.done - skipped} of ${p.total - skipped}${skipped ? ` · ${skipped} skipped (remembered)` : ''}`;
      paintBar(p.total ? p.done / p.total : 0);
    }

    function showRun() {
      mount();
      imported = null;
      stepEl = h('div', { class: 'step', id: 'step' }, 'Starting…');
      barEl = h('i');
      pctEl = h('span', { id: 'pct' });
      etaEl = h('span', { id: 'eta' });
      advLabel = h('span', { id: 'advlabel' });
      advBar = h('i');
      advBox = h('div', { id: 'adv', hidden: true },
        h('div', { class: 'bar adv', role: 'progressbar', 'aria-label': 'Topics and brands' }, advBar), h('div', { class: 'cap' }, advLabel));
      subEl = h('div', { class: 'sub' });
      logEl = h('pre', null, state.log.join('\n'));
      // Topics, brands and apps as they are handled (the last 300 after a page load).
      rowsBody = h('tbody', null, state.records.slice(-300).map(advRow));
      rowsBox = h('div', { class: 'scroll rows', id: 'advrows', hidden: !state.records.length }, h('table', null, advHead(), rowsBody));
      fill(stepEl,
        h('div', { class: 'bar', role: 'progressbar', 'aria-label': 'Overall progress' }, barEl),
        h('div', { class: 'cap' }, etaEl, pctEl),
        advBox, rowsBox, subEl, logEl,
        h('div', { class: 'btns' }, h('button', { class: 'b danger', name: 'stop',
          onclick: () => { stopRequested = true; stepEl.textContent = 'Stopping…'; } }, 'Stop'), logButtons()));
      logEl.scrollTop = logEl.scrollHeight;
      rowsBox.scrollTop = rowsBox.scrollHeight;
      // After a page load in the middle of a list step, its bar comes straight back.
      const unit = buildUnits(state.opts)[state.idx];
      if (unit && unit.advertisers && state.adv[unit.id]) paintAdvertisers(state.adv[unit.id]);
      ticker = setInterval(paintEta, 1000);
    }

    // At the end of a run: save everything to a file? Not after a dry run, which changed nothing.
    function askToSave() {
      if (state.opts.dryRun) return null;
      const box = h('div', { class: 'note', id: 'savedata' },
        'Save your data to a file? It holds your settings, the topics and brands handled so far and the run history. Import it from the menu to pick up where you left off, in another browser or after a reinstall.');
      box.append(h('div', { class: 'btns' },
        h('button', { class: 'b primary', name: 'savedata', type: 'button', onclick: async () => {
          const name = `google-ad-disable-backup-${fileStamp()}.json`;
          download(name, await exportData(), 'application/json');
          box.replaceChildren(`Saved as ${name}. To use it, open the menu and choose “Import from file”.`);
        } }, 'Save to file'),
        h('button', { class: 'b', name: 'nosave', type: 'button', onclick: () => box.remove() }, 'Not now')));
      return box;
    }

    function showReport() {
      mount();
      const count = (s) => state.results.filter((r) => r.status === s).length;
      const items = state.results.map((r) => h('li', { 'data-id': r.id, 'data-status': r.status },
        `${STATUS[r.status].icon} `, h('b', null, r.title),
        h('div', null, STATUS[r.status].text + (r.detail ? ': ' + r.detail : '')),
        r.status === 'manual' ? h('div', null, r.manual + ' ', h('a', { href: r.url, target: '_blank', rel: 'noopener' }, 'Open page')) : null,
        r.limited ? h('div', { class: 'warn' }, `${LIMIT_NOTE}.`) : null,
        r.seen ? h('details', null, h('summary', null, 'What the page showed'), r.seen) : null));
      const rows = state.records || [];
      // Topics, brands and connected apps: one table, and its own file.
      const details = rows.length ? [
        h('h3', null, `Topics, brands and apps (${rows.length})`),
        h('div', { class: 'scroll' }, h('table', { id: 'items' }, advHead(), h('tbody', null, rows.map(advRow)))),
        h('div', { class: 'btns' },
          h('button', { class: 'b', name: 'csv', onclick: () => download(`google-ad-disable-items-${fileStamp()}.csv`, toCsv(rows), 'text/csv') }, 'Export CSV'),
          copyButton('copycsv', 'Copy CSV', () => toCsv(rows))),
      ] : [];
      fill(
        h('div', { class: 'step', id: 'summary' }, state.opts.dryRun
          ? `Dry run: ${count('dry')} would change, ${count('already')} already set, ${count('manual')} need a manual check`
          : `${count('changed')} changed, ${count('already')} already set, ${count('manual')} need a manual check`),
        h('div', { class: 'sub' }, 'Google can ask you to verify it’s you or change its pages, so spot-check the changed settings.'),
        askToSave(),
        h('h3', null, 'Summary'),
        h('ul', { id: 'runsummary' }, summaryLines().map((x) => h('li', null, x))),
        h('h3', null, 'Recommendations'),
        h('ul', { id: 'recs' }, recommendations().map((x) => h('li', null, x))),
        h('h3', null, 'Steps'),
        h('ul', null, items),
        details,
        h('div', { class: 'btns' }, copyButton('copyreport', 'Copy report', reportText), logButtons(),
          h('button', { class: 'b', name: 'menu', onclick: showMenu }, 'Back to menu'),
          h('button', { class: 'b', onclick: close }, 'Close')));
    }

    return {
      showMenu, showRun, showReport,
      log(line) { if (logEl && logEl.isConnected) { logEl.append('\n' + line); logEl.scrollTop = logEl.scrollHeight; } },
      step(i, n, title) {
        if (!stepEl) return;
        cur = { i, n };
        stepEl.textContent = `Step ${i + 1} of ${n}: ${title}`;
        subEl.textContent = '';
        paintBar();
      },
      advertisers: (p) => paintAdvertisers(p),
      advertiserRow(r) {
        if (!rowsBody || !rowsBody.isConnected) return;
        rowsBody.append(advRow(r));
        rowsBox.hidden = false;
        rowsBox.scrollTop = rowsBox.scrollHeight;
      },
      eta(ms, unknown) { left = { ms, unknown, at: Date.now() }; paintEta(); },
      progress(text) { if (subEl) subEl.textContent = text; },
    };
  })();

  // ---------------------------------------------------------------------------
  // Boot
  // ---------------------------------------------------------------------------
  const api = window.__gAdDisable = {
    version: VERSION,
    async open() {
      if (busy) return;
      state = sane(await store.get());
      prefs = cleanOptions(await durable.get(PREFS_KEY)) || (state && state.opts) || null;
      ui.showMenu();
    },
    _csv: toCsv, // for the tests
    _snapshot: () => snapshot(),
    _export: exportData,
    _import: importData,
  };

  // Whether this page is on the site the saved run was about to open, or one of Google's four
  // settings sites. Gmail, YouTube, Photos and Search pages only take part when the run is going there.
  function headedHere(st) {
    const was = state;
    try {
      state = upgrade(st);
      const unit = buildUnits(st.opts)[st.idx];
      if (!unit || !unit.url) return HOSTS.test(location.hostname);
      const host = new URL(unit.url).hostname;
      // Google's four settings sites redirect to one another (and other sites redirect to them), so any of them will do.
      return host === location.hostname || HOSTS.test(location.hostname);
    } catch (e) {
      return false;
    } finally {
      state = was;
    }
  }

  (async function boot() {
    const saved = sane(await store.get());
    // A run that navigated moments ago continues by itself. Anything older waits for "Resume it".
    // So does a run read from window.name: another site could have left it in the tab, so it is
    // shown with "Resume it" for you to decide, never started by itself.
    // ... and only in a tab on the site the run was going to: a Gmail or YouTube tab opened during
    // the run must not take it over and start clicking in it.
    const fresh = saved && saved.running && saved.navAt && Date.now() - saved.navAt < (MODE === 'console' ? 15 * 60e3 : 2 * 60e3) &&
      headedHere(saved);
    if (fresh && !fromWindowName) { state = saved; resume(); return; }
    // The page reloaded under a run in this very tab: carry on.
    if (MODE !== 'console' && saved && saved.running && isRunTab(saved) && Date.now() - (saved.savedAt || 0) < 10 * 60e3) {
      state = saved;
      resume(true);
      return;
    }

    if (MODE === 'console') { api.open(); return; }
    if (MODE === 'userscript') {
      if (typeof GM_registerMenuCommand === 'function') GM_registerMenuCommand('Open Google Ad Disable', api.open);
      return;
    }
    chrome.runtime.onMessage.addListener((m) => { if (m && m.type === 'google-ad-disable-open') api.open(); });
    const flag = (await chrome.storage.local.get('gAdDisableOpen')).gAdDisableOpen;
    if (flag && Date.now() - flag < 60e3) { await chrome.storage.local.remove('gAdDisableOpen'); api.open(); }
  })().catch((e) => console.error(TAG, e));
})();
