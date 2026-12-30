// Relays Alt+V between the frames of a tab. Only this extension's own scripts can
// reach it, so a page, an ad or another frame can't toggle the lock.
// The top frame holds the state, so nothing is stored here and every page load starts off.
const MSG = '__videoLock';

const tell = (tabId, message, options = {}) =>
  chrome.tabs.sendMessage(tabId, message, options).catch(() => undefined);

chrome.runtime.onMessage.addListener((message, sender, reply) => {
  const kind = message && message[MSG];
  const tabId = sender.tab && sender.tab.id;
  if (!kind || tabId === undefined || sender.id !== chrome.runtime.id) return;
  (async () => {
    if (kind === 'toggle') {
      // The frame where Alt+V was pressed asks; the top frame flips; every frame follows.
      const state = await tell(tabId, { [MSG]: 'flip' }, { frameId: 0 });
      if (state) tell(tabId, { [MSG]: 'state', on: state.on });
      reply(state);
    } else if (kind === 'hello') {
      reply(await tell(tabId, { [MSG]: 'get' }, { frameId: 0 }));
    } else {
      reply();
    }
  })();
  return true; // reply comes later
});
