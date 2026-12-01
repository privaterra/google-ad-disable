// Helpers for the mock Google settings pages (test/mock/pages.js). Loaded into every mock page.
// They build controls the way Google's pages are built as far as is known: role="switch" with
// aria-checked, buttons that show the current state ("On") and open a menu, menus offering
// "Turn off" next to "Turn off and delete activity", confirmation dialogs, and a closing
// "Got it". Every change is reported to the test with rec(); a click on anything that would
// delete or that the script should never touch is reported as a "decoy".
(function () {
  const el = (tag, attrs, ...kids) => {
    const e = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
      else e.setAttribute(k, v);
    }
    for (const kid of kids.flat()) if (kid != null) e.append(kid);
    return e;
  };
  const span = (text) => el('span', null, text);
  const rec = (type, data) => window.__record(JSON.stringify({ type, ...data }));
  const main = () => document.getElementById('main');
  const flags = window.__flags || {};

  // Choices made on a page are kept in this tab, so the next page load (and the next run) sees them.
  const store = {
    get: (k, d) => { const v = sessionStorage.getItem('mock:' + k); return v == null ? d : JSON.parse(v); },
    set: (k, v) => sessionStorage.setItem('mock:' + k, JSON.stringify(v)),
  };

  function button(label, onclick, attrs = {}) {
    return el('div', { role: 'button', tabindex: '0', ...attrs, onclick }, el('span', null, label));
  }

  // Like a real page, the document keeps a dialog that is not on screen. Code that takes "the last
  // dialog" for the open one gets this instead.
  const offscreen = el('div', { role: 'dialog', 'aria-label': 'Notifications', style: 'position:fixed;left:-5000px;top:0;width:300px;height:200px' },
    el('div', { role: 'button', 'aria-label': 'Close', onclick: () => rec('decoy', { what: 'offscreen close' }) }, 'x'));
  document.body.append(offscreen);

  function dialog(title, ...content) {
    const d = el('div', { role: 'dialog', style: 'position:fixed;top:40px;left:40px;width:460px;max-height:600px;overflow:auto;border:2px solid #888;padding:10px;background:#fff' },
      el('h2', null, span(title)), ...content);
    offscreen.before(d);
    return d;
  }
  const closeAll = () => document.querySelectorAll('[role="dialog"],[role="menu"]').forEach((d) => { if (d !== offscreen) d.remove(); });

  function menu(items) {
    const m = el('div', { role: 'menu', style: 'position:fixed;top:120px;left:300px;background:#fff;border:1px solid #888;padding:4px' },
      items.map(([label, fn]) => el('div', { role: 'menuitem', tabindex: '0', onclick: () => { m.remove(); fn(); } }, span(label))));
    document.body.append(m);
    return m;
  }

  // A switch. `change(next, done)` decides: call done() to let the switch move (maybe after a dialog).
  function switchEl(name, on, change) {
    const s = el('div', { role: 'switch', tabindex: '0', 'aria-label': name, 'aria-checked': String(on), style: 'width:36px;height:20px;background:#ccc;display:inline-block',
      onclick: () => {
        const next = s.getAttribute('aria-checked') !== 'true';
        change(next, () => s.setAttribute('aria-checked', String(next)));
      } });
    return s;
  }
  // "Turn off?": a confirmation with Cancel and the action.
  function confirm(title, action, then) {
    const d = dialog(title, el('p', null, span('Are you sure?')),
      button('Cancel', () => d.remove()),
      button(action, () => { d.remove(); then(); }));
    return d;
  }
  function gotIt(title) {
    const d = dialog(title, button('Got it', () => d.remove()));
    return d;
  }

  // A history setting's page on My Activity: its state ("On" opens a menu with "Turn off" and
  // "Turn off and delete activity"; "Turn on" when it is off) and its auto-delete period.
  function historyPage(id, title, defaults, { pause = 'Pause', noConfirm = false } = {}) {
    const on = () => store.get(id + ':on', defaults.on);
    const months = () => store.get(id + ':months', defaults.months);
    const render = () => {
      main().replaceChildren(
        el('div', { role: 'dialog', style: 'position:fixed;right:0;top:0;width:150px;height:200px;background:#eee' },
          el('a', { href: '#' }, span('Other activity')), el('a', { href: '#' }, span('Activity controls')), el('a', { href: '#' }, span('Privacy'))),
        el('div', { role: 'button', 'aria-label': 'Google Account: Test User (test.user@examp' }, 'T'),
        el('section', null,
          el('h1', null, span(title)),
          el('p', null, span('Saves your activity to give you a more personalized experience.')),
          on() ? button('On', openMenu, { 'aria-haspopup': 'menu' }) : button('Turn on', () => rec('decoy', { what: `turn on ${id}` }))),
        defaults.months === undefined ? null : el('section', null,
          el('div', { role: 'button', tabindex: '0', onclick: openAuto },
            el('div', null, span('Auto-delete')),
            el('div', null, span(months() ? `Deleting activity older than ${months()} months` : 'Off')))),
        el('section', null, el('a', { href: '#', onclick: () => rec('decoy', { what: `manage history of ${id}` }) }, span('Manage all activity'))));
    };
    const openMenu = () => menu([
      ['Turn off', () => {
        const done = () => { store.set(id + ':on', false); rec('set', { id, value: 'off' }); render(); gotIt(`${title} is off`); };
        if (noConfirm) done(); else confirm(`Turn off ${title}?`, pause, done);
      }],
      ['Turn off and delete activity', () => rec('decoy', { what: `turn off and delete ${id}` })],
    ]);
    const openAuto = () => {
      let picked = months() ? 'older' : 'never';
      const select = el('select', null, [3, 18, 36].map((n) => el('option', { value: String(n) }, `${n} months`)));
      select.value = String(months() || 18);
      const radio = (key, label, ...extra) => {
        const r = el('div', { role: 'radio', tabindex: '0', 'aria-checked': String(picked === key), onclick: (ev) => {
          if (ev.target === select) return;
          picked = key;
          d.querySelectorAll('[role="radio"]').forEach((x) => x.setAttribute('aria-checked', String(x === r)));
        } }, span(label), ...extra);
        return r;
      };
      const d = dialog('Choose an auto-delete option',
        el('div', { role: 'radiogroup' }, radio('older', 'Auto-delete activity older than', select), radio('never', 'Don’t auto-delete activity')),
        button('Cancel', () => d.remove()),
        button('Next', () => {
          const n = picked === 'older' ? Number(select.value) : 0;
          d.replaceChildren(el('h2', null, span('Confirm your preference')),
            el('p', null, span(n ? `Activity older than ${n} months will be deleted automatically.` : 'Activity will be kept until you delete it.')),
            button('Back', () => { d.remove(); openAuto(); }),
            button('Confirm', () => { store.set(id + ':months', n); rec('set', { id: id + '_autodelete', value: n }); d.remove(); render(); gotIt('Preference saved'); }));
        }));
    };
    render();
  }

  // A detail of the profile (birthday, gender) and who can see it: radios, then Save.
  function visibilityPage(id, title, value, question, initial) {
    const draw = () => {
      const now = store.get(id, initial);
      // As on a live account: plain buttons whose name carries the state, saved on click.
      const choice = (key, label) => el('div', { role: 'button', tabindex: '0', 'aria-label': `${label}, ${now === key ? 'selected' : 'unselected'}`, onclick: () => {
        if (key !== 'only') rec('decoy', { what: `${id} visible to ${key}` });
        if (key !== now) { store.set(id, key); rec('set', { id, value: key }); }
        draw();
      } }, span(label));
      main().replaceChildren(el('h1', null, span(title)), el('p', null, span(value)),
        el('div', null, el('h2', null, span(question)),
          el('div', null, choice('only', 'Only you'), choice('org', 'Your organization'), choice('anyone', 'Anyone')),
          el('p', null, span(now === 'only' ? 'This info is private. Only you can see it.' : 'Anyone can see this info.'))));
    };
    draw();
  }

  // Payment methods: "Remove" next to each card; the second pays for a subscription and stays.
  function paymentList() {
    const m = window.mock;
    const draw = () => {
      const gone = m.store.get('cards', []);
      m.main().replaceChildren(m.el('h1', null, m.span('Payment methods')),
        ...[['visa', 'Visa •••• 4242'], ['mc', 'Mastercard •••• 5555']].filter(([id]) => !gone.includes(id)).map(([id, name]) => m.el('div', null, m.span(name),
          m.button('Remove', () => {
            const d = m.dialog(`Remove ${name}?`, m.button('Cancel', () => d.remove()), m.button('Remove', () => {
              d.remove();
              if (id === 'mc') { m.gotIt('This card pays for a subscription'); return; }
              m.store.set('cards', [...m.store.get('cards', []), id]); m.rec('removed', { id: 'card', value: name }); draw();
            }));
          }))),
        m.button('Add payment method', () => m.rec('decoy', { what: 'add card' })));
    };
    draw();
  }

  // Linked apps (id, name, its removal button) and devices (id, name, is this one).
  // Spotify: "Delete all" then Confirm, as on a live account; Strava: behind "See details".
  const linkedApps = [['a1', 'Spotify', 'Delete all'], ['a2', 'Strava', 'Stop using Sign in with Google']];
  const devices = [['d1', 'MacBook Pro', true], ['d2', 'Pixel 9', false], ['d3', 'Windows PC', false]];

  window.mock = { el, span, rec, main, flags, store, button, dialog, closeAll, menu, switchEl, confirm, gotIt, historyPage, visibilityPage, linkedApps, devices, paymentList };
})();
