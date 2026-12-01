// End-to-end tests against mock Google settings pages (test/mock). They check the script's
// engine and its steps: menu, navigation across Google's four settings sites and resume, text
// matching, the rules it keeps (never delete, never lengthen auto-delete, never guess), dry run
// and reporting. They cannot prove the labels match Google's live pages.
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright');
const { pages } = require('./mock/pages');

const ROOT = path.join(__dirname, '..');
const SCRIPT = fs.readFileSync(path.join(ROOT, 'google-ad-disable.js'), 'utf8');
const LIB = fs.readFileSync(path.join(__dirname, 'mock', 'lib.js'), 'utf8');
const { version: VERSION } = require('../package.json');
const HOST = { 'myadcenter.google.com': 'mac', 'adssettings.google.com': 'ads', 'myactivity.google.com': 'mya', 'myaccount.google.com': 'acc',
  'mail.google.com': 'mail', 'photos.google.com': 'photos', 'www.youtube.com': 'yt', 'aboutme.google.com': 'about', 'www.google.com': 'www', 'pay.google.com': 'pay' };

// Serves the mock pages on the real hostnames. `inject` adds the script to every page, the way a
// userscript manager would.
async function mockGoogle(context, { inject = false, adsOff = false, noSearch = false, deleteOnly = false, deleteSwitch = false, ytOff = false, discover = false, noCurrent = false, listUnmarked = false, payFramed = false, searchNew = false } = {}) {
  const events = [];
  await context.exposeFunction('__record', (json) => { events.push(JSON.parse(json)); });
  await context.route('**/*', (route) => route.abort()); // never touch the real internet
  await context.route(/^https:\/\/(myadcenter|adssettings|myactivity|myaccount|mail|photos|aboutme|www|pay)\.google\.com\/|^https:\/\/www\.youtube\.com\//, (route) => {
    const url = new URL(route.request().url());
    const host = HOST[url.hostname];
    const p = url.pathname.replace(/\/+$/, '') || '/';
    const js = (body) => route.fulfill({ contentType: 'text/javascript; charset=utf-8', body });
    if (p === '/__mock.js') return js(LIB);
    if (p === '/__gad.js') return js(SCRIPT);
    const page = pages[`${host} ${p}`];
    return route.fulfill({
      contentType: 'text/html; charset=utf-8',
      body: `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>mock</title></head><body><div id="main"></div>
        <script>window.__flags = ${JSON.stringify({ adsOff, noSearch, deleteOnly, deleteSwitch, ytOff, discover, noCurrent, listUnmarked, payFramed, searchNew })}</script>
        <script src="/__mock.js"></script><script>(${page ? page.toString() : '() => {}'})()</script>
        ${inject ? '<script src="/__gad.js"></script>' : ''}</body></html>`,
    });
  });
  return events;
}

// Userscript-manager API backed by one store shared across origins and page loads.
async function fakeUserscriptApi(context) {
  const values = new Map();
  await context.exposeFunction('GM_getValue', (k, d) => (values.has(k) ? values.get(k) : d));
  await context.exposeFunction('GM_setValue', (k, v) => { values.set(k, v); });
  await context.exposeFunction('GM_deleteValue', (k) => { values.delete(k); });
  await context.addInitScript(() => { window.GM_registerMenuCommand = (name, fn) => { window.__openMenu = fn; }; });
  return values;
}

const panel = (page) => page.locator('#google-ad-disable-panel');

async function configureAndStart(page, { level = 'default', tasks, dryRun = false, options = {} } = {}) {
  const p = panel(page);
  await p.locator('button[name="start"]').waitFor();
  // The level first: choosing Max ticks "Secure Gmail's settings", and the tasks asked for win.
  await p.locator(`input[name="level"][value="${level}"]`).check();
  if (tasks) for (const box of await p.locator('input[name="task"]').all()) await box.setChecked(tasks.includes(await box.getAttribute('value')));
  await p.locator('input[name="dry"]').setChecked(dryRun);
  for (const [name, on] of Object.entries(options)) await p.locator(`input[name="${name}"]`).setChecked(on);
  // Test-only speed: far faster than the options offered in the menu.
  await p.locator('select[name="speed"]').evaluate((sel) => { sel.add(new Option('Test', '20')); sel.value = '20'; });
  await p.locator('button[name="start"]').click();
}

async function report(page) {
  await panel(page).locator('#summary').waitFor({ timeout: 180000 });
  const rows = await panel(page).locator('li').evaluateAll((els) => els.map((e) => [e.dataset.id, e.dataset.status, e.textContent]));
  return Object.fromEntries(rows.map(([id, status, text]) => [id, { status, text }]));
}

// Clicks a button in the panel and returns the text of the file it saves.
async function saved(page, name) {
  const [download] = await Promise.all([page.waitForEvent('download'), panel(page).locator(`button[name="${name}"]`).click()]);
  return { file: download.suggestedFilename(), text: fs.readFileSync(await download.path(), 'utf8') };
}

