console.log('[VDLP] Content script loaded – overlay active');

const OVERLAY_Z = 2147483647;
const overlays = new WeakMap();

// ---- helper functions ----
function isMediaUrl(url) {
  return /\.(m3u8|mpd|mp4|webm|mkv|mov|ts|m4s|flv|avi|ogg|ogv|m4a|mp3)(\?|$)/i.test(url);
}

function createOverlay(video) {
  const container = document.createElement('div');
  container.dataset.vdlpOverlay = '1';
  container.style.cssText = `
    position:fixed; z-index:${OVERLAY_Z}; pointer-events:none;
    top:0; left:0; opacity:0; transition: opacity .15s;
  `;

  const btn = document.createElement('button');
  btn.innerHTML = '⬇️';
  btn.style.cssText = `
    pointer-events:auto; cursor:pointer;
    width:32px; height:32px; border-radius:50%;
    border:none; background:#000000cc; color:white;
    font-size:18px; display:flex; align-items:center; justify-content:center;
    backdrop-filter:blur(4px); box-shadow:0 2px 8px rgba(0,0,0,.3);
    transition: transform .1s, background .1s;
  `;
  btn.onmouseover = () => { btn.style.background = '#667eea'; btn.style.transform = 'scale(1.1)'; };
  btn.onmouseout  = () => { btn.style.background = '#000000cc'; btn.style.transform = 'scale(1)'; };

  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    e.preventDefault();
    // gather best source info
    const src = video.currentSrc || video.src || '';
    const pageUrl = location.href;
    const title = document.title.replace(/[\\/:*?"<>|]/g, '') || 'video';
    // send to background (background will pick the real URL)
    chrome.runtime.sendMessage({
      action: 'download-video',
      src,
      pageUrl,
      title
    }, (resp) => {
      if (resp?.success) {
        showToast('✓ Download started');
      } else {
        showToast(resp?.error || 'Download failed', true);
      }
    });
  });

  container.appendChild(btn);
  document.documentElement.appendChild(container);
  return { container, btn };
}

function showToast(msg, isError = false) {
  const id = 'vdlp-toast';
  let el = document.getElementById(id);
  if (!el) {
    el = document.createElement('div');
    el.id = id;
    el.style.cssText = `
      position:fixed; left:16px; bottom:16px; z-index:${OVERLAY_Z};
      padding:10px 14px; border-radius:8px; background:${isError?'#d32f2f':'rgba(0,0,0,0.8)'};
      color:white; font:13px system-ui; max-width:70vw; backdrop-filter:blur(4px);
      pointer-events:none; transition:opacity .2s; opacity:1;
    `;
    document.documentElement.appendChild(el);
  }
  el.textContent = msg;
  el.style.opacity = '1';
  clearTimeout(el._hideTimer);
  el._hideTimer = setTimeout(() => (el.style.opacity = '0'), 2000);
}

function shouldShow(video) {
  if (!video.isConnected) return false;
  const rect = video.getBoundingClientRect();
  return rect.width >= 100 && rect.height >= 60 &&
         rect.top < window.innerHeight && rect.left < window.innerWidth &&
         rect.bottom > 0 && rect.right > 0;
}

function updateOverlay(video, overlay) {
  const rect = video.getBoundingClientRect();
  overlay.container.style.transform = `translate(${Math.max(6, rect.left + 8)}px, ${Math.max(6, rect.top + 8)}px)`;
}

function registerVideo(video) {
  if (overlays.has(video)) return;
  const overlay = createOverlay(video);
  overlays.set(video, overlay);
}

function scanForVideos(root = document) {
  root.querySelectorAll?.('video').forEach(registerVideo);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT, {
    acceptNode: node => node.shadowRoot ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP
  });
  while (walker.nextNode()) scanForVideos(walker.currentNode.shadowRoot);
}

function startOverlayLoop() {
  function tick() {
    for (const [video, overlay] of overlays.entries()) {
      if (!video.isConnected) {
        overlay.container.remove();
        overlays.delete(video);
        continue;
      }
      const visible = shouldShow(video);
      overlay.container.style.opacity = visible ? '1' : '0';
      if (visible) updateOverlay(video, overlay);
    }
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

// ---- message handling for content script ----
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.action === 'media-url-found' && msg.url) {
    // background pushes detected media URLs – no action needed here
  }
  if (msg.action === 'download-video') {
    // from context menu
    const firstVideo = document.querySelector('video');
    if (firstVideo) {
      if (overlays.has(firstVideo)) {
        overlays.get(firstVideo).btn.click();
      } else {
        registerVideo(firstVideo);
        setTimeout(() => overlays.get(firstVideo)?.btn.click(), 300);
      }
    }
  }
  if (msg.action === 'get-video-sources') {
    // popup detection request
    const sources = [];
    document.querySelectorAll('video').forEach(v => {
      const src = v.currentSrc || v.src;
      if (src && !src.startsWith('blob:')) {
        sources.push({ url: src, title: document.title });
      } else {
        sources.push({ url: location.href, title: document.title, isPage: true });
      }
    });
    sendResponse({ success: true, sources });
  }
});

// ---- initialization ----
function init() {
  scanForVideos();
  startOverlayLoop();
  const observer = new MutationObserver(() => scanForVideos());
  observer.observe(document.documentElement, { childList: true, subtree: true });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init, { once: true });
} else {
  init();
}