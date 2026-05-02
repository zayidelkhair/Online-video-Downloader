const axios = require('axios');
const { spawn } = require('child_process');

class VideoDetector {
  constructor() {
    // Existing patterns (preserved for backwards compatibility)
    this.videoPatterns = {
      youtube: /(?:https?:\/\/)?(?:www\.)?youtube\.com|youtu\.be/i,
      vimeo: /(?:https?:\/\/)?(?:www\.)?vimeo\.com/i,
      dailymotion: /(?:https?:\/\/)?(?:www\.)?dailymotion\.com/i,
      instagram: /(?:https?:\/\/)?(?:www\.)?instagram\.com/i,
      tiktok: /(?:https?:\/\/)?(?:www\.)?tiktok\.com|vm\.tiktok\.com/i,
      facebook: /(?:https?:\/\/)?(?:www\.)?facebook\.com/i,
      twitter: /(?:https?:\/\/)?(?:www\.)?twitter\.com|x\.com/i,
      twitch: /(?:https?:\/\/)?(?:www\.)?twitch\.tv/i,
      mp4: /\.mp4$/i,
      webm: /\.webm$/i,
      mkv: /\.mkv$/i,
      mov: /\.mov$/i,
    };

    this.supportedSites = [
      'youtube.com',
      'vimeo.com',
      'dailymotion.com',
      'instagram.com',
      'tiktok.com',
      'facebook.com',
      'twitter.com',
      'twitch.tv',
    ];

    // New: direct media extensions (includes audio)
    this.directMediaPattern = /\.(mp4|webm|mkv|mov|avi|flv|m4v|3gp|ogg|ogv|mp3|m4a|aac|wav|flac)(\?|$)/i;

    // Configurable timeout for yt-dlp (increase for heavy pages)
    this.ytdlpTimeout = 20000;
  }

  // ------------------------------------------------------------------
  //  MAIN ENTRY POINT (kept identical to the original signature)
  // ------------------------------------------------------------------
  async detectVideos(url) {
    try {
      // 1. Instant check for direct media links → return immediately
      if (this.directMediaPattern.test(url)) {
        return [this._createDirectMediaInfo(url)];
      }

      // 2. Attempt yt-dlp (best accuracy)
      const ytdlpResult = await this.getVideoInfoWithYtDlp(url);
      if (ytdlpResult && ytdlpResult.length > 0) {
        return ytdlpResult;
      }

      // 3. Fallback: platform-specific and generic extraction
      const platform = this._detectPlatform(url);
      if (platform) {
        const result = await this.extractPlatformVideoInfo(url, platform);
        if (result && result.length > 0) return result;
      }

      // 4. Last resort: generic HTML sniffing for any page
      return await this._extractGenericVideoInfo(url);
    } catch (error) {
      console.error('Video detection error:', error);
      return [];
    }
  }

  // ------------------------------------------------------------------
  //  YT‑DLP INTEGRATION (improved reliability)
  // ------------------------------------------------------------------
  getVideoInfoWithYtDlp(url) {
    return new Promise((resolve) => {
      let ytDlp;
      try {
        ytDlp = spawn('yt-dlp', [
          '-J',
          '--no-playlist',
          '--no-check-certificate',
          '--socket-timeout', '10',
          url,
        ]);
      } catch (e) {
        // yt-dlp not installed or not accessible
        resolve([]);
        return;
      }

      let out = '';
      let err = '';

      const timer = setTimeout(() => {
        try { ytDlp.kill(); } catch (_) { /* ignore */ }
        resolve([]);
      }, this.ytdlpTimeout);

      ytDlp.stdout.on('data', (d) => { out += d.toString(); });
      ytDlp.stderr.on('data', (d) => { err += d.toString(); });

      ytDlp.on('close', (code) => {
        clearTimeout(timer);
        if (code !== 0 || !out.trim()) {
          if (err) console.warn('yt-dlp error:', err.substring(0, 200));
          resolve([]);
          return;
        }

        try {
          const json = JSON.parse(out);
          const formats = Array.isArray(json.formats) ? json.formats : [];

          const videoInfo = {
            url,
            platform: json.extractor_key || json.extractor || 'unknown',
            title: json.title || 'Video',
            duration: json.duration || 0,
            formats: formats
              .filter(f => f && f.url)
              .slice(0, 30)
              .map(f => ({
                url: f.url,
                quality: f.format_note || f.format_id || f.quality || 'unknown',
                ext: f.ext,
                resolution: f.resolution || (f.width && f.height ? `${f.width}x${f.height}` : undefined),
                filesize: f.filesize || f.filesize_approx,
                vcodec: f.vcodec,
                acodec: f.acodec,
              })),
            thumbnail: json.thumbnail || '',
          };

          resolve([videoInfo]);
        } catch (e) {
          console.warn('yt-dlp parse error:', e);
          resolve([]);
        }
      });
    });
  }