const sets = (events) => Object.fromEntries(events.filter((e) => e.type === 'set').map((e) => [e.id, e.value]));
const decoys = (events) => events.filter((e) => e.type === 'decoy');

async function openMenu(context, url = 'https://myadcenter.google.com/home') {
  const page = await context.newPage();
  await page.goto(url);
  await page.evaluate(() => window.__openMenu());
  return page;
}

let browser;
before(async () => { browser = await chromium.launch(); });
after(async () => { await browser.close(); });

test('userscript mode, Max level: every task runs across the four Google sites, and nothing is deleted', async () => {
  const context = await browser.newContext();
  const events = await mockGoogle(context, { inject: true });
  await fakeUserscriptApi(context);
  const page = await openMenu(context);
  // Personalized ads stay on here, so the steps that only exist while they are on can be seen.
  await configureAndStart(page, { level: 'max', tasks: ['adlimits', 'ai', 'connections'], options: { saveLog: true } });
  const r = await report(page);

  // Ads.
  assert.equal(r.ad_partner_sites.status, 'changed');
  assert.equal(r.ad_help_advertisers.status, 'changed');
  assert.equal(r.ad_activity.status, 'changed');
  assert.match(r.ad_activity.text, /turned off: Activity on sites and apps · YouTube History; Areas where you’ve used Google: off/);
  assert.equal(r.ad_categories.status, 'changed');
  assert.match(r.ad_categories.text, /2 turned off \(Relationship status · Education\), 1 already off/);
  assert.equal(r.ad_sensitive.status, 'changed');
  assert.match(r.ad_sensitive.text, /limited alcohol · gambling · pregnancy and parenting · weight loss, 1 already limited/);
  assert.equal(r.ad_endorsements.status, 'changed');
  assert.equal(r.ad_phone.status, 'changed');
  // AI and connections.
  assert.equal(r.ai_gemini.status, 'changed');
  assert.equal(r.ai_workspace.status, 'manual');
  assert.equal(r.connections.status, 'manual');
  assert.match(r.connections.text, /3 apps and services have access to your account: Spotify · Strava · /);
  // Activity, by level: auto-delete first, then off. YouTube History was off already, at 3 months.
  assert.match(r.waa_autodelete.text, /Changed: deleting activity older than 3 months \(was 18 months\)/);
  assert.match(r.search_autodelete.text, /Changed: deleting activity older than 3 months \(was off\)/);
  // YouTube History as on a live account: "Auto-delete (3 months)" on the product page, and a
  // controls page with a plain "Turn off" button and the two subsettings.
  assert.match(r.youtube_autodelete.text, /Already set: deleting activity older than 3 months/);
  assert.equal(r.waa.status, 'changed');
  assert.equal(r.search_history.status, 'changed');
  assert.equal(r.youtube_watch.status, 'changed');
  assert.equal(r.youtube_search.status, 'already');
  assert.equal(r.youtube_history.status, 'changed');
  assert.equal(r.timeline.status, 'changed');
  assert.equal(r.contact_interactions.status, 'changed');
  assert.equal(r.phone_discovery.status, 'changed');
  for (const id of ['chrome_cookies', 'about_other', 'photos_faces']) assert.equal(r[id].status, 'manual', id);
  assert.equal(r.photos_faces.text.includes('Show more'), true, 'face groups only listed by hand at Max');
  assert.equal(r.youtube_subscriptions.status, 'changed');
  assert.equal(r.search_personalization.status, 'changed');

  assert.deepEqual(sets(events), {
    ad_partner_sites: false, ad_help_advertisers: false, ad_activity_sites: false, ad_activity_youtube: false,
    cat_relationship: false, cat_education: false, ad_endorsements: false, ad_phone: false, ai_gemini: 'off',
    waa_autodelete: 3, search_history_autodelete: 3, waa: 'off', search_history: 'off', timeline: 'off',
    contact_interactions: false, phone_discovery: false, youtube_watch: false, youtube_history: 'off', location_sharing: 'stopped Alex',
    youtube_subscriptions: true, about_birthday: 'only', search_personalization: false,
  });
  assert.deepEqual(events.filter((e) => e.type === 'sensitive').map((e) => `${e.name}:${e.limited}`),
    ['Alcohol:true', 'Gambling:true', 'Pregnancy and parenting:true', 'Weight loss:true']);
  // Never "Turn off and delete activity", never "Remove access", never "Turn on", never "More ads".
  assert.deepEqual(decoys(events), []);

  const log = (await saved(page, 'savelog')).text;
  assert.match(log, new RegExp(`^google-ad-disable ${VERSION.replace(/\./g, '\\.')} log`));
  assert.match(log, /→ confirm with “Pause”/);
  // My Activity's side menu (a "dialog" of links) never stands in for the pop-up, and an address
  // in the page, even cut short, never reaches the log.
  assert.doesNotMatch(log, /@/);
  await page.goto('https://myactivity.google.com/activitycontrols/webandapp');
  await page.waitForFunction(() => window.__gAdDisable && document.querySelector('[aria-label^="Google Account"]'));
  const shot = await page.evaluate(() => window.__gAdDisable._snapshot());
  assert.match(shot, /^page \/activitycontrols\/webandapp/, 'the side menu is not taken for a pop-up');
  assert.doesNotMatch(shot, /@|test\.user/);
  await context.close();
});

test('dry run changes nothing and reports what it would do', async () => {
  const context = await browser.newContext();
  const events = await mockGoogle(context, { inject: true });
  await fakeUserscriptApi(context);
  const page = await openMenu(context);
  await configureAndStart(page, { level: 'max', tasks: ['adsoff', 'adlimits', 'ai'], dryRun: true });
  const r = await report(page);
  assert.equal(r.ads_personalized.status, 'dry');
  assert.equal(r.ad_partner_sites.status, 'dry');
  assert.equal(r.ad_categories.status, 'dry');
  assert.match(r.ad_categories.text, /2 would be turned off \(Relationship status · Education\)/);
  assert.equal(r.ad_sensitive.status, 'dry');
  assert.equal(r.ai_gemini.status, 'dry');
  assert.match(r.waa_autodelete.text, /would set auto-delete to 3 months \(now 18 months\)/);
  assert.equal(r.waa.status, 'dry');
  assert.equal(r.youtube_watch.status, 'dry');
  assert.equal(r.youtube_history.status, 'dry');
  assert.deepEqual(events.filter((e) => e.type !== 'decoy'), [], 'nothing changed');
  assert.deepEqual(decoys(events), []);
  await context.close();
});

test('personalized ads off: the steps that only exist while they are on say so, and nothing else is opened', async () => {
  const context = await browser.newContext();
  const events = await mockGoogle(context, { inject: true });
  await fakeUserscriptApi(context);
  const page = await openMenu(context);
  await configureAndStart(page, { tasks: ['adsoff', 'adlimits', 'topics'] });
  const r = await report(page);
  assert.equal(r.ads_personalized.status, 'changed');
  assert.match(r.ads_personalized.text, /Off: ads are no longer personalized/);
  // Partner ad settings are not even opened once this run found personalized ads off.
  for (const id of ['ad_partner_sites', 'ad_help_advertisers', 'ad_activity', 'ad_categories', 'ad_sensitive', 'topics']) {
    assert.equal(r[id].status, 'info', id);
    assert.match(r[id].text, /not shown while personalized ads are off, and not needed/);
  }
  assert.equal(sets(events).ads_personalized, 'off');
  assert.deepEqual(decoys(events), []);

  // Again: already off.
  await panel(page).locator('button[name="menu"]').click();
  await configureAndStart(page, { tasks: ['adsoff'] });
  await panel(page).locator('#step').waitFor();
  assert.equal((await report(page)).ads_personalized.status, 'already');
  await context.close();
});

test('topics and brands: "fewer ads" for each one, counted, listed, remembered and exported', async () => {
  const context = await browser.newContext();
  const events = await mockGoogle(context, { inject: true });
  const values = await fakeUserscriptApi(context);
  const page = await openMenu(context);
  const p = panel(page);
  await configureAndStart(page, { tasks: ['topics'], options: { saveLog: true } });
  await p.locator('#advlabel', { hasText: /^Topics and brands: \d+ of \d+/ }).waitFor();
  const r = await report(page);
  assert.equal(r.topics.status, 'changed');
  assert.match(r.topics.text, /7 topics and brands set to “fewer ads”, 1 already “fewer ads”/);
  assert.deepEqual(events.filter((e) => e.type === 'fewer').map((e) => e.name).sort(),
    ['Acme', 'Cooking', 'Globex', 'Home decor', 'Initech', 'Running', 'Video games']);
  assert.deepEqual(decoys(events), [], '"More ads" is never clicked');
  const log = (await saved(page, 'savelog')).text;
  assert.match(log, /\[\s?\d\/\d\] Running → set to “fewer ads”, remembered\n/);
  assert.match(log, /Travel → already “fewer ads”, remembered\n/);
  assert.equal(await p.locator('#items tbody tr').count(), 8);
  const csv = (await saved(page, 'csv')).text;
  assert.match(csv, /^﻿"task","name","result","action","remembered","error","processed_at","dry_run"\r\n/);
  const kept = JSON.parse(values.get('gAdDisableItems'));
  assert.deepEqual(Object.keys(kept).sort().slice(0, 3), ['brand:acme', 'brand:globex', 'brand:initech']);

  // Second run: everything is remembered, nothing is clicked.
  const before = events.length;
  await p.locator('button[name="menu"]').click();
  await p.locator('#saved', { hasText: '5 topics and 3 brands in the database, 8 of them done.' }).waitFor();
  await configureAndStart(page, { tasks: ['topics'], options: { saveLog: true } });
  await p.locator('#step').waitFor();
  const again = await report(page);
  assert.match(again.topics.text, /0 topics and brands set to “fewer ads”, 8 skipped as remembered/);
  assert.deepEqual(events.slice(before).filter((e) => e.type === 'fewer'), []);
  await context.close();
});

