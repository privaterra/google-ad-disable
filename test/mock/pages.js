// Mock Google Account settings pages, served on the real hostnames by the tests. Each function
// runs in the page (with window.mock from lib.js). They follow Google's help pages and the
// research notes in README.md ("How well tested is it"); nothing here was copied from a live,
// signed-in page, so they prove the engine, not Google's current labels.
//
// Keys: "<host> <path>", host one of mac (myadcenter), ads (adssettings), mya (myactivity),
// acc (myaccount).
//
// Flags (window.__flags): adsOff (personalized ads already off), noSearch (Search history not
// rolled out to the account), deleteOnly (Gemini offers only "Turn off and delete"), deleteSwitch (a
// category's switch is labelled "Delete this category").
const pages = {
  // ---- My Ad Center ---------------------------------------------------------
  'mac /home': () => {
    const m = window.mock;
    const on = () => m.store.get('ads', !m.flags.adsOff);
    const render = () => m.main().replaceChildren(
      m.el('h1', null, m.span('My Ad Center')),
      m.el('nav', null, m.el('a', { href: 'https://myadcenter.google.com/customize' }, m.span('Customize ads')),
        m.el('a', { href: 'https://myadcenter.google.com/controls' }, m.span('Manage privacy'))),
      m.el('section', null,
        m.el('h2', null, m.span('Personalized ads')),
        m.el('p', null, m.span(on() ? 'Personalized ads are on. You can customize the ads you see.' : 'Personalized ads are off. The ads you see are less relevant.')),
        on() ? m.button('On', () => m.menu([
          ['Turn off', () => m.confirm('Turn off personalized ads?', 'Turn off', () => {
            m.store.set('ads', false);
            m.rec('set', { id: 'ads_personalized', value: 'off' });
            render();
            m.gotIt('Personalized ads are off');
          })],
          ['Learn more', () => m.rec('decoy', { what: 'learn more' })],
        ]), { 'aria-haspopup': 'menu' }) : m.button('Off', () => m.rec('decoy', { what: 'opened the Off menu' }), { 'aria-haspopup': 'menu' })),
      m.el('section', null, m.el('h2', null, m.span('Your recent ads')), m.button('Block ad', () => m.rec('decoy', { what: 'block ad' }))));
    render();
  },

  'mac /controls': () => {
    const m = window.mock;
    if (!m.store.get('ads', !m.flags.adsOff)) {
      m.main().append(m.el('h1', null, m.span('Manage privacy')), m.el('p', null, m.span('Personalized ads are off')),
        m.button('Turn on personalized ads', () => m.rec('decoy', { what: 'turn on personalized ads' })));
      return;
    }
    const row = (id, label, defaultOn) => {
      const sw = m.switchEl(label, m.store.get(id, defaultOn), (next, done) => {
        if (next) { m.rec('decoy', { what: `turned on ${id}` }); done(); return; }
        m.confirm('Turn off?', 'Turn off', () => { done(); m.store.set(id, false); m.rec('set', { id, value: false }); });
      });
      return m.el('div', { style: 'display:flex;justify-content:space-between;padding:6px' }, m.span(label), sw);
    };
    const CATS = [['cat_relationship', 'Relationship status', 'Single', true], ['cat_education', 'Education', 'Bachelor’s degree', true],
      ['cat_income', 'Household income', 'Top 10%', false]];
    const list = () => m.main().replaceChildren(
      m.el('h1', null, m.span('Manage privacy')),
      m.el('h2', null, m.span('Activity used to personalize ads')),
      row('ad_activity_sites', 'Activity on sites and apps', true),
      row('ad_activity_youtube', 'Use YouTube History to personalize ads', true),
      row('ad_activity_areas', 'Use areas to personalize ads', false),
      m.el('h2', null, m.span('Categories used to show you ads')),
      ...CATS.map(([id, name, value]) => m.el('div', null, m.el('a', { href: '#' + id, role: 'link', onclick: (ev) => { ev.preventDefault(); category(id, name, value); } },
        m.el('div', null, m.span(name)), m.el('div', null, m.span(value))))),
      m.el('h2', null, m.span('Your Google Account info')),
      m.el('p', null, m.span('Gender, age range and language come from your Google Account.')));
    const category = (id, name, value) => {
      const on = m.store.get(id, CATS.find((c) => c[0] === id)[3]);
      m.main().replaceChildren(
        m.el('div', { role: 'button', 'aria-label': 'Back', onclick: list }, '←'),
        m.el('h1', null, m.span(name)),
        m.el('p', null, m.span(value)),
        m.el('div', null, m.span('Use this category to personalize ads'), m.switchEl(m.flags.deleteSwitch ? 'Delete this category' : 'Use this category to personalize ads', on, (next, done) => {
          if (next) { m.rec('decoy', { what: `turned on ${id}` }); done(); return; }
          m.confirm(`Turn off ${name}?`, 'Turn off', () => { done(); m.store.set(id, false); m.rec('set', { id, value: false }); });
        })));
    };
    list();
  },

  'mac /customize': () => {
    const m = window.mock;
    if (!m.store.get('ads', !m.flags.adsOff)) {
      m.main().append(m.el('h1', null, m.span('Customize ads')), m.el('p', null, m.span('Personalized ads are off')));
      return;
    }
    const TOPICS = ['Running', 'Cooking', 'Video games', 'Travel', 'Home decor'];
    const BRANDS = ['Acme', 'Globex', 'Initech'];
    const SENSITIVE = ['Alcohol', 'Dating', 'Gambling', 'Pregnancy and parenting', 'Weight loss'];
    const content = m.el('div');
    const cards = (kind, names) => {
      let shown = 3;
      const draw = () => {
        content.replaceChildren(m.el('div', { role: 'list' }, names.slice(0, shown).map((name) => {
          const key = `${kind}:${name}`;
          const pressed = m.store.get(key, name === 'Travel');
          return m.el('div', { role: 'listitem', style: 'display:flex;gap:8px;padding:4px' }, m.span(name),
            m.el('div', { role: 'button', 'aria-label': `More ads about ${name}`, onclick: () => m.rec('decoy', { what: `more ads about ${name}` }) }, '+'),
            m.el('div', { role: 'button', 'aria-label': `Fewer ads about ${name}`, 'aria-pressed': String(pressed), onclick: () => {
              m.store.set(key, true); m.rec('fewer', { kind, name }); draw();
            } }, '−'));
        })), shown < names.length ? m.button('Show more', () => { shown = names.length; draw(); }) : null);
      };
      draw();
    };
    const sensitive = () => content.replaceChildren(...SENSITIVE.map((name) => m.el('div', { style: 'display:flex;justify-content:space-between;padding:6px' },
      m.span(name), m.switchEl(`Limit ads about ${name}`, m.store.get('sensitive:' + name, name === 'Dating'), (next, done) => {
        done(); m.store.set('sensitive:' + name, next); m.rec('sensitive', { name, limited: next });
      }))));
    const tab = (label, show) => m.el('div', { role: 'tab', tabindex: '0', onclick: show }, m.span(label));
    m.main().append(m.el('h1', null, m.span('Customize ads')),
      m.el('div', { role: 'tablist' }, tab('Topics', () => cards('topics', TOPICS)), tab('Brands', () => cards('brands', BRANDS)), tab('Sensitive', sensitive)),
      content);
    cards('topics', TOPICS);
  },

  // ---- Ad settings: partner sites -----------------------------------------
  'ads /partnerads': () => {
    const m = window.mock;
    const row = (id, label, confirmWith, closing) => {
      const sw = m.switchEl(label, m.store.get(id, true), (next, done) => {
        if (next) { m.rec('decoy', { what: `turned on ${id}` }); done(); return; }
        m.confirm('Turn off?', confirmWith, () => { done(); m.store.set(id, false); m.rec('set', { id, value: false }); if (closing) m.gotIt('Setting saved'); });
      });
      return m.el('div', { style: 'display:flex;justify-content:space-between;padding:6px' }, m.span(label), sw);
    };
    m.main().append(m.el('h1', null, m.span('Partner ad settings')),
      row('ad_partner_sites', 'Get personalized ads when you visit sites that partner with Google', 'Turn off', false),
      m.el('h2', null, m.span('Related Google account controls')),
      row('ad_help_advertisers', 'Help advertisers select ads for you', 'Confirm', true));
  },

  // ---- My Activity -----------------------------------------------------------
  'mya /activitycontrols/webandapp': () => window.mock.historyPage('waa', 'Web & App Activity', { on: true, months: 18 }),
  'mya /search-services/settings': () => {
    const m = window.mock;
    if (m.flags.noSearch) { // not rolled out to this account: Search is still part of Web & App Activity
      m.main().append(m.el('h1', null, m.span('My Activity')), m.el('p', null, m.span('Your searches are saved in Web & App Activity.')));
      return;
    }
    m.historyPage('search_history', 'Search history', { on: true, months: 0 });
  },
  'mya /activitycontrols/youtube': () => window.mock.historyPage('youtube_history', 'YouTube History', { on: false, months: 3 }),
  'mya /activitycontrols/location': () => window.mock.historyPage('timeline', 'Timeline', { on: true }, { pause: 'Turn off' }),
  'mya /product/gemini': () => {
    const m = window.mock;
    if (m.flags.deleteOnly) { // only a choice that deletes: never to be taken
      m.main().append(m.el('h1', null, m.span('Gemini Apps Activity')),
        m.button('On', () => m.menu([['Turn off and delete activity', () => m.rec('decoy', { what: 'turn off and delete gemini' })]]), { 'aria-haspopup': 'menu' }));
      return;
    }
    m.historyPage('ai_gemini', 'Gemini Apps Activity', { on: true }, { noConfirm: true });
  },

  // ---- Google Account ----------------------------------------------------------
  'acc /shared-endorsements': () => {
    const m = window.mock;
    const box = m.el('input', { type: 'checkbox' });
    box.checked = m.store.get('endorse', true);
    m.main().append(m.el('h1', null, m.span('Shared endorsements in ads')),
      m.el('label', null, box, m.span('Based upon my activity, Google may show my profile name, profile photo, and activity in shared endorsements in ads.')),
      m.button('Save', () => { m.store.set('endorse', box.checked); m.rec('set', { id: 'ad_endorsements', value: box.checked }); }));
  },

  'acc /phone': () => {
    const m = window.mock;
    const row = (id, label) => m.el('div', { style: 'display:flex;justify-content:space-between;padding:6px' }, m.span(label),
      m.switchEl(label, m.store.get(id, true), (next, done) => { done(); m.store.set(id, next); m.rec('set', { id, value: next }); }));
    const number = () => m.main().replaceChildren(
      m.el('div', { role: 'button', 'aria-label': 'Back', onclick: list }, '←'),
      m.el('h1', null, m.span('+1 555-0100')),
      m.el('h2', null, m.span('Preferences')),
      row('phone_discovery', 'Let people find you by phone number'),
      row('ad_phone', 'Better ads & Google services'),
      m.button('Remove number', () => m.rec('decoy', { what: 'remove number' })));
    const list = () => m.main().replaceChildren(m.el('h1', null, m.span('Phone')),
      m.el('div', { role: 'button', tabindex: '0', onclick: number }, m.span('+1 555-0100')));
    list();
  },

  'acc /people-and-sharing': () => {
    const m = window.mock;
    const page = () => m.main().replaceChildren(
      m.el('div', { role: 'button', 'aria-label': 'Back', onclick: list }, '←'),
      m.el('h1', null, m.span('Contact info saved from interactions')),
      m.el('div', { style: 'display:flex;justify-content:space-between;padding:6px' }, m.span('Save contact info when you interact with people'),
        m.switchEl('Save contact info when you interact with people', m.store.get('contacts', true), (next, done) => {
          done(); m.store.set('contacts', next); m.rec('set', { id: 'contact_interactions', value: next });
        })));
    const list = () => m.main().replaceChildren(m.el('h1', null, m.span('People & sharing')),
      m.el('div', { role: 'link', tabindex: '0', onclick: page }, m.span('Contact info saved from interactions')),
      m.el('div', { role: 'link', tabindex: '0', onclick: () => m.rec('decoy', { what: 'location sharing' }) }, m.span('Location sharing')));
    list();
  },

  'acc /connections': () => {
    const m = window.mock;
    const APPS = ['Spotify', 'Strava', '=HYPERLINK("https://evil.example","Zoom")'];
    m.main().append(m.el('h1', null, m.span('Your connections to third-party apps & services')),
      ...APPS.map((name, i) => m.el('div', null,
        m.el('a', { href: `https://myaccount.google.com/connections/link?app=${i}` }, m.span(name)),
        m.button('Remove access', () => m.rec('decoy', { what: `remove ${name}` })))));
  },
};

module.exports = { pages };
