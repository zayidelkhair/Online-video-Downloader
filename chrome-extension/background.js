// Video Downloader Pro – Background Service Worker
let ws = null;
let reconnectTimer = null;
const mediaUrlsByTab = new Map();   // tabId → Set of direct media URLs

// ---- media URL detection ----
function isMediaUrl(url) {
  try {
    const u = new URL(url);
    const path = u.pathname.toLowerCase();
    return /\.(m3u8|mpd|mp4|webm|mkv|mov|ts|m4s|flv|avi|ogg|ogv|m4a|mp3)(\?|$)/i.test(path);
  } catch { return false; }
}

function storeMediaUrl(tabId, url) {
  if (!tabId || tabId < 0) return;
  if (!mediaUrlsByTab.has(tabId)) mediaUrlsByTab.set(tabId, new Set());
  const set = mediaUrlsByTab.get(tabId);
  set.add(url);
  // keep size reasonable
  if (set.size > 500) set.clear();
}

// ---- webRequest observer (captures direct media requests) ----
try {
  chrome.webRequest.onResponseStarted.addListener(
    (details) => {
      if (details.tabId && details.url && isMediaUrl(details.url)) {
        storeMediaUrl(details.tabId, details.url);
        // push notification to content script (for any caching)
        chrome.tabs.sendMessage(details.tabId, { action: 'media-url-found', url: details.url }).catch(() => {});
      }
    },
    { urls: ['<all_urls>'] }
  );
} catch (e) {
  console.warn('[VDLP] webRequest not available', e);
}

// ---- WebSocket to desktop app (optional) ----
function connectWebSocket() {
  if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return;
  try {
    ws = new WebSocket('ws://localhost:9222');
    ws.onopen = () => {
      console.log('[VDLP] Connected to desktop app');
      if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
    };
    ws.onerror = (err) => console.warn('[VDLP] WebSocket error', err);
    ws.onclose = () => {
      console.log('[VDLP] WebSocket closed, reconnecting in 3s');
      ws = null;
      reconnectTimer = setTimeout(connectWebSocket, 3000);
    };
  } catch (e) {
    // fall through if port blocked
  }
}

function sendToApp(type, payload, expectedResponseType, timeoutMs = 10000) {
  return new Promise((resolve, reject) => {
    if (!ws || ws.readyState !== WebSocket.OPEN) {
      connectWebSocket();
      return reject(new Error('Desktop app not connected'));
    }
    const timeout = setTimeout(() => {
      reject(new Error(`Timeout waiting for ${expectedResponseType}`));
    }, timeoutMs);
    const handler = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.type === expectedResponseType) {
          ws.removeEventListener('message', handler);
          clearTimeout(timeout);
          resolve(msg);
        }
      } catch {}
    };
    ws.addEventListener('message', handler);
    ws.send(JSON.stringify({ type, payload }));
  });
}

// ---- enhanced video detection (works without desktop app) ----
async function detectVideos(url, tabId = null) {
  // 1) try desktop companion first
  try {
    const resp = await sendToApp('DETECT_VIDEO', { url }, 'VIDEO_DETECTED', 15000);
    if (resp.videos && resp.videos.length) return resp.videos;
  } catch (e) {}
  // 2) browser‑only fallback: media URLs captured by webRequest + DOM sources
  let videos = [];
  if (tabId !== null) {
    const stored = mediaUrlsByTab.get(tabId);
    if (stored) {
      for (const u of stored) {
        videos.push({ url: u, title: new URL(u).pathname.split('/').pop() });
      }
    }
    // also ask content script to report current video sources in the DOM
    try {
      const [{ result }] = await chrome.scripting.executeScript({
        target: { tabId },
        func: () => {
          const results = [];
          document.querySelectorAll('video').forEach(v => {
            const src = v.currentSrc || v.src;
            if (src && !src.startsWith('blob:')) {
              results.push({ url: src, title: document.title });
            } else {
              // blob/MSE → use page URL (user can try with desktop app later)
              results.push({ url: location.href, title: document.title, isPage: true });
            }
          });
          return results;
        }
      });
      if (result) videos = [...videos, ...result];
    } catch {}
  }
  // deduplicate by URL
  return videos.filter((v, i, a) => a.findIndex(x => x.url === v.url) === i);
}

