// Main Application Controller
const App = {
  currentTab: 'timer',

  async init() {
    // Init settings first
    await SettingsManager.init();
    PomodoroTimer.updateSettings(SettingsManager.getSettings());
    await TaskManager.init();

    // Setup event listeners
    this._setupTabs();
    this._setupControls();
    this._setupTitleBar();
    this._setupSettings();

    // Start UI update loop
    this._render();
    setInterval(() => this._updateTray(), 5000);
  },

  _setupTabs() {
    document.querySelectorAll('#tabs .tab').forEach(tab => {
      tab.addEventListener('click', () => {
        const tabName = tab.dataset.tab;
        this.switchTab(tabName);
      });
    });
  },

  switchTab(name) {
    this.currentTab = name;

    document.querySelectorAll('#tabs .tab').forEach(t => {
      t.classList.toggle('active', t.dataset.tab === name);
    });
    document.querySelectorAll('.page').forEach(p => {
      p.classList.toggle('active', p.id === `page-${name}`);
    });

    if (name === 'stats') StatsManager.load();
    if (name === 'tasks') TaskManager.render();
    if (name === 'settings') SettingsManager.applyUI();
  },

  _setupControls() {
    document.getElementById('btn-start').addEventListener('click', () => {
      PomodoroTimer.start();
      this._render();
    });

    document.getElementById('btn-pause').addEventListener('click', () => {
      PomodoroTimer.pause();
      this._render();
    });

    document.getElementById('btn-reset').addEventListener('click', () => {
      PomodoroTimer.reset();
      this._render();
    });

    document.getElementById('btn-skip').addEventListener('click', () => {
      PomodoroTimer.skip();
      this._render();
    });

    document.getElementById('btn-add-task').addEventListener('click', () => {
      const input = document.getElementById('task-input');
      const title = input.value.trim();
      if (title) {
        TaskManager.add(title);
        input.value = '';
      }
    });

    document.getElementById('task-input').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        const title = e.target.value.trim();
        if (title) {
          TaskManager.add(title);
          e.target.value = '';
        }
      }
    });

    // Ring click to start/pause
    document.getElementById('timer-ring').addEventListener('click', () => {
      const state = PomodoroTimer.getState();
      if (state === 'RUNNING' || state === 'BREAK_RUNNING') {
        PomodoroTimer.pause();
      } else if (state === 'IDLE' || state === 'PAUSED' || state === 'BREAK_PAUSED') {
        PomodoroTimer.start();
      }
      this._render();
    });
  },

  _setupSettings() {
    document.getElementById('btn-save-settings').addEventListener('click', async () => {
      await SettingsManager.save();
      PomodoroTimer.updateSettings(SettingsManager.getSettings());
      if (PomodoroTimer.getState() === 'IDLE') {
        this._render();
      }
      // Show feedback
      const btn = document.getElementById('btn-save-settings');
      const original = btn.textContent;
      btn.textContent = '✓ 已保存';
      btn.style.background = '#2ECC71';
      setTimeout(() => {
        btn.textContent = original;
        btn.style.background = '';
      }, 1500);
    });

    // Live theme toggle
    document.getElementById('setting-theme').addEventListener('change', async () => {
      await SettingsManager.save();
      PomodoroTimer.updateSettings(SettingsManager.getSettings());
    });
  },

  _setupTitleBar() {
    document.getElementById('btn-minimize').addEventListener('click', () => {
      if (window.electronAPI) {
        window.electronAPI.storeGet('_minimize').then(() => {});
      }
    });

    document.getElementById('btn-close').addEventListener('click', () => {
      window.close();
    });
  },

  _render() {
    const state = PomodoroTimer.getState();
    const timeLeft = PomodoroTimer.getTimeLeft();
    const totalTime = PomodoroTimer.getTotalTime();
    const sessionType = PomodoroTimer.getSessionType();
    const completed = PomodoroTimer.getCompletedPomodoros();

    // Timer display
    document.getElementById('timer-display').textContent = PomodoroTimer.formatTime(timeLeft);

    // Session type indicator
    const typeEl = document.getElementById('session-type');
    typeEl.textContent = PomodoroTimer.getSessionLabel();
    typeEl.className = sessionType !== 'work' ? 'break' : '';

    // Session count
    const countEl = document.getElementById('session-count');
    if (sessionType === 'work') {
      countEl.textContent = completed > 0 ? `已完成 ${completed} 个番茄` : '';
    } else {
      const nextWork = completed + 1;
      countEl.textContent = `第 ${nextWork} 个番茄即将开始`;
    }

    // Ring progress
    const ring = document.getElementById('ring-circle');
    const circumference = 2 * Math.PI * 90; // ~565.48
    const progress = totalTime > 0 ? timeLeft / totalTime : 1;
    ring.style.strokeDasharray = circumference;
    ring.style.strokeDashoffset = circumference * (1 - progress);
    ring.className = 'ring-progress' + (sessionType !== 'work' ? ' break-ring' : '');

    // Buttons
    const btnStart = document.getElementById('btn-start');
    const btnPause = document.getElementById('btn-pause');
    const btnReset = document.getElementById('btn-reset');
    const btnSkip = document.getElementById('btn-skip');

    const isRunning = state === 'RUNNING' || state === 'BREAK_RUNNING';
    const isPaused = state === 'PAUSED' || state === 'BREAK_PAUSED';
    const isIdle = state === 'IDLE';

    btnStart.style.display = isRunning ? 'none' : 'inline-block';
    btnPause.style.display = isRunning ? 'inline-block' : 'none';
    btnReset.style.display = isIdle ? 'none' : 'inline-block';
    btnSkip.style.display = isRunning || isPaused ? 'inline-block' : 'none';

    if (isPaused) {
      btnStart.textContent = '继续';
    } else if (isIdle && sessionType !== 'work') {
      btnStart.textContent = '开始休息';
    } else if (isIdle) {
      btnStart.textContent = '开始';
    }

    // Update tray
    this._updateTray();
  },

  async _updateTray() {
    if (!window.electronAPI) return;
    const state = PomodoroTimer.getState();
    const sessionType = PomodoroTimer.getSessionType();
    const timeLeft = PomodoroTimer.getTimeLeft();

    let trayStatus = 'idle';
    if (state === 'RUNNING') trayStatus = 'running';
    else if (state === 'BREAK_RUNNING') trayStatus = 'break';

    const label = sessionType === 'work' ? '🍅' : '☕';
    const timeStr = PomodoroTimer.formatTime(timeLeft);

    await window.electronAPI.updateTray(
      trayStatus,
      `番茄钟 - ${PomodoroTimer.getSessionLabel()} [${timeStr}]`
    );
  }
};

// Boot
document.addEventListener('DOMContentLoaded', () => App.init());

// Re-render on timer ticks - poll approach since timer.js doesn't have events
setInterval(() => {
  const state = PomodoroTimer.getState();
  if (state === 'RUNNING' || state === 'BREAK_RUNNING') {
    App._render();
  }
}, 500);