  // ------------------------------------------------------------------
  //  PLATFORM DETECTION HELPERS
  // ------------------------------------------------------------------
  _detectPlatform(url) {
    for (const [platform, pattern] of Object.entries(this.videoPatterns)) {
      // Skip the raw file‑extension patterns (they were already checked)
      if (['mp4', 'webm', 'mkv', 'mov'].includes(platform)) continue;
      if (pattern.test(url)) return platform;
    }
    return null;
  }

  // ------------------------------------------------------------------
  //  PLATFORM EXTRACTION (YouTube / Vimeo / Dailymotion with deep parsing)
  // ------------------------------------------------------------------
  async extractPlatformVideoInfo(url, platform) {
    switch (platform) {
      case 'youtube':
        return this._extractYouTube(url);
      case 'vimeo':
        return this._extractVimeo(url);
      case 'dailymotion':
        return this._extractDailymotion(url);
      default:
        // For other platforms, try oEmbed / generic HTML
        return this._extractGenericVideoInfo(url, platform);
    }
  }

  // --- YouTube (embedded player response) ---
  async _extractYouTube(url) {
    const result = [{
      url,
      platform: 'youtube',
      title: 'YouTube Video',
      duration: 0,
      formats: [],
      thumbnail: '',
    }];

    try {
      const resp = await axios.get(url, {
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
        timeout: 8000,
      });

      const html = resp.data;
      const titleMatch = html.match(/<title>(.*?)<\/title>/);
      if (titleMatch) result[0].title = titleMatch[1].replace(' - YouTube', '').trim();

      // Extract ytInitialPlayerResponse JSON
      let playerJson = null;
      const playerRegex = /(?:window\s*\[\s*["']ytInitialPlayerResponse["']\s*\]|ytInitialPlayerResponse)\s*=\s*({.*?});\s*<\/script>/s;
      const match = html.match(playerRegex);
      if (match) {
        try { playerJson = JSON.parse(match[1]); } catch (_) {}
      }

      if (playerJson && playerJson.streamingData) {
        const allFormats = [
          ...(playerJson.streamingData.formats || []),
          ...(playerJson.streamingData.adaptiveFormats || []),
        ];

        result[0].formats = allFormats
          .filter(f => f.url || f.signatureCipher)
          .map(f => {
            let url = f.url;
            if (!url && f.signatureCipher) {
              const params = new URLSearchParams(f.signatureCipher);
              url = params.get('url') || '';
            }
            return {
              url,
              quality: f.qualityLabel || f.quality || `${f.itag}`,
              ext: f.mimeType ? f.mimeType.split(';')[0].split('/').pop() : undefined,
              resolution: `${f.width}x${f.height}` || f.qualityLabel,
              bitrate: f.bitrate,
              vcodec: f.mimeType && f.mimeType.includes('video') ? f.mimeType : undefined,
              acodec: f.mimeType && f.mimeType.includes('audio') ? f.mimeType : undefined,
            };
          });

        result[0].duration = playerJson.videoDetails?.lengthSeconds || 0;
        result[0].thumbnail = playerJson.videoDetails?.thumbnail?.thumbnails?.pop()?.url || '';
      }

      // If no streaming data, fallback to oEmbed
      if (result[0].formats.length === 0) {
        const oembed = await this._fetchOEmbed('youtube', url);
        if (oembed) result[0].thumbnail = oembed.thumbnail_url || '';
        // use default formats as last fallback
        result[0].formats = this.getDefaultFormats('youtube');
      }
    } catch (e) {
      console.warn('YouTube extraction failed, using default formats');
      result[0].formats = this.getDefaultFormats('youtube');
    }

    return result;
  }

  // --- Vimeo (embedded config) ---
  async _extractVimeo(url) {
    const result = [{
      url,
      platform: 'vimeo',
      title: 'Vimeo Video',
      duration: 0,
      formats: [],
      thumbnail: '',
    }];

    try {
      const resp = await axios.get(url, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        timeout: 8000,
      });
      const html = resp.data;

      const titleMatch = html.match(/<title>(.*?)<\/title>/);
      if (titleMatch) result[0].title = titleMatch[1].replace(' on Vimeo', '').trim();

      // Look for data-config-url
      const configUrlMatch = html.match(/data-config-url=["']([^"']+)["']/);
      if (configUrlMatch) {
        try {
          const configResp = await axios.get(configUrlMatch[1], { timeout: 5000 });
          const config = configResp.data;
          const files = config.request?.files?.progressive || [];
          result[0].formats = files.map(f => ({
            url: f.url,
            quality: f.quality,
            resolution: `${f.width}x${f.height}`,
            ext: 'mp4',
            filesize: f.size,
          }));
          result[0].duration = config.video?.duration || 0;
          result[0].thumbnail = config.video?.thumbs?.base || '';
        } catch (_) {}
      }

      if (result[0].formats.length === 0) {
        // fallback oEmbed
        const oembed = await this._fetchOEmbed('vimeo', url);
        if (oembed) result[0].thumbnail = oembed.thumbnail_url || '';
        result[0].formats = this.getDefaultFormats('vimeo');
      }
    } catch (e) {
      console.warn('Vimeo extraction failed', e.message);
      result[0].formats = this.getDefaultFormats('vimeo');
    }

    return result;
  }

  // --- Dailymotion (embedded player config) ---
  async _extractDailymotion(url) {
    const result = [{
      url,
      platform: 'dailymotion',
      title: 'Dailymotion Video',
      duration: 0,
      formats: [],
      thumbnail: '',
    }];

    try {
      const resp = await axios.get(url, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        timeout: 8000,
      });
      const html = resp.data;

      const titleMatch = html.match(/<title>(.*?)<\/title>/);
      if (titleMatch) result[0].title = titleMatch[1].replace(' - Dailymotion', '').trim();

      const jsonMatch = html.match(/__PLAYER_CONFIG__\s*=\s*({.*?});\s*<\/script>/s);
      if (jsonMatch) {
        try {
          const cfg = JSON.parse(jsonMatch[1]);
          const streams = cfg.context?.metadata?.qualities || {};
          Object.values(streams).forEach(s => {
            s.forEach(q => {
              result[0].formats.push({
                url: q.url || q.av1Url || q.h265Url,
                quality: q.label || q.type,
                ext: 'mp4',
                bitrate: q.bitrate,
              });
            });
          });
          result[0].duration = cfg.context?.metadata?.duration || 0;
          result[0].thumbnail = cfg.context?.metadata?.poster_url || '';
        } catch (_) {}
      }

      if (result[0].formats.length === 0) {
        const oembed = await this._fetchOEmbed('dailymotion', url);
        if (oembed) result[0].thumbnail = oembed.thumbnail_url || '';
        result[0].formats = this.getDefaultFormats('dailymotion');
      }
    } catch (e) {
      console.warn('Dailymotion extraction failed', e.message);
      result[0].formats = this.getDefaultFormats('dailymotion');
    }

    return result;
  }

  // ------------------------------------------------------------------
  //  GENERIC HTML SNIFFING (video/audio tags, JSON-LD, og:video, oembed)
  // ------------------------------------------------------------------
  async _extractGenericVideoInfo(url, platform = 'generic') {
    const info = {
      url,
      platform,
      title: 'Video',
      duration: 0,
      formats: [],
      thumbnail: '',
    };

    try {
      const resp = await axios.get(url, {
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
        timeout: 8000,
      });
      const html = resp.data;

      // Title
      const titleMatch = html.match(/<title>(.*?)<\/title>/);
      if (titleMatch) info.title = titleMatch[1].split('|')[0].trim();

      // <video> / <audio> source tags
      const mediaRegex = /<source[^>]+src=["']([^"']+)["'][^>]*>/gi;
      let m;
      while ((m = mediaRegex.exec(html)) !== null) {
        info.formats.push({
          url: m[1],
          quality: 'unknown',
          ext: (m[1].split('.').pop() || '').split('?')[0],
        });
      }

      // og:video meta
      const ogVideoMatch = html.match(/<meta\s+property=["']og:video["']\s+content=["']([^"']+)["']/i);
      if (ogVideoMatch) {
        info.formats.push({ url: ogVideoMatch[1], quality: 'og:video' });
      }

      // JSON-LD VideoObject
      const jsonLdMatches = html.match(/<script\s+type=["']application\/ld\+json["']>(.*?)<\/script>/gis);
      if (jsonLdMatches) {
        for (const script of jsonLdMatches) {
          try {
            const json = JSON.parse(script.replace(/<[^>]+>/g, ''));
            const videoObjects = this._findVideoObjects(json);
            for (const vo of videoObjects) {
              if (vo.contentUrl) info.formats.push({ url: vo.contentUrl, quality: 'json-ld' });
              if (vo.embedUrl) info.formats.push({ url: vo.embedUrl, quality: 'json-ld-embed' });
              if (vo.thumbnailUrl && !info.thumbnail) info.thumbnail = vo.thumbnailUrl;
              if (vo.duration && !info.duration) info.duration = this._parseDuration(vo.duration);
              if (vo.name && info.title === 'Video') info.title = vo.name;
            }
          } catch (_) {}
        }
      }

      // Thumbnail fallback
      if (!info.thumbnail) {
        const ogImg = html.match(/<meta\s+property=["']og:image["']\s+content=["']([^"']+)["']/i);
        if (ogImg) info.thumbnail = ogImg[1];
      }

      // If nothing found, try oEmbed
      if (info.formats.length === 0) {
        const oembed = await this._fetchOEmbed(platform, url);
        if (oembed && oembed.thumbnail_url) info.thumbnail = oembed.thumbnail_url;
      }
    } catch (e) {
      console.warn(`Generic extraction error for ${platform}:`, e.message);
    }

    // Fallback to dummy formats if absolutely nothing
    if (info.formats.length === 0) {
      info.formats = this.getDefaultFormats(platform);
    }

    return [info];
  }

  // ------------------------------------------------------------------
  //  OEmbed fetcher (YouTube, Vimeo, Dailymotion, and generic discovery)
  // ------------------------------------------------------------------
  async _fetchOEmbed(platform, url) {
    const endpoints = {
      youtube: `https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`,
      vimeo: `https://vimeo.com/api/oembed.json?url=${encodeURIComponent(url)}`,
      dailymotion: `https://api.dailymotion.com/oembed?url=${encodeURIComponent(url)}`,
    };

    const endpoint = endpoints[platform];
    if (!endpoint) {
      // Try generic oEmbed discovery (not always reliable)
      return null;
    }

    try {
      const resp = await axios.get(endpoint, { timeout: 5000 });
      return resp.data;
    } catch {
      return null;
    }
  }

  _findVideoObjects(obj) {
    let results = [];
    if (!obj || typeof obj !== 'object') return results;
    if (obj['@type'] === 'VideoObject') results.push(obj);
    for (const key of Object.keys(obj)) {
      if (typeof obj[key] === 'object') {
        results = results.concat(this._findVideoObjects(obj[key]));
      }
    }
    return results;
  }

  _parseDuration(duration) {
    // ISO 8601 duration → seconds
    const match = duration.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
    if (!match) return 0;
    return (parseInt(match[1] || 0) * 3600) +
           (parseInt(match[2] || 0) * 60) +
           (parseInt(match[3] || 0));
  }

  // Direct media link wrapper
  _createDirectMediaInfo(url) {
    const ext = (url.split('.').pop() || '').split('?')[0];
    return {
      url,
      platform: 'direct',
      title: url.split('/').pop(),
      duration: 0,
      formats: [{
        url,
        quality: 'original',
        ext,
        resolution: 'unknown',
      }],
      thumbnail: '',
    };
  }

  // ------------------------------------------------------------------
  //  ORIGINAL METHODS (kept for external compatibility)
  // ------------------------------------------------------------------
  async getVideoInfo(url, platform) {
    // Redirect to new platform extraction
    return this.extractPlatformVideoInfo(url, platform);
  }

  getDefaultFormats(platform) {
    const formats = {
      youtube: [
        { quality: '4K', resolution: '2160p', bitrate: '100 Mbps' },
        { quality: 'Full HD', resolution: '1080p', bitrate: '50 Mbps' },
        { quality: 'HD', resolution: '720p', bitrate: '25 Mbps' },
        { quality: 'SD', resolution: '480p', bitrate: '10 Mbps' },
        { quality: 'Audio Only', resolution: 'audio', bitrate: '320 kbps' },
      ],
      vimeo: [
        { quality: '1080p', resolution: '1080p', bitrate: '50 Mbps' },
        { quality: '720p', resolution: '720p', bitrate: '25 Mbps' },
        { quality: '480p', resolution: '480p', bitrate: '10 Mbps' },
      ],
      tiktok: [
        { quality: 'High', resolution: '1080p', bitrate: '30 Mbps' },
        { quality: 'Medium', resolution: '720p', bitrate: '15 Mbps' },
        { quality: 'Low', resolution: '480p', bitrate: '8 Mbps' },
      ],
      twitch: [
        { quality: '1080p', resolution: '1080p', bitrate: '60 Mbps' },
        { quality: '720p', resolution: '720p', bitrate: '30 Mbps' },
        { quality: '480p', resolution: '480p', bitrate: '15 Mbps' },
        { quality: 'Audio', resolution: 'audio', bitrate: '128 kbps' },
      ],
      default: [
        { quality: 'Best', resolution: 'auto', bitrate: 'auto' },
        { quality: 'High', resolution: 'high', bitrate: 'high' },
        { quality: 'Medium', resolution: 'medium', bitrate: 'medium' },
        { quality: 'Low', resolution: 'low', bitrate: 'low' },
      ],
    };

    return formats[platform] || formats.default;
  }

  extractVideoUrl(html, url) {
    // Extract video source from HTML
    const srcMatch = html.match(/<source[^>]+src=["']([^"']+)["']/i);
    if (srcMatch) return srcMatch[1];

    // Check for direct video links
    const directMatch = html.match(/(https?:\/\/[^\s"'<>]*(?:\.mp4|\.webm|\.mkv|\.mov))/i);
    if (directMatch) return directMatch[1];

    return null;
  }

  async testVideoUrl(url) {
    try {
      const response = await axios.head(url, {
        timeout: 5000,
        headers: { 'User-Agent': 'Mozilla/5.0' },
      });
      return response.status === 200;
    } catch (error) {
      return false;
    }
  }
}

module.exports = VideoDetector;