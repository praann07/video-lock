(() => {
  const MSG = '__videoLock';
  const TOP = window === window.top;
  const frames = new Set(); // child frames, tracked by the top frame only
  const tagged = new Set();
  const styles = new Set();
  const ATTRS = ['data-vl-hide', 'data-vl-box', 'data-vl-through', 'data-vl-clear'];
  const CONTROLS = 'button, input, select, [role=button], [role=slider], [role=menu], [role=menuitem]';
  const SUBS = /caption|subtitle|timedtext|text-?track|text-container|libass|vtt/i;
  const NOT_SUBS = /button|btn|menu|control|icon|toggle|setting|thumb/i;
  const CSS = `
    [data-vl-hide] { opacity: 0 !important; transition: none !important; }
    [data-vl-box], [data-vl-through] { background-image: none !important; box-shadow: none !important; }
    [data-vl-clear] { background-color: transparent !important; }
    [data-vl-box]::before, [data-vl-box]::after,
    [data-vl-through]::before, [data-vl-through]::after { opacity: 0 !important; }
    video::-webkit-media-controls-overlay-enclosure { display: none !important; }
  `;
  let on = false, observer, timer, queued = false;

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

  window.addEventListener('keydown', e => {
    if (!e.altKey || e.ctrlKey || e.metaKey || e.code !== 'KeyV') return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.repeat) return;
    if (TOP) toggle(window);
    else window.top.postMessage({ [MSG]: 'toggle' }, '*');
  }, true);

  window.addEventListener('message', e => {
    const kind = e.data && e.data[MSG];
    if (!kind) return;
    e.stopImmediatePropagation();
    if (TOP && e.source) {
      if (kind === 'hello') {
        frames.add(e.source);
        e.source.postMessage({ [MSG]: 'state', on }, '*');
      } else if (kind === 'toggle') {
        frames.add(e.source);
        toggle(e.source);
      }
    } else if (kind === 'state' && e.source === window.top) {
      setLock(e.data.on);
      if (e.data.toast) toast();
    }
  }, true);

  if (!TOP) window.top.postMessage({ [MSG]: 'hello' }, '*');

  for (const type of ['animationstart', 'transitionrun']) {
    window.addEventListener(type, () => { if (on) queue(); }, true);
  }

  function toggle(origin) {
    setLock(!on);
    for (const f of frames) f.postMessage({ [MSG]: 'state', on, toast: f === origin }, '*');
    if (origin === window) toast();
  }

  function setLock(value) {
    if (value === on) return;
    on = value;
    if (on) {
      addStyle(document.documentElement);
      observer = new MutationObserver(queue);
      watch(document.documentElement);
      timer = setInterval(scan, 500);
      scan();
    } else {
      observer.disconnect();
      clearInterval(timer);
      for (const el of tagged) for (const attr of ATTRS) el.removeAttribute(attr);
      tagged.clear();
      for (const s of styles) s.remove();
      styles.clear();
    }
  }

  function watch(root) {
    observer.observe(root, {
      subtree: true, childList: true, attributes: true,
      attributeFilter: ['class', 'style', 'hidden', 'src']
    });
  }

  function queue() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      if (!on) return;
      scan();
      // Animations move elements without mutating them, so follow frame by frame.
      if (document.getAnimations().some(a => a.playState === 'running')) queue();
    });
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

  const childrenOf = el => [...(shadowOf(el)?.children || []), ...el.children];

  function within(el, out = []) {
    out.push(el);
    for (const child of childrenOf(el)) within(child, out);
    return out;
  }

  function findVideos(root, out = []) {
    out.push(...root.querySelectorAll('video'));
    for (const el of root.querySelectorAll('*')) {
      const shadow = shadowOf(el);
      if (shadow) {
        addStyle(shadow);
        watch(shadow);
        findVideos(shadow, out);
      }
    }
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
    for (const v of findVideos(document)) {
      const video = v.getBoundingClientRect();
      if (video.width < 200 || video.height < 110) continue; // skip thumbnails
      let node = v;
      while (node && node !== document.body && node !== document.documentElement) {
        const parent = node.parentNode;
        if (!parent) break;
        // Inside the player box any overlap counts; further out, most of it must.
        const holder = parent instanceof ShadowRoot ? parent.host : parent;
        const inPlayer = area(holder.getBoundingClientRect()) <= area(video) * 1.6;
        for (const sibling of parent.children) {
          if (sibling !== node) check(sibling, video, inPlayer ? 0 : 0.5);
        }
        node = holder;
        if (node !== document.body && node !== document.documentElement &&
            node.getBoundingClientRect && area(node.getBoundingClientRect()) <= area(video) * 1.6) {
          mark(node, 'data-vl-box');
        }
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
