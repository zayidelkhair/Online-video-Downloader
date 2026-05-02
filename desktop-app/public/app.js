// Desktop app JavaScript

// Tab switching
function switchTab(tabName) {
  // Hide all tabs
  document.querySelectorAll('.tab-content').forEach(tab => {
    tab.style.display = 'none';
  });

  // Remove active class from nav items
  document.querySelectorAll('.nav-item').forEach(item => {
    item.classList.remove('active');
  });

  // Show selected tab
  document.getElementById(tabName + '-tab').style.display = 'block';
  event.target.classList.add('active');

  // Load data for specific tabs
  if (tabName === 'downloads') {
    loadDownloads();
  }
}

// Detect video
async function detectVideo() {
  const url = document.getElementById('video-url').value.trim();
  if (!url) {
    alert('Please enter a URL');
    return;
  }

  try {
    const videos = await window.videoAPI.detectVideos(url);
    if (videos.length > 0) {
      const video = videos[0];
      document.getElementById('detected-title').textContent = video.title || 'Unknown';
      document.getElementById('detected-platform').textContent = video.platform || 'Unknown';
      document.getElementById('video-info').style.display = 'block';
    }
  } catch (error) {
    alert('Error detecting video: ' + error.message);
  }
}

// Select download folder
async function selectDownloadFolder() {
  try {
    const folder = await window.downloadAPI.setDownloadFolder();
    if (folder) {
      document.getElementById('download-folder').value = folder;
    }
  } catch (error) {
    alert('Error selecting folder: ' + error.message);
  }
}

// Start download
async function startDownload() {
  const url = document.getElementById('video-url').value.trim();
  const quality = document.getElementById('quality-select').value;

  if (!url) {
    alert('Please enter a video URL');
    return;
  }

  try {
    const result = await window.downloadAPI.addDownload({
      url: url,
      title: document.getElementById('detected-title').textContent || 'video',
      quality: quality,
    });

    if (result.success) {
      alert('Download started!');
      document.getElementById('video-url').value = '';
      document.getElementById('video-info').style.display = 'none';
      switchTab('downloads');
      loadDownloads();
    }
  } catch (error) {
    alert('Error starting download: ' + error.message);
  }
}

// Load downloads
async function loadDownloads() {
  try {
    const downloads = await window.downloadAPI.getAllDownloads();
    const container = document.getElementById('downloads-container');
    const recent = document.getElementById('recent-activity');

    if (downloads.length === 0) {
      container.innerHTML = '<div class="empty-state"><div class="empty-state-icon">📭</div><p>No downloads yet</p></div>';
      recent.innerHTML = '<div class="empty-state"><div class="empty-state-icon">📭</div><p>No downloads yet</p></div>';
      updateStats(downloads);
      return;
    }

    container.innerHTML = '';
    recent.innerHTML = '';

    downloads.forEach((download, index) => {
      const item = createDownloadItem(download);
      container.appendChild(item);
      if (index < 3) {
        recent.appendChild(item.cloneNode(true));
      }
    });

    updateStats(downloads);
  } catch (error) {
    console.error('Error loading downloads:', error);
  }
}

// Create download item
function createDownloadItem(download) {
  const item = document.createElement('div');
  item.className = 'download-item';

  const pct = Math.max(0, Math.min(100, Math.round(download.progress || 0)));

  const statusClass = download.status === 'completed' ? 'completed' : 
                      download.status === 'failed' ? 'failed' :
                      download.status === 'paused' ? 'paused' : '';

  item.innerHTML = `
    <div class="download-header">
      <div class="download-title">${download.title}</div>
      <div class="download-status ${statusClass}">${download.status.toUpperCase()}</div>
    </div>
    <div class="progress-bar">
      <div class="progress-fill" style="width: ${pct}%"></div>
    </div>
    <div class="download-info">
      <span>${pct}% completed</span>
      <span>${formatSpeed(download.speed || 0)}</span>
      <span>ETA: ${formatTime(download.eta || 0)}</span>
    </div>
    <div class="download-actions">
      ${download.status === 'downloading' ? `
        <button onclick="pauseDownload('${download.id}')" class="secondary">Pause</button>
      ` : download.status === 'paused' ? `
        <button onclick="resumeDownload('${download.id}')" class="secondary">Resume</button>
      ` : ''}
      <button onclick="cancelDownload('${download.id}')" class="secondary">Cancel</button>
    </div>
  `;

  return item;
}

