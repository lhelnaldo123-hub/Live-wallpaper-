'use strict';

/* ===================== helpers ===================== */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* storage full or blocked */ } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { } }
};
const icons = () => { if (window.lucide) window.lucide.createIcons(); };
const ic = (name) => `<i data-lucide="${name}"></i>`;
const slug = (s) => s.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 3200);
}

/* ===================== categories ===================== */
// q = search word, wh = Wallhaven options, vt = Pixabay video type
const IMG_CATS = [
  { id: 'trending', label: 'Trending', icon: 'flame', q: '', wh: { sorting: 'toplist' }, wc: 'aesthetic', pb: 'wallpaper' },
  { id: 'anime', label: 'Anime', icon: 'sparkles', q: 'anime', wh: { categories: '010', sorting: 'toplist' } },
  { id: 'love', label: 'Love', icon: 'heart', q: 'love', wh: { sorting: 'relevance' } },
  { id: 'movies', label: 'Movies', icon: 'clapperboard', q: 'movie', wc: 'movies' },
  { id: 'nature', label: 'Nature', icon: 'mountain', q: 'nature' },
  { id: 'cars', label: 'Cars', icon: 'car', q: 'car' },
  { id: 'space', label: 'Space', icon: 'rocket', q: 'space' },
  { id: 'city', label: 'City', icon: 'building-2', q: 'city' },
  { id: 'games', label: 'Games', icon: 'gamepad-2', q: 'game', wc: 'gaming' },
  { id: 'animals', label: 'Animals', icon: 'cat', q: 'animals' },
  { id: 'neon', label: 'Neon', icon: 'zap', q: 'neon' },
  { id: 'abstract', label: 'Abstract', icon: 'palette', q: 'abstract' },
  { id: 'dark', label: 'Dark', icon: 'moon', q: 'dark' },
  { id: 'minimal', label: 'Minimal', icon: 'circle', q: 'minimal' },
  { id: 'ocean', label: 'Ocean', icon: 'waves', q: 'ocean' },
  { id: 'flowers', label: 'Flowers', icon: 'flower-2', q: 'flowers' },
  { id: 'sunset', label: 'Sunset', icon: 'sunset', q: 'sunset' },
  { id: 'fantasy', label: 'Fantasy', icon: 'castle', q: 'fantasy' },
  { id: 'superhero', label: 'Superhero', icon: 'shield', q: 'superhero' },
  { id: 'sports', label: 'Sports', icon: 'trophy', q: 'sports' },
  { id: 'cartoon', label: 'Cartoon', icon: 'smile', q: 'cartoon' },
  { id: 'music', label: 'Music', icon: 'music', q: 'music' }
];

const VID_CATS = [
  { id: 'trending', label: 'Trending', icon: 'flame', q: '' },
  { id: 'animation', label: 'Animation', icon: 'sparkles', q: '', vt: 'animation' },
  { id: '3d', label: '3D', icon: 'box', q: '3d', vt: 'animation' },
  { id: 'action', label: 'Action', icon: 'swords', q: 'action' },
  { id: 'love', label: 'Love', icon: 'heart', q: 'love' },
  { id: 'nature', label: 'Nature', icon: 'mountain', q: 'nature' },
  { id: 'space', label: 'Space', icon: 'rocket', q: 'galaxy' },
  { id: 'city', label: 'City', icon: 'building-2', q: 'city night' },
  { id: 'ocean', label: 'Ocean', icon: 'waves', q: 'ocean waves' },
  { id: 'neon', label: 'Neon', icon: 'zap', q: 'neon lights' },
  { id: 'abstract', label: 'Abstract', icon: 'palette', q: 'abstract' },
  { id: 'fire', label: 'Fire', icon: 'flame', q: 'fire' },
  { id: 'rain', label: 'Rain', icon: 'cloud-rain', q: 'rain' },
  { id: 'cars', label: 'Cars', icon: 'car', q: 'car' },
  { id: 'animals', label: 'Animals', icon: 'cat', q: 'animals' },
  { id: 'particles', label: 'Particles', icon: 'sparkles', q: 'particles' },
  { id: 'lightning', label: 'Lightning', icon: 'zap', q: 'lightning storm' },
  { id: 'smoke', label: 'Smoke', icon: 'wind', q: 'smoke' }
];

const SOURCES = [
  { id: 'wallhaven', label: 'Wallhaven', url: 'https://wallhaven.cc' },
  { id: 'wallpapers', label: 'Wallpapers.com', url: 'https://wallpapers.com' },
  { id: 'pixabay', label: 'Pixabay', url: 'https://pixabay.com' }
];

/* ===================== network ===================== */
const proxyBase = () => (store.get('proxy', '') || '').trim().replace(/\/+$/, '');
const PROXIES = [
  (u) => 'https://corsproxy.io/?url=' + encodeURIComponent(u),
  (u) => 'https://api.allorigins.win/raw?url=' + encodeURIComponent(u)
];

// Small cache so repeat visits don't re-hit the APIs (Pixabay asks for 24h caching).
function cacheGet(key, ttl) {
  const e = store.get('c:' + key, null);
  return e && Date.now() - e.t < ttl ? e.d : null;
}
function cacheSet(key, d) {
  const keys = [];
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('c:')) keys.push(k); }
  if (keys.length > 60) keys.slice(0, 20).forEach((k) => store.del(k));
  store.set('c:' + key, { t: Date.now(), d });
}

async function getJSON(url, { ttl = 10 * 60 * 1000, proxy = false } = {}) {
  const hit = cacheGet(url, ttl);
  if (hit) return hit;
  let data, lastErr;
  const pb = proxyBase();
  const tries = [];
  if (proxy && pb) tries.push(pb + '/?url=' + encodeURIComponent(url)); // your own Cloudflare Worker first
  tries.push(url);
  if (proxy) PROXIES.forEach((p) => tries.push(p(url)));
  for (const u of tries) {
    try {
      const r = await fetch(u);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      data = await r.json();
      break;
    } catch (e) { lastErr = e; }
  }
  if (data === undefined) throw lastErr || new Error('Network error');
  cacheSet(url, data);
  return data;
}

const pbKey = () => (store.get('pbKey', '') || '').trim();

/* ===================== sources ===================== */
async function fetchWallhaven(cat, q, page) {
  const wh = cat.wh || {};
  const p = new URLSearchParams({
    q: q || cat.q,
    categories: q ? '111' : (wh.categories || '111'),
    purity: '100',
    ratios: 'portrait',
    atleast: '720x1280',
    sorting: q ? 'relevance' : (wh.sorting || 'toplist'),
    page: String(page)
  });
  let d = await getJSON('https://wallhaven.cc/api/v1/search?' + p, { proxy: true });
  if (q && page === 1 && !(d.data || []).length) { // character searches often have few portrait shots
    p.delete('ratios'); p.delete('atleast');
    d = await getJSON('https://wallhaven.cc/api/v1/search?' + p, { proxy: true });
  }
  const items = (d.data || []).map((o) => ({
    id: 'wh' + o.id, type: 'image', thumb: o.thumbs.large, full: o.path, credit: 'Wallhaven', link: o.url
  }));
  const last = d.meta && d.meta.last_page ? d.meta.last_page : page;
  return { items, end: items.length === 0 || page >= last };
}

async function fetchWallpapersCom(cat, q) {
  const word = slug(q || cat.wc || cat.q || 'aesthetic');
  const d = await getJSON('https://wallpapers.com/api/v1/keyword/' + encodeURIComponent(word) + '?limit=60', { proxy: true });
  const arr = Array.isArray(d) ? d : (d.wallpapers || d.results || d.items || d.data || []);
  const items = arr.map((o, i) => ({
    id: 'wc' + (o.id || o.slug || i),
    type: 'image',
    thumb: o.thumb || o.thumbnail || o.thumbnail_url || o.preview || o.high,
    full: o.high || o.hd || o.url || o.image || o.thumb,
    credit: 'Wallpapers.com',
    link: o.credit_url || o.page_url || 'https://wallpapers.com'
  })).filter((x) => x.thumb && x.full);
  return { items, end: true }; // this API has no paging
}

