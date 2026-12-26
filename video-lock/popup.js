const MSG = '__videoLock';
const lock = document.getElementById('lock');
const status = document.getElementById('status');
const line = document.getElementById('line');
let tabId;

function show(state) {
  if (!state) {
    status.textContent = 'Not available on this page. If it is a video page, reload it.';
    lock.disabled = true;
    return;
  }
  status.textContent = state.on ? 'On: shades and pop-ups are removed.' : 'Off.';
  lock.textContent = state.on ? 'Turn off' : 'Turn on';
  lock.disabled = false;
}

const ask = message =>
  chrome.tabs.sendMessage(tabId, message, { frameId: 0 }).catch(() => undefined);

chrome.tabs.query({ active: true, currentWindow: true }).then(async ([tab]) => {
  tabId = tab && tab.id;
  show(tabId === undefined ? undefined : await ask({ [MSG]: 'get' }));
});

lock.addEventListener('click', async () => {
  lock.disabled = true;
  const state = await ask({ [MSG]: 'flip' });
  if (state) chrome.tabs.sendMessage(tabId, { [MSG]: 'state', on: state.on }).catch(() => {});
  show(state);
});

chrome.storage.sync.get({ showLine: true }).then(s => { line.checked = s.showLine !== false; });
line.addEventListener('change', () => chrome.storage.sync.set({ showLine: line.checked }));
