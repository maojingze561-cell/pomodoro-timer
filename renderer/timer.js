// Pomodoro Timer - Core Logic
const PomodoroTimer = {
  state: 'IDLE', // IDLE | RUNNING | PAUSED | BREAK_RUNNING | BREAK_PAUSED
  sessionType: 'work', // work | shortBreak | longBreak
  completedPomodoros: 0,
  timeLeft: 0,
  totalTime: 0,
  intervalId: null,
  settings: {
    workDuration: 25,
    shortBreakDuration: 5,
    longBreakDuration: 15,
    longBreakInterval: 4,
    autoStart: false,
    soundEnabled: true,
    notifyEnabled: true,
    volume: 80
  },

  // Audio - generate sounds with Web Audio API
  audioCtx: null,

  initAudio() {
    if (!this.audioCtx) {
      this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
  },

  playBell() {
    if (!this.settings.soundEnabled) return;
    try {
      this.initAudio();
      const ctx = this.audioCtx;
      const now = ctx.currentTime;

      // Triple beep
      [0, 0.3, 0.6].forEach((delay, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.type = 'sine';
        osc.frequency.value = i === 0 ? 880 : i === 1 ? 1100 : 1320;
        gain.gain.setValueAtTime(this.settings.volume / 100 * 0.3, now + delay);
        gain.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.2);
        osc.start(now + delay);
        osc.stop(now + delay + 0.25);
      });
    } catch (e) { /* audio not available */ }
  },

  playTick() {
    if (!this.settings.soundEnabled) return;
    try {
      this.initAudio();
      const ctx = this.audioCtx;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.value = 600;
      gain.gain.setValueAtTime(this.settings.volume / 100 * 0.1, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
      osc.start(now);
      osc.stop(now + 0.1);
    } catch (e) { /* audio not available */ }
  },

  async playAlarm() {
    // Play bell 2 times for emphasis
    this.playBell();
    setTimeout(() => this.playBell(), 1000);

    if (this.settings.notifyEnabled && window.electronAPI) {
      const typeLabel = this.sessionType === 'work' ? '专注完成！' : '休息结束！';
      const body = this.sessionType === 'work' ?
        `完成了 ${this.settings.workDuration} 分钟专注，休息一下吧。` :
        '休息时间结束，开始新的专注吧！';
      await window.electronAPI.notify(typeLabel, body);
    }
  },

  updateSettings(settings) {
    this.settings = { ...this.settings, ...settings };
    if (this.state === 'IDLE') {
      this.timeLeft = this.settings.workDuration * 60;
      this.totalTime = this.timeLeft;
    }
  },

  getSessionLabel() {
    if (this.sessionType === 'work') return '🍅 专注';
    if (this.sessionType === 'shortBreak') return '☕ 短休息';
    return '🌴 长休息';
  },

  getTimeLeft() {
    return this.timeLeft;
  },

  getTotalTime() {
    return this.totalTime;
  },

  getState() {
    return this.state;
  },

  getSessionType() {
    return this.sessionType;
  },

  getCompletedPomodoros() {
    return this.completedPomodoros;
  },

  start() {
    if (this.state === 'RUNNING' || this.state === 'BREAK_RUNNING') return;

    if (this.state === 'IDLE') {
      this.sessionType = 'work';
      this.timeLeft = this.settings.workDuration * 60;
      this.totalTime = this.timeLeft;
      this.state = 'RUNNING';
    } else if (this.state === 'PAUSED') {
      this.state = 'RUNNING';
    } else if (this.state === 'BREAK_PAUSED') {
      this.state = 'BREAK_RUNNING';
    }

    this._tick();
    this.intervalId = setInterval(() => this._tick(), 1000);
  },

  pause() {
    if (this.state === 'RUNNING') {
      this.state = 'PAUSED';
    } else if (this.state === 'BREAK_RUNNING') {
      this.state = 'BREAK_PAUSED';
    }
    clearInterval(this.intervalId);
    this.intervalId = null;
  },

  reset() {
    clearInterval(this.intervalId);
    this.intervalId = null;
    this.state = 'IDLE';
    this.sessionType = 'work';
    this.timeLeft = this.settings.workDuration * 60;
    this.totalTime = this.timeLeft;
  },

  skip() {
    clearInterval(this.intervalId);
    this.intervalId = null;
    this._onSessionComplete();
  },

  _tick() {
    if (this.timeLeft > 0) {
      this.timeLeft--;
      if (this.timeLeft <= 3 && this.timeLeft > 0) {
        this.playTick();
      }
    }
    if (this.timeLeft <= 0) {
      clearInterval(this.intervalId);
      this.intervalId = null;
      this._onSessionComplete();
    }
  },

  async _onSessionComplete() {
    if (this.sessionType === 'work') {
      this.completedPomodoros++;
      this._saveHistory('work', this.settings.workDuration, true);
      await this.playAlarm();

      // Determine next session
      if (this.completedPomodoros % this.settings.longBreakInterval === 0) {
        this.sessionType = 'longBreak';
        this.timeLeft = this.settings.longBreakDuration * 60;
      } else {
        this.sessionType = 'shortBreak';
        this.timeLeft = this.settings.shortBreakDuration * 60;
      }
      this.totalTime = this.timeLeft;
      this.state = this.settings.autoStart ? 'BREAK_RUNNING' : 'IDLE';
    } else {
      this._saveHistory(this.sessionType, Math.round(this.totalTime / 60) - Math.round(this.timeLeft / 60), true);
      await this.playAlarm();

      this.sessionType = 'work';
      this.timeLeft = this.settings.workDuration * 60;
      this.totalTime = this.timeLeft;
      this.state = this.settings.autoStart ? 'RUNNING' : 'IDLE';
    }

    if (this.state === 'BREAK_RUNNING' || this.state === 'RUNNING') {
      this._tick();
      this.intervalId = setInterval(() => this._tick(), 1000);
    }
  },

  _saveHistory(type, duration, completed) {
    const today = new Date().toISOString().split('T')[0];
    if (window.electronAPI) {
      window.electronAPI.storeGet('history').then(history => {
        history.push({ date: today, type, duration, completed, time: Date.now() });
        // Keep last 365 days
        const cutoff = Date.now() - 365 * 24 * 60 * 60 * 1000;
        history = history.filter(h => h.time > cutoff);
        window.electronAPI.storeSet('history', history);
      });
    }
  },

  formatTime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
};