// Pause download
async function pauseDownload(downloadId) {
  try {
    await window.downloadAPI.pauseDownload(downloadId);
    loadDownloads();
  } catch (error) {
    alert('Error: ' + error.message);
  }
}

// Resume download
async function resumeDownload(downloadId) {
  try {
    await window.downloadAPI.resumeDownload(downloadId);
    loadDownloads();
  } catch (error) {
    alert('Error: ' + error.message);
  }
}

// Cancel download
async function cancelDownload(downloadId) {
  if (confirm('Cancel this download?')) {
    try {
      await window.downloadAPI.cancelDownload(downloadId);
      loadDownloads();
    } catch (error) {
      alert('Error: ' + error.message);
    }
  }
}

// Update statistics
function updateStats(downloads) {
  const total = downloads.length;
  const active = downloads.filter(d => d.status === 'downloading').length;
  const completed = downloads.filter(d => d.status === 'completed').length;
  
  document.getElementById('total-downloads').textContent = total;
  document.getElementById('active-downloads').textContent = active;
  document.getElementById('completed-downloads').textContent = completed;
}

// Format speed
function formatSpeed(bytesPerSecond) {
  if (bytesPerSecond === 0) return '0 B/s';
  const k = 1024;
  const sizes = ['B/s', 'KB/s', 'MB/s', 'GB/s'];
  const i = Math.floor(Math.log(bytesPerSecond) / Math.log(k));
  return Math.round(bytesPerSecond / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

// Format time
function formatTime(seconds) {
  if (seconds === 0) return 'calculating...';
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);
  
  if (hours > 0) return `${hours}h ${minutes}m`;
  if (minutes > 0) return `${minutes}m ${secs}s`;
  return `${secs}s`;
}

// Save settings
async function saveSettings() {
  try {
    const settings = {
      autoOpen: document.getElementById('auto-open').checked,
      showNotifications: document.getElementById('show-notifications').checked,
      maxConcurrentDownloads: parseInt(document.getElementById('max-concurrent').value) || 3,
      extensions: {
        chromeEnabled: document.getElementById('chrome-extension').checked,
        edgeEnabled: document.getElementById('edge-extension').checked,
      }
    };

    await window.settingsAPI.saveSettings(settings);
    alert('Settings saved!');
  } catch (error) {
    alert('Error saving settings: ' + error.message);
  }
}

// Load settings on startup
async function loadSettings() {
  try {
    const settings = await window.settingsAPI.loadSettings();
    document.getElementById('auto-open').checked = settings.autoOpen !== false;
    document.getElementById('show-notifications').checked = settings.showNotifications !== false;
    document.getElementById('max-concurrent').value = settings.maxConcurrentDownloads || 3;
    document.getElementById('chrome-extension').checked = settings.extensions?.chromeEnabled !== false;
    document.getElementById('edge-extension').checked = settings.extensions?.edgeEnabled !== false;
  } catch (error) {
    console.error('Error loading settings:', error);
  }
}

// Listen for download progress
window.downloadAPI.onDownloadProgress((event, data) => {
  loadDownloads();
});

// Listen for download completion
window.downloadAPI.onDownloadComplete((event, data) => {
  loadDownloads();
});

// Listen for download errors
window.downloadAPI.onDownloadError((event, data) => {
  loadDownloads();
});

// Initialize on page load
document.addEventListener('DOMContentLoaded', () => {
  loadSettings();
  loadDownloads();

  // Refresh downloads every 2 seconds
  setInterval(loadDownloads, 2000);
});

// Window controls
function toggleMinimize() {
  // This would be handled by Electron
  console.log('Minimize');
}

function toggleMaximize() {
  // This would be handled by Electron
  console.log('Maximize');
}

function closeApp() {
  window.close();
}