test('never a choice that deletes: with only "Turn off and delete activity" offered, the step is left for you', async () => {
  const context = await browser.newContext();
  const events = await mockGoogle(context, { inject: true, deleteOnly: true });
  await fakeUserscriptApi(context);
  const page = await openMenu(context, 'https://myactivity.google.com/product/gemini');
  await configureAndStart(page, { tasks: ['ai'] });
  const r = await report(page);
  assert.equal(r.ai_gemini.status, 'manual');
  assert.match(r.ai_gemini.text, /“Turn off” was clicked, but the page still shows it as on|refused to click/);
  assert.deepEqual(decoys(events), []);
  await context.close();
});

test('the script itself refuses any click on a control labelled delete or remove', async () => {
  const context = await browser.newContext();
  const events = await mockGoogle(context, { inject: true, deleteSwitch: true });
  await fakeUserscriptApi(context);
  const page = await openMenu(context, 'https://myadcenter.google.com/controls');
  await configureAndStart(page, { tasks: ['adlimits'] });
  const r = await report(page);
  assert.equal(r.ad_categories.status, 'manual');
  assert.match(r.ad_categories.text, /refused to click “Delete this category”: it deletes or removes something/);
  assert.deepEqual(events.filter((e) => e.type === 'set' && /^cat_/.test(e.id)), []);
  assert.equal(r.ad_activity.status, 'changed', 'the other steps go on');
  await context.close();
});

test('a setting missing on the account is "Nothing to do", with the reason', async () => {
  const context = await browser.newContext();
  const events = await mockGoogle(context, { inject: true, noSearch: true, ytOff: true });
  await fakeUserscriptApi(context);
  const page = await openMenu(context, 'https://myactivity.google.com/activitycontrols/webandapp');
  await configureAndStart(page, { level: 'moderate', tasks: [] });
  const r = await report(page);
  assert.equal(r.search_autodelete.status, 'info');
  assert.match(r.search_autodelete.text, /Search history is still part of Web & App Activity on this account/);
  assert.equal(r.waa_autodelete.status, 'changed');
  // YouTube History off ("Not saving your YouTube history"): no auto-delete to set.
  assert.equal(r.youtube_autodelete.status, 'info');
  assert.match(r.youtube_autodelete.text, /the history is off, so nothing is saved to auto-delete/);
  assert.equal(r.waa, undefined, 'Moderate does not turn history off');
  assert.equal(sets(events).waa, undefined);
  await context.close();
});

test('console mode: the run crosses Google\'s sites, and a run handed over in window.name waits for "Resume it"', async () => {
  const context = await browser.newContext();
  const events = await mockGoogle(context);
  const page = await context.newPage();
  await page.goto('https://myadcenter.google.com/home');
  let asked = 0;
  page.on('load', async () => {
    await page.evaluate(SCRIPT).catch(() => {});
    const again = panel(page).locator('button[name="resume"]');
    try { await again.click({ timeout: 1500 }); asked++; } catch (e) { /* carried on by itself */ }
  });
  await page.evaluate(SCRIPT);
  await configureAndStart(page, { tasks: ['adsoff', 'ai'] });
  const r = await report(page);
  assert.ok(asked >= 1, 'a run handed over through window.name is never started without being asked');
  assert.equal(r.ads_personalized.status, 'changed');
  assert.equal(r.ai_gemini.status, 'changed');
  assert.deepEqual(decoys(events), []);
  await context.close();
});