async function fetchPixabayImages(cat, q, page) {
  const p = new URLSearchParams({
    key: pbKey(), q: q || cat.pb || cat.q, orientation: 'vertical', min_height: '1000',
    safesearch: 'true', order: 'popular', page: String(page), per_page: '24'
  });
  const d = await getJSON('https://pixabay.com/api/?' + p, { ttl: 24 * 3600 * 1000 });
  const items = (d.hits || []).map((h) => ({
    id: 'pb' + h.id, type: 'image', thumb: h.webformatURL, full: h.largeImageURL,
    credit: 'Pixabay · ' + h.user, link: h.pageURL
  }));
  return { items, end: items.length === 0 || page * 24 >= (d.totalHits || 0) };
}

async function fetchPixabayVideos(cat, q, page) {
  const p = new URLSearchParams({
    key: pbKey(), q: q || cat.q, video_type: cat.vt || 'all',
    safesearch: 'true', order: 'popular', page: String(page), per_page: '24'
  });
  const d = await getJSON('https://pixabay.com/api/videos/?' + p, { ttl: 24 * 3600 * 1000 });
  const items = [];
  const MAX = 40 * 1024 * 1024; // skip anything bigger than ~40 MB
  (d.hits || []).forEach((h) => {
    const v = h.videos || {};
    // prefer the biggest rendition that is still small enough for a phone
    const opts = ['medium', 'small', 'tiny'].map((k) => v[k]).filter((x) => x && x.url);
    const main = opts.find((x) => !x.size || x.size <= MAX);
    const thumbSrc = v.small || v.tiny || v.medium;
    if (!main || !thumbSrc || !thumbSrc.thumbnail) return;
    items.push({
      id: 'pv' + h.id, type: 'video', thumb: thumbSrc.thumbnail, full: main.url, size: main.size || 0,
      credit: 'Pixabay · ' + h.user, link: h.pageURL
    });
  });
  return { items, end: items.length === 0 || page * 24 >= (d.totalHits || 0) };
}

/* ===================== feed state ===================== */
const state = {
  tab: 'images',
  source: store.get('source', 'wallhaven'),
  catId: { images: 'trending', videos: 'trending' },
  query: '',
  page: 1, loading: false, end: false, gen: 0, items: []
};
const cats = () => (state.tab === 'videos' ? VID_CATS : IMG_CATS);
const curCat = () => cats().find((c) => c.id === state.catId[state.tab]) || cats()[0];
const needsKey = () => state.tab === 'videos' || state.source === 'pixabay';

function renderChips() {
  const all = cats();
  const sel = state.query ? null : state.catId[state.tab];
  // selected category jumps to the front so you always see what is active
  const ordered = all.slice();
  const si = ordered.findIndex((c) => c.id === sel);
  if (si > 4) ordered.unshift(ordered.splice(si, 1)[0]);
  const bar = $('#catbar');
  bar.innerHTML = ordered.slice(0, 5).map((c) =>
    `<button class="chip ${c.id === sel ? 'on' : ''}" data-cat="${c.id}">${ic(c.icon)}${esc(c.label)}</button>`
  ).join('') + `<button class="chip more" id="moreBtn">${ic('ellipsis')}More</button>`;
  icons();
}

function renderSrcBar() {
  const bar = $('#srcbar');
  if (state.tab === 'videos') {
    bar.innerHTML = `<span>Videos by <a href="https://pixabay.com" target="_blank" rel="noopener">Pixabay</a></span>`;
    return;
  }
  const src = SOURCES.find((s) => s.id === state.source);
  bar.innerHTML = `<div class="seg">${SOURCES.map((s) =>
    `<button data-src="${s.id}" class="${s.id === state.source ? 'on' : ''}">${esc(s.label)}</button>`).join('')}</div>` +
    `<a href="${src.url}" target="_blank" rel="noopener">${esc(src.label)}</a>`;
}

function setStatus(html) { $('#status').innerHTML = html; icons(); }

function addCards(items) {
  const grid = $('#grid');
  const frag = document.createDocumentFragment();
  items.forEach((it) => {
    const d = document.createElement('div');
    d.className = 'card';
    d.innerHTML = `<img alt="" loading="lazy" decoding="async">` +
      (it.type === 'video' ? `<span class="badge">${ic('play')}</span>` : '');
    const img = d.firstChild;
    img.onload = () => img.classList.add('ok');
    img.onerror = () => { d.style.display = 'none'; };
    img.src = it.thumb;
    d.addEventListener('click', () => openPreview(it));
    frag.appendChild(d);
  });
  grid.appendChild(frag);
  icons();
}

async function load(reset) {
  if (reset) {
    state.gen++; state.page = 1; state.end = false; state.loading = false; state.items = [];
    $('#grid').innerHTML = '';
    setStatus('');
  } else if (state.loading || state.end) return;

  if (needsKey() && !pbKey()) {
    setStatus(`<p>This needs a free Pixabay key.</p><button class="btn primary" id="goKey">${ic('key-round')} Add key</button>`);
    return;
  }

  state.loading = true;
  const gen = state.gen;
  setStatus(state.items.length ? 'Loading more…' : 'Loading…');
  try {
    const cat = curCat();
    const q = state.query;
    let r;
    if (state.tab === 'videos') r = await fetchPixabayVideos(cat, q, state.page);
    else if (state.source === 'wallhaven') r = await fetchWallhaven(cat, q, state.page);
    else if (state.source === 'wallpapers') r = await fetchWallpapersCom(cat, q);
    else r = await fetchPixabayImages(cat, q, state.page);
    if (gen !== state.gen) return;
    const seen = new Set(state.items.map((i) => i.id));
    const fresh = r.items.filter((i) => !seen.has(i.id));
    state.items = state.items.concat(fresh);
    state.page++;
    state.end = r.end;
    addCards(fresh);
    setStatus(state.items.length ? (state.end ? 'That’s everything for now' : '') : 'No results. Try another category or search.');
  } catch (e) {
    if (gen !== state.gen) return;
    const web = state.tab === 'images' && state.source !== 'pixabay';
    const hint = /HTTP 4(00|01|03)/.test(e.message) && !web ? 'Check your API key in Settings.'
      : (web && !proxyBase() ? 'This source needs the free proxy: see Settings → Proxy.' : 'Check your connection.');
    setStatus(`<p>Couldn’t load: ${esc(e.message)}<br>${hint}</p><button class="btn" id="retry">${ic('rotate-cw')} Retry</button>`);
  } finally {
    if (gen === state.gen) state.loading = false;
  }
}

new IntersectionObserver((es) => { if (es[0].isIntersecting) load(false); }, { rootMargin: '700px' })
  .observe($('#sentinel'));

/* ===================== tabs ===================== */
function showTab(tab) {
  state.tab = tab;
  $$('#nav button').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));
  const feed = tab === 'images' || tab === 'videos';
  $('#feed').classList.toggle('hidden', !feed);
  $('#effects').classList.toggle('hidden', tab !== 'effects');
  $('#settings').classList.toggle('hidden', tab !== 'settings');
  $('#searchForm').classList.toggle('hidden', !feed);
  $('#catbar').classList.toggle('hidden', !feed);
  $('#srcbar').classList.toggle('hidden', !feed);
  $('#title').textContent = tab === 'videos' ? 'Video wallpapers' : tab === 'effects' ? 'Effects' : tab === 'settings' ? 'Settings' : 'Live Wall';
  if (tab !== 'effects') stopCards();
  window.scrollTo(0, 0);
  if (feed) {
    state.query = '';
    $('#q').value = '';
    $('#q').placeholder = tab === 'videos' ? 'Search videos…' : 'Search wallpapers…';
    renderChips(); renderSrcBar(); load(true);
  } else if (tab === 'effects') startCards();
}

$('#nav').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-tab]');
  if (b) showTab(b.dataset.tab);
});

$('#catbar').addEventListener('click', (e) => {
  if (e.target.closest('#moreBtn')) return openSheet();
  const b = e.target.closest('[data-cat]');
  if (!b) return;
  pickCat(b.dataset.cat);
});

function pickCat(id) {
  state.catId[state.tab] = id;
  state.query = '';
  $('#q').value = '';
  renderChips(); load(true);
  window.scrollTo(0, 0);
}

$('#srcbar').addEventListener('click', (e) => {
  const b = e.target.closest('[data-src]');
  if (!b) return;
  state.source = b.dataset.src;
  store.set('source', state.source);
  renderSrcBar(); load(true);
});

$('#searchForm').addEventListener('submit', (e) => {
  e.preventDefault();
  state.query = $('#q').value.trim();
  $('#q').blur();
  renderChips(); load(true);
});

$('#status').addEventListener('click', (e) => {
  if (e.target.closest('#retry')) load(false);
  if (e.target.closest('#goKey')) showTab('settings');
});

/* ===================== categories sheet ===================== */
function renderSheet() {
  const f = $('#sheetFilter').value.trim().toLowerCase();
  const sel = state.catId[state.tab];
  $('#sheetGrid').innerHTML = cats().filter((c) => c.label.toLowerCase().includes(f)).map((c) =>
    `<button data-cat="${c.id}" class="${c.id === sel && !state.query ? 'on' : ''}">${ic(c.icon)}<span>${esc(c.label)}</span></button>`
  ).join('');
  icons();
}
function openSheet() { $('#sheetFilter').value = ''; renderSheet(); $('#sheet').classList.remove('hidden'); }
function closeSheet() { $('#sheet').classList.add('hidden'); }
$('#sheetBg').addEventListener('click', closeSheet);
$('#sheetClose').addEventListener('click', closeSheet);
$('#sheetFilter').addEventListener('input', renderSheet);
$('#sheetGrid').addEventListener('click', (e) => {
  const b = e.target.closest('[data-cat]');
  if (!b) return;
  closeSheet(); pickCat(b.dataset.cat);
});

/* ===================== preview ===================== */
let current = null;
let clockTimer;

function tickClock() {
  const n = new Date();
  $('#pvTime').textContent = n.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: false });
  $('#pvDate').textContent = n.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' });
}

function openPreview(it) {
  current = it;
  const m = $('#pvMedia');
  m.innerHTML = '';
  if (it.type === 'video') {
    const v = document.createElement('video');
    v.src = it.full; v.poster = it.thumb;
    v.autoplay = true; v.loop = true; v.muted = true; v.playsInline = true;
    v.setAttribute('playsinline', '');
    v.onerror = () => toast('Couldn’t play this video');
    m.appendChild(v);
    v.play().catch(() => { });
  } else {
    const img = document.createElement('img');
    img.src = it.thumb; // instant low-res, then swap to full
    m.appendChild(img);
    const big = new Image();
    big.onload = () => { img.src = it.full; };
    big.src = it.full;
  }
  const mb = it.size ? ' · ' + (it.size / 1048576).toFixed(1) + ' MB' : '';
  $('#pvCredit').innerHTML = (it.link
    ? `<a href="${esc(it.link)}" target="_blank" rel="noopener">${esc(it.credit)}</a>` : esc(it.credit)) + mb;
  $('#pvClock').classList.add('hidden');
  $('#preview').classList.remove('bare');
  $('#preview').classList.remove('hidden');
  history.pushState({ pv: 1 }, '');
  icons();
}

function hidePreview() {
  $('#preview').classList.add('hidden');
  $('#pvMedia').innerHTML = ''; // stops video
  clearInterval(clockTimer);
  current = null;
}
function closePreview() { if (history.state && history.state.pv) history.back(); else hidePreview(); }
window.addEventListener('popstate', () => { if (!$('#preview').classList.contains('hidden')) hidePreview(); });

$('#pvClose').addEventListener('click', closePreview);
$('#pvMedia').addEventListener('click', () => $('#preview').classList.toggle('bare')); // tap = hide buttons, see full wallpaper
$('#pvClockBtn').addEventListener('click', () => {
  const c = $('#pvClock');
  c.classList.toggle('hidden');
  clearInterval(clockTimer);
  if (!c.classList.contains('hidden')) { tickClock(); clockTimer = setInterval(tickClock, 15000); }
});

function fileName(it) {
  const ext = (it.full.split('?')[0].match(/\.(jpe?g|png|webp|mp4|webm)$/i) || [, it.type === 'video' ? 'mp4' : 'jpg'])[1];
  return 'livewall-' + it.id + '.' + ext;
}

async function getBlob(it) {
  const r = await fetch(it.full);
  if (!r.ok) throw new Error('HTTP ' + r.status);
  return r.blob();
}

$('#pvDownload').addEventListener('click', async () => {
  if (!current) return;
  const it = current;
  toast('Downloading…');
  try {
    const blob = await getBlob(it);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = fileName(it);
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 30000);
    toast('Saved. Open it in Gallery → Set as wallpaper');
  } catch (e) {
    // the source doesn't allow direct download: open it so it can be saved manually
    window.open(it.full, '_blank', 'noopener');
    toast('Long-press the image or video and choose Save');
  }
});

$('#pvShare').addEventListener('click', async () => {
  if (!current) return;
  const it = current;
  try {
    const blob = await getBlob(it);
    const file = new File([blob], fileName(it), { type: blob.type });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file] });
      return;
    }
  } catch (e) { if (e && e.name === 'AbortError') return; }
  try {
    if (navigator.share) await navigator.share({ url: it.full, title: 'Wallpaper' });
    else { await navigator.clipboard.writeText(it.full); toast('Link copied'); }
  } catch (e) { /* cancelled */ }
});

/* ===================== effects ===================== */
const EFFECTS = [
  { id: 'aurora', label: 'Aurora', make: makeAurora },
  { id: 'particles', label: 'Particles', make: makeParticles },
  { id: 'matrix', label: 'Matrix', make: makeMatrix },
  { id: 'rain', label: 'Rain', make: makeRain }
];

function makeAurora() {
  let t = 0;
  return (g, w, h, dt) => {
    t += dt;
    g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#050814'; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'lighter';
    const cols = ['rgba(60,220,170,', 'rgba(110,90,255,', 'rgba(60,160,255,', 'rgba(220,90,200,'];
    cols.forEach((c, i) => {
      const x = w * (0.5 + 0.4 * Math.sin(t * 0.35 + i * 1.7));
      const y = h * (0.3 + 0.25 * Math.cos(t * 0.27 + i * 2.3) + i * 0.1);
      const r = Math.max(w, h) * 0.55;
      const gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, c + '0.45)'); gr.addColorStop(1, c + '0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    });
    g.globalCompositeOperation = 'source-over';
  };
}

function makeParticles() {
  let ps = null, W = 0, H = 0;
  return (g, w, h, dt) => {
    if (!ps || W !== w || H !== h) {
      W = w; H = h;
      const n = Math.round(Math.min(70, (w * h) / 9000));
      ps = Array.from({ length: n }, () => ({ x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - .5) * 28, vy: (Math.random() - .5) * 28 }));
    }
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#12082b'); bg.addColorStop(1, '#0a1030');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    ps.forEach((p) => {
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.x < 0 || p.x > w) p.vx *= -1;
      if (p.y < 0 || p.y > h) p.vy *= -1;
    });
    const link = Math.min(w, h) * 0.28;
    for (let i = 0; i < ps.length; i++) {
      for (let j = i + 1; j < ps.length; j++) {
        const d = Math.hypot(ps[i].x - ps[j].x, ps[i].y - ps[j].y);
        if (d < link) {
          g.strokeStyle = `rgba(150,130,255,${(1 - d / link) * 0.5})`;
          g.beginPath(); g.moveTo(ps[i].x, ps[i].y); g.lineTo(ps[j].x, ps[j].y); g.stroke();
        }
      }
      g.fillStyle = 'rgba(200,190,255,.9)';
      g.beginPath(); g.arc(ps[i].x, ps[i].y, 2, 0, 7); g.fill();
    }
  };
}

function makeMatrix() {
  let drops = null, W = 0, H = 0, acc = 0;
  const size = 16;
  return (g, w, h, dt) => {
    if (!drops || W !== w || H !== h) {
      W = w; H = h;
      drops = Array.from({ length: Math.ceil(w / size) }, () => Math.random() * -40);
      g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    }
    acc += dt;
    if (acc < 0.055) return;
    acc = 0;
    g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(0, 0, w, h);
    g.font = size + 'px monospace';
    drops.forEach((y, i) => {
      const ch = String.fromCharCode(0x30A0 + Math.floor(Math.random() * 96));
      g.fillStyle = '#7dffb0';
      g.fillText(ch, i * size, y * size);
      drops[i] = y * size > h && Math.random() > 0.97 ? 0 : y + 1;
    });
  };
}

function makeRain() {
  let drops = null, W = 0, H = 0;
  return (g, w, h, dt) => {
    if (!drops || W !== w || H !== h) {
      W = w; H = h;
      drops = Array.from({ length: Math.round(w / 6) }, () => ({ x: Math.random() * w, y: Math.random() * h, l: 10 + Math.random() * 22, v: 500 + Math.random() * 500 }));
    }
    const bg = g.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0b1220'); bg.addColorStop(1, '#1a2740');
    g.fillStyle = bg; g.fillRect(0, 0, w, h);
    g.strokeStyle = 'rgba(170,200,255,.55)'; g.lineWidth = 1.2;
    g.beginPath();
    drops.forEach((d) => {
      d.y += d.v * dt; d.x -= d.v * dt * 0.18;
      if (d.y > h) { d.y = -d.l; d.x = Math.random() * (w + 80); }
      g.moveTo(d.x, d.y); g.lineTo(d.x + d.l * 0.18, d.y - d.l);
    });
    g.stroke();
  };
}

const running = []; // {canvas, draw, raf, last}
function sizeCanvas(c, maxDpr) {
  const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
  const w = Math.round(c.clientWidth * dpr), h = Math.round(c.clientHeight * dpr);
  if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
}
function runCanvas(c, make, maxDpr) {
  const g = c.getContext('2d');
  const draw = make();
  const r = { c, last: performance.now(), raf: 0, dead: false };
  const frame = (now) => {
    if (r.dead) return;
    sizeCanvas(c, maxDpr);
    const dt = Math.min(0.05, (now - r.last) / 1000);
    r.last = now;
    draw(g, c.width, c.height, dt);
    r.raf = requestAnimationFrame(frame);
  };
  r.raf = requestAnimationFrame(frame);
  return r;
}
function stopRun(r) { r.dead = true; cancelAnimationFrame(r.raf); }

function startCards() {
  const list = $('#fxList');
  list.innerHTML = EFFECTS.map((f) => `<div class="fx" data-fx="${f.id}"><canvas></canvas><span>${f.label}</span></div>`).join('');
  $$('.fx', list).forEach((el, i) => running.push(runCanvas($('canvas', el), EFFECTS[i].make, 1)));
}
function stopCards() { while (running.length) stopRun(running.pop()); }

let fxRun = null;
$('#fxList').addEventListener('click', (e) => {
  const el = e.target.closest('[data-fx]');
  if (!el) return;
  const f = EFFECTS.find((x) => x.id === el.dataset.fx);
  stopCards();
  $('#fxView').classList.remove('hidden');
  fxRun = runCanvas($('#fxCanvas'), f.make, 2);
  history.pushState({ fx: 1 }, '');
});
function hideFx() {
  if (fxRun) { stopRun(fxRun); fxRun = null; }
  $('#fxView').classList.add('hidden');
  if (state.tab === 'effects') startCards();
}
$('#fxClose').addEventListener('click', () => { if (history.state && history.state.fx) history.back(); else hideFx(); });
window.addEventListener('popstate', () => { if (!$('#fxView').classList.contains('hidden')) hideFx(); });

/* ===================== settings ===================== */
$('#pbKey').value = pbKey();
$('#saveKey').addEventListener('click', () => {
  store.set('pbKey', $('#pbKey').value.trim());
  toast($('#pbKey').value.trim() ? 'Key saved' : 'Key removed');
});
$('#clearCache').addEventListener('click', () => {
  const del = [];
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith('c:')) del.push(k); }
  del.forEach((k) => store.del(k));
  toast('Cache cleared');
});

$('#proxyUrl').value = proxyBase();
$('#saveProxy').addEventListener('click', () => {
  store.set('proxy', $('#proxyUrl').value.trim());
  toast($('#proxyUrl').value.trim() ? 'Proxy saved' : 'Proxy removed');
});

let installEvt = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvt = e; });
window.addEventListener('appinstalled', () => { $('#installBox').classList.add('hidden'); });
$('#installBtn').addEventListener('click', async () => {
  if (!installEvt) { toast('Use your browser menu → Install app / Add to Home screen'); return; }
  installEvt.prompt();
  await installEvt.userChoice.catch(() => { });
  installEvt = null;
});
if (window.matchMedia('(display-mode: standalone)').matches) $('#installBox').classList.add('hidden');

/* ===================== start ===================== */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => { }));
}
showTab('images');
icons();
