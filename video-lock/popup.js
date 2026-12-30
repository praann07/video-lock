const MSG = '__videoLock';
const lock = document.getElementById('lock');
const lockCard = document.getElementById('lockCard');
const lockTitle = document.getElementById('lockTitle');
const status = document.getElementById('status');
const line = document.getElementById('line');
let tabId;

function show(state) {
  lockCard.classList.toggle('is-on', Boolean(state && state.on));
  lockCard.classList.toggle('is-unavailable', !state);
  lock.disabled = !state;
  if (!state) {
    lock.checked = false;
    lockTitle.textContent = 'Not available here';
    status.textContent = 'Open a video page. If it was open before you installed Video Lock, reload it.';
    return;
  }
  lock.checked = state.on;
  lockTitle.textContent = state.on ? 'On for this tab' : 'Off on this tab';
  status.textContent = state.on ? 'Shades and pop-ups are removed.' : 'Turn on to clear the video.';
}

const ask = message =>
  chrome.tabs.sendMessage(tabId, message, { frameId: 0 }).catch(() => undefined);

chrome.tabs.query({ active: true, currentWindow: true }).then(async ([tab]) => {
  tabId = tab && tab.id;
  show(tabId === undefined ? undefined : await ask({ [MSG]: 'get' }));
});

lock.addEventListener('change', async () => {
  lock.disabled = true;
  const state = await ask({ [MSG]: 'flip' });
  if (state) chrome.tabs.sendMessage(tabId, { [MSG]: 'state', on: state.on }).catch(() => {});
  show(state);
});

chrome.storage.sync.get({ showLine: true }).then(s => { line.checked = s.showLine !== false; });
line.addEventListener('change', () => chrome.storage.sync.set({ showLine: line.checked }));
