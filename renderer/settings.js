// Settings Manager
const SettingsManager = {
  settings: {
    workDuration: 25,
    shortBreakDuration: 5,
    longBreakDuration: 15,
    longBreakInterval: 4,
    autoStart: false,
    soundEnabled: true,
    notifyEnabled: true,
    theme: 'light',
    volume: 80
  },

  async init() {
    if (window.electronAPI) {
      const saved = await window.electronAPI.storeGet('settings');
      if (saved) {
        this.settings = { ...this.settings, ...saved };
      }
    }
    this.applyUI();
    this.applyTheme();
  },

  applyUI() {
    const s = this.settings;
    document.getElementById('setting-work').value = s.workDuration;
    document.getElementById('setting-short-break').value = s.shortBreakDuration;
    document.getElementById('setting-long-break').value = s.longBreakDuration;
    document.getElementById('setting-interval').value = s.longBreakInterval;
    document.getElementById('setting-auto-start').checked = s.autoStart;
    document.getElementById('setting-notify').checked = s.notifyEnabled;
    document.getElementById('setting-sound').checked = s.soundEnabled;
    document.getElementById('setting-theme').checked = s.theme === 'dark';
  },

  applyTheme() {
    const isDark = this.settings.theme === 'dark';
    document.documentElement.setAttribute('data-theme', isDark ? 'dark' : 'light');
  },

  async save() {
    this.settings.workDuration = parseInt(document.getElementById('setting-work').value) || 25;
    this.settings.shortBreakDuration = parseInt(document.getElementById('setting-short-break').value) || 5;
    this.settings.longBreakDuration = parseInt(document.getElementById('setting-long-break').value) || 15;
    this.settings.longBreakInterval = parseInt(document.getElementById('setting-interval').value) || 4;
    this.settings.autoStart = document.getElementById('setting-auto-start').checked;
    this.settings.notifyEnabled = document.getElementById('setting-notify').checked;
    this.settings.soundEnabled = document.getElementById('setting-sound').checked;
    this.settings.theme = document.getElementById('setting-theme').checked ? 'dark' : 'light';

    // Clamp values
    this.settings.workDuration = Math.max(1, Math.min(120, this.settings.workDuration));
    this.settings.shortBreakDuration = Math.max(1, Math.min(30, this.settings.shortBreakDuration));
    this.settings.longBreakDuration = Math.max(1, Math.min(60, this.settings.longBreakDuration));
    this.settings.longBreakInterval = Math.max(1, Math.min(10, this.settings.longBreakInterval));

    if (window.electronAPI) {
      await window.electronAPI.storeSet('settings', this.settings);
    }

    this.applyTheme();
    // Update timer with new settings
    PomodoroTimer.updateSettings(this.settings);
    this.applyUI();

    return this.settings;
  },

  getSettings() {
    return { ...this.settings };
  }
};
