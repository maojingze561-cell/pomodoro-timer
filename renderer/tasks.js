// Task Management
const TaskManager = {
  tasks: [],
  activeTaskId: null,

  async init() {
    if (window.electronAPI) {
      this.tasks = await window.electronAPI.storeGet('tasks');
      this.activeTaskId = await window.electronAPI.storeGet('activeTaskId') || null;
    }
    this.render();
  },

  async save() {
    if (window.electronAPI) {
      await window.electronAPI.storeSet('tasks', this.tasks);
      await window.electronAPI.storeSet('activeTaskId', this.activeTaskId);
    }
  },

  add(title) {
    const task = {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
      title,
      completed: false,
      createdAt: new Date().toISOString()
    };
    this.tasks.unshift(task);
    this.save();
    this.render();
  },

  toggle(id) {
    const task = this.tasks.find(t => t.id === id);
    if (task) {
      task.completed = !task.completed;
      this.save();
      this.render();
    }
  },

  remove(id) {
    this.tasks = this.tasks.filter(t => t.id !== id);
    if (this.activeTaskId === id) {
      this.activeTaskId = null;
    }
    this.save();
    this.render();
  },

  setActive(id) {
    this.activeTaskId = id;
    this.save();
    this.render();
  },

  clearCompleted() {
    this.tasks = this.tasks.filter(t => !t.completed);
    this.save();
    this.render();
  },

  render() {
    const list = document.getElementById('task-list');
    const activeName = document.getElementById('active-task-name');
    const completeBtn = document.getElementById('btn-complete-task');

    // Active task display
    if (this.activeTaskId) {
      const active = this.tasks.find(t => t.id === this.activeTaskId);
      activeName.textContent = active ? active.title : '—';
      completeBtn.style.display = active && !active.completed ? 'inline-block' : 'none';
    } else {
      activeName.textContent = '—';
      completeBtn.style.display = 'none';
    }

    // Complete active task button
    completeBtn.onclick = () => {
      if (this.activeTaskId) {
        this.toggle(this.activeTaskId);
      }
    };

    // Task list
    if (this.tasks.length === 0) {
      list.innerHTML = '<div class="empty-state">暂无任务，添加一个吧 ✨</div>';
      return;
    }

    list.innerHTML = this.tasks.map(task => `
      <li class="${task.completed ? 'completed' : ''}">
        <input type="checkbox" class="task-checkbox"
               ${task.completed ? 'checked' : ''}
               data-id="${task.id}">
        <span class="task-title">${this._escape(task.title)}</span>
        <button class="task-delete" data-id="${task.id}" title="删除">🗑</button>
      </li>
    `).join('');

    // Click on task title to set as active
    list.querySelectorAll('.task-title').forEach(el => {
      el.style.cursor = 'pointer';
      el.addEventListener('click', (e) => {
        const id = e.target.parentElement.querySelector('.task-delete').dataset.id;
        this.setActive(id);
      });
    });

    // Checkboxes
    list.querySelectorAll('.task-checkbox').forEach(cb => {
      cb.addEventListener('change', (e) => {
        this.toggle(e.target.dataset.id);
      });
    });

    // Delete buttons
    list.querySelectorAll('.task-delete').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.remove(e.target.dataset.id);
      });
    });
  },

  _escape(str) {
    const div = document.createElement('div');
    div.textContent = str;
    return div.innerHTML;
  }
};
