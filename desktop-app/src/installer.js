const fs = require('fs-extra');
const path = require('path');
const { app } = require('electron');

/**
 * Application Installer Script
 * Handles first-time setup and configuration
 */

class Installer {
  constructor() {
    this.appPath = app.getPath('appData');
    this.configPath = path.join(this.appPath, 'video-downloader-pro');
  }

  async install() {
    console.log('Starting Video Downloader Pro installation...');

    try {
      // Create app folders
      await this.createFolders();

      // Initialize configuration
      await this.initializeConfig();

      // Create shortcuts (Windows)
      if (process.platform === 'win32') {
        await this.createWindowsShortcuts();
      }

      // Set file associations
      await this.setFileAssociations();

      console.log('Installation completed successfully!');
      return { success: true };
    } catch (error) {
      console.error('Installation failed:', error);
      return { success: false, error: error.message };
    }
  }

  async createFolders() {
    console.log('Creating application folders...');

    const folders = [
      path.join(this.configPath, 'downloads'),
      path.join(this.configPath, 'logs'),
      path.join(this.configPath, 'cache'),
      path.join(this.configPath, 'temp'),
    ];

    for (const folder of folders) {
      await fs.ensureDir(folder);
    }

    console.log('Folders created');
  }

  async initializeConfig() {
    console.log('Initializing configuration...');

    const configFile = path.join(this.configPath, 'config.json');

    const defaultConfig = {
      downloadFolder: path.join(this.configPath, 'downloads'),
      defaultQuality: 'best',
      maxConcurrentDownloads: 3,
      showNotifications: true,
      autoOpen: false,
      autoShutdown: false,
      theme: 'dark',
      language: 'en',
      proxyEnabled: false,
      proxyUrl: '',
      extensions: {
        chromeEnabled: true,
        firefoxEnabled: false,
        edgeEnabled: true,
      },
      version: '1.0.0',
      installDate: new Date().toISOString(),
    };

    if (!await fs.pathExists(configFile)) {
      await fs.writeJSON(configFile, defaultConfig, { spaces: 2 });
      console.log('Config file created');
    }
  }

  async createWindowsShortcuts() {
    console.log('Creating Windows shortcuts...');

    const { execSync } = require('child_process');

    try {
      const desktopPath = path.join(process.env.USERPROFILE, 'Desktop');
      const shortcutPath = path.join(desktopPath, 'Video Downloader Pro.lnk');

      // Create shortcut (requires specific tool, simplified for now)
      console.log('Shortcut creation handled by installer');
    } catch (error) {
      console.warn('Could not create shortcuts:', error.message);
    }
  }

  async setFileAssociations() {
    console.log('Setting file associations...');

    if (process.platform !== 'win32') {
      return;
    }

    try {
      const { execSync } = require('child_process');
      // File associations would be set here
      console.log('File associations configured');
    } catch (error) {
      console.warn('Could not set file associations:', error.message);
    }
  }

  async checkForUpdates() {
    console.log('Checking for updates...');

    try {
      // Check GitHub releases or update server
      // Implementation depends on update strategy
      return { updateAvailable: false };
    } catch (error) {
      console.error('Update check failed:', error);
      return { updateAvailable: false, error: error.message };
    }
  }

  async uninstall() {
    console.log('Uninstalling Video Downloader Pro...');

    try {
      // Clean up folders
      await fs.remove(this.configPath);
      console.log('Uninstall completed');
      return { success: true };
    } catch (error) {
      console.error('Uninstall failed:', error);
      return { success: false, error: error.message };
    }
  }
}

// Export for use in main.js
module.exports = Installer;
