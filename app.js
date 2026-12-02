(() => {
  'use strict';

  const STATUSES = ['Wishlist', 'Applied', 'Interview', 'Offer', 'Rejected'];
  const ACTIVE = ['Applied', 'Interview'];
  const STORE_KEY = 'jobtrail.v1';
  const THEME_KEY = 'jobtrail.theme';
  const FOLLOW_UP_DAYS = 7;

  const $ = (sel, el = document) => el.querySelector(sel);

  // ---------- helpers ----------
  const uid = () =>
    (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2);

  const esc = (s) =>
    String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const localISO = (d = new Date()) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const parseDate = (s) => (s ? new Date(s + 'T00:00:00') : null);

  const daysUntil = (dateStr) => {
    const d = parseDate(dateStr);
    if (!d) return null;
    const t = parseDate(localISO());
    return Math.round((d - t) / 86400000);
  };

  const addDays = (dateStr, n) => {
    const d = parseDate(dateStr) || new Date();
    d.setDate(d.getDate() + n);
    return localISO(d);
  };

  const mondayOf = (d) => {
    const x = new Date(d);
    const day = (x.getDay() + 6) % 7; // Monday = 0
    x.setDate(x.getDate() - day);
    x.setHours(0, 0, 0, 0);
    return x;
  };

  const isSafeUrl = (u) => {
    try {
      const p = new URL(u);
      return p.protocol === 'http:' || p.protocol === 'https:';
    } catch {
      return false;
    }
  };

  // ---------- storage ----------
  let apps = load();

  function load() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      const data = raw ? JSON.parse(raw) : [];
      return Array.isArray(data) ? data.filter(isValidApp) : [];
    } catch {
      return [];
    }
  }

  function save() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(apps));
    } catch {
      alert('Could not save to browser storage. Export your data to be safe.');
    }
  }

  function isValidApp(a) {
    return a && typeof a === 'object' && typeof a.company === 'string' && typeof a.role === 'string' &&
      STATUSES.includes(a.status);
  }

  // ---------- state ----------
  let query = '';
  let editingId = null;

  // ---------- rendering ----------
  function matches(a) {
    if (!query) return true;
    const hay = [a.company, a.role, a.location, a.notes, a.salary].join(' ').toLowerCase();
    return hay.includes(query);
  }

  function render() {
    renderEmpty();
    renderStats();
    renderReminders();
    renderBoard();
    renderWeekly();
  }

  function renderEmpty() {
    $('#empty').hidden = apps.length > 0;
  }

  function renderStats() {
    const total = apps.length;
    const applied = apps.filter((a) => a.status !== 'Wishlist');
    const interviews = apps.filter((a) => a.status === 'Interview' || a.status === 'Offer').length;
    const offers = apps.filter((a) => a.status === 'Offer').length;
    const pct = (n, d) => (d ? Math.round((n / d) * 100) + '%' : '–');
    const due = apps.filter((a) => ACTIVE.includes(a.status) && a.followUp && daysUntil(a.followUp) <= 0).length;

    const items = [
      ['Total tracked', total],
      ['Applied', applied.length],
      ['Interview rate', pct(interviews, applied.length)],
      ['Offer rate', pct(offers, applied.length)],
      ['Follow-ups due', due],
    ];
    $('#stats').innerHTML = items
      .map(([label, value]) => `<div class="stat"><div class="value">${esc(value)}</div><div class="label">${esc(label)}</div></div>`)
      .join('');
  }

  function renderReminders() {
    const el = $('#reminders');
    const list = apps
      .filter((a) => ACTIVE.includes(a.status) && a.followUp && daysUntil(a.followUp) <= 3)
      .sort((a, b) => a.followUp.localeCompare(b.followUp));
    if (!list.length) {
      el.hidden = true;
      el.innerHTML = '';
      return;
    }
    el.hidden = false;
    el.innerHTML =
      '<h2>Follow-up reminders</h2><ul>' +
      list
        .map((a) => {
          const d = daysUntil(a.followUp);
          const when = d < 0 ? `${-d} day${d === -1 ? '' : 's'} overdue` : d === 0 ? 'due today' : `in ${d} day${d === 1 ? '' : 's'}`;
          return `<li><strong>${esc(a.company)}</strong> – ${esc(a.role)} <span class="tag ${d < 0 ? 'overdue' : 'soon'}">${when}</span>
            <button class="ghost" data-snooze="${esc(a.id)}">Snooze 3 days</button>
            <button class="ghost" data-open="${esc(a.id)}">Open</button></li>`;
        })
        .join('') +
      '</ul>';
  }

  function cardHTML(a) {
    const tags = [];
    if (a.location) tags.push(`<span class="tag">${esc(a.location)}</span>`);
    if (a.salary) tags.push(`<span class="tag">${esc(a.salary)}</span>`);
    if (a.dateApplied) tags.push(`<span class="tag">Applied ${esc(a.dateApplied)}</span>`);
    if (a.followUp && ACTIVE.includes(a.status)) {
      const d = daysUntil(a.followUp);
      if (d < 0) tags.push(`<span class="tag overdue">Follow up overdue ${-d}d</span>`);
      else if (d === 0) tags.push('<span class="tag soon">Follow up today</span>');
      else if (d <= 3) tags.push(`<span class="tag soon">Follow up in ${d}d</span>`);
      else tags.push(`<span class="tag">Follow up ${esc(a.followUp)}</span>`);
    }
    const link = a.link && isSafeUrl(a.link)
      ? `<div><a href="${esc(a.link)}" target="_blank" rel="noopener noreferrer">View posting ↗</a></div>`
      : '';
    return `<article class="card" draggable="true" data-id="${esc(a.id)}" tabindex="0" aria-label="${esc(a.company)} – ${esc(a.role)}">
      <div class="company">${esc(a.company)}</div>
      <div class="role">${esc(a.role)}</div>
      <div class="meta">${tags.join('')}</div>
      ${link}
    </article>`;
  }

  function renderBoard() {
    $('#board').innerHTML = STATUSES.map((status) => {
      const items = apps
        .filter((a) => a.status === status && matches(a))
        .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''));
      return `<div class="column" data-status="${status}">
        <header style="--c: var(--${status})"><span>${status}</span><span class="count">${items.length}</span></header>
        <div class="cards">${items.map(cardHTML).join('')}</div>
      </div>`;
    }).join('');
  }

  function renderWeekly() {
    const WEEKS = 8;
    const thisMonday = mondayOf(new Date());
    const buckets = [];
    for (let i = WEEKS - 1; i >= 0; i--) {
      const d = new Date(thisMonday);
      d.setDate(d.getDate() - i * 7);
      buckets.push({ start: d, count: 0 });
    }
    apps.forEach((a) => {
      const d = parseDate(a.dateApplied);
      if (!d) return;
      const m = mondayOf(d).getTime();
      const b = buckets.find((x) => x.start.getTime() === m);
      if (b) b.count++;
    });
    const max = Math.max(1, ...buckets.map((b) => b.count));
    $('#weekly').innerHTML = buckets
      .map((b) => {
        const label = b.start.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
        const h = Math.round((b.count / max) * 100);
        return `<div class="bar-wrap"><span>${b.count}</span><div class="bar" style="height:${h}%" title="${b.count} application(s) in week of ${label}"></div><span>${esc(label)}</span></div>`;
      })
      .join('');
  }

  // ---------- dialog ----------
  const dialog = $('#dialog');
  const form = $('#form');

  function openDialog(id) {
    editingId = id || null;
    const a = id ? apps.find((x) => x.id === id) : null;
    $('#dialogTitle').textContent = a ? 'Edit application' : 'Add application';
    $('#deleteBtn').hidden = !a;
    form.reset();
    const f = form.elements;
    f.status.value = a ? a.status : 'Applied';
    f.company.value = a?.company || '';
    f.role.value = a?.role || '';
    f.location.value = a?.location || '';
    f.salary.value = a?.salary || '';
    f.link.value = a?.link || '';
    f.dateApplied.value = a?.dateApplied || (a ? '' : localISO());
    f.followUp.value = a?.followUp || '';
    f.notes.value = a?.notes || '';
    dialog.showModal();
    f.company.focus();
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const f = form.elements;
    const company = f.company.value.trim();
    const role = f.role.value.trim();
    if (!company || !role) return;
    if (f.link.value && !isSafeUrl(f.link.value.trim())) {
      alert('Please enter a valid http(s) link.');
      return;
    }
    const data = {
      company,
      role,
      status: f.status.value,
      location: f.location.value.trim(),
      salary: f.salary.value.trim(),
      link: f.link.value.trim(),
      dateApplied: f.dateApplied.value,
      followUp: f.followUp.value,
      notes: f.notes.value.trim(),
      updatedAt: new Date().toISOString(),
    };
    if (data.status === 'Applied' && !data.followUp) {
      data.followUp = addDays(data.dateApplied || localISO(), FOLLOW_UP_DAYS);
    }
    if (editingId) {
      const i = apps.findIndex((x) => x.id === editingId);
      if (i >= 0) apps[i] = { ...apps[i], ...data };
    } else {
      apps.push({ id: uid(), createdAt: new Date().toISOString(), ...data });
    }
    save();
    dialog.close();
    render();
  });

  $('#cancelBtn').addEventListener('click', () => dialog.close());
  $('#deleteBtn').addEventListener('click', () => {
    if (!editingId) return;
    const a = apps.find((x) => x.id === editingId);
    if (a && confirm(`Delete ${a.company} – ${a.role}?`)) {
      apps = apps.filter((x) => x.id !== editingId);
      save();
      dialog.close();
      render();
    }
  });

  // ---------- board interactions ----------
  const board = $('#board');

  board.addEventListener('click', (e) => {
    if (e.target.closest('a')) return;
    const card = e.target.closest('.card');
    if (card) openDialog(card.dataset.id);
  });

  board.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.classList.contains('card')) openDialog(e.target.dataset.id);
  });

  board.addEventListener('dragstart', (e) => {
    const card = e.target.closest('.card');
    if (!card) return;
    e.dataTransfer.setData('text/plain', card.dataset.id);
    e.dataTransfer.effectAllowed = 'move';
    card.classList.add('dragging');
  });
  board.addEventListener('dragend', () => {
    document.querySelectorAll('.dragging, .drag-over').forEach((el) => el.classList.remove('dragging', 'drag-over'));
  });
  board.addEventListener('dragover', (e) => {
    const col = e.target.closest('.column');
    if (!col) return;
    e.preventDefault();
    col.classList.add('drag-over');
  });
  board.addEventListener('dragleave', (e) => {
    const col = e.target.closest('.column');
    if (col && !col.contains(e.relatedTarget)) col.classList.remove('drag-over');
  });
  board.addEventListener('drop', (e) => {
    const col = e.target.closest('.column');
    if (!col) return;
    e.preventDefault();
    const id = e.dataTransfer.getData('text/plain');
    moveTo(id, col.dataset.status);
  });

  function moveTo(id, status) {
    const a = apps.find((x) => x.id === id);
    if (!a || a.status === status || !STATUSES.includes(status)) return;
    a.status = status;
    a.updatedAt = new Date().toISOString();
    if (status === 'Applied') {
      if (!a.dateApplied) a.dateApplied = localISO();
      if (!a.followUp) a.followUp = addDays(a.dateApplied, FOLLOW_UP_DAYS);
    }
    if (!ACTIVE.includes(status)) a.followUp = '';
    save();
    render();
  }

  // ---------- reminders ----------
  $('#reminders').addEventListener('click', (e) => {
    const snooze = e.target.closest('[data-snooze]');
    const open = e.target.closest('[data-open]');
    if (snooze) {
      const a = apps.find((x) => x.id === snooze.dataset.snooze);
      if (a) {
        a.followUp = addDays(localISO(), 3);
        a.updatedAt = new Date().toISOString();
        save();
        render();
      }
    } else if (open) {
      openDialog(open.dataset.open);
    }
  });

  // ---------- toolbar ----------
  $('#addBtn').addEventListener('click', () => openDialog(null));
  $('#search').addEventListener('input', (e) => {
    query = e.target.value.trim().toLowerCase();
    renderBoard();
  });

  function download(name, text, type) {
    const url = URL.createObjectURL(new Blob([text], { type }));
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }

  $('#exportJsonBtn').addEventListener('click', () => {
    download(`jobtrail-${localISO()}.json`, JSON.stringify(apps, null, 2), 'application/json');
  });

  $('#exportCsvBtn').addEventListener('click', () => {
    const cols = ['company', 'role', 'status', 'location', 'salary', 'link', 'dateApplied', 'followUp', 'notes'];
    const cell = (v) => {
      let s = String(v ?? '');
      if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // neutralise spreadsheet formula injection
      return '"' + s.replace(/"/g, '""') + '"';
    };
    const rows = [cols.join(',')].concat(apps.map((a) => cols.map((c) => cell(a[c])).join(',')));
    download(`jobtrail-${localISO()}.csv`, rows.join('\n'), 'text/csv');
  });

  $('#importBtn').addEventListener('click', () => $('#importFile').click());
  $('#importFile').addEventListener('change', (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        if (!Array.isArray(data)) throw new Error('not an array');
        const valid = data.filter(isValidApp).map((a) => ({ ...a, id: a.id || uid() }));
        if (!valid.length) throw new Error('no valid rows');
        const replace = confirm(`Found ${valid.length} application(s).\nOK = replace current data, Cancel = merge into current data.`);
        if (replace) {
          apps = valid;
        } else {
          const ids = new Set(apps.map((a) => a.id));
          apps = apps.concat(valid.filter((a) => !ids.has(a.id)));
        }
        save();
        render();
      } catch {
        alert('Could not import: that file is not a valid JobTrail export.');
      }
    };
    reader.readAsText(file);
  });

  $('#sampleBtn').addEventListener('click', () => {
    const now = new Date().toISOString();
    const mk = (company, role, status, daysAgo, extra = {}) => {
      const applied = status === 'Wishlist' ? '' : addDays(localISO(), -daysAgo);
      return {
        id: uid(), createdAt: now, updatedAt: now, company, role, status,
        location: 'Remote', salary: '', link: '', notes: '',
        dateApplied: applied,
        followUp: ACTIVE.includes(status) ? addDays(applied, FOLLOW_UP_DAYS) : '',
        ...extra,
      };
    };
    apps = [
      mk('Acme Labs', 'Frontend Developer', 'Wishlist', 0),
      mk('Northwind', 'Business Development Engineer', 'Applied', 9, { location: 'Bengaluru' }),
      mk('Globex', 'Software Engineer', 'Applied', 3),
      mk('Initech', 'Full-Stack Developer', 'Interview', 14, { notes: 'Round 2: system design on Friday.' }),
      mk('Umbrella Corp', 'Backend Intern', 'Offer', 25, { salary: '₹30k / month' }),
      mk('Hooli', 'Data Analyst', 'Rejected', 30),
      mk('Soylent', 'Product Engineer', 'Applied', 17),
      mk('Stark Systems', 'QA Engineer', 'Applied', 22),
    ];
    save();
    render();
  });

  // ---------- theme ----------
  function applyTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
  }
  (function initTheme() {
    let t = null;
    try { t = localStorage.getItem(THEME_KEY); } catch { /* ignore */ }
    if (!t) t = window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
    applyTheme(t);
  })();
  $('#themeBtn').addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    try { localStorage.setItem(THEME_KEY, next); } catch { /* ignore */ }
  });

  // ---------- init ----------
  STATUSES.forEach((s) => {
    const o = document.createElement('option');
    o.value = s;
    o.textContent = s;
    form.elements.status.appendChild(o);
  });
  render();
})();
