const axios = require('axios');
const fs = require('fs');
const path = require('path');
const { app } = require('electron');
const { spawn } = require('child_process');
const { EventEmitter } = require('events');

function sanitizeFileName(name) {
  return String(name || 'video')
    .replace(/[\\/:*?"<>|]/g, '_')
    .replace(/[\r\n\t]/g, ' ')
    .trim()
    .slice(0, 120);
}

function parseSizeToBytes(value, unit) {
  const n = Number(value);
  if (!Number.isFinite(n)) return null;

  const u = String(unit || '').toLowerCase();
  const k = 1024;
  const k10 = 1000;

  if (u === 'b') return n;
  if (u === 'kb') return n * k10;
  if (u === 'mb') return n * k10 * k10;
  if (u === 'gb') return n * k10 * k10 * k10;

  if (u === 'kib') return n * k;
  if (u === 'mib') return n * k * k;
  if (u === 'gib') return n * k * k * k;

  // Some outputs use KiB/MiB/GiB without the trailing 'B' in rare cases.
  if (u === 'ki' || u === 'k') return n * k;
  if (u === 'mi' || u === 'm') return n * k * k;
  if (u === 'gi' || u === 'g') return n * k * k * k;

  return null;
}

function parseEtaToSeconds(eta) {
  if (!eta) return null;
  const parts = String(eta).trim().split(':').map((p) => Number(p));
  if (parts.some((p) => !Number.isFinite(p))) return null;
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  return null;
}

function parseYtDlpProgressLine(line) {
  const text = String(line || '').trim();
  if (!text.includes('[download]')) return null;

  const percentMatch = text.match(/\[download\]\s+([\d.]+)%/);
  if (!percentMatch) return null;
  const progress = parseFloat(percentMatch[1]);
  if (!Number.isFinite(progress)) return null;

  // of ~10.00MiB
  const totalMatch = text.match(/\bof\s+~?([\d.]+)\s*(B|KiB|MiB|GiB|KB|MB|GB)\b/i);
  const totalBytes = totalMatch ? parseSizeToBytes(totalMatch[1], totalMatch[2]) : null;

  // at 1.23MiB/s
  const speedMatch = text.match(/\bat\s+([\d.]+)\s*(B|KiB|MiB|GiB|KB|MB|GB)\/s\b/i);
  const speedBytes = speedMatch ? parseSizeToBytes(speedMatch[1], speedMatch[2]) : null;

  // ETA 00:12
  const etaMatch = text.match(/\bETA\s+([0-9]{1,2}:[0-9]{2}(?::[0-9]{2})?)\b/i);
  const etaSeconds = etaMatch ? parseEtaToSeconds(etaMatch[1]) : null;

  const downloadedBytes = totalBytes != null ? Math.round((progress / 100) * totalBytes) : null;

  return {
    progress,
    size: totalBytes,
    downloaded: downloadedBytes,
    speed: speedBytes,
    eta: etaSeconds,
  };
}

class DownloadManager extends EventEmitter {
  constructor() {
    super();
    this.downloads = new Map();
    this.downloadFolder = path.join(app.getPath('downloads'), 'VideoDownloads');
    this.ensureDownloadFolder();
  }

  ensureDownloadFolder() {
    if (!fs.existsSync(this.downloadFolder)) {
      fs.mkdirSync(this.downloadFolder, { recursive: true });
    }
  }

  setDownloadFolder(folderPath) {
    if (!folderPath) return { success: false };
    this.downloadFolder = folderPath;
    this.ensureDownloadFolder();
    return { success: true, folder: this.downloadFolder };
  }

  addDownload(downloadInfo) {
    const downloadId = Date.now().toString();
    const download = {
      id: downloadId,
      url: downloadInfo.url,
      title: downloadInfo.title || 'video',
      quality: downloadInfo.quality || 'best',
      status: 'pending',
      progress: 0,
      speed: 0,
      eta: 0,
      size: 0,
      downloaded: 0,
      createdAt: new Date(),
      filePath: null,
      process: null,
      error: null,
    };

    this.downloads.set(downloadId, download);
    this.emit('added', { ...download });
    this.startDownload(downloadId, downloadInfo);
    return { id: downloadId, success: true };
  }

  updateDownload(downloadId, patch) {
    const download = this.downloads.get(downloadId);
    if (!download) return;
    Object.assign(download, patch);
    this.emit('progress', { ...download });
  }

  startDownload(downloadId, downloadInfo) {
    const download = this.downloads.get(downloadId);
    download.status = 'downloading';
    this.emit('progress', { ...download });

    // Use yt-dlp for video downloads
    this.downloadWithYtDlp(downloadId, downloadInfo);
  }

  downloadWithYtDlp(downloadId, downloadInfo) {
    const download = this.downloads.get(downloadId);
    const safeTitle = sanitizeFileName(download.title);
    const ext = downloadInfo.quality === 'audio' ? 'm4a' : 'mp4';
    const fileName = `${safeTitle}-${downloadId}.${ext}`;
    const filePath = path.join(this.downloadFolder, fileName);
    download.filePath = filePath;

    // Format selection based on quality
    let formatString = 'best[ext=mp4]';
    if (downloadInfo.quality === 'audio') {
      formatString = 'bestaudio[ext=m4a]';
    } else if (downloadInfo.quality === 'hd') {
      formatString = 'best[height<=1080][ext=mp4]';
    } else if (downloadInfo.quality === 'full-hd') {
      formatString = 'best[height<=1920][ext=mp4]';
    }

    try {
      const ytDlp = spawn('yt-dlp', [
        '-f', formatString,
        '-o', filePath,
        '--newline',
        '--no-color',
        '--progress',
        downloadInfo.url,
      ]);

      download.process = ytDlp;

      const onLine = (line) => {
        const parsed = parseYtDlpProgressLine(line);
        if (!parsed) return;

        this.updateDownload(downloadId, {
          progress: parsed.progress,
          size: parsed.size ?? download.size,
          downloaded: parsed.downloaded ?? download.downloaded,
          speed: parsed.speed ?? download.speed,
          eta: parsed.eta ?? download.eta,
        });
      };

      const handleChunk = (chunk) => {
        const text = chunk.toString();
        text.split(/\r?\n/).forEach((line) => {
          if (line) onLine(line);
        });
      };

      ytDlp.stdout.on('data', handleChunk);
      ytDlp.stderr.on('data', handleChunk);

      ytDlp.on('error', (err) => {
        download.status = 'failed';
        download.error = err?.message || 'yt-dlp failed to start';
        this.emit('error', { ...download });
      });

      ytDlp.on('close', (code) => {
        download.process = null;
        if (download.status === 'canceled') return;

        if (code === 0) {
          download.status = 'completed';
          download.progress = 100;
          download.eta = 0;
          this.emit('complete', { ...download });
        } else {
          download.status = 'failed';
          download.error = `yt-dlp exited with code ${code}`;
          this.emit('error', { ...download });
        }
      });
    } catch (error) {
      download.status = 'failed';
      download.error = error?.message || 'Download error';
      this.emit('error', { ...download });
    }
  }

  downloadWithAxios(downloadId, downloadInfo) {
    const download = this.downloads.get(downloadId);
    const fileName = `${download.title}-${downloadId}`;
    const filePath = path.join(this.downloadFolder, fileName);
    download.filePath = filePath;

    const startTime = Date.now();

    axios({
      method: 'get',
      url: downloadInfo.url,
      responseType: 'stream',
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      },
    })
      .then((response) => {
        const totalSize = parseInt(response.headers['content-length'], 10);
        download.size = totalSize;

        const writer = fs.createWriteStream(filePath);
        let downloadedSize = 0;

        response.data.on('data', (chunk) => {
          downloadedSize += chunk.length;
          download.downloaded = downloadedSize;
          download.progress = (downloadedSize / totalSize) * 100;

          const elapsedTime = (Date.now() - startTime) / 1000;
          download.speed = downloadedSize / elapsedTime;
          download.eta = (totalSize - downloadedSize) / download.speed;
        });

        response.data.pipe(writer);

        writer.on('finish', () => {
          download.status = 'completed';
          download.progress = 100;
        });

        writer.on('error', (error) => {
          download.status = 'failed';
          console.error('Write error:', error);
        });
      })
      .catch((error) => {
        download.status = 'failed';
        console.error('Download error:', error);
      });
  }

  pauseDownload(downloadId) {
    const download = this.downloads.get(downloadId);
    if (download) {
      download.status = 'paused';
      return { success: true };
    }
    return { success: false };
  }

  resumeDownload(downloadId) {
    const download = this.downloads.get(downloadId);
    if (download && download.status === 'paused') {
      download.status = 'downloading';
      return { success: true };
    }
    return { success: false };
  }

  cancelDownload(downloadId) {
    const download = this.downloads.get(downloadId);
    if (download) {
      download.status = 'canceled';
      if (download.process) {
        try {
          download.process.kill();
        } catch {
          // ignore
        }
        download.process = null;
      }
      if (download.filePath && fs.existsSync(download.filePath)) {
        fs.unlinkSync(download.filePath);
      }
      this.emit('progress', { ...download });
      return { success: true };
    }
    return { success: false };
  }

  getAllDownloads() {
    return Array.from(this.downloads.values());
  }

  getDownloadStatus(downloadId) {
    return this.downloads.get(downloadId) || null;
  }
}

module.exports = DownloadManager;
