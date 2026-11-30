// Toolbar icon: open the menu in the current Google Account settings tab, or open My Ad Center first.
const GOOGLE = /^https:\/\/(myadcenter|adssettings|myactivity|myaccount)\.google\.com\//;

chrome.action.onClicked.addListener(async (tab) => {
  if (!tab.url || !GOOGLE.test(tab.url)) {
    await chrome.storage.local.set({ gAdDisableOpen: Date.now() });
    await chrome.tabs.create({ url: 'https://myadcenter.google.com/home' });
    return;
  }
  try {
    await chrome.tabs.sendMessage(tab.id, { type: 'google-ad-disable-open' });
  } catch (e) {
    // The tab was open before the extension was installed: inject, then the script reads the flag.
    await chrome.storage.local.set({ gAdDisableOpen: Date.now() });
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['google-ad-disable.js'] });
  }
});
