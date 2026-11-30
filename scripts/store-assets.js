// Draws the extension icons and the Chrome Web Store images from the script itself, run against
// the mock Google settings pages of the tests. Run it again after the panel changes.
//
//   npm run store-assets
//
//   icons/icon-{16,32,48,128}.png          the extension's icons (in the zip, named in manifest.json)
//   store/icon-128.png                     store icon
//   store/screenshot-{1..5}-*.png          screenshots, 1280x800
//   store/promo-small-440x280.png          small promo tile
//   store/promo-marquee-1400x560.png       marquee promo tile
//
// The pages behind the panel are hidden: the images show the panel only, never anything made to
// look like Google's pages.
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');
const { pages } = require('../test/mock/pages');

const ROOT = path.join(__dirname, '..');
const SCRIPT = fs.readFileSync(path.join(ROOT, 'google-ad-disable.js'), 'utf8');
const LIB = fs.readFileSync(path.join(ROOT, 'test', 'mock', 'lib.js'), 'utf8');
const ICONS = path.join(ROOT, 'icons');
const STORE = path.join(ROOT, 'store');
const DARK = '#0f4c47';
const HOST = { 'myadcenter.google.com': 'mac', 'adssettings.google.com': 'ads', 'myactivity.google.com': 'mya', 'myaccount.google.com': 'acc',
  'mail.google.com': 'mail', 'photos.google.com': 'photos', 'www.youtube.com': 'yt', 'www.google.com': 'www' };

// The icon: a shield with a struck-through "AD". Small sizes leave the letters out.
function iconSvg(size) {
  const letters = size >= 48;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 128 128">
  <path d="M64 12 L106 27 V61 C106 88 88 107 64 117 C40 107 22 88 22 61 V27 Z" fill="none" stroke="#fff" stroke-width="6" stroke-linejoin="round" opacity=".85"/>
  <path d="M64 12 L106 27 V61 C106 88 88 107 64 117 C40 107 22 88 22 61 V27 Z" fill="${DARK}"/>
  ${letters ? `<text x="64" y="77" text-anchor="middle" font-family="Arial, 'Liberation Sans', 'DejaVu Sans', sans-serif" font-weight="700" font-size="36" fill="#fff">AD</text>` : ''}
  <line x1="${letters ? 38 : 40}" y1="${letters ? 92 : 90}" x2="${letters ? 90 : 88}" y2="${letters ? 40 : 42}" stroke="${DARK}" stroke-width="${letters ? 16 : 22}" stroke-linecap="round"/>
  <line x1="${letters ? 38 : 40}" y1="${letters ? 92 : 90}" x2="${letters ? 90 : 88}" y2="${letters ? 40 : 42}" stroke="#f2b134" stroke-width="${letters ? 9 : 14}" stroke-linecap="round"/>
</svg>`;
}

async function mockContext(browser, options) {
  const context = await browser.newContext(options);
  const values = new Map();
  await context.exposeFunction('__record', () => {});
  await context.exposeFunction('GM_getValue', (k, d) => (values.has(k) ? values.get(k) : d));
  await context.exposeFunction('GM_setValue', (k, v) => { values.set(k, v); });
  await context.exposeFunction('GM_deleteValue', (k) => { values.delete(k); });
  await context.addInitScript(() => { window.GM_registerMenuCommand = (name, fn) => { window.__openMenu = fn; }; });
  await context.route('**/*', (route) => route.abort());
  await context.route(/^https:\/\/(myadcenter|adssettings|myactivity|myaccount|mail|photos|www)\.google\.com\/|^https:\/\/www\.youtube\.com\//, (route) => {
    const url = new URL(route.request().url());
    const host = HOST[url.hostname];
    const p = url.pathname.replace(/\/+$/, '') || '/';
    const js = (body) => route.fulfill({ contentType: 'text/javascript; charset=utf-8', body });
    if (p === '/__mock.js') return js(LIB);
    if (p === '/__gad.js') return js(SCRIPT);
    const page = pages[`${host} ${p}`];
    return route.fulfill({
      contentType: 'text/html; charset=utf-8',
      // The mock page stays in the document for the script to work on, but is not shown.
      body: `<!doctype html><html lang="en"><head><meta charset="utf-8"><style>
        body { background: #e9edf1; } #main, [role=dialog], [role=menu] { opacity: 0 !important; }</style></head><body><div id="main"></div>
        <script>window.__flags = {}</script><script src="/__mock.js"></script><script>(${page ? page.toString() : '() => {}'})()</script>
        <script src="/__gad.js"></script></body></html>`,
    });
  });
  return context;
}

async function start(p, tasks, { level = 'default', options = {} } = {}) {
  await p.locator('button[name="start"]').waitFor();
  for (const box of await p.locator('input[name="task"]').all()) await box.setChecked(tasks.includes(await box.getAttribute('value')));
  await p.locator(`input[name="level"][value="${level}"]`).check();
  for (const [name, on] of Object.entries(options)) await p.locator(`input[name="${name}"]`).setChecked(on);
  await p.locator('select[name="speed"]').evaluate((sel) => { sel.add(new Option('T', '250')); sel.value = '250'; });
  await p.locator('button[name="start"]').click();
}

// The panel as a PNG, at twice the size it is shown at: the store images scale it down.
async function panelShot(page, file, height) {
  const later = page.locator('#google-ad-disable-panel').locator('button', { hasText: 'Not now' });
  if (await later.count()) await later.first().click(); // the "Save your data to a file?" question
  await page.setViewportSize({ width: 420, height });
  const box = page.locator('#google-ad-disable-panel').locator('.panel');
  await box.evaluate((el) => { el.scrollTop = 0; });
  await box.screenshot({ path: file });
}

// A store image: a caption on the left, the panel on the right.
function frame(title, text, image) {
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    html, body { margin: 0; width: 1280px; height: 800px; overflow: hidden; }
    body { display: flex; align-items: center; gap: 56px; padding: 0 72px; box-sizing: border-box;
      background: linear-gradient(135deg, ${DARK} 0%, #17675f 100%); font-family: Arial, 'Liberation Sans', sans-serif; color: #fff; }
    .text { flex: 1; }
    .icon { width: 72px; height: 72px; margin-bottom: 28px; }
    h1 { font-size: 46px; line-height: 1.15; margin: 0 0 22px; }
    p { font-size: 23px; line-height: 1.45; margin: 0; color: #d7e3ee; }
    .shot { width: 470px; height: 720px; overflow: hidden; border-radius: 10px; box-shadow: 0 18px 50px rgba(0,0,0,.45); background: #fff; flex: none; }
    .shot img { width: 470px; display: block; }
  </style></head><body>
    <div class="text"><img class="icon" src="data:image/svg+xml;base64,${Buffer.from(iconSvg(128)).toString('base64')}">
      <h1>${title}</h1><p>${text}</p></div>
    <div class="shot"><img src="data:image/png;base64,${fs.readFileSync(image).toString('base64')}"></div>
  </body></html>`;
}

function promo(width, height, withText) {
  const icon = Math.round(height * (withText ? 0.5 : 0.6));
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    html, body { margin: 0; width: ${width}px; height: ${height}px; overflow: hidden; }
    body { display: flex; align-items: center; justify-content: center; gap: ${Math.round(height * 0.12)}px;
      background: linear-gradient(135deg, ${DARK} 0%, #17675f 100%); font-family: Arial, 'Liberation Sans', sans-serif; color: #fff; }
    img { width: ${icon}px; height: ${icon}px; }
    h1 { font-size: ${Math.round(height * 0.11)}px; margin: 0 0 ${Math.round(height * 0.03)}px; }
    p { font-size: ${Math.round(height * 0.055)}px; margin: 0; color: #d7e3ee; max-width: ${Math.round(width * 0.5)}px; line-height: 1.35; }
  </style></head><body><img src="data:image/svg+xml;base64,${Buffer.from(iconSvg(128)).toString('base64')}">
    ${withText ? `<div><h1>Ad Disable</h1><p>Personalized ads off, ad data limited and activity history tightened, from one menu.</p></div>` : ''}
  </body></html>`;
}

(async () => {
  fs.mkdirSync(ICONS, { recursive: true });
  fs.mkdirSync(STORE, { recursive: true });
  const tmp = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'store-'));
  const browser = await chromium.launch();

  // Icons, with a transparent background.
  const plain = await browser.newPage();
  for (const size of [16, 32, 48, 128]) {
    await plain.setViewportSize({ width: size, height: size });
    await plain.setContent(`<html><body style="margin:0;background:transparent">${iconSvg(size)}</body></html>`);
    await plain.screenshot({ path: path.join(ICONS, `icon-${size}.png`), omitBackground: true });
  }
  fs.copyFileSync(path.join(ICONS, 'icon-128.png'), path.join(STORE, 'icon-128.png'));

  // The panel, in a run against the mock pages.
  const context = await mockContext(browser, { deviceScaleFactor: 2, viewport: { width: 420, height: 620 }, colorScheme: 'light' });
  const page = await context.newPage();
  const p = page.locator('#google-ad-disable-panel');
  const open = async (url = 'https://myadcenter.google.com/home') => {
    await page.goto(url);
    await page.evaluate(() => window.__openMenu());
    await p.locator('#known', { hasText: 'remembered' }).waitFor();
  };
  // The panel's own scrolling area, scrolled so that `find(panel)` is near its top.
  const scrollTo = (find, offset) => p.locator('.panel').evaluate((el, [source, gap]) => {
    const area = [...el.querySelectorAll('*')].find((x) => /(auto|scroll)/.test(getComputedStyle(x).overflowY) && x.scrollHeight > x.clientHeight);
    const target = new Function('panel', `return (${source})(panel)`)(el); // eslint-disable-line no-new-func
    if (area && target) area.scrollTop += target.getBoundingClientRect().top - area.getBoundingClientRect().top - gap;
  }, [find.toString(), offset]);
  const later = async () => { const b = p.locator('button', { hasText: 'Not now' }); if (await b.count()) await b.first().click(); };

  // Topics and brands, while the run is going.
  await open();
  await start(p, ['topics'], { options: { saveLog: true, dry: false } });
  await p.locator('#advrows tbody tr').nth(3).waitFor();
  await p.locator('.panel').screenshot({ path: path.join(tmp, 'progress.png') });
  await p.locator('#summary').waitFor({ timeout: 180000 });
  await later();

  // Ads: what Google uses for ads, limited. Personalized ads stay on here, so every step shows.
  await p.locator('button[name="menu"]').click();
  await start(p, ['adlimits'], { options: { saveLog: true } });
  await p.locator('#summary').waitFor({ timeout: 180000 });
  await later();
  await p.locator('.panel').screenshot({ path: path.join(tmp, 'report.png') });

  // Activity, Max: auto-delete first, then off, and the list of what to do by hand.
  await p.locator('button[name="menu"]').click();
  await start(p, ['adsoff', 'ai'], { level: 'max', options: { saveLog: true } });
  await p.locator('#summary').waitFor({ timeout: 180000 });
  await later();
  await scrollTo((el) => el.querySelector('li[data-id="waa_autodelete"]'), 12);
  await p.locator('.panel').screenshot({ path: path.join(tmp, 'activity.png') });

  await p.locator('button[name="menu"]').click();
  await p.locator('[data-last="adsoff"]', { hasText: 'Last run' }).waitFor();
  await p.locator('input[name="level"][value="max"]').check();
  for (const box of await p.locator('input[name="task"]').all()) await box.setChecked(['adsoff', 'adlimits', 'ai', 'connections'].includes(await box.getAttribute('value')));
  await scrollTo((el) => el.querySelector('#lastrun'), 12);
  await p.locator('.panel').screenshot({ path: path.join(tmp, 'menu.png') });
  await scrollTo((el) => [...el.querySelectorAll('h3')].find((x) => /privacy level/i.test(x.textContent)), 12);
  await p.locator('.panel').screenshot({ path: path.join(tmp, 'levels.png') });
  await context.close();

  const shots = [
    ['1-menu', 'Choose what to tighten', 'Tick the tasks, pick a level for your activity history, and press Start. The script works through your Google Account’s own settings pages for you, in your own browser.', 'menu.png'],
    ['2-ads', 'Ads based on less of you', 'Personalized ads off, partner-site ads off, ad categories and sensitive categories limited, and your activity, YouTube History and phone number kept out of ads.', 'report.png'],
    ['3-topics', 'Topics and brands: fewer ads', 'While personalized ads stay on, every topic and brand My Ad Center lists for you set to “fewer ads”. Remembered, so later runs only handle new ones.', 'progress.png'],
    ['4-activity', 'Activity history: auto-delete or off', 'Web & App Activity, Search and YouTube History deleted after 3 months, or turned off. Only ever “Turn off”: the script never deletes anything.', 'activity.png'],
    ['5-levels', 'Default, Moderate or Max', 'A dry run shows what would change first. A setting is never loosened. No server: nothing leaves your browser.', 'levels.png'],
  ];
  const out = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  for (const [name, title, text, image] of shots) {
    await out.setContent(frame(title, text, path.join(tmp, image)));
    await out.screenshot({ path: path.join(STORE, `screenshot-${name}.png`) });
  }
  for (const [file, w, h, withText] of [['promo-small-440x280.png', 440, 280, true], ['promo-marquee-1400x560.png', 1400, 560, true]]) {
    await out.setViewportSize({ width: w, height: h });
    await out.setContent(promo(w, h, withText));
    await out.screenshot({ path: path.join(STORE, file) });
  }
  await browser.close();
  fs.rmSync(tmp, { recursive: true, force: true });
  console.log('icons/ and store/ written');
})().catch((e) => { console.error(e); process.exit(1); });
