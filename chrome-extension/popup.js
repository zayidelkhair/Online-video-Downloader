// Video Downloader Pro – popup.js
let _selectedVideo = null;

// ---- utility ----
function showStatus(msg, type = 'info') {
  const area = document.getElementById('status-area');
  area.innerHTML = `<div class="status ${type}">${msg}</div>`;
  setTimeout(() => { if (area.firstChild) area.innerHTML = ''; }, 4000);
}

function escapeHtml(str) {
  return (str || '').replace(/[&<>]/g, m => m === '&' ? '&amp;' : (m === '<' ? '&lt;' : '&gt;'));
}

async function sendToBg(action, payload) {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage({ action, ...payload }, (response) => {
      resolve(response || { success: false, error: 'No response' });
    });
  });
}

// ---- detection ----
async function detectFromUrl(url) {
  if (!url) { showStatus('Enter a URL first', 'error'); return null; }
  showStatus('🔍 Detecting videos...', 'loading');
  // pass current tab ID so background can use its stored media URLs
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  const tabId = tabs[0]?.id;
  const resp = await sendToBg('detect-videos', { url, tabId });
  if (!resp.success || !resp.videos?.length) {
    showStatus(resp.error || 'No videos found', 'error');
    return null;
  }
  return resp.videos;
}

async function detectCurrentTab() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  const tab = tabs[0];
  if (!tab) { showStatus('No active tab', 'error'); return; }
  // use a dedicated action that automatically gets the tab ID
  const resp = await sendToBg('detect-current-tab', {});
  if (resp.success && resp.videos?.length) {
    showVideoList(resp.videos);
    showStatus(`Found ${resp.videos.length} video(s)`, 'success');
  } else {
    showStatus(resp.error || 'No videos detected on this page', 'error');
  }
}

function showVideoList(videos) {
  const container = document.getElementById('videos-container');
  const selectorDiv = document.getElementById('video-selector');
  selectorDiv.style.display = 'block';
  container.innerHTML = '';
  videos.forEach((vid, idx) => {
    const div = document.createElement('div');
    div.className = 'video-item';
    div.innerHTML = `
      <div class="video-title">${escapeHtml(vid.title || 'Video ' + (idx + 1))}</div>
      <div class="video-url">${escapeHtml((vid.url || '').slice(0, 80))}</div>
    `;
    div.onclick = () => {
      document.querySelectorAll('.video-item').forEach(i => i.style.background = '');
      div.style.background = '#eef2ff';
      _selectedVideo = vid;
    };
    container.appendChild(div);
    if (idx === 0) div.click();
  });
}

// ---- download ----
async function startDownload() {
  if (!_selectedVideo) { showStatus('Select a video first', 'error'); return; }
  const quality = document.getElementById('quality').value;
  showStatus('⏳ Adding download...', 'loading');
  const resp = await sendToBg('add-download', {
    downloadInfo: {
      url: _selectedVideo.url,
      title: _selectedVideo.title || 'video',
      quality,
      pageUrl: _selectedVideo.url, // keep original reference
    }
  });
  if (resp.success) {
    showStatus('✓ Download added successfully!', 'success');
  } else {
    showStatus(`Failed: ${resp.error}`, 'error');
  }
}

// ---- downloads tab ----
async function loadDownloads() {
  const container = document.getElementById('downloads-list');
  container.innerHTML = '<div style="padding:16px; text-align:center;"><span class="loader"></span> Loading...</div>';
  const resp = await sendToBg('get-download-status', {});
  if (!resp.success || !resp.status?.length) {
    container.innerHTML = '<div style="padding:16px; text-align:center; color:#94a3b8;">No active downloads</div>';
    return;
  }
  container.innerHTML = '';
  resp.status.forEach(dl => {
    const div = document.createElement('div');
    div.className = 'video-item';
    div.innerHTML = `<div class="video-title">${escapeHtml(dl.title || 'Untitled')}</div>
                     <div class="video-url">${dl.progress ?? 'pending'} | ${dl.status || 'queued'}</div>`;
    container.appendChild(div);
  });
}

// ---- settings ----
async function loadSettings() {
  const res = await chrome.storage.sync.get(['autoOpen', 'showNotifications', 'downloadQuality']);
  if (res.autoOpen !== undefined) document.getElementById('auto-open').checked = res.autoOpen;
  if (res.showNotifications !== undefined) document.getElementById('show-notifs').checked = res.showNotifications;
  if (res.downloadQuality) document.getElementById('quality').value = res.downloadQuality;
}

async function saveSettings() {
  const autoOpen = document.getElementById('auto-open').checked;
  const showNotifs = document.getElementById('show-notifs').checked;
  const downloadQuality = document.getElementById('quality').value;
  await chrome.storage.sync.set({ autoOpen, showNotifications: showNotifs, downloadQuality });
  showStatus('Settings saved', 'success');
}

// ---- tab switching ----
function switchTab(tabId) {
  document.getElementById('download-tab').style.display = tabId === 'download' ? 'block' : 'none';
  document.getElementById('downloads-tab').style.display = tabId === 'downloads' ? 'block' : 'none';
  document.getElementById('settings-tab').style.display = tabId === 'settings' ? 'block' : 'none';
  document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
  document.getElementById(`tab-${tabId}`).classList.add('active');
  if (tabId === 'downloads') loadDownloads();
}

// ---- event binding ----
document.getElementById('detect-btn').addEventListener('click', async () => {
  const url = document.getElementById('video-url').value.trim();
  const videos = await detectFromUrl(url);
  if (videos) showVideoList(videos);
});
document.getElementById('current-tab-btn').addEventListener('click', detectCurrentTab);
document.getElementById('start-download-btn').addEventListener('click', startDownload);
document.getElementById('refresh-downloads').addEventListener('click', loadDownloads);
document.getElementById('save-settings-btn').addEventListener('click', saveSettings);
document.getElementById('tab-download').addEventListener('click', () => switchTab('download'));
document.getElementById('tab-downloads').addEventListener('click', () => switchTab('downloads'));
document.getElementById('tab-settings').addEventListener('click', () => switchTab('settings'));

// initialise
loadSettings().then(() => switchTab('download'));