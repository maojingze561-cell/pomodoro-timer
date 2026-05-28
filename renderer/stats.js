// Statistics
const StatsManager = {

  async init() {
    await this.load();
  },

  async load() {
    if (!window.electronAPI) return;
    const history = await window.electronAPI.storeGet('history');

    // Count today's completed work sessions
    const today = new Date().toISOString().split('T')[0];
    const todayWork = history.filter(h => h.date === today && h.type === 'work' && h.completed);
    const todayMinutes = todayWork.reduce((sum, h) => sum + h.duration, 0);
    const todayPomodoros = todayWork.length;

    // Total count
    const allWork = history.filter(h => h.type === 'work' && h.completed);
    const totalPomodoros = allWork.length;

    document.getElementById('stat-today-pomodoros').textContent = todayPomodoros;
    document.getElementById('stat-today-minutes').textContent = todayMinutes;
    document.getElementById('stat-total-pomodoros').textContent = totalPomodoros;

    // Weekly chart
    this.renderChart(history);

    // History list
    this.renderHistory(history);
  },

  renderChart(history) {
    const canvas = document.getElementById('chart-weekly');
    const ctx = canvas.getContext('2d');
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';

    // Get parent container dimensions
    const container = canvas.parentElement;
    const dpr = window.devicePixelRatio || 1;
    const width = container.clientWidth;
    const height = container.clientHeight;

    canvas.width = width * dpr;
    canvas.height = height * dpr;
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    ctx.scale(dpr, dpr);

    // Last 7 days
    const days = [];
    const values = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dateStr = d.toISOString().split('T')[0];
      const dayLabel = ['日', '一', '二', '三', '四', '五', '六'][d.getDay()];
      days.push(`周${dayLabel}`);

      const dayWork = history.filter(h => h.date === dateStr && h.type === 'work' && h.completed);
      values.push(dayWork.reduce((sum, h) => sum + h.duration, 0));
    }

    const maxVal = Math.max(...values, 25);
    const yMax = Math.ceil(maxVal / 25) * 25;
    const padLeft = 35, padRight = 10, padTop = 10, padBottom = 25;
    const chartW = width - padLeft - padRight;
    const chartH = height - padTop - padBottom;

    // Clear
    ctx.clearRect(0, 0, width, height);

    // Colors
    const textColor = isDark ? '#A0A0A0' : '#636E72';
    const gridColor = isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)';
    const barColor = isDark ? 'rgba(231, 76, 60, 0.6)' : 'rgba(231, 76, 60, 0.3)';
    const barBorder = '#E74C3C';

    // Y-axis grid and labels
    ctx.strokeStyle = gridColor;
    ctx.lineWidth = 1;
    ctx.fillStyle = textColor;
    ctx.font = '10px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.textAlign = 'right';

    const steps = 5;
    for (let i = 0; i <= steps; i++) {
      const y = padTop + (chartH / steps) * i;
      const val = yMax - (yMax / steps) * i;

      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(width - padRight, y);
      ctx.stroke();

      ctx.fillText(Math.round(val), padLeft - 6, y + 3);
    }

    // Bars
    const barWidth = Math.min(28, (chartW / days.length) * 0.6);
    const gap = chartW / days.length;

    days.forEach((day, i) => {
      const x = padLeft + gap * i + (gap - barWidth) / 2;
      const barH = (values[i] / yMax) * chartH;
      const y = padTop + chartH - barH;

      ctx.fillStyle = barColor;
      ctx.strokeStyle = barBorder;
      ctx.lineWidth = 1;

      // Rounded rect
      const r = 4;
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + barWidth - r, y);
      ctx.quadraticCurveTo(x + barWidth, y, x + barWidth, y + r);
      ctx.lineTo(x + barWidth, y + barH);
      ctx.lineTo(x, y + barH);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Value on top
      if (values[i] > 0) {
        ctx.fillStyle = textColor;
        ctx.textAlign = 'center';
        ctx.font = '9px -apple-system, BlinkMacSystemFont, sans-serif';
        ctx.fillText(values[i], x + barWidth / 2, y - 4);
      }

      // X-axis label
      ctx.fillStyle = textColor;
      ctx.textAlign = 'center';
      ctx.font = '10px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillText(day, x + barWidth / 2, padTop + chartH + 15);
    });
  },

  renderHistory(history) {
    const container = document.getElementById('history-items');
    const recent = history.slice().sort((a, b) => b.time - a.time).slice(0, 20);

    if (recent.length === 0) {
      container.innerHTML = '<div class="empty-state">暂无记录，开始你的第一个番茄吧 🍅</div>';
      return;
    }

    container.innerHTML = recent.map(h => {
      const typeLabel = h.type === 'work' ? '🍅 专注' :
                        h.type === 'shortBreak' ? '☕ 短休息' : '🌴 长休息';
      const dateStr = new Date(h.time).toLocaleString('zh-CN', {
        month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
      });
      return `
        <div class="history-row">
          <span class="h-type ${h.type === 'work' ? 'work' : 'break'}">${typeLabel} · ${h.duration}分钟</span>
          <span class="h-time">${dateStr}</span>
        </div>
      `;
    }).join('');
  }
};