test('a file to import is treated as untrusted: only what the script knows is kept', async () => {
  const context = await browser.newContext();
  await mockGoogle(context, { inject: true });
  await fakeUserscriptApi(context);
  const page = await openMenu(context);
  const p = panel(page);
  await p.locator('button[name="start"]').waitFor();
  for (const [name, body, why] of [
    ['notes.txt', 'just some notes', 'it is not a google-ad-disable backup file'],
    ['fb.json', '{"app":"fb-ad-disable","format":1}', 'it is not a google-ad-disable backup file'],
    ['newer.json', '{"app":"google-ad-disable","format":99}', 'it was made by a newer version of google-ad-disable: update first'],
  ]) {
    await p.locator('input[name="importfile"]').setInputFiles({ name, mimeType: 'application/json', buffer: Buffer.from(body) });
    await p.locator('#importmsg', { hasText: `Could not import ${name}: ${why}.` }).waitFor();
  }
  const EVIL = 'topic:<img src=x onerror="window.__pwned=1">';
  const hostile = JSON.stringify({
    app: 'google-ad-disable', format: 1,
    options: { tasks: ['adsoff', 'delete-account'], level: 'max' },
    items: {
      'javascript:alert(1)': { name: 'bad key' },
      constructor: { name: 'bad key' },
      [EVIL]: { name: '<img src=x onerror="window.__pwned=1">', at: 9e15, confirmed: 'yes', extra: { deep: true } },
      'brand:long': { name: 'A'.repeat(5000), result: 42 },
    },
    history: { last: { at: 5, version: 'v'.repeat(500) }, tasks: { adsoff: { at: 5, note: 'n'.repeat(5000), level: 'root' }, evil: { at: 5 } } },
  }).replace('"items":{', '"items":{"__proto__":{"polluted":true},');
  const result = await page.evaluate(async (text) => {
    const got = await window.__gAdDisable._import(text);
    return { got, kept: JSON.parse(await window.__gAdDisable._export()), polluted: {}.polluted, pwned: window.__pwned };
  }, hostile);
  assert.deepEqual(result.got, { options: false, items: 2, added: 2, history: true });
  assert.equal(result.polluted, undefined);
  assert.deepEqual(Object.keys(result.kept.items).sort(), ['brand:long', EVIL]);
  assert.deepEqual(Object.keys(result.kept.items[EVIL]).sort(), ['at', 'confirmed', 'name', 'result', 'task']);
  assert.ok(result.kept.items[EVIL].at <= Date.now());
  assert.deepEqual([result.kept.items['brand:long'].name.length, result.kept.items['brand:long'].result], [200, '']);
  assert.deepEqual(Object.keys(result.kept.history.tasks), ['adsoff']);
  assert.equal(result.kept.options, null);
  await page.evaluate(() => window.__openMenu());
  await p.locator('#saved', { hasText: '1 topic and 1 brand in the database' }).waitFor();
  assert.equal(await page.evaluate(() => window.__pwned), undefined);
  await context.close();
});

test('CSV export: a name from the page can never run as a spreadsheet formula', async () => {
  const context = await browser.newContext();
  await mockGoogle(context, { inject: true });
  await fakeUserscriptApi(context);
  const page = await openMenu(context, 'https://myaccount.google.com/connections');
  await configureAndStart(page, { tasks: ['connections'] });
  await report(page);
  const csv = (await saved(page, 'csv')).text;
  assert.match(csv, /"connection","'=HYPERLINK\(""https:\/\/evil\.example"",""Zoom""\)","has access"/);
  await context.close();
});

test('a saved run is checked before use: no script links, no unknown tasks, no silent start', async () => {
  const context = await browser.newContext();
  const events = await mockGoogle(context, { inject: true });
  const values = await fakeUserscriptApi(context);
  values.set('gAdDisableState', JSON.stringify({ running: true, navAt: Date.now(), idx: 0, opts: { tasks: ['wipe'], level: 'max' } }));
  const page = await context.newPage();
  await page.goto('https://myadcenter.google.com/home');
  await page.waitForTimeout(800);
  assert.equal(await panel(page).count(), 0, 'a run with an unknown task is not resumed');
  values.set('gAdDisableState', JSON.stringify({ running: false, idx: 1, opts: { tasks: ['adsoff'], level: 'default' },
    results: [{ id: 'x', title: 'x', status: 'manual', detail: 'd', manual: 'm', url: 'javascript:window.__pwned=1' }], log: [] }));
  await page.evaluate(() => window.__openMenu());
  await panel(page).locator('button[name="start"]').waitFor();
  assert.deepEqual(events.filter((e) => e.type === 'set'), []);
  await context.close();
});

