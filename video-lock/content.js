(() => {
  const MSG = '__videoLock';
  const TOP = window === window.top;
  const runtime = globalThis.chrome?.runtime;
  const storage = globalThis.chrome?.storage;
  const tagged = new Set();
  const styles = new Set();
  const shadows = new Set(); // shadow roots found so far
  const players = new Set(); // containers around each video, from the last scan
  const ATTRS = ['data-vl-hide', 'data-vl-box', 'data-vl-through', 'data-vl-clear', 'data-vl-line'];
  const CONTROLS = 'button, input, select, [role=button], [role=slider], [role=menu], [role=menuitem]';
  const SUBS = /caption|subtitle|timedtext|text-?track|text-container|libass|vtt/i;
  const NOT_SUBS = /button|btn|menu|control|icon|toggle|setting|thumb/i;
  const LINE = /progress|seek|scrub|timeline|slider/i;
  // Hidden layers also stop catching clicks, so a click meant for the video reaches it.
  const CSS = `
    [data-vl-hide] { opacity: 0 !important; pointer-events: none !important; transition: none !important; }
    [data-vl-box], [data-vl-through] { background-image: none !important; box-shadow: none !important; }
    [data-vl-clear] { background-color: transparent !important; }
    [data-vl-line] { opacity: 0 !important; transition: none !important; }
    [data-vl-box]::before, [data-vl-box]::after,
    [data-vl-through]::before, [data-vl-through]::after { opacity: 0 !important; }
    video::-webkit-media-controls-overlay-enclosure { display: none !important; }
  `;
  let on = false, observer, timer, sweep, queued = false;
  let showLine = true; // the user's choice in the popup

  // Settings live in the browser's own storage, which pages can't reach.
  try {
    storage.sync.get({ showLine: true }, s => {
      void runtime.lastError;
      if (s) setShowLine(s.showLine);
    });
    storage.onChanged.addListener((changes, area) => {
      if (area === 'sync' && changes.showLine) setShowLine(changes.showLine.newValue);
    });
  } catch {}

  function setShowLine(value) {
    showLine = value !== false;
    if (!on) return;
    for (const el of tagged) el.removeAttribute('data-vl-line');
    scan();
  }

  // Switching windows must not wake the player. Mouse events pass through,
  // so the player bar still appears when the cursor moves.
  // Registered at document_start, so these run before any page listener.
  for (const type of ['visibilitychange', 'webkitvisibilitychange', 'blur', 'focus']) {
    window.addEventListener(type, e => {
      if (!on) return;
      // Only block window-level focus/blur, so inputs keep working.
      if ((type === 'blur' || type === 'focus') && e.target !== window) return;
      e.stopImmediatePropagation();
    }, true);
  }

  // Talk to the background page. It fails quietly once the extension is reloaded or removed.
  function send(message, done) {
    try {
      runtime.sendMessage(message, reply => {
        void runtime.lastError;
        if (reply && done) done(reply);
      });
    } catch {}
  }

  window.addEventListener('keydown', e => {
    // isTrusted: a page script can't fake the key press.
    if (!e.isTrusted || !e.altKey || e.ctrlKey || e.metaKey || e.code !== 'KeyV') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    // The background asks the top frame to flip the lock, then tells every frame.
    // Pages and ads can't send extension messages, so only this key press can toggle it.
    send({ [MSG]: 'toggle' }, reply => {
      setLock(reply.on);
      toast();
    });
  }, true);

  runtime?.onMessage?.addListener((message, sender, reply) => {
    if (sender.id !== runtime.id) return;
    const kind = message && message[MSG];
    if (TOP && kind === 'flip') {
      setLock(!on);
      reply({ on });
    } else if (TOP && kind === 'get') {
      reply({ on });
    } else if (kind === 'state') {
      setLock(message.on);
    }
  });

  // A frame that loads after the lock was turned on starts locked too.
  if (!TOP) {
    send({ [MSG]: 'hello' }, reply => {
      const apply = () => setLock(reply.on);
      if (document.documentElement) apply();
      else document.addEventListener('DOMContentLoaded', apply, { once: true });
    });
  }

  for (const type of ['animationstart', 'transitionrun']) {
    window.addEventListener(type, () => { if (on) queue(); }, true);
  }

  function setLock(value) {
    value = Boolean(value);
    if (value === on) return;
    on = value;
    if (on) {
      addStyle(document.documentElement);
      observer = new MutationObserver(changed);
      watch(document.documentElement);
      discover(document);
      // A cheap check of the players only, for changes that don't touch the DOM (hover styles, resizing).
      timer = setInterval(() => { if (!document.hidden) scan(); }, 500);
      // Web components can attach a shadow root to an element that is already on the page.
      sweep = setInterval(() => idle(() => { if (on) discover(document); }), 3000);
      scan();
    } else {
      observer.disconnect();
      clearInterval(timer);
      clearInterval(sweep);
      for (const el of tagged) for (const attr of ATTRS) el.removeAttribute(attr);
      tagged.clear();
      for (const s of styles) s.remove();
      styles.clear();
      shadows.clear();
      players.clear();
    }
  }

  const idle = fn => (window.requestIdleCallback || setTimeout)(fn);

  function watch(root) {
    observer.observe(root, {
      subtree: true, childList: true, attributes: true,
      attributeFilter: ['class', 'style', 'hidden', 'src']
    });
  }

  // New elements anywhere, or changes inside a player, can bring a shade.
  // Attribute changes elsewhere on the page (spinners, carousels) are left to the timer.
  function changed(records) {
    let relevant = false;
    for (const r of records) {
      for (const n of r.addedNodes) {
        if (n.nodeType === 1) {
          discover(n);
          relevant = true;
        }
      }
      if (!relevant && r.type === 'attributes' && nearPlayer(r.target)) relevant = true;
    }
    if (relevant) queue();
  }

  function nearPlayer(node) {
    for (let n = node; n; n = n.parentNode || n.host) if (players.has(n)) return true;
    return false;
  }

  function queue() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (!on) return;
      scan();
      // Animations move elements without mutating them, so follow frame by frame,
      // but only animations that end and run inside a player: an endless spinner
      // somewhere on the page must not keep this going.
      if (document.getAnimations().some(moving)) queue();
    });
  }

  function moving(a) {
    if (a.playState !== 'running' || !a.effect) return false;
    return Number.isFinite(a.effect.getComputedTiming().endTime) && nearPlayer(a.effect.target);
  }

  function addStyle(root) {
    if ([...styles].some(s => s.parentNode === root)) return;
    const style = document.createElement('style');
    style.textContent = CSS;
    root.appendChild(style);
    styles.add(style);
  }

  function mark(el, attr) {
    el.setAttribute(attr, '');
    tagged.add(el);
  }

  // Extensions can also see closed shadow roots.
  function shadowOf(el) {
    const dom = globalThis.chrome?.dom;
    return dom && el instanceof HTMLElement ? dom.openOrClosedShadowRoot(el) : el.shadowRoot;
  }

  // Find shadow roots under root (a document, shadow root or element), once each.
  function discover(root) {
    if (root.nodeType === 1) visit(root);
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT);
    while (walker.nextNode()) visit(walker.currentNode);
  }

  function visit(el) {
    const shadow = shadowOf(el);
    if (!shadow || shadows.has(shadow)) return;
    shadows.add(shadow);
    addStyle(shadow);
    watch(shadow);
    discover(shadow);
  }

  function findVideos() {
    const out = [...document.querySelectorAll('video')];
    for (const root of shadows) {
      if (!root.host.isConnected) {
        shadows.delete(root); // found again if it comes back
        continue;
      }
      out.push(...root.querySelectorAll('video'));
    }
    return out;
  }

  const childrenOf = el => [...(shadowOf(el)?.children || []), ...el.children];

  function within(el, out = []) {
    out.push(el);
    for (const child of childrenOf(el)) within(child, out);
    return out;
  }

  const area = r => r.width * r.height;

  function isSubtitle(el) {
    const name = `${el.getAttribute('class') || ''} ${el.id}`;
    return SUBS.test(name) && !NOT_SUBS.test(name);
  }

  // Large media (another video, an embed, a subtitle canvas) must stay visible.
  function isBigMedia(el, video) {
    return /^(VIDEO|IFRAME|CANVAS)$/i.test(el.tagName) &&
      area(el.getBoundingClientRect()) > area(video) * 0.5;
  }

  // The progress line: wide and thin, named or built like a seek bar.
  // A bare thin stripe across most of the video counts too.
  function isLine(el, box, video) {
    if (box.width < video.width * 0.4 || box.height > 24) return false;
    if (/volume/i.test(`${el.getAttribute('class') || ''} ${el.id} ${el.getAttribute('aria-label') || ''}`)) return false;
    if (el.matches('[role=slider], input[type=range], progress')) return true;
    if (LINE.test(`${el.getAttribute('class') || ''} ${el.id}`)) return true;
    return box.height <= 8 && box.width >= video.width * 0.6;
  }

  // Alpha of a computed colour such as rgba(0, 0, 0, 0.6) or oklab(0 0 0 / 0.6).
  function alpha(colour) {
    const parts = colour.match(/[\d.]+/g);
    return parts && parts.length === 4 ? Number(parts[3]) : 1;
  }

  // Remove the shade drawn over the video, but keep controls and subtitles.
  // minOverlap: share of the element that must cover the video before it counts.
  function check(el, video, minOverlap) {
    if (/^(STYLE|SCRIPT|SOURCE|TRACK)$/i.test(el.tagName) || el.hasAttribute('data-vl-toast')) return;
    if (isSubtitle(el) || isBigMedia(el, video)) return;
    const box = el.getBoundingClientRect();
    if (!area(box)) { // zero-size wrapper with positioned children
      for (const child of childrenOf(el)) check(child, video, minOverlap);
      return;
    }
    const width = Math.min(box.right, video.right) - Math.max(box.left, video.left);
    const height = Math.min(box.bottom, video.bottom) - Math.max(box.top, video.top);
    if (width <= 0 || height <= 0 || (width * height) / area(box) <= minOverlap) return;

    const large = area(box) > area(video) * 0.25;
    if (!showLine && !large && isLine(el, box, video)) {
      mark(el, 'data-vl-line'); // still there to click, just not drawn
      return;
    }
    // A large layer with nothing to click or read along with is a shade or pop-up card.
    if (large && !within(el).some(n => n.matches(CONTROLS) || isSubtitle(n) || isBigMedia(n, video))) {
      mark(el, 'data-vl-hide');
      return;
    }
    el.removeAttribute('data-vl-hide'); // it may have gained controls since
    // Wide bands lose their dark backdrop. Thin things like a progress bar keep their colours.
    if (large || (box.width >= video.width * 0.8 && box.height >= 48)) {
      const see = alpha(getComputedStyle(el).backgroundColor);
      mark(el, 'data-vl-through');
      // Solid panels such as a settings menu stay readable.
      if (see < 0.85) mark(el, 'data-vl-clear');
    }
    for (const child of childrenOf(el)) check(child, video, minOverlap);
  }

  function scan() {
    players.clear();
    for (const v of findVideos()) {
      const video = v.getBoundingClientRect();
      if (video.width < 200 || video.height < 110) continue; // skip thumbnails
      let node = v;
      while (node && node !== document.body && node !== document.documentElement) {
        const parent = node.parentNode;
        if (!parent) break;
        // Inside the player box any overlap counts; further out, most of it must.
        const holder = parent instanceof ShadowRoot ? parent.host : parent;
        const inPlayer = area(holder.getBoundingClientRect()) <= area(video) * 1.6;
        const outside = holder === document.body || holder === document.documentElement;
        // Remember the player's own boxes, so changes inside them are followed at once.
        if ((inPlayer || node === v) && !outside) players.add(holder);
        for (const sibling of parent.children) {
          if (sibling !== node) check(sibling, video, inPlayer ? 0 : 0.5);
        }
        node = holder;
        if (inPlayer && !outside) mark(node, 'data-vl-box');
      }
    }
  }

  function toast() {
    document.querySelector('[data-vl-toast]')?.remove();
    const el = document.createElement('div');
    el.setAttribute('data-vl-toast', '');
    el.textContent = `Video Lock: ${on ? 'ON' : 'OFF'}`;
    el.style.cssText = 'position:fixed;right:16px;bottom:16px;z-index:2147483647;' +
      'padding:8px 12px;border-radius:6px;background:rgba(0,0,0,.75);color:#fff;' +
      'font:13px system-ui,sans-serif;pointer-events:none';
    (document.fullscreenElement || document.documentElement).appendChild(el);
    setTimeout(() => el.remove(), 1500);
  }
})();
