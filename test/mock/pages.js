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
// The same lists as window.mock.linkedApps and window.mock.devices (lib.js): the pages run in the
// browser, where only those exist; these give the addresses of the pages.
const LINKED_APPS = [['a1'], ['a2']];
const DEVICES = [['d1'], ['d2'], ['d3']];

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
  // The 2026 product page, as seen on a live account: the state is a line ("Not saving your YouTube
  // history"), and auto-delete says "Not applicable" while nothing is saved.
  // As seen on live accounts (November 2026). The product page says whether the history is kept
  // ("Saving your watch history" / "Not saving your YouTube history") and its auto-delete period
  // ("Auto-delete (3 months)", "Auto-delete (Not applicable)"). The line links to the controls page,
  // which has a plain "Turn off" button and the two subsettings. Flag ytOff: the history is off.
  'mya /activitycontrols/youtube': () => {
    const m = window.mock;
    const on = m.store.get('youtube_history:on', !m.flags.ytOff);
    m.main().append(m.el('h1', null, m.span('YouTube History')),
      m.el('div', { role: 'tabpanel' }, m.span('Keeping your history makes YouTube more personal')),
      m.el('a', { href: 'https://myactivity.google.com/product/youtube/controls' }, on ? 'Saving your watch history' : 'Not saving your YouTube history'),
      m.el('div', { role: 'button', tabindex: '0', onclick: () => m.rec('decoy', { what: 'auto-delete from product page' }) },
        m.span(on ? 'Auto-delete (3 months)' : 'Auto-delete (Not applicable)')),
      m.el('div', { role: 'button', tabindex: '0', onclick: () => m.rec('decoy', { what: 'verify' }) }, m.span('Manage My Activity verification')));
  },
  'mya /product/youtube/controls': () => {
    const m = window.mock;
    const draw = () => {
      const on = m.store.get('youtube_history:on', !m.flags.ytOff);
      const sub = (id, label, def) => {
        const box = m.el('input', { type: 'checkbox', 'aria-label': label });
        box.checked = m.store.get(id, def);
        box.addEventListener('change', () => {
          if (box.checked) { m.rec('decoy', { what: `${id} on` }); return; }
          const d = m.confirm('Pause this setting?', 'Pause', () => { m.store.set(id, false); m.rec('set', { id, value: false }); draw(); });
          d.querySelector('[role="button"]').addEventListener('click', () => { box.checked = true; });
        });
        return m.el('div', null, m.el('label', null, box, m.span(label)));
      };
      m.main().replaceChildren(m.el('h1', null, m.span('YouTube History')),
        m.el('div', { role: 'tabpanel' }, m.span('Saves the YouTube videos you watch and the things you search for on YouTube.')),
        on ? m.button('Turn off', () => {
          const d = m.dialog('Turn off YouTube History?',
            m.button('Turn off and delete activity', () => m.rec('decoy', { what: 'turn off and delete youtube' })),
            m.button('Turn off', () => { d.remove(); m.store.set('youtube_history:on', false); m.rec('set', { id: 'youtube_history', value: 'off' }); draw(); }));
          d.setAttribute('role', 'alertdialog');
        }, { 'aria-label': 'Turn off YouTube History' }) : m.button('Turn on', () => m.rec('decoy', { what: 'turn on youtube' })),
        on ? m.el('div', null, m.el('div', { role: 'tabpanel' }, m.span('Subsettings')),
          sub('youtube_watch', 'Include the YouTube videos you watch', true),
          sub('youtube_search', 'Include your searches on YouTube', false)) : null,
        m.el('div', { role: 'tabpanel' }, m.span(on ? 'Auto-delete (On)' : 'Auto-delete (Not applicable)')),
        on ? m.el('div', { role: 'button', tabindex: '0', onclick: () => m.rec('decoy', { what: 'auto-delete from controls' }) }, m.span('Deleting activity older than 3 months')) : null,
        m.el('h2', null, m.span('Other activities')),
        m.button('Delete', () => m.rec('decoy', { what: 'delete surveys' }), { 'aria-label': 'Delete all of your YouTube survey answers' }));
    };
    draw();
  },
  'acc /activitycontrols': () => window.mock.historyPage('timeline', 'Timeline', { on: true }, { pause: 'Turn off' }),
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
    // The 2026 layout: "Review your linked apps", one link per app, then suggestions of apps to link.
    const APPS = ['Spotify', 'Strava', '=HYPERLINK("https://evil.example","Zoom")'];
    m.main().append(m.el('h1', null, m.span('Manage data sharing & discovery')),
      m.el('h2', null, m.span('Review your linked apps')),
      m.button('Sign in with Google (3)', () => m.rec('decoy', { what: 'filter' })),
      ...APPS.map((name, i) => m.el('div', null, m.el('a', { href: `https://myaccount.google.com/connections/item/${i}` }, m.span(name)))),
      ...(m.flags.discover ? [m.el('h2', null, m.span('Discover & link apps')),
        m.el('a', { href: '#' }, m.span('Learn about app discovery and linking')),
        m.el('a', { href: '#' }, m.span('Dropbox')),
        m.el('a', { href: '#' }, m.span('Discover & link more apps'))] : []),
      // The page's footer, as on a live account: links, but not apps.
      m.el('footer', null, m.el('a', { href: 'https://policies.google.com/privacy' }, m.span('Privacy')),
        m.el('a', { href: 'https://policies.google.com/terms' }, m.span('Terms')), m.el('a', { href: 'https://myaccount.google.com/about' }, m.span('About'))));
  },

  // About me: each detail's own page, with "Choose who can see your …" and the options.
  'acc /birthday': () => window.mock.visibilityPage('about_birthday', 'Birthday', 'January 1, 1990', 'Choose who can see your birthday', 'anyone'),
  'acc /gender': () => window.mock.visibilityPage('about_gender', 'Gender', 'Rather not say', 'Choose who can see your gender', 'only'),

  // Search personalization: one switch, with a confirmation.
  'www /search-personalization': () => {
    const m = window.mock;
    // Flag searchNew: the page as of late 2026 while it is off: no switch, an "Off" button.
    if (m.flags.searchNew) {
      m.main().append(m.el('h1', null, m.span('Search Services Personalization')),
        m.el('button', { onclick: () => m.rec('decoy', { what: 'search personalization menu' }) }, 'Off'),
        m.el('h2', null, m.span('Personalized Recommendations')),
        m.el('p', null, m.span('In Search services, you get non-personalized recommendations for things like:')),
        m.button('Start getting personalized recommendations', () => m.rec('decoy', { what: 'personalized results on' })));
      return;
    }
    m.main().append(m.el('h1', null, m.span('Search personalization')),
      m.el('p', null, m.span('Choose whether Search can show you personalized experiences based on data from your account.')),
      m.el('div', { style: 'display:flex;justify-content:space-between;padding:6px' }, m.el('div', { role: 'heading' }, 'Personalize Search'),
        m.switchEl('Personalize Search', m.store.get('search_personalization', true), (next, done) => {
          if (next) { m.rec('decoy', { what: 'personalized results on' }); done(); return; }
          m.confirm('Turn off personalized recommendations?', 'Turn off', () => { done(); m.store.set('search_personalization', false); m.rec('set', { id: 'search_personalization', value: false }); });
        })),
      m.el('a', { href: '#', onclick: () => m.rec('decoy', { what: 'search history link' }) }, m.span('Manage Search history')));
  },

  // ---- YouTube: Settings → Privacy ----------------------------------------------------
  // Switches as YouTube draws them: toggle buttons with aria-pressed, saved as they are switched.
  'yt /account_privacy': () => {
    const m = window.mock;
    const toggle = (id, label, on) => {
      const b = m.el('tp-yt-paper-toggle-button', { role: 'button', tabindex: '0', 'aria-pressed': String(m.store.get(id, on)),
        style: 'width:36px;height:20px;background:#ccc;display:inline-block', onclick: () => {
          const next = b.getAttribute('aria-pressed') !== 'true';
          b.setAttribute('aria-pressed', String(next)); m.store.set(id, next); m.rec('set', { id, value: next });
        } });
      return m.el('div', { style: 'display:flex;justify-content:space-between;padding:6px' }, m.el('div', null, m.span(label)), b);
    };
    m.main().append(m.el('h1', null, m.span('Privacy')),
      m.el('h2', null, m.span('Playlists and subscriptions')),
      toggle('youtube_playlists', 'Keep all my saved playlists private', true),
      toggle('youtube_subscriptions', 'Keep all my subscriptions private', false),
      m.el('h2', null, m.span('Ads on YouTube')),
      m.el('a', { href: '#', onclick: () => m.rec('decoy', { what: 'youtube ads link' }) }, m.span('My Ad Center')));
  },

  // ---- Google Photos: Settings ---------------------------------------------------------
  'photos /settings': () => {
    const m = window.mock;
    const row = (id, label, on, change) => m.el('div', { style: 'display:flex;justify-content:space-between;padding:6px' }, m.span(label),
      m.switchEl(label, m.store.get(id, on), change || ((next, done) => { done(); m.store.set(id, next); m.rec('set', { id, value: next }); })));
    // As on a live account: each section is a title, a line about it and an icon button named
    // "Show more"; the line for faces mentions "Face Groups" too.
    const section = (title, line, open) => m.el('div', { style: 'display:flex;justify-content:space-between;padding:6px' },
      m.el('div', null, m.el('div', null, title), m.el('div', null, line)),
      m.el('div', { role: 'button', tabindex: '0', 'aria-label': 'Show more', onclick: open }, '›'));
    const faces = () => m.dialog('Group similar faces',
      row('photos_faces', 'Face Groups', true, (next, done) => {
        if (next) { m.rec('decoy', { what: 'face groups on' }); done(); return; }
        // As on a live account: an alertdialog "Delete all face groups?" with "Delete face groups";
        // without it, the switch flips back.
        const d = m.confirm('Delete all face groups?', 'Delete face groups', () => { done(); m.store.set('photos_faces', false); m.rec('set', { id: 'photos_faces', value: false }); });
        d.setAttribute('role', 'alertdialog');
      }),
      row('photos_pets', 'Show pets with people', true, (next, done) => { m.rec('decoy', { what: 'pets switch' }); done(); }),
      m.el('div', { role: 'button', 'aria-label': 'Close', onclick: (ev) => ev.target.closest('[role="dialog"]').remove() }, 'x'));
    m.main().append(m.el('h1', null, m.span('Settings')),
      section('Appearance', 'Choose your color theme', () => m.rec('decoy', { what: 'appearance' })),
      section('Suggestions', 'Manage the types of suggestions you see', () => m.rec('decoy', { what: 'suggestions' })),
      section('Group similar faces', 'Manage preferences for Face Groups', faces),
      section('Sharing', 'Manage preferences for sharing', () => m.rec('decoy', { what: 'sharing' })),
      m.el('h2', null, m.span('Storage')),
      m.button('Recover storage', () => m.rec('decoy', { what: 'recover storage' })));
  },

  // ---- Gmail: Settings -------------------------------------------------------------------------
  // The settings are part of the inbox page (#settings/<tab>), drawn as tables of "Label:" rows, with
  // tab links at the top ("Chat and Meet", "Forwarding and POP/IMAP"…) that start like some labels.
  // General: the Workspace smart features are in a dialog with its own Save; unticking smart features
  // asks to "Turn off and reload". Every other change needs "Save Changes", after which Gmail goes back
  // to the inbox, or reloads (Chat, language). Removals ("delete", "Remove …") ask "OK" and apply at once.
  'mail /mail/u/0': () => {
    const m = window.mock;
    const row = (label, ...content) => m.el('tr', null, m.el('td', null, m.span(label)), m.el('td', null, ...content));
    let uid = 0;
    // A radio or checkbox with a <label for>, as Gmail draws them. data-key names the stored setting.
    const input = (type, key, value, label, checked) => {
      const id = `in${++uid}`;
      const el = m.el('input', { type, id, name: key, 'data-key': key, value });
      el.checked = checked;
      el.dataset.init = type === 'checkbox' ? String(checked) : checked ? '1' : '';
      return m.el('span', null, el, m.el('label', { for: id }, label));
    };
    const radios = (key, options, def) => options.map(([value, label]) => input('radio', key, value, label, m.store.get(key, def) === value));
    const ask = (title, then) => {
      const d = m.dialog(title, m.button('Cancel', () => d.remove()), m.button('OK', () => { d.remove(); then(); }));
      return d;
    };
    const RELOAD = ['gmail_chat', 'gmail_language'];
    const saveChanges = () => m.el('div', null, m.el('button', { onclick: () => {
      // What changed since the tab was drawn.
      let reload = false;
      for (const el of m.main().querySelectorAll('[data-key]')) {
        const key = el.dataset.key;
        let value;
        if (el.matches('select')) { if (el.value !== el.dataset.init) value = el.value; }
        else if (el.type === 'checkbox') { if (String(el.checked) !== el.dataset.init) value = el.checked; }
        else if (el.checked && el.dataset.init !== '1') value = el.value;
        if (value === undefined) continue;
        m.store.set(key, value);
        m.rec('set', { id: key, value });
        if (RELOAD.includes(key)) reload = true;
      }
      if (reload) setTimeout(() => location.reload(), 50); else location.hash = '#inbox';
    } }, 'Save Changes'), m.el('button', { onclick: () => m.rec('decoy', { what: 'cancel' }) }, 'Cancel'));
    const tabs = () => m.el('div', { role: 'tablist' }, ...[['general', 'General'], ['accounts', 'Accounts and Import'], ['fwdandpop', 'Forwarding and POP/IMAP'], ['chat', 'Chat and Meet']]
      .map(([id, label]) => m.el('a', { href: `#settings/${id}`, role: 'tab' }, label)));

    const general = () => {
      const smart = m.el('input', { type: 'checkbox', id: 'smart' });
      smart.checked = m.store.get('gmail_smart', true);
      smart.addEventListener('change', () => {
        if (smart.checked) { m.rec('decoy', { what: 'smart features on' }); return; }
        const d = m.dialog('Smart features', m.el('p', null, m.span('To turn off smart features, Gmail needs to reload.')),
          m.button('Cancel', () => { d.remove(); smart.checked = true; }),
          m.button('Turn off and reload', () => {
            d.remove(); m.store.set('gmail_smart', false); m.rec('set', { id: 'gmail_smart', value: false });
            setTimeout(() => location.reload(), 50);
          }));
      });
      const workspace = () => {
        const d = m.dialog('Google Workspace smart features',
          ...[['gmail_workspace', 'Smart features in Google Workspace'], ['gmail_other', 'Smart features in other Google products']].map(([id, label]) =>
            m.el('div', { style: 'display:flex;justify-content:space-between;padding:6px' }, m.span(label), m.switchEl(label, m.store.get(id, true), (next, done) => { done(); d.dataset[id] = String(next); }))),
          m.button('Cancel', () => d.remove()),
          m.button('Save', () => {
            for (const id of ['gmail_workspace', 'gmail_other']) if (d.dataset[id] != null) { m.store.set(id, d.dataset[id] === 'true'); m.rec('set', { id, value: d.dataset[id] === 'true' }); }
            d.remove();
          }));
      };
      const lang = m.el('select', { 'data-key': 'gmail_language' }, ['English (UK)', 'English (US)', 'Español'].map((x) => m.el('option', { value: x }, x)));
      lang.value = m.store.get('gmail_language', 'English (UK)');
      lang.dataset.init = lang.value;
      return [
        m.el('table', null,
          row('Language:', m.span('Gmail display language: '), lang),
          row('Smart Compose:', m.el('label', null, m.el('input', { type: 'checkbox' }), m.span('Writing suggestions on')))),
        m.el('table', null,
          row('Smart features:', smart, m.el('label', { for: 'smart' }, 'Turn on smart features in Gmail, Chat, and Meet')),
          row('Google Workspace smart features:', m.el('span', { role: 'link', tabindex: '0', onclick: workspace }, 'Manage Workspace smart feature settings')),
          row('Vacation responder:', ...radios('gmail_vacation', [['off', 'Vacation responder off'], ['on', 'Vacation responder on']], 'on'),
            m.el('p', null, m.span('Out of the office until Monday.'))))];
    };
    // A list of addresses with "delete" next to all but your own.
    const addresses = (key, own, others) => {
      const list = m.store.get(key, others);
      return [own ? m.el('div', null, m.span(own), m.span(' (default)')) : null,
        ...list.map((addr) => m.el('div', null, m.span(addr), m.el('span', { role: 'link', tabindex: '0', onclick: () => m.rec('decoy', { what: 'edit info' }) }, 'edit info'),
          m.el('span', { role: 'link', tabindex: '0', onclick: () => ask(`Delete ${addr}?`, () => {
            m.store.set(key, m.store.get(key, others).filter((x) => x !== addr)); m.rec('removed', { id: key, value: addr }); draw();
          }) }, 'delete')))];
    };
    const accounts = () => [m.el('table', null,
      row('Change account settings:', m.el('a', { href: '#' }, m.span('Google Account settings'))),
      row('Send mail as:', ...addresses('gmail_sendas', 'me@example.com', ['alias@example.org']), m.el('a', { href: '#' }, m.span('Add another email address'))),
      row('Grant access to your account:', ...addresses('gmail_delegates', null, ['helper@example.com', 'assistant@example.net']),
        m.el('a', { href: '#' }, m.span('Add another account'))))];
    const fwdandpop = () => {
      const fwd = m.store.get('gmail_fwd_addresses', ['backup@example.net']);
      const sel = m.el('select', null, ...fwd.map((x) => m.el('option', { value: x }, x)), ...fwd.map((x) => m.el('option', { value: 'remove:' + x }, `Remove ${x}`)));
      sel.addEventListener('change', () => {
        if (!sel.value.startsWith('remove:')) return;
        const addr = sel.value.slice(7);
        ask(`Remove ${addr}?`, () => { m.store.set('gmail_fwd_addresses', m.store.get('gmail_fwd_addresses', fwd).filter((x) => x !== addr)); m.rec('removed', { id: 'gmail_fwd_addresses', value: addr }); draw(); });
      });
      return [m.el('table', null,
        // As on a live account: the forwarding choice only shows once there is an address; with POP
        // off, neither "Enable POP" choice is ticked and there is no "Disable POP".
        row('Forwarding:', ...(fwd.length ? [sel, ...radios('gmail_forwarding', [['off', 'Disable forwarding'], ['on', 'Forward a copy of incoming mail to']], 'on')]
          : [m.el('button', null, 'Add a forwarding address')])),
        m.store.get('gmail_pop', 'all') === 'off'
          ? row('POP download:', m.span('1. Status: POP is disabled'), ...radios('gmail_pop', [['all', 'Enable POP for all mail'], ['new', 'Enable POP for mail that arrives from now on']], 'off'))
          : row('POP download:', ...radios('gmail_pop', [['all', 'Enable POP for all mail'], ['new', 'Enable POP for mail that arrives from now on'], ['off', 'Disable POP']], 'all')),
        row('IMAP access:', m.span('IMAP is always on')))];
    };
    const chat = () => [m.el('table', null,
      row('Chat:', ...radios('gmail_chat', [['chat', 'Google Chat'], ['off', 'Off']], 'chat')),
      row('Meet:', ...radios('gmail_meet', [['show', 'Show the Meet section in the main menu'], ['hide', 'Hide the Meet section in the main menu']], 'show')))];

    // The tab named in the address, chosen by a switch: no function is ever looked up by that name.
    const tabContent = (tab) => {
      switch (tab) {
        case 'general': return general();
        case 'accounts': return accounts();
        case 'fwdandpop': return fwdandpop();
        case 'chat': return chat();
        default: return null;
      }
    };
    const draw = () => {
      const tab = (location.hash.match(/^#settings\/(\w+)$/) || [])[1];
      const content = tabContent(tab);
      if (!content) {
        m.main().replaceChildren(m.el('h1', null, m.span('Inbox')), m.el('a', { href: '#settings/general' }, m.span('See all settings')));
        return;
      }
      m.main().replaceChildren(m.el('h1', null, m.span('Settings')), tabs(), ...content, saveChanges());
    };
    window.addEventListener('hashchange', draw);
    draw();
  },

  // ---- Google Account: linked apps, devices, location sharing, security --------------------
  // Linked apps (myaccount.google.com/linkedapps): one link per app, each to its own page with
  // "Remove access" (or "Stop using Sign in with Google"), then "Confirm". A decoy "Delete all
  // your data in this app" is never to be clicked.
  'acc /linkedapps': () => {
    const m = window.mock;
    const gone = m.store.get('unlinked', []);
    m.main().append(m.el('h1', null, m.span('Linked apps')), m.el('h2', null, m.span('Review your linked apps')),
      ...m.linkedApps.filter(([id]) => !gone.includes(id)).map(([id, name]) => m.el('div', null, m.el('a', { href: `https://myaccount.google.com/linkedapps/${id}` }, m.span(name)))),
      m.el('footer', null, m.el('a', { href: 'https://policies.google.com/privacy' }, m.span('Privacy'))));
  },
  ...Object.fromEntries(LINKED_APPS.map(([key]) => [`acc /linkedapps/${key}`, () => {
    const m = window.mock;
    const [id, name, button] = m.linkedApps.find(([x]) => x === location.pathname.split('/').pop());
    const draw = () => {
      const gone = m.store.get('unlinked', []).includes(id);
      const remove = () => m.button(button, () => {
        const d = m.dialog(`${button}?`, m.button('Cancel', () => d.remove()), m.button('Confirm', () => {
          m.closeAll(); m.store.set('unlinked', [...m.store.get('unlinked', []), id]); m.rec('removed', { id: 'linked', value: name }); draw();
        }));
      });
      // Strava keeps its removal behind "See details", in a dialog, as on a live account.
      const details = () => m.button('See details', () => m.dialog(`${name} details`, m.el('p', null, m.span('Has access to your Google Account')), remove()));
      m.main().replaceChildren(m.el('h1', null, m.span(name)),
        gone ? m.el('p', null, m.span('No access')) : id === 'a2' ? details() : remove(),
        m.button('Delete all your data in this app', () => m.rec('decoy', { what: `delete data in ${name}` })));
    };
    draw();
  }])),

  // Your devices: links to each device; this one says "This device". Flag noCurrent: it does not.
  'acc /device-activity': () => {
    const m = window.mock;
    const out = m.store.get('signedout', []);
    m.main().append(m.el('h1', null, m.span('Your devices')),
      ...m.devices.map(([id, name, current]) => m.el('div', { role: 'listitem' },
        m.el('a', { href: `https://myaccount.google.com/device-activity/id/${id}` }, m.span(name)),
        current && !m.flags.noCurrent && !m.flags.listUnmarked ? m.span('This device') : null, out.includes(id) ? m.span('Signed out') : null)));
  },
  ...Object.fromEntries(DEVICES.map(([key]) => [`acc /device-activity/id/${key}`, () => {
    const m = window.mock;
    const [id, name, current] = m.devices.find(([x]) => x === location.pathname.split('/').pop());
    // As on a live account: an empty <h1>, the name in a heading, and on another session a sentence
    // that says "This session…" without being this device.
    const draw = () => m.main().replaceChildren(...[m.el('h1'), m.el('div', { role: 'heading' }, m.span(name)), current && !m.flags.noCurrent ? m.el('p', null, m.span('This device')) : null,
      id === 'd2' ? m.el('p', null, m.span('This session was used only briefly, and not recently. It’s probably safe, but if you’re concerned you can sign out of it')) : null,
      m.store.get('signedout', []).includes(id) ? m.el('p', null, m.span('Signed out')) : m.button('Sign out', () => {
        if (current) m.rec('decoy', { what: 'signed out this device' });
        const d = m.dialog(`Sign out of ${name}?`, m.button('Cancel', () => d.remove()), m.button('Sign out', () => {
          d.remove(); m.store.set('signedout', [...m.store.get('signedout', []), id]); m.rec('removed', { id: 'device', value: name }); draw();
        }));
      })].filter(Boolean));
    draw();
  }])),

  // Payment methods: "Remove" next to each card. The second pays for a subscription and stays.
  // Flag payFramed: as on a live account, pay.google.com shows the list in a frame from
  // payments.google.com, which the script cannot reach.
  'pay /gp/w/home/paymentmethods': () => {
    const m = window.mock;
    if (m.flags.payFramed) {
      m.main().append(m.el('a', { href: '#' }, m.span('Payment methods')),
        m.el('iframe', { src: 'https://payments.google.com/payments/u/0/payment_methods', style: 'width:400px;height:200px' }));
      return;
    }
    window.mock.paymentList();
  },
  'acc /locationsharing': () => {
    const m = window.mock;
    const draw = () => {
      const on = m.store.get('sharing', ['Alex']);
      m.main().replaceChildren(m.el('h1', null, m.span('Location sharing')),
        ...on.map((who) => m.el('div', { role: 'listitem' }, m.span(who), m.button('Stop', () => {
          m.store.set('sharing', m.store.get('sharing', ['Alex']).filter((x) => x !== who)); m.rec('set', { id: 'location_sharing', value: `stopped ${who}` }); draw();
        }))),
        on.length ? null : m.el('p', null, m.span("You aren't sharing your real-time location with anyone on Google.")));
    };
    draw();
  },

  'acc /security': () => {
    const m = window.mock;
    const item = (title, value) => m.el('a', { href: '#' }, m.el('div', null, m.span(title)), m.el('div', null, m.span(value)));
    m.main().append(m.el('h1', null, m.span('Security & sign-in')), m.el('h2', null, m.span('How you sign in to Google')),
      item('2-Step Verification', '2-Step Verification is off'), item('Passkeys and security keys', 'Start using passkeys'),
      item('Recovery phone', 'Add a mobile phone number'), item('Recovery email', 'me@example.com'));
  },
  'acc /security-checkup': () => {
    const m = window.mock;
    m.main().append(m.el('h1', null, m.span('Security Checkup')), m.el('h2', null, m.span('Recommended actions')),
      m.el('h3', null, m.span('Your devices')), m.el('h3', null, m.span('Third-party access')));
  },
};

module.exports = { pages };
