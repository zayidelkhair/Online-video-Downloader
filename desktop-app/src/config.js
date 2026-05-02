const fs = require('fs');
const path = require('path');
const { app } = require('electron');

class Config {
  constructor() {
    this.configDir = path.join(app.getPath('userData'), 'config');
    this.configFile = path.join(this.configDir, 'settings.json');
    this.ensureConfigDir();
  }

  ensureConfigDir() {
    if (!fs.existsSync(this.configDir)) {
      fs.mkdirSync(this.configDir, { recursive: true });
    }
  }

  getDefaultSettings() {
    return {
      downloadFolder: path.join(app.getPath('downloads'), 'VideoDownloads'),
      defaultQuality: 'best',
      maxConcurrentDownloads: 3,
      showNotifications: true,
      autoOpen: false,
      autoShutdown: false,
      proxyEnabled: false,
      proxyUrl: '',
      theme: 'dark',
      language: 'en',
      extensions: {
        chromeEnabled: true,
        firefoxEnabled: false,
        edgeEnabled: true,
      },
    };
  }

  loadSettings() {
    try {
      if (fs.existsSync(this.configFile)) {
        const data = fs.readFileSync(this.configFile, 'utf8');
        return { ...this.getDefaultSettings(), ...JSON.parse(data) };
      }
    } catch (error) {
      console.error('Error loading settings:', error);
    }
    return this.getDefaultSettings();
  }

  saveSettings(settings) {
    try {
      this.ensureConfigDir();
      const merged = { ...this.loadSettings(), ...settings };
      fs.writeFileSync(this.configFile, JSON.stringify(merged, null, 2));
      return { success: true };
    } catch (error) {
      console.error('Error saving settings:', error);
      return { success: false, error: error.message };
    }
  }

  getSetting(key) {
    const settings = this.loadSettings();
    return settings[key];
  }

  setSetting(key, value) {
    const settings = this.loadSettings();
    settings[key] = value;
    return this.saveSettings(settings);
  }
}

module.exports = {
  loadSettings: () => new Config().loadSettings(),
  saveSettings: (settings) => new Config().saveSettings(settings),
  getSetting: (key) => new Config().getSetting(key),
  setSetting: (key, value) => new Config().setSetting(key, value),
};