// ---- smart download (picks real media URL if needed) ----
async function addDownload(info, senderTabId) {
  let downloadUrl = info.url;
  // if the URL is a regular page, try to replace with the best media URL from the tab
  if (!isMediaUrl(downloadUrl) && senderTabId && mediaUrlsByTab.has(senderTabId)) {
    const candidates = [...mediaUrlsByTab.get(senderTabId)];
    if (candidates.length) {
      // choose the first non‑blob, preferred type
      downloadUrl = candidates.find(u => u.includes('.mp4') || u.includes('.webm')) || candidates[0];
    }
  }
  // try desktop app first
  try {
    const resp = await sendToApp('ADD_DOWNLOAD', { ...info, url: downloadUrl }, 'DOWNLOAD_ADDED', 5000);
    return resp.data;
  } catch (err) {
    // browser fallback: only if we have a direct media URL
    if (isMediaUrl(downloadUrl)) {
      const filename = (info.title || 'video').replace(/[\\/:*?"<>|]/g, '') + '.' + (downloadUrl.split('.').pop() || 'mp4');
      try {
        const id = await chrome.downloads.download({
          url: downloadUrl,
          filename,
          saveAs: false
        });
        return { id, status: 'started', method: 'browser' };
      } catch (e) {
        throw new Error('Both desktop and browser download failed: ' + e.message);
      }
    } else {
      throw new Error('No direct media URL found. Try using the Desktop App for this site.');
    }
  }
}

// ---- download status (desktop + browser) ----
async function getDownloadStatus() {
  try {
    const resp = await sendToApp('GET_STATUS', {}, 'DOWNLOAD_STATUS', 3000);
    return resp.downloads || [];
  } catch {
    const items = await chrome.downloads.search({ state: 'in_progress', limit: 10 });
    return items.map(d => ({
      title: d.filename,
      progress: (d.bytesReceived / d.totalBytes * 100) || 0,
      status: 'downloading'
    }));
  }
}

// ---- message handler ----
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  const handle = async () => {
    try {
      if (request.action === 'detect-videos') {
        // popup detection – always pass the tab ID if available
        const tabId = request.tabId ?? sender.tab?.id;
        const videos = await detectVideos(request.url, tabId);
        sendResponse({ success: true, videos });
      }
      else if (request.action === 'detect-current-tab') {
        const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
        const tab = tabs[0];
        if (!tab) throw new Error('No active tab');
        const videos = await detectVideos(tab.url, tab.id);
        sendResponse({ success: true, videos });
      }
      else if (request.action === 'add-download') {
        const result = await addDownload(request.downloadInfo, sender.tab?.id);
        sendResponse({ success: true, result });
      }
      else if (request.action === 'download-video') {
        // new action from content script overlay
        const { src, pageUrl, title } = request;
        const url = (src && !src.startsWith('blob:')) ? src : pageUrl;
        const result = await addDownload({ url, title, quality: 'best', pageUrl }, sender.tab?.id);
        sendResponse({ success: true, result });
      }
      else if (request.action === 'get-download-status') {
        const status = await getDownloadStatus();
        sendResponse({ success: true, status });
      }
      else if (request.action === 'get-media-urls') {
        const tabId = request.tabId ?? sender.tab?.id;
        const urls = tabId ? Array.from(mediaUrlsByTab.get(tabId) || []) : [];
        sendResponse({ success: true, urls });
      }
      else {
        sendResponse({ success: false, error: 'Unknown action' });
      }
    } catch (err) {
      sendResponse({ success: false, error: err.message });
    }
  };
  handle();
  return true; // keep channel open
});

// ---- context menus ----
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'download-video',
    title: 'Download video with Video Downloader Pro',
    contexts: ['video', 'link'],
  });
  chrome.storage.sync.set({
    downloadQuality: 'best',
    maxConcurrentDownloads: 3,
    autoOpen: false,
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === 'download-video') {
    const url = info.srcUrl || info.linkUrl;
    // tell the content script to handle it
    chrome.tabs.sendMessage(tab.id, { action: 'download-video', url }).catch(() => {});
  }
});

// initial WS connection attempt
connectWebSocket();