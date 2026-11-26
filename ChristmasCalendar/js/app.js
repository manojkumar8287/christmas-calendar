(() => {
  'use strict';

  const DAYS = 25;
  const STORE_KEY = 'christmas-calendar-v1';
  const COLORS = ['#ff4d6d', '#06d6a0', '#ffb703', '#4cc9f0', '#9b5de5', '#fb8500', '#ef476f', '#2a9d8f'];

  const $ = (sel, el = document) => el.querySelector(sel);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

  let config = null;
  let profile = null; // entry from config.profiles
  let days = {};      // day texts of current profile

  /* ---------- browser storage ---------- */

  const store = {
    data: { profile: null, sound: true, progress: {} },
    load() {
      try { Object.assign(this.data, JSON.parse(localStorage.getItem(STORE_KEY)) || {}); } catch { /* private mode */ }
    },
    save() {
      try { localStorage.setItem(STORE_KEY, JSON.stringify(this.data)); } catch { /* private mode */ }
    },
  };

  /* ---------- data from JSON files ---------- */

  async function getJSON(path) {
    let res;
    try {
      // query string defeats browser + CDN caches, so GitHub edits show up right away
      res = await fetch(`${path}?v=${Date.now()}`, { cache: 'no-store' });
    } catch {
      throw new Error(`Could not load ${path}. Open the site through a web server, not as a local file.`);
    }
    if (!res.ok) throw new Error(`Could not find ${path} (${res.status}).`);
    try {
      return await res.json();
    } catch (e) {
      throw new Error(`${path} has a typo: ${e.message}`);
    }
  }

  async function loadDays() {
    const data = await getJSON(profile.file || `data/profiles/${profile.id}.json`);
    days = data.days || {};
  }

  /* ---------- calendar rules ---------- */

  function previewDate() {
    const p = new URLSearchParams(location.search).get('date') || '';
    if (!config.previewMode || !/^\d{4}-\d{2}-\d{2}$/.test(p)) return null;
    const [y, m, d] = p.split('-').map(Number);
    return new Date(y, m - 1, d);
  }

  const now = () => previewDate() || new Date();

  // highest door number allowed today (0 outside December)
  function maxDay() {
    const d = now();
    return d.getMonth() === 11 ? Math.min(d.getDate(), DAYS) : 0;
  }

  function sleepsUntil(month, day) {
    const d = now();
    return Math.round((new Date(d.getFullYear(), month, day) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5);
  }

  function progressKey() {
    return `${previewDate() ? 'preview-' : ''}${now().getFullYear()}-${profile.id}`;
  }

  function progress() {
    return (store.data.progress[progressKey()] ||= { opened: [], unlocked: null });
  }

  // door the next game will reveal: today's door first, then missed ones (oldest first)
  function targetDay() {
    const max = maxDay();
    const { opened } = progress();
    if (max && now().getDate() === max && !opened.includes(max)) return max;
    if (config.catchUp === false) return null;
    for (let d = 1; d <= max; d++) if (!opened.includes(d)) return d;
    return null;
  }

  /* ---------- tiny markdown ---------- */

  const safeUrl = (u) => /^https?:\/\//i.test(u) || !u.includes(':');

  function inline(s) {
    return esc(s)
      .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (m, alt, url) => (safeUrl(url) ? `<img src="${url}" alt="${alt}">` : m))
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, text, url) => (safeUrl(url) ? `<a href="${url}" target="_blank" rel="noopener">${text}</a>` : m))
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>')
      .replace(/`(.+?)`/g, '<code>$1</code>')
      .replace(/\|\|(.+?)\|\|/g, '<span class="spoiler" role="button" tabindex="0">$1</span>');
  }

  function md(src) {
    const lines = (Array.isArray(src) ? src.join('\n') : String(src ?? '')).split('\n');
    let out = '';
    let list = null;
    let para = [];
    const flushPara = () => {
      if (para.length) out += `<p>${para.map(inline).join('<br>')}</p>`;
      para = [];
    };
    const flushList = () => {
      if (list) out += `</${list}>`;
      list = null;
    };
    for (const raw of lines) {
      const line = raw.trim();
      let m;
      if (!line) {
        flushPara();
        flushList();
      } else if ((m = line.match(/^(#{1,3})\s+(.*)/))) {
        flushPara();
        flushList();
        const tag = `h${m[1].length + 2}`;
        out += `<${tag}>${inline(m[2])}</${tag}>`;
      } else if ((m = line.match(/^([-*]|\d+\.)\s+(.*)/))) {
        flushPara();
        const tag = m[1].length > 1 ? 'ol' : 'ul';
        if (list !== tag) {
          flushList();
          out += `<${tag}>`;
          list = tag;
        }
        out += `<li>${inline(m[2])}</li>`;
      } else if ((m = line.match(/^>\s?(.*)/))) {
        flushPara();
        flushList();
        out += `<blockquote>${inline(m[1])}</blockquote>`;
      } else {
        flushList();
        para.push(line);
      }
    }
    flushPara();
    flushList();
    return out;
  }

  /* ---------- sound ---------- */

  let audio;
  function beep(freq, dur = 0.08, type = 'triangle', vol = 0.15, delay = 0) {
    if (!store.data.sound) return;
    try {
      audio ||= new (window.AudioContext || window.webkitAudioContext)();
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      const t = audio.currentTime + delay;
      osc.type = type;
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain).connect(audio.destination);
      osc.start(t);
      osc.stop(t + dur);
    } catch { /* no audio */ }
  }

  const sfx = {
    tick: () => beep(900, 0.03, 'square', 0.05),
    nope: () => beep(160, 0.2, 'sawtooth', 0.08),
    creak: () => [300, 380, 480].forEach((f, i) => beep(f, 0.15, 'sine', 0.15, i * 0.1)),
    win: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => beep(f, 0.25, 'triangle', 0.18, i * 0.12)),
  };

  /* ---------- toast, confetti, snow ---------- */

  function toast(msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => el.classList.remove('show'), 2600);
  }

  function confetti(count = 150) {
    const cv = $('#confetti');
    const ctx = cv.getContext('2d');
    cv.width = innerWidth;
    cv.height = innerHeight;
    const parts = Array.from({ length: count }, () => ({
      x: innerWidth / 2 + (Math.random() - 0.5) * 200,
      y: innerHeight * 0.4,
      vx: (Math.random() - 0.5) * 16,
      vy: -Math.random() * 15 - 4,
      size: Math.random() * 8 + 6,
      rot: Math.random() * 6,
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
    }));
    const start = performance.now();
    cancelAnimationFrame(confetti.raf);
    const frame = (t) => {
      ctx.clearRect(0, 0, cv.width, cv.height);
      if (t - start > 3500) return;
      for (const p of parts) {
        p.vy += 0.35;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += 0.2;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
        ctx.restore();
      }
      confetti.raf = requestAnimationFrame(frame);
    };
    confetti.raf = requestAnimationFrame(frame);
  }

  function makeSnow() {
    $('#snow').innerHTML = Array.from({ length: 36 }, () => {
      const size = 0.6 + Math.random() * 1.2;
      const style = `left:${Math.random() * 100}%;font-size:${size}rem;--drift:${Math.random() * 16 - 8}vw;animation-duration:${8 + Math.random() * 12}s;animation-delay:${-Math.random() * 20}s`;
      return `<span class="flake" style="${style}">❄</span>`;
    }).join('');
  }

  /* ---------- modal ---------- */

  const modal = $('#modal');

  function openModal(html, { closable = true, cls = '' } = {}) {
    modal.innerHTML = `<div class="modal-card ${cls}">${closable ? '<button class="modal-close" aria-label="Close">✕</button>' : ''}<div class="modal-body">${html}</div></div>`;
    modal.dataset.closable = closable;
    modal.hidden = false;
    modal.scrollTop = 0;
    return $('.modal-body', modal);
  }

  function closeModal() {
    modal.hidden = true;
    modal.innerHTML = '';
  }

  modal.addEventListener('click', (e) => {
    const spoiler = e.target.closest('.spoiler');
    if (spoiler) spoiler.classList.add('revealed');
    if (e.target.closest('.modal-close, [data-close]')) closeModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !modal.hidden && modal.dataset.closable === 'true') closeModal();
  });

  function showError(err) {
    console.error(err);
    openModal(`<div class="day-emoji">🙈</div><h2>Oops!</h2><p>${esc(err.message)}</p>`, { closable: false });
  }

  /* ---------- profiles ---------- */

  function pickProfile() {
    const cards = config.profiles.map((p) => `
      <button class="profile-card" data-id="${esc(p.id)}" style="--c:${esc(p.color || COLORS[0])}">
        <span class="avatar">${esc(p.avatar || '🎅')}</span><span>${esc(p.name)}</span>
      </button>`).join('');
    const body = openModal(`<h2>Who is opening today?</h2><div class="profile-list">${cards}</div>`, { closable: !!profile });
    body.addEventListener('click', async (e) => {
      const card = e.target.closest('.profile-card');
      if (!card) return;
      try {
        await setProfile(card.dataset.id);
        closeModal();
      } catch (err) {
        showError(err);
      }
    });
  }

  async function setProfile(id) {
    profile = config.profiles.find((p) => p.id === id) || config.profiles[0];
    store.data.profile = profile.id;
    store.save();
    await loadDays();
    render();
  }

  /* ---------- rendering ---------- */

  function render() {
    const p = progress();
    if (p.unlocked && (p.unlocked > maxDay() || p.opened.includes(p.unlocked))) p.unlocked = null;
    document.documentElement.style.setProperty('--accent', profile.color || COLORS[0]);
    $('#profile-btn').innerHTML = `<span>${esc(profile.avatar || '🎅')}</span> ${esc(profile.name)}`;
    $('#sound-btn').textContent = store.data.sound ? '🔊' : '🔇';
    renderStatus();
    renderGrid();
  }

  function renderStatus() {
    const p = progress();
    const max = maxDay();
    const count = p.opened.length;
    let emoji, title, sub = '', btn = '';

    if (!max) {
      emoji = '❄️';
      title = `${plural(sleepsUntil(11, 1), 'sleep')} until the first door!`;
      sub = 'The doors are still fast asleep.';
    } else if (p.unlocked) {
      emoji = '🔍';
      title = `Your magic number is ${p.unlocked}!`;
      sub = 'Find the glowing door and tap it!';
    } else if (targetDay()) {
      emoji = '🎮';
      title = p.opened.includes(max) ? 'You missed a door. Bonus round!' : 'A door is waiting for you!';
      sub = 'Play a game to find your magic number.';
      btn = '<button class="btn big play" id="play-btn">▶ Play!</button>';
    } else if (count >= DAYS) {
      emoji = '🎅';
      title = 'Merry Christmas!';
      sub = 'You opened every single door. Ho ho ho!';
    } else if (now().getDate() >= DAYS) {
      emoji = '🎅';
      title = 'Merry Christmas!';
      sub = 'See you next year!';
    } else {
      emoji = '😴';
      title = 'All done for today!';
      sub = `Come back tomorrow. ${plural(sleepsUntil(11, 25), 'sleep')} until Christmas!`;
    }

    const pv = previewDate();
    $('#status').innerHTML = `
      ${pv ? `<div class="preview-tag">🧪 Preview: ${esc(pv.toDateString())} · <a href="${esc(location.pathname)}">exit</a></div><br>` : ''}
      <span class="status-emoji">${emoji}</span>
      <h2>${esc(title)}</h2>
      <p>${esc(sub)}</p>
      ${btn}
      <div class="progress">
        <div class="progress-bar"><div class="progress-fill" style="width:${(count / DAYS) * 100}%"></div></div>
        <div class="progress-label">⭐ ${count} / ${DAYS} doors opened</div>
      </div>`;
  }

  // seeded shuffle: every profile gets its own door layout, stable across reloads
  function doorLayout() {
    let seed = 0;
    for (const ch of `${profile.id}-${now().getFullYear()}`) seed = (seed * 31 + ch.charCodeAt(0)) | 0;
    const rnd = () => {
      seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    const order = Array.from({ length: DAYS }, (_, i) => i + 1);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [order[i], order[j]] = [order[j], order[i]];
    }
    // big door 25 goes near the top, otherwise the grid ends with holes
    const from = order.indexOf(DAYS);
    const to = Math.floor(rnd() * 8);
    [order[from], order[to]] = [order[to], order[from]];
    return order.map((n, i) => ({ n, color: COLORS[i % COLORS.length], tilt: (rnd() * 5 - 2.5).toFixed(1), pattern: Math.floor(rnd() * 4) }));
  }

  function renderGrid() {
    const p = progress();
    $('#grid').innerHTML = doorLayout().map((d) => {
      const opened = p.opened.includes(d.n);
      const cls = `door p${d.pattern}${d.n === DAYS ? ' big' : ''}${opened ? ' opened' : ''}${p.unlocked === d.n ? ' unlocked' : ''}`;
      return `
        <button class="${cls}" data-day="${d.n}" style="--c:${d.color};--tilt:${d.tilt}deg" aria-label="Door ${d.n}${opened ? ', opened' : ''}">
          <span class="door-inside">${opened ? esc(days[d.n]?.emoji || '🎁') : ''}</span>
          <span class="door-front">${d.n}</span>
        </button>`;
    }).join('');
  }

  /* ---------- doors ---------- */

  function onDoor(el) {
    const n = Number(el.dataset.day);
    const p = progress();
    if (p.opened.includes(n)) return showDay(n);

    if (p.unlocked === n) {
      p.opened.push(n);
      p.unlocked = null;
      store.save();
      $('.door-inside', el).textContent = days[n]?.emoji || '🎁';
      el.classList.remove('unlocked');
      el.classList.add('opened');
      sfx.creak();
      setTimeout(() => {
        render();
        showDay(n, true);
      }, 900);
      return;
    }

    const target = p.unlocked || targetDay();
    if (n > maxDay()) toast(`Door ${n} is still sleeping! 😴`);
    else if (p.unlocked) toast(`Your magic number is ${p.unlocked}! 🔍`);
    else if (target) toast('Play the game first to find your number! 🎮');
    else toast('That door is closed for good 🔒');
    sfx.nope();
    el.classList.remove('nope');
    void el.offsetWidth; // restart animation
    el.classList.add('nope');
  }

  function showDay(n, fresh = false) {
    const d = days[n] || { emoji: '🎁', title: 'Surprise coming soon!', text: 'Ask a grown-up to add the surprise for this door.' };
    openModal(`
      <div class="day-emoji">${esc(d.emoji || '🎁')}</div>
      <div class="day-date">December ${n}</div>
      ${d.type ? `<span class="badge">${esc(d.type)}</span>` : ''}
      <h2>${esc(d.title)}</h2>
      <div class="day-text">${md(d.text)}</div>
      <button class="btn big" data-close>Yay! 🎉</button>`, { cls: 'day-card' });
    if (fresh) {
      confetti();
      sfx.win();
    }
  }

  /* ---------- games (all land on the target number) ---------- */

  function gameWheel(box, target, done) {
    box.innerHTML = `
      <div class="wheel-wrap">
        <div class="wheel-pointer"></div>
        <canvas class="wheel" width="640" height="640"></canvas>
        <button class="wheel-hub">SPIN</button>
      </div>`;
    const cv = $('canvas', box);
    const ctx = cv.getContext('2d');
    const R = 320;
    const seg = (2 * Math.PI) / DAYS;
    const segDeg = 360 / DAYS;
    const colors = COLORS.slice(0, 5);

    for (let i = 0; i < DAYS; i++) {
      ctx.beginPath();
      ctx.moveTo(R, R);
      ctx.arc(R, R, R, i * seg - Math.PI / 2, (i + 1) * seg - Math.PI / 2);
      ctx.closePath();
      ctx.fillStyle = colors[i % colors.length];
      ctx.fill();
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.save();
      ctx.translate(R, R);
      ctx.rotate((i + 0.5) * seg - Math.PI / 2);
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#fff';
      ctx.font = '700 36px Fredoka, sans-serif';
      ctx.fillText(i + 1, R - 22, 2);
      ctx.restore();
    }

    $('.wheel-hub', box).onclick = (e) => {
      e.currentTarget.disabled = true;
      // segment centre of the target ends under the pointer, slightly off-centre for suspense
      const jitter = (Math.random() - 0.5) * segDeg * 0.6;
      const final = 360 * 6 + 360 - (target - 0.5) * segDeg + jitter;
      const duration = 5500;
      const start = performance.now();
      let last = -1;
      const frame = (t) => {
        if (!box.isConnected) return;
        const k = Math.min((t - start) / duration, 1);
        const angle = final * (1 - (1 - k) ** 4);
        cv.style.transform = `rotate(${angle}deg)`;
        const idx = Math.floor(((360 - (angle % 360)) % 360) / segDeg);
        if (idx !== last) {
          last = idx;
          sfx.tick();
        }
        if (k < 1) requestAnimationFrame(frame);
        else setTimeout(done, 600);
      };
      requestAnimationFrame(frame);
    };
  }

  function gameSlots(box, target, done) {
    const digits = String(target).padStart(2, '0').split('').map(Number);
    const REEL_EM = 1.3; // matches .reel height in css
    box.innerHTML = `
      <div class="slot"><div class="slot-window">${digits.map(() => '<div class="reel"><div class="reel-strip"></div></div>').join('')}</div></div>
      <div><button class="btn big">Pull! 🎰</button></div>`;
    const strips = [...box.querySelectorAll('.reel-strip')];
    const stops = digits.map((digit, i) => (4 + i * 2) * 10 + digit);
    strips.forEach((strip, i) => {
      strip.innerHTML = Array.from({ length: stops[i] + 1 }, (_, k) => `<span>${k % 10}</span>`).join('');
    });

    $('.btn', box).onclick = (e) => {
      e.currentTarget.disabled = true;
      const total = 2400 + (strips.length - 1) * 1200;
      const ticker = setInterval(sfx.tick, 110);
      strips.forEach((strip, i) => {
        strip.style.transition = `transform ${2400 + i * 1200}ms cubic-bezier(.15, .85, .25, 1)`;
        strip.style.transform = `translateY(${-stops[i] * REEL_EM}em)`;
      });
      setTimeout(() => clearInterval(ticker), total);
      setTimeout(done, total + 800);
    };
  }

  function gameGifts(box, target, done) {
    box.innerHTML = `
      <p class="game-hint">Your number hides in a present. Pick one!</p>
      <div class="gifts">${Array.from({ length: 6 }, (_, i) => `<button class="gift" style="--h:${i * 60}deg">🎁</button>`).join('')}</div>`;
    const gifts = $('.gifts', box);
    gifts.addEventListener('click', (e) => {
      const gift = e.target.closest('.gift');
      if (!gift || gifts.classList.contains('picked')) return;
      gifts.classList.add('picked');
      gift.classList.add('shaking');
      const ticker = setInterval(sfx.tick, 150);
      setTimeout(() => {
        clearInterval(ticker);
        gift.classList.replace('shaking', 'burst');
        gift.textContent = target;
        setTimeout(done, 1100);
      }, 1400);
    });
  }

  const GAMES = [
    { id: 'wheel', icon: '🎡', name: 'Spin the Wheel', color: '#9b5de5', run: gameWheel },
    { id: 'slots', icon: '🎰', name: 'Lucky Numbers', color: '#ff4d6d', run: gameSlots },
    { id: 'gifts', icon: '🎁', name: 'Pick a Present', color: '#06d6a0', run: gameGifts },
  ];

  function play() {
    const target = targetDay();
    if (!target) return;
    const cards = GAMES.map((g) => `
      <button class="game-card" data-game="${g.id}" style="--c:${g.color}">
        <span class="game-icon">${g.icon}</span><span>${g.name}</span>
      </button>`).join('');
    const body = openModal(`<h2>Pick a game!</h2><div class="game-list">${cards}</div>`);
    body.addEventListener('click', (e) => {
      const card = e.target.closest('.game-card');
      if (!card) return;
      const game = GAMES.find((g) => g.id === card.dataset.game);
      body.innerHTML = `<h2>${game.icon} ${game.name}</h2><div class="game-box"></div>`;
      const box = $('.game-box', body);
      game.run(box, target, () => box.isConnected && win(target));
    });
  }

  function win(target) {
    progress().unlocked = target;
    store.save();
    render();
    sfx.win();
    confetti(70);
    openModal(`
      <p class="win-label">Your magic number is</p>
      <div class="win-num">${target}</div>
      <button class="btn big" id="find-btn">Find door ${target}! 🔍</button>`);
    $('#find-btn').onclick = () => {
      closeModal();
      $(`.door[data-day="${target}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    };
  }

  /* ---------- grown-ups corner ---------- */

  function grownUps() {
    const a = 6 + Math.floor(Math.random() * 4);
    const b = 6 + Math.floor(Math.random() * 4);
    const body = openModal(`
      <h2>🔐 Grown-ups only</h2>
      <form><label>What is ${a} × ${b}? <input inputmode="numeric" autocomplete="off"></label><button class="btn">OK</button></form>`, { cls: 'admin' });
    $('form', body).onsubmit = (e) => {
      e.preventDefault();
      if (Number($('input', body).value) === a * b) return adminPanel();
      sfx.nope();
      toast('Nope! 🙈');
    };
    $('input', body).focus();
  }

  function adminPanel() {
    const d = now();
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const preview = config.previewMode ? `
      <hr>
      <form id="preview-form"><label>Preview date <input type="date" value="${iso}"></label><button class="btn">Go</button></form>
      <p>Preview keeps its own progress. Set <code>"previewMode": false</code> in <code>data/config.json</code> to switch off.</p>` : '';
    const body = openModal(`
      <h2>⚙️ Grown-ups</h2>
      <p>Texts for ${esc(profile.name)} live in <code>${esc(profile.file || `data/profiles/${profile.id}.json`)}</code>. Edit on GitHub, commit, reload.</p>
      ${preview}
      <hr>
      <button class="btn danger" id="reset-btn">Reset ${esc(profile.name)}'s doors</button>`, { cls: 'admin' });

    $('#reset-btn', body).onclick = () => {
      if (!confirm(`Close all doors for ${profile.name} again?`)) return;
      delete store.data.progress[progressKey()];
      store.save();
      render();
      closeModal();
      toast('All doors closed again ✨');
    };
    const form = $('#preview-form', body);
    if (form) {
      form.onsubmit = (e) => {
        e.preventDefault();
        const value = $('input', form).value;
        if (value) location.search = `?date=${value}`;
      };
    }
  }

  /* ---------- wiring ---------- */

  $('#grid').addEventListener('click', (e) => {
    const door = e.target.closest('.door');
    if (door) onDoor(door);
  });
  $('#status').addEventListener('click', (e) => {
    if (e.target.closest('#play-btn')) play();
  });
  $('#profile-btn').onclick = pickProfile;
  $('#admin-btn').onclick = grownUps;
  $('#sound-btn').onclick = () => {
    store.data.sound = !store.data.sound;
    store.save();
    $('#sound-btn').textContent = store.data.sound ? '🔊' : '🔇';
    sfx.tick();
  };

  // coming back to the tab: pick up new texts from GitHub and a new day after midnight
  document.addEventListener('visibilitychange', async () => {
    if (document.hidden || !profile || !modal.hidden) return;
    try {
      await loadDays();
      render();
    } catch { /* keep showing what we have */ }
  });

  async function init() {
    store.load();
    makeSnow();
    try {
      config = await getJSON('data/config.json');
      if (!config.profiles?.length) throw new Error('data/config.json needs at least one profile.');
      if (config.title) {
        document.title = config.title;
        $('#app-title').textContent = config.title;
      }
      const saved = config.profiles.find((p) => p.id === store.data.profile);
      if (saved || config.profiles.length === 1) await setProfile((saved || config.profiles[0]).id);
      else pickProfile();
    } catch (err) {
      showError(err);
    }
  }

  init();
})();