test('Chrome extension: content script loads, toolbar flag opens the menu, a run completes', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gad-profile-'));
  const context = await chromium.launchPersistentContext(dir, {
    channel: 'chromium',
    args: [`--disable-extensions-except=${ROOT}`, `--load-extension=${ROOT}`],
  });
  try {
    const events = await mockGoogle(context);
    const worker = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
    await worker.evaluate(() => chrome.storage.local.set({ gAdDisableOpen: Date.now() })); // what the toolbar click does
    const page = await context.newPage();
    await page.goto('https://myadcenter.google.com/home');
    await configureAndStart(page, { tasks: ['adsoff', 'ai'] });
    const r = await report(page);
    assert.equal(r.ads_personalized.status, 'changed');
    assert.equal(r.ai_gemini.status, 'changed');
    assert.equal(sets(events).ai_gemini, 'off');
  } finally {
    await context.close();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('YouTube, Photos, Gmail, Search and About me: each set on its own site, Gmail reloads, nothing deleted', async () => {
  const context = await browser.newContext();
  const events = await mockGoogle(context, { inject: true });
  await fakeUserscriptApi(context);
  const page = await openMenu(context);
  await configureAndStart(page, { level: 'max', tasks: ['ai', 'gmail', 'faces'], options: { saveLog: true } });
  const r = await report(page);
  assert.equal(r.gmail_smart.status, 'changed');
  assert.match(r.gmail_smart.text, /turned off: Smart features in Google Workspace · Smart features in other Google products · Smart features in Gmail, Chat and Meet/);
  assert.equal(r.ai_workspace, undefined, 'not listed by hand when the Gmail task runs');
  assert.equal(r.photos_faces.status, 'changed');
  assert.equal(r.youtube_subscriptions.status, 'changed');
  assert.equal(r.youtube_playlists.status, 'already');
  assert.equal(r.about_birthday.status, 'changed');
  assert.equal(r.about_gender.status, 'already');
  assert.equal(r.about_other.status, 'manual');
  assert.equal(r.search_personalization.status, 'changed');
  const s = sets(events);
  for (const [id, v] of Object.entries({ gmail_workspace: false, gmail_other: false, gmail_smart: false, photos_faces: false,
    youtube_subscriptions: true, about_birthday: 'only', search_personalization: false })) assert.equal(s[id], v, id);
  assert.equal(s.youtube_playlists, undefined, 'already private: not touched');
  // Never "Anyone", never "Show pets with people", never smart features back on, never "Save Changes" needed.
  assert.deepEqual(decoys(events), []);
  const log = (await saved(page, 'savelog')).text;
  assert.match(log, /The page reloaded after the change, as it does/);
  assert.doesNotMatch(log, /kept reloading/);
  await context.close();
});

test('the new steps in a dry run change nothing, and face groups are left alone unless their task is ticked', async () => {
  const context = await browser.newContext();
  const events = await mockGoogle(context, { inject: true });
  await fakeUserscriptApi(context);
  const page = await openMenu(context);
  await configureAndStart(page, { level: 'moderate', tasks: ['gmail'], dryRun: true });
  const r = await report(page);
  assert.equal(r.gmail_smart.status, 'dry');
  assert.match(r.gmail_smart.text, /would turn off: Smart features in Google Workspace · Smart features in other Google products · Smart features in Gmail, Chat and Meet/);
  assert.equal(r.youtube_subscriptions.status, 'dry');
  assert.equal(r.about_birthday.status, 'dry');
  assert.equal(r.photos_faces, undefined, 'Moderate does not list face groups');
  assert.equal(r.search_personalization, undefined, 'Moderate keeps personalized Search');
  assert.deepEqual(events.filter((e) => e.type !== 'decoy'), [], 'nothing changed');
  assert.deepEqual(decoys(events), []);
  await context.close();
});

test('on the other services: a tab opened during a run never takes it over, and other Gmail pages stay silent', async () => {
  const context = await browser.newContext();
  const events = await mockGoogle(context, { inject: true });
  const values = await fakeUserscriptApi(context);
  const dialogs = [];
  context.on('page', (p) => p.on('dialog', (d) => { dialogs.push(d.message()); d.dismiss(); }));
  // A run that just set off for My Ad Center, with a forged Gmail "carry" from somewhere else.
  values.set('gAdDisableState', JSON.stringify({ running: true, navAt: Date.now(), idx: 0, opts: { tasks: ['adsoff'], level: 'default' },
    carry: { gmail_smart: { detail: 'x'.repeat(5000) }, __proto__: { polluted: true }, evil: 1 } }));
  for (const url of ['https://mail.google.com/mail/u/0/', 'https://mail.google.com/mail/u/0/s/', 'https://www.youtube.com/account_privacy']) {
    const page = await context.newPage();
    await page.goto(url);
    await page.waitForTimeout(1500);
    assert.equal(await panel(page).count(), 0, `${url} does not pick up a run going to My Ad Center`);
    await page.close();
  }
  assert.deepEqual(dialogs, [], 'no alert on Gmail pages the script does not work on');
  assert.equal(JSON.parse(values.get('gAdDisableState')).navAt > 0, true, 'the run was not claimed by those tabs');
  // The tab the run was going to does pick it up.
  const page = await context.newPage();
  await page.goto('https://myadcenter.google.com/home');
  const r = await report(page);
  assert.equal(r.ads_personalized.status, 'changed');
  const kept = JSON.parse(values.get('gAdDisableState'));
  assert.deepEqual(Object.keys(kept.carry), ['gmail_smart']);
  assert.equal(kept.carry.gmail_smart.detail.length, 300);
  assert.deepEqual(decoys(events), []);
  await context.close();
});

const removedEvents = (events) => events.filter((e) => e.type === 'removed').map((e) => `${e.id}:${e.value}`);

test('Secure Gmail’s settings: removals, then each setting saved, across Gmail’s reloads; a second run finds it all done', async () => {
  const context = await browser.newContext();
  const events = await mockGoogle(context, { inject: true });
  await fakeUserscriptApi(context);
  const page = await openMenu(context);
  const p = panel(page);
  // Choosing Max ticks the task; it can be unticked again.
  await p.locator('input[name="level"][value="max"]').check();
  assert.equal(await p.locator('input[name="task"][value="gmailsec"]').isChecked(), true);
  await p.locator('input[name="level"][value="default"]').check();

  await configureAndStart(page, { tasks: ['gmailsec'], options: { saveLog: true } });
  const r = await report(page);
  assert.match(r.gmailsec_delegates.text, /Changed: removed 2: h\*\*\*@example\.com · a\*\*\*@example\.net/);
  assert.match(r.gmailsec_sendas.text, /Changed: removed 1: a\*\*\*@example\.org/);
  assert.match(r.gmailsec_fwd_addresses.text, /Changed: removed 1: b\*\*\*@example\.net/);
  for (const id of ['gmailsec_pop', 'gmailsec_chat', 'gmailsec_meet', 'gmailsec_vacation', 'gmailsec_language']) assert.equal(r[id].status, 'changed', id);
  // With its only address removed, Gmail shows no forwarding choice: nothing is forwarded.
  assert.match(r.gmailsec_forwarding.text, /Already set: no forwarding address, so nothing is forwarded/);
  assert.equal(r.gmailsec_addons.status, 'manual');
  assert.deepEqual(removedEvents(events), ['gmail_delegates:helper@example.com', 'gmail_delegates:assistant@example.net',
    'gmail_sendas:alias@example.org', 'gmail_fwd_addresses:backup@example.net']);
  assert.deepEqual(sets(events), { gmail_pop: 'off', gmail_chat: 'off', gmail_meet: 'hide', gmail_vacation: 'off', gmail_language: 'English (US)' });
  assert.deepEqual(decoys(events), [], 'never "edit info", never Cancel');
  const log = (await saved(page, 'savelog')).text;
  assert.match(log, /The page reloaded after the change, as it does/);
  assert.doesNotMatch(log, /kept reloading|helper@|assistant@|backup@/, 'addresses in the log are masked');

  // Again: nothing left to do.
  const before = events.length;
  await p.locator('button[name="menu"]').click();
  await configureAndStart(page, { tasks: ['gmailsec'] });
  await p.locator('#step').waitFor();
  const again = await report(page);
  for (const id of ['gmailsec_delegates', 'gmailsec_sendas', 'gmailsec_fwd_addresses', 'gmailsec_forwarding', 'gmailsec_pop', 'gmailsec_chat', 'gmailsec_meet', 'gmailsec_vacation', 'gmailsec_language']) {
    assert.equal(again[id].status, 'already', id);
  }
  assert.deepEqual(events.slice(before).filter((e) => e.type !== 'decoy'), []);
  await context.close();
});

test('removal tasks: a dry run lists what would go; the real run removes linked apps, other devices and payment methods, never this device', async () => {
  const context = await browser.newContext();
  const events = await mockGoogle(context, { inject: true });
  await fakeUserscriptApi(context);
  const page = await openMenu(context);
  const p = panel(page);
  await configureAndStart(page, { tasks: ['unlink', 'devices', 'payments', 'gmailsec'], dryRun: true });
  const dry = await report(page);
  assert.match(dry.unlink.text, /would remove 2 linked apps: Spotify · Strava/);
  assert.match(dry.devices.text, /would sign out 2: Pixel 9 · Windows PC; kept as this device: MacBook Pro \(“This device”\)/);
  assert.match(dry.payments.text, /would remove 2: Visa •••• 4242 · Mastercard •••• 5555/);
  assert.match(dry.gmailsec_delegates.text, /would remove 2 delegates/);
  assert.deepEqual(events.filter((e) => e.type !== 'decoy'), [], 'a dry run removes nothing');

  await p.locator('button[name="menu"]').click();
  await configureAndStart(page, { tasks: ['unlink', 'devices', 'payments'] });
  await p.locator('#step').waitFor();
  const r = await report(page);
  assert.equal(r.unlink.status, 'changed');
  assert.match(r.unlink.text, /2 removed \(Spotify · Strava\)/);
  assert.equal(r.devices.status, 'changed');
  assert.match(r.devices.text, /2 signed out \(Pixel 9 · Windows PC\)/);
  assert.equal(r.payments.status, 'manual', 'a card that pays for a subscription stays');
  assert.match(r.payments.text, /1 removed \(Visa •••• 4242\); still listed: Mastercard •••• 5555/);
  assert.deepEqual(removedEvents(events), ['linked:Spotify', 'linked:Strava', 'device:Pixel 9', 'device:Windows PC', 'card:Visa •••• 4242']);
  assert.deepEqual(decoys(events), [], 'never this device, never "Delete all your data"');
  assert.equal(await p.locator('#items tbody tr', { hasText: 'signed out' }).count(), 2);
  await context.close();
});

test('payment methods: when Google Pay shows them in a frame, nothing is removed and the step is left to you', async () => {
  const context = await browser.newContext();
  const events = await mockGoogle(context, { inject: true, payFramed: true });
  await fakeUserscriptApi(context);
  const page = await openMenu(context);
  await configureAndStart(page, { tasks: ['payments'] });
  const r = await report(page);
  assert.match(r.payments.text, /inside a frame this script cannot work in: remove them by hand/);
  assert.deepEqual(removedEvents(events), []);
  await context.close();
});

test('devices: when the page does not say which one is this device, nothing is signed out', async () => {
  const context = await browser.newContext();
  const events = await mockGoogle(context, { inject: true, noCurrent: true });
  await fakeUserscriptApi(context);
  const page = await openMenu(context);
  await configureAndStart(page, { tasks: ['devices'] });
  const r = await report(page);
  assert.equal(r.devices.status, 'manual');
  assert.match(r.devices.text, /none of the 3 sessions says it is this device: nothing was signed out/);
  assert.deepEqual(removedEvents(events), []);
  assert.deepEqual(decoys(events), []);
  await context.close();
});

test('devices: when only a device’s own page says it is this one, each is opened to find it, then the others are signed out', async () => {
  const context = await browser.newContext();
  const events = await mockGoogle(context, { inject: true, listUnmarked: true });
  await fakeUserscriptApi(context);
  const page = await openMenu(context);
  await configureAndStart(page, { tasks: ['devices'], dryRun: true, options: { saveLog: true } });
  const dry = await report(page);
  assert.match(dry.devices.text, /would sign out 2: Pixel 9 · Windows PC; kept as this device: MacBook Pro \(“This device”\)/);
  assert.deepEqual(removedEvents(events), [], 'a dry run only opens the pages');
  // Every session is read, and "This session was used only briefly…" on Pixel 9 does not count.
  const log = (await saved(page, 'savelog')).text;
  assert.match(log, /session 1: MacBook Pro .*← this device/);
  assert.match(log, /session 2: Pixel 9 · This session was used only briefly/);
  assert.doesNotMatch(log, /session 2: .*← this device/);
  assert.match(log, /session 3: Windows PC/);
  await panel(page).locator('button[name="menu"]').click();
  await configureAndStart(page, { tasks: ['devices'] });
  await panel(page).locator('#step').waitFor();
  const r = await report(page);
  assert.match(r.devices.text, /2 signed out \(Pixel 9 · Windows PC\)/);
  assert.deepEqual(removedEvents(events), ['device:Pixel 9', 'device:Windows PC']);
  assert.deepEqual(decoys(events), [], 'never this device');
  await context.close();
});

test('Search personalization: the page as it is now, with no switch while off, is already set and nothing is clicked', async () => {
  const context = await browser.newContext();
  const events = await mockGoogle(context, { inject: true, searchNew: true });
  await fakeUserscriptApi(context);
  const page = await openMenu(context);
  await configureAndStart(page, { level: 'max', tasks: ['ai'] });
  const r = await report(page);
  assert.equal(r.search_personalization.status, 'already', r.search_personalization.text);
  assert.match(r.search_personalization.text, /non-personalized recommendations/);
  assert.deepEqual(decoys(events), [], 'neither "Off" nor "Start getting personalized recommendations" is clicked');
  await context.close();
});

test('security review, location sharing at Max, and a report with a summary and recommendations', async () => {
  const context = await browser.newContext();
  const events = await mockGoogle(context, { inject: true });
  await fakeUserscriptApi(context);
  const page = await openMenu(context, 'https://myaccount.google.com/security');
  await configureAndStart(page, { level: 'max', tasks: ['security'], options: { saveLog: true } });
  const r = await report(page);
  assert.equal(r.security_signin.status, 'manual');
  assert.match(r.security_signin.text, /2-Step Verification: off · passkeys: none · recovery phone: none · recovery email: set/);
  assert.equal(r.security_checkup.status, 'manual');
  assert.match(r.security_checkup.text, /Google recommends actions: Your devices · Third-party access/);
  assert.equal(r.location_sharing.status, 'changed');
  assert.equal(sets(events).location_sharing, 'stopped Alex');
  const recs = await panel(page).locator('#recs li').allTextContents();
  assert.ok(recs.some((x) => /Turn on 2-Step Verification/.test(x)));
  assert.ok(recs.some((x) => /Create a passkey/.test(x)));
  assert.ok(recs.some((x) => /Security Checkup/.test(x)));
  const summary = (await panel(page).locator('#runsummary').textContent());
  assert.match(summary, /steps looked at: \d+ changed/);
  const log = (await saved(page, 'savelog')).text;
  assert.match(log, /\nSummary\n- \d+ steps looked at/);
  assert.match(log, /\nRecommendations\n- /);
  assert.doesNotMatch(log, /me@example\.com/);
  // Again: the live page's "You aren't sharing your real-time location with anyone".
  await panel(page).locator('button[name="menu"]').click();
  await configureAndStart(page, { level: 'max', tasks: [] });
  await panel(page).locator('#step').waitFor();
  assert.match((await report(page)).location_sharing.text, /Already set: you share your location with no one/);
  await context.close();
});
