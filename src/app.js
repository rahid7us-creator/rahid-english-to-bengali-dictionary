/* Rahid English to Bengali dictionary — offline app logic */
(function () {
  'use strict';

  const DATA = window.RAHID_DATA;
  const splash = document.getElementById('splash');
  const splashNote = document.getElementById('splashNote');

  if (!DATA) {
    if (splashNote) splashNote.textContent = 'Dictionary data could not be loaded.';
    return;
  }

  // ---------- Data index ----------
  const meta = DATA.meta;
  const fullMap = new Map();
  for (const item of DATA.full) {
    const key = String(item[0]).toLowerCase();
    fullMap.set(key, {
      key,
      word: item[0],
      bn: item[1] || [],
      def: item[2] || [],
      syn: item[3] || [],
      ant: item[4] || [],
      curated: item[5] === 1,
      rich: true
    });
  }
  const extMap = DATA.ext;
  const fullKeys = Array.from(fullMap.keys());
  const allWords = fullKeys.concat(Object.keys(extMap)).sort();

  const SEARCH_LIMIT = 80;
  const STORE = { saved: 'rahid.saved.v1', recent: 'rahid.recent.v1', theme: 'rahid.theme.v1' };

  const POPULAR = [
    'love', 'friend', 'dream', 'hope', 'courage', 'knowledge', 'freedom', 'peace',
    'home', 'mother', 'nature', 'ocean', 'star', 'light', 'heart', 'smile',
    'journey', 'wonder', 'harmony', 'blossom', 'breeze', 'sunrise', 'beautiful', 'happy',
    'book', 'water', 'music', 'family', 'memory', 'kindness', 'truth', 'wisdom',
    'garden', 'rain', 'flower', 'moon', 'fire', 'sky', 'tea', 'cat', 'dog', 'eat',
    'serendipity', 'resilience', 'empathy'
  ].filter((word) => lookup(word));

  const WORD_OF_DAY_POOL = [
    'serendipity', 'ephemeral', 'resilience', 'empathy', 'nostalgia', 'euphoria', 'eloquent',
    'wanderlust', 'solitude', 'gratitude', 'mellifluous', 'luminous', 'serene', 'zephyr',
    'petrichor', 'halcyon', 'iridescent', 'sanguine', 'blossom', 'horizon', 'cascade',
    'tranquil', 'reverie', 'radiance', 'felicity', 'aesthetic', 'whimsical', 'benevolent',
    'tenacious', 'ethereal', 'vivid', 'cherish', 'flourish', 'dazzle', 'moonlight', 'sunrise'
  ].filter((word) => fullMap.has(word));

  const SUGGESTIONS = ['book', 'beautiful', 'love', 'dream', 'serendipity', 'cat'].filter((word) => lookup(word));
  const SPEECH_OK = typeof window.speechSynthesis !== 'undefined' && typeof window.SpeechSynthesisUtterance !== 'undefined';
  const numberFormatter = new Intl.NumberFormat('en-US');

  function splitExt(value) {
    return String(value || '').split(' ; ').map((part) => part.trim()).filter(Boolean);
  }

  function lookup(rawKey) {
    const key = String(rawKey == null ? '' : rawKey).toLowerCase().trim();
    if (!key) return null;
    const full = fullMap.get(key);
    if (full) return full;
    const ext = extMap[key];
    if (ext !== undefined) {
      return { key, word: key, bn: splitExt(ext), def: [], syn: [], ant: [], curated: false, rich: false };
    }
    return null;
  }

  // ---------- Helpers ----------
  function normalize(value) {
    return String(value == null ? '' : value).toLowerCase().replace(/\s+/g, ' ').trim();
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (ch) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
    ));
  }

  function truncate(value, max) {
    const text = String(value == null ? '' : value);
    return text.length > max ? text.slice(0, max - 1).trimEnd() + '…' : text;
  }

  function formatNumber(value) {
    return numberFormatter.format(Number(value) || 0);
  }

  function icon(name, extraClass) {
    return '<svg class="icon' + (extraClass ? ' ' + extraClass : '') + '" aria-hidden="true"><use href="#i-' + name + '"></use></svg>';
  }

  function isMobile() {
    return window.matchMedia('(max-width: 980px)').matches;
  }

  function loadArray(key, max) {
    try {
      const parsed = JSON.parse(localStorage.getItem(key) || '[]');
      if (!Array.isArray(parsed)) return [];
      const seen = new Set();
      const out = [];
      for (const value of parsed) {
        if (typeof value !== 'string') continue;
        const k = value.toLowerCase();
        if (seen.has(k) || !lookup(k)) continue;
        seen.add(k);
        out.push(k);
        if (out.length >= max) break;
      }
      return out;
    } catch (error) {
      return [];
    }
  }

  function persist(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (error) {
      /* Storage may be disabled — the app still works for this session. */
    }
  }

  // ---------- Search ----------
  function lowerBound(sorted, target) {
    let lo = 0;
    let hi = sorted.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (sorted[mid] < target) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  }

  function searchWords(rawQuery) {
    const q = normalize(rawQuery);
    if (!q) return [];
    const seen = new Set();
    const out = [];
    const push = (word) => {
      if (word && !seen.has(word)) {
        seen.add(word);
        out.push(word);
      }
    };

    if (lookup(q)) push(q);

    // Common words first when they share the prefix.
    for (const word of POPULAR) {
      if (word.startsWith(q)) push(word);
    }

    // Prefix range, shortest words first.
    let index = lowerBound(allWords, q);
    const prefix = [];
    while (index < allWords.length && allWords[index].startsWith(q) && prefix.length < 900) {
      prefix.push(allWords[index]);
      index += 1;
    }
    prefix.sort((a, b) => a.length - b.length || (a < b ? -1 : a > b ? 1 : 0));
    for (const word of prefix) {
      push(word);
      if (out.length >= SEARCH_LIMIT) break;
    }

    // If the query is not at the start of enough words, look inside words too.
    if (out.length < 12) {
      for (const word of fullKeys) {
        if (word.includes(q)) {
          push(word);
          if (out.length >= SEARCH_LIMIT) break;
        }
      }
    }
    if (out.length < 12) {
      for (const word of allWords) {
        if (word.includes(q)) {
          push(word);
          if (out.length >= SEARCH_LIMIT) break;
        }
      }
    }
    return out.slice(0, SEARCH_LIMIT);
  }

  // ---------- Persistent state ----------
  const savedWords = loadArray(STORE.saved, 500);
  const recentWords = loadArray(STORE.recent, 24);
  let theme = 'light';
  try {
    theme = localStorage.getItem(STORE.theme) === 'dark' ? 'dark' : 'light';
  } catch (error) {
    theme = 'light';
  }

  function dayNumber() {
    const now = new Date();
    return Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
  }
  const WORD_OF_DAY = WORD_OF_DAY_POOL.length
    ? WORD_OF_DAY_POOL[((dayNumber() % WORD_OF_DAY_POOL.length) + WORD_OF_DAY_POOL.length) % WORD_OF_DAY_POOL.length]
    : (POPULAR[0] || null);

  const state = {
    view: 'discover',
    query: '',
    results: [],
    selected: WORD_OF_DAY,
    detailOpen: false,
    listScrollPos: 0
  };

  // ---------- DOM ----------
  const els = {
    searchInput: document.getElementById('searchInput'),
    searchBox: document.getElementById('searchBox'),
    clearSearch: document.getElementById('clearSearch'),
    searchMeta: document.getElementById('searchMeta'),
    searchKbd: document.getElementById('searchKbd'),
    pageEyebrow: document.getElementById('pageEyebrow'),
    pageTitle: document.getElementById('pageTitle'),
    pageSub: document.getElementById('pageSub'),
    listTitle: document.getElementById('listTitle'),
    listSub: document.getElementById('listSub'),
    wordList: document.getElementById('wordList'),
    listFoot: document.getElementById('listFoot'),
    shuffleBtn: document.getElementById('shuffleBtn'),
    detailPanel: document.getElementById('detailPanel'),
    detailContent: document.getElementById('detailContent'),
    savedCount: document.getElementById('savedCount'),
    savedCountMobile: document.getElementById('savedCountMobile'),
    sidebarTotal: document.getElementById('sidebarTotal'),
    toast: document.getElementById('toast')
  };

  if (els.sidebarTotal) els.sidebarTotal.textContent = formatNumber(meta.total);
  if (els.searchKbd) els.searchKbd.textContent = /Mac|iPhone|iPad/i.test(navigator.platform || '') ? '⌘ K' : 'Ctrl K';

  // ---------- Theme ----------
  function applyTheme(nextTheme) {
    theme = nextTheme === 'dark' ? 'dark' : 'light';
    document.documentElement.dataset.theme = theme;
    const isDark = theme === 'dark';
    document.querySelectorAll('[data-theme-toggle]').forEach((button) => {
      button.setAttribute('aria-label', isDark ? 'Switch to light mode' : 'Switch to dark mode');
      const label = button.querySelector('.theme-label');
      if (label) label.textContent = isDark ? 'Light mode' : 'Dark mode';
    });
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) themeMeta.setAttribute('content', isDark ? '#0B1210' : '#0F3D33');
    // Keep Android status/navigation bar icons readable in both themes.
    try {
      const systemBars = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.SystemBars;
      if (systemBars && typeof systemBars.setStyle === 'function') {
        const request = systemBars.setStyle({ style: isDark ? 'DARK' : 'LIGHT' });
        if (request && typeof request.catch === 'function') request.catch(() => {});
      }
    } catch (error) { /* Not running inside the Android shell. */ }
  }

  function toggleTheme() {
    applyTheme(theme === 'dark' ? 'light' : 'dark');
    try { localStorage.setItem(STORE.theme, theme); } catch (error) { /* ignore */ }
  }

  // ---------- Toast ----------
  let toastTimer = null;
  function showToast(message) {
    if (!els.toast) return;
    els.toast.textContent = message;
    els.toast.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => els.toast.classList.remove('is-visible'), 2800);
  }

  // ---------- Data derived views ----------
  function currentList() {
    if (normalize(state.query)) return state.results;
    if (state.view === 'saved') return savedWords.filter((word) => lookup(word));
    if (state.view === 'recent') return recentWords.filter((word) => lookup(word));
    if (state.view === 'discover') return POPULAR;
    return [];
  }

  function addRecent(key) {
    const index = recentWords.indexOf(key);
    if (index !== -1) recentWords.splice(index, 1);
    recentWords.unshift(key);
    if (recentWords.length > 24) recentWords.length = 24;
    persist(STORE.recent, recentWords);
  }

  // ---------- Rendering: navigation, heading, search chrome ----------
  const VIEW_COPY = {
    discover: ['Explore the language', 'Discover', 'A word bridge between English and বাংলা.'],
    saved: ['Your collection', 'Saved words', 'Words you want to keep close.'],
    recent: ['Your trail', 'Recently viewed', 'Pick up where you left off.'],
    about: ['The story', 'About Rahid', 'A small, offline bridge between two languages.']
  };

  function syncBodyClasses() {
    document.body.classList.toggle('detail-open', state.detailOpen);
    document.body.classList.toggle('about-mode', state.view === 'about');
  }

  function renderNav() {
    document.querySelectorAll('.nav-btn, .bottom-btn').forEach((button) => {
      const active = button.dataset.view === state.view;
      button.classList.toggle('is-active', active);
      if (active) button.setAttribute('aria-current', 'page');
      else button.removeAttribute('aria-current');
    });
    const count = savedWords.length;
    if (els.savedCount) els.savedCount.textContent = String(count);
    if (els.savedCountMobile) {
      els.savedCountMobile.textContent = String(count);
      els.savedCountMobile.hidden = count === 0;
    }
  }

  function renderHeading() {
    const copy = state.view === 'saved' && normalize(state.query)
      ? VIEW_COPY.discover
      : VIEW_COPY[state.view] || VIEW_COPY.discover;
    let sub = copy[2];
    if (state.view === 'saved' && !normalize(state.query)) {
      sub = savedWords.length
        ? savedWords.length + (savedWords.length === 1 ? ' word kept close.' : ' words kept close.')
        : 'Words you want to keep close.';
    } else if (state.view === 'recent' && !normalize(state.query)) {
      sub = recentWords.length ? 'Pick up where you left off.' : 'Your word trail will appear here.';
    }
    if (els.pageEyebrow) els.pageEyebrow.textContent = copy[0];
    if (els.pageTitle) els.pageTitle.textContent = copy[1];
    if (els.pageSub) els.pageSub.textContent = sub;
  }

  function renderSearchChrome() {
    const hasText = els.searchInput.value.length > 0;
    if (els.clearSearch) els.clearSearch.hidden = !hasText;
    if (!els.searchMeta) return;
    const q = normalize(state.query);
    if (!q || state.view === 'about') {
      els.searchMeta.textContent = '';
      return;
    }
    const count = state.results.length;
    if (count === 0) els.searchMeta.textContent = 'No matches';
    else if (count >= SEARCH_LIMIT) els.searchMeta.textContent = 'Top ' + SEARCH_LIMIT + ' matches';
    else els.searchMeta.textContent = formatNumber(count) + (count === 1 ? ' match' : ' matches');
  }

  // ---------- Rendering: list ----------
  function suggestionsHtml() {
    return SUGGESTIONS.map((word) =>
      '<button class="suggest-btn" type="button" data-suggest="' + escapeHtml(word) + '">' + escapeHtml(word) + '</button>'
    ).join('');
  }

  function listEmptyHtml(kind) {
    const q = normalize(state.query);
    if (kind === 'search') {
      return '<div class="list-empty">' +
        '<span class="empty-icon">' + icon('search') + '</span>' +
        '<h3>No matches for “' + escapeHtml(truncate(state.query.trim(), 26)) + '”</h3>' +
        '<p>Check the spelling or try a shorter word.</p>' +
        '<div class="empty-actions">' + suggestionsHtml() + '</div>' +
        '</div>';
    }
    if (kind === 'saved') {
      return '<div class="list-empty">' +
        '<span class="empty-icon">' + icon('bookmark') + '</span>' +
        '<h3>No saved words yet</h3>' +
        '<p>Tap the bookmark on any word to keep it here.</p>' +
        '<div class="empty-actions"><button class="primary-btn" type="button" data-view="discover">' + icon('compass') + 'Discover words</button></div>' +
        '</div>';
    }
    if (kind === 'recent') {
      return '<div class="list-empty">' +
        '<span class="empty-icon">' + icon('clock') + '</span>' +
        '<h3>Nothing here yet</h3>' +
        '<p>Words you open will appear here so you can find them again.</p>' +
        '<div class="empty-actions"><button class="primary-btn" type="button" data-view="discover">' + icon('compass') + 'Find a word</button></div>' +
        '</div>';
    }
    return '';
  }

  function wordItemHtml(key) {
    const item = lookup(key);
    if (!item) return '';
    const bnFirst = item.bn[0] || '';
    const isActive = key === state.selected;
    const isSaved = savedWords.includes(key);
    const savedLabel = isSaved ? 'Remove from saved' : 'Save word';
    return '<div class="word-item' + (isActive ? ' is-active' : '') + '" role="button" tabindex="0" data-word="' + escapeHtml(key) + '" aria-label="' + escapeHtml(item.word + ' — ' + bnFirst) + '">' +
      '<span class="letter-tile" aria-hidden="true">' + escapeHtml(item.word.charAt(0)) + '</span>' +
      '<span class="word-copy">' +
        '<span class="word-main">' + escapeHtml(item.word) + '</span>' +
        '<span class="word-bn" lang="bn">' + escapeHtml(bnFirst) + '</span>' +
      '</span>' +
      '<button class="star-btn' + (isSaved ? ' is-saved' : '') + '" type="button" data-save="' + escapeHtml(key) + '" aria-label="' + savedLabel + '" aria-pressed="' + (isSaved ? 'true' : 'false') + '" title="' + savedLabel + '">' + icon('bookmark') + '</button>' +
      '</div>';
  }

  function renderList(options) {
    const q = normalize(state.query);
    if (state.view === 'about' && !q) return;

    const words = currentList();
    const previousScroll = els.wordList.scrollTop;
    let title = 'Popular words';
    let sub = 'A good place to begin';
    let foot = '';
    let emptyKind = '';

    if (q) {
      title = 'Search results';
      sub = words.length ? 'For “' + truncate(state.query.trim(), 28) + '”' : 'Nothing matched';
      foot = words.length >= SEARCH_LIMIT ? 'Showing the top ' + SEARCH_LIMIT + ' matches' : '';
      if (!words.length) emptyKind = 'search';
    } else if (state.view === 'discover') {
      foot = formatNumber(meta.total) + ' words available offline';
    } else if (state.view === 'saved') {
      title = 'Saved words';
      sub = words.length ? 'Kept close for later' : 'Your personal collection';
      foot = words.length ? formatNumber(words.length) + (words.length === 1 ? ' saved word' : ' saved words') : '';
      if (!words.length) emptyKind = 'saved';
    } else if (state.view === 'recent') {
      title = 'Recent words';
      sub = words.length ? 'Your latest lookups' : 'Your word trail';
      foot = words.length ? 'Last ' + formatNumber(words.length) + ' words' : '';
      if (!words.length) emptyKind = 'recent';
    }

    els.listTitle.textContent = title;
    els.listSub.textContent = sub;
    els.listFoot.textContent = foot;
    if (els.shuffleBtn) els.shuffleBtn.hidden = !(state.view === 'discover' && !q);

    if (!words.length) {
      els.wordList.innerHTML = listEmptyHtml(emptyKind);
    } else {
      els.wordList.innerHTML = words.map((word) => wordItemHtml(word)).join('');
    }
    els.wordList.scrollTop = options && options.keepListScroll ? previousScroll : 0;
  }

  // ---------- Rendering: detail pieces ----------
  function emptyArt() {
    return '<svg class="empty-art" viewBox="0 0 180 130" fill="none" aria-hidden="true">' +
      '<ellipse cx="90" cy="116" rx="66" ry="8" fill="var(--line)" opacity=".55"/>' +
      '<circle cx="142" cy="28" r="18" fill="var(--accent-soft)"/>' +
      '<circle cx="142" cy="28" r="8" fill="var(--accent)" opacity=".8"/>' +
      '<path d="M25 56c20-8 41-8 62 1v50c-21-9-42-9-62-1V56z" fill="var(--mint)" stroke="var(--meanings)" stroke-width="2.5" stroke-linejoin="round"/>' +
      '<path d="M87 57c21-9 42-9 62-1v50c-20-8-41-8-62 1V57z" fill="var(--surface-2)" stroke="var(--meanings)" stroke-width="2.5" stroke-linejoin="round"/>' +
      '<path d="M87 57v50" stroke="var(--meanings)" stroke-width="2.5"/>' +
      '<path d="M40 70c10-3 20-2 30 2M40 81c10-3 20-2 30 2M40 92c10-3 20-2 30 2" stroke="var(--accent)" stroke-width="2" stroke-linecap="round" opacity=".7"/>' +
      '<path d="M104 70c10-4 20-5 30-2M104 81c10-4 20-5 30-2" stroke="var(--accent)" stroke-width="2" stroke-linecap="round" opacity=".7"/>' +
      '<circle cx="120" cy="92" r="12" fill="var(--surface)" stroke="var(--meanings)" stroke-width="2.5"/>' +
      '<path d="m129 101 10 10" stroke="var(--meanings)" stroke-width="3" stroke-linecap="round"/>' +
      '<path d="M120 87v10M115 92h10" stroke="var(--accent)" stroke-width="2" stroke-linecap="round"/>' +
      '</svg>';
  }

  function renderNoResults() {
    return '<div class="empty">' + emptyArt() +
      '<h2>No word found for “<span>' + escapeHtml(truncate(state.query.trim(), 36)) + '</span>”</h2>' +
      '<p>Check the spelling, try a shorter word, or begin with one of these.</p>' +
      '<div class="empty-actions">' + suggestionsHtml() + '</div>' +
      '</div>';
  }

  function renderEmptyDetail(kind) {
    if (kind === 'saved') {
      return '<div class="empty">' + emptyArt() +
        '<h2>Your saved words will live here.</h2>' +
        '<p>Tap the bookmark icon on any word and it will be waiting for you in Saved. Your collection stays on this device.</p>' +
        '<div class="empty-actions"><button class="primary-btn" type="button" data-view="discover">' + icon('compass') + 'Discover words</button></div>' +
        '</div>';
    }
    if (kind === 'recent') {
      return '<div class="empty">' + emptyArt() +
        '<h2>Your word trail starts here.</h2>' +
        '<p>Every word you open is kept in Recent so you can return to it. Nothing leaves this device.</p>' +
        '<div class="empty-actions"><button class="primary-btn" type="button" data-view="discover">' + icon('compass') + 'Find a word</button></div>' +
        '</div>';
    }
    return '<div class="empty">' + emptyArt() +
      '<h2>Find your next word.</h2>' +
      '<p>Search in English and read the meaning in বাংলা.</p>' +
      '<div class="empty-actions">' + suggestionsHtml() + '</div>' +
      '</div>';
  }

  function relationChip(text, kind) {
    const key = normalize(text);
    const exists = !!lookup(key);
    const cls = 'chip' + (kind === 'ant' ? ' chip--ant' : '');
    if (exists) {
      return '<button class="' + cls + '" type="button" data-jump="' + escapeHtml(key) + '">' + escapeHtml(text) + '<span class="chip-arrow" aria-hidden="true">↗</span></button>';
    }
    return '<span class="' + cls + '">' + escapeHtml(text) + '</span>';
  }

  function renderEntry(rawKey) {
    const item = lookup(rawKey);
    if (!item) return renderNoResults();

    const key = item.key;
    const q = normalize(state.query);
    const isWotd = state.view === 'discover' && !q && key === WORD_OF_DAY;
    const isSaved = savedWords.includes(key);

    const badges = [];
    if (isWotd) {
      badges.push('<span class="badge badge--accent">' + icon('sparkles') + 'Word of the day</span>');
    }
    badges.push('<span class="badge">' + (item.rich ? (item.curated ? 'Hand-checked entry' : 'Full entry') : 'Extended glossary') + '</span>');

    const savedLabel = isSaved ? 'Remove from saved' : 'Save word';
    const speakButton = SPEECH_OK
      ? '<button class="icon-btn" type="button" data-action="speak" aria-label="Listen to ' + escapeHtml(item.word) + '" title="Listen">' + icon('speaker') + '</button>'
      : '';
    const actions = speakButton +
      '<button class="icon-btn save-btn' + (isSaved ? ' is-saved' : '') + '" type="button" data-action="save" aria-label="' + savedLabel + '" aria-pressed="' + (isSaved ? 'true' : 'false') + '" title="' + savedLabel + '">' + icon('bookmark') + '</button>' +
      '<button class="icon-btn" type="button" data-action="copy" aria-label="Copy word and Bengali meaning" title="Copy">' + icon('copy') + '</button>';

    const bn = item.bn || [];
    const defs = item.def || [];
    const synonyms = item.syn || [];
    const antonyms = item.ant || [];
    const sections = [];
    let sectionNumber = 1;

    // 01 — Bengali meanings
    let meaningsBody = '';
    if (bn.length) {
      meaningsBody = '<div class="meaning-primary" lang="bn"><span class="highlight">' + escapeHtml(bn[0]) + '</span></div>';
      if (bn.length > 1) {
        meaningsBody += '<div class="meaning-more" lang="bn">' + bn.slice(1).map((meaning) =>
          '<span class="meaning-chip">' + escapeHtml(meaning) + '</span>'
        ).join('') + '</div>';
      }
    }
    sections.push(
      '<section class="section">' +
        '<div class="section-label"><span class="label-index">' + String(sectionNumber++).padStart(2, '0') + '</span><h3 lang="bn">বাংলা অর্থ</h3><span class="label-en">Bengali meaning</span></div>' +
        meaningsBody +
      '</section>'
    );

    // 02 — English definitions
    if (defs.length) {
      sections.push(
        '<section class="section">' +
          '<div class="section-label"><span class="label-index">' + String(sectionNumber++).padStart(2, '0') + '</span><h3>English definition</h3><span class="label-en">' + (defs.length === 1 ? '1 sense' : defs.length + ' senses') + '</span></div>' +
          '<ol class="defs">' + defs.map((definition) => '<li>' + escapeHtml(definition) + '</li>').join('') + '</ol>' +
        '</section>'
      );
    }

    // 03 — Related words
    if (synonyms.length || antonyms.length) {
      let relationBody = '';
      if (synonyms.length) {
        relationBody += '<div class="relation-card"><h4>Synonyms <span lang="bn">সমার্থক শব্দ</span></h4><div class="chips">' +
          synonyms.map((word) => relationChip(word, 'syn')).join('') + '</div></div>';
      }
      if (antonyms.length) {
        relationBody += '<div class="relation-card"><h4>Antonyms <span lang="bn">বিপরীত শব্দ</span></h4><div class="chips">' +
          antonyms.map((word) => relationChip(word, 'ant')).join('') + '</div></div>';
      }
      sections.push(
        '<section class="section">' +
          '<div class="section-label"><span class="label-index">' + String(sectionNumber++).padStart(2, '0') + '</span><h3>Related words</h3><span class="label-en">Word relations</span></div>' +
          '<div class="relation-grid">' + relationBody + '</div>' +
        '</section>'
      );
    }

    const glossaryNote = !item.rich
      ? '<div class="glossary-note">' +
          '<span class="note-icon" aria-hidden="true">i</span>' +
          '<div><strong>Extended glossary entry</strong><p>This word comes from the wider glossary. It includes a Bengali meaning only; detailed English definitions and word relations are not available for it.</p></div>' +
        '</div>'
      : '';

    const sourceLabel = item.rich
      ? (item.curated ? 'Hand-checked essential' : 'e2b_dictionary (MIT)')
      : 'Word Voyager glossary (CC BY-SA 4.0)';

    return '<div class="detail-inner">' +
      '<button class="mobile-back" type="button" data-action="back">' + icon('arrow-left') + 'Back to words</button>' +
      '<div class="detail-top">' +
        '<div class="detail-badges">' + badges.join('') + '</div>' +
        '<div class="detail-actions">' + actions + '</div>' +
      '</div>' +
      '<div class="hero">' +
        '<span class="hero-watermark" aria-hidden="true">অ</span>' +
        '<h2 class="headword' + (item.word.length > 13 ? ' headword--long' : '') + '" lang="en">' + escapeHtml(item.word) + '</h2>' +
        '<div class="hero-sub">' +
          '<span class="lang-pill">English</span>' +
          '<span class="bridge-line" aria-hidden="true"><span></span>' + icon('arrow-right') + '<span></span></span>' +
          '<span class="lang-pill lang-pill--bn" lang="bn">বাংলা</span>' +
        '</div>' +
      '</div>' +
      glossaryNote +
      sections.join('') +
      '<p class="source-note"><span>' + escapeHtml(sourceLabel) + '</span><span class="dot">·</span><span>Rahid English to Bengali dictionary</span></p>' +
      '<div class="detail-footer-art" aria-hidden="true"></div>' +
      '</div>';
  }

  function sourceLink(name, url) {
    if (!url) return '<span class="source-head"><strong>' + escapeHtml(name) + '</strong></span>';
    return '<a href="' + escapeHtml(url) + '" target="_blank" rel="noopener noreferrer">' + escapeHtml(name) + icon('external') + '</a>';
  }

  function renderAbout() {
    const stats = [
      [formatNumber(meta.total), 'words in the offline dictionary'],
      [formatNumber(meta.full), 'full entries with English definitions'],
      [formatNumber(meta.extended), 'extended glossary entries'],
      [formatNumber(meta.curated), 'hand-checked essential words']
    ];
    const features = [
      ['search', '<strong>Search as you type.</strong> Find a word by its first letters, or anywhere inside it.'],
      ['book-open', '<strong>Read clearly.</strong> Bengali meanings come first, followed by English definitions, synonyms and antonyms.'],
      ['bookmark', '<strong>Keep favourites.</strong> Save words and return to them in Saved, or pick up your trail in Recent.'],
      ['copy', '<strong>Copy and listen.</strong> Copy a word with its meaning, or hear the English word spoken by your device.'],
      ['moon', '<strong>Light or dark.</strong> Switch the theme to suit your eyes, day or night.'],
      ['shield', '<strong>No account. No internet.</strong> Everything works offline and your saved words stay on this device.']
    ];

    return '<div class="about-inner">' +
      '<header class="about-hero">' +
        '<span class="about-kicker">' + icon('sparkles') + 'About Rahid English to Bengali dictionary</span>' +
        '<h2 class="about-title">A small bridge between <em>English</em> and <span class="bn" lang="bn">বাংলা</span>.</h2>' +
        '<p class="about-lead">Rahid English to Bengali dictionary is a fast, offline English–Bengali dictionary. Search ' + formatNumber(meta.total) + ' words, read clear Bengali meanings, save favourites, and keep a recent history — without an account or an internet connection.</p>' +
      '</header>' +
      '<div class="stat-grid">' + stats.map((stat) =>
        '<div class="stat-card"><span class="stat-value">' + stat[0] + '</span><span class="stat-label">' + stat[1] + '</span></div>'
      ).join('') + '</div>' +
      '<div class="about-grid">' +
        '<section class="about-card"><h3>What you can do</h3><ul>' +
          features.map((feature) => '<li>' + icon(feature[0]) + '<span>' + feature[1] + '</span></li>').join('') +
        '</ul></section>' +
        '<section class="about-card"><h3>Sources &amp; thanks</h3>' +
          '<div class="source"><div class="source-head">' + sourceLink('e2b_dictionary — Towfik Ahmed Razin', 'https://github.com/towfikahmed0/e2b_dictionary') + '<span class="license-tag">MIT</span></div><p>Bengali meanings, English definitions, synonyms and antonyms for the full entries.</p></div>' +
          '<div class="source"><div class="source-head">' + sourceLink('Word Voyager English–Bengali glossary — Tiyas Banerjee', 'https://www.kaggle.com/datasets/tiyasb/over-315k-english-words-with-bengali-meaning') + '<span class="license-tag">CC BY-SA 4.0</span></div><p>The wider English–Bengali word list that gives the dictionary its breadth.</p></div>' +
          '<div class="source"><div class="source-head"><strong>Hand-checked essentials — Rahid</strong><span class="license-tag">MIT</span></div><p>Accurate meanings for common short words and function words such as “cat”, “eat”, “in” and “yes”.</p></div>' +
        '</section>' +
      '</div>' +
      '<section class="about-card license-card"><h3>Licenses &amp; attribution</h3>' +
        '<p class="license-note">The Rahid English to Bengali dictionary app code is released under the <strong>MIT License</strong>. Dictionary data combines e2b_dictionary (MIT) and the Word Voyager English–Bengali glossary (CC BY-SA 4.0); the combined data is shared under <strong>CC BY-SA 4.0</strong>. Hand-checked essentials are by Rahid. License details and attribution are in <strong>LICENSES.md</strong> in the project folder.</p>' +
      '</section>' +
      '<div class="about-foot"><span class="bn" lang="bn">একটি শব্দ, একটি সেতু।</span><span>Rahid English to Bengali dictionary ' + escapeHtml(meta.version || '1.0.0') + ' · Made for curious minds</span></div>' +
      '</div>';
  }

  function renderDetail(options) {
    let html = '';
    if (state.view === 'about') {
      html = renderAbout();
    } else {
      const q = normalize(state.query);
      const words = currentList();
      if (q && !words.length) {
        html = renderNoResults();
      } else if (!q && (state.view === 'saved' || state.view === 'recent') && !words.length) {
        html = renderEmptyDetail(state.view);
      } else if (state.selected) {
        html = renderEntry(state.selected);
      } else {
        html = renderEmptyDetail('discover');
      }
    }
    els.detailContent.innerHTML = html;
    if (!(options && options.keepDetailScroll)) els.detailPanel.scrollTop = 0;
  }

  function renderAll(options) {
    const opts = options || {};
    syncBodyClasses();
    renderNav();
    renderHeading();
    renderSearchChrome();
    renderList(opts);
    renderDetail(opts);
  }

  // ---------- Actions ----------
  function setView(view) {
    if (!VIEW_COPY[view]) return;
    state.view = view;
    state.query = '';
    state.results = [];
    els.searchInput.value = '';
    state.detailOpen = false;
    if (view === 'discover') {
      state.selected = WORD_OF_DAY;
    } else if (view === 'saved') {
      state.selected = savedWords.find((word) => lookup(word)) || null;
    } else if (view === 'recent') {
      state.selected = recentWords.find((word) => lookup(word)) || null;
    } else {
      state.selected = null;
    }
    renderAll();
    if (window.scrollY > 0) window.scrollTo(0, 0);
    if (document.activeElement === els.searchInput) els.searchInput.blur();
  }

  function handleInput() {
    const raw = els.searchInput.value;
    state.query = raw;
    const q = normalize(raw);
    if (q && state.view !== 'discover') state.view = 'discover';
    if (q) {
      state.results = searchWords(q);
      state.selected = state.results[0] || null;
      state.detailOpen = false;
    } else {
      state.results = [];
      state.detailOpen = false;
      if (state.view === 'discover') state.selected = WORD_OF_DAY;
    }
    renderAll({ keepListScroll: false, keepDetailScroll: false });
  }

  function submitSearch(word) {
    els.searchInput.value = word;
    handleInput();
    if (isMobile()) els.searchInput.blur();
  }

  function clearSearch() {
    els.searchInput.value = '';
    state.query = '';
    state.results = [];
    state.detailOpen = false;
    if (state.view === 'discover') state.selected = WORD_OF_DAY;
    else if (state.view === 'saved' || state.view === 'recent') {
      const words = currentList();
      state.selected = words[0] || null;
    }
    renderAll({ keepListScroll: false, keepDetailScroll: false });
    els.searchInput.focus();
  }

  function selectWord(rawKey) {
    const key = normalize(rawKey);
    const item = lookup(key);
    if (!item) {
      showToast('That word is not in the dictionary.');
      return;
    }
    if (isMobile() && !state.detailOpen) state.listScrollPos = window.scrollY;
    state.selected = key;
    addRecent(key);
    if (state.view === 'about') state.view = 'discover';
    state.detailOpen = true;
    renderAll({ keepListScroll: true, keepDetailScroll: false });
    if (isMobile()) window.scrollTo(0, 0);
  }

  function goBack() {
    if (!state.detailOpen) return;
    state.detailOpen = false;
    const words = currentList();
    if (!words.includes(state.selected)) state.selected = words[0] || null;
    renderAll({ keepListScroll: true, keepDetailScroll: false });
    const top = state.listScrollPos || 0;
    window.scrollTo(0, top);
  }

  function jumpToWord(rawKey) {
    const key = normalize(rawKey);
    if (!lookup(key)) {
      showToast('That word is not in the dictionary.');
      return;
    }
    const wasOpen = state.detailOpen;
    if (isMobile() && !wasOpen) state.listScrollPos = window.scrollY;
    state.view = 'discover';
    state.query = key;
    state.results = searchWords(key);
    state.selected = key;
    addRecent(key);
    state.detailOpen = true;
    els.searchInput.value = key;
    renderAll({ keepListScroll: false, keepDetailScroll: false });
    if (isMobile()) window.scrollTo(0, 0);
  }

  function toggleSaved(rawKey) {
    const key = normalize(rawKey);
    const item = lookup(key);
    if (!item) return;
    const index = savedWords.indexOf(key);
    let added = false;
    if (index !== -1) {
      savedWords.splice(index, 1);
    } else {
      savedWords.unshift(key);
      added = true;
    }
    persist(STORE.saved, savedWords);

    if (state.view === 'saved' && !added && !(isMobile() && state.detailOpen)) {
      const words = currentList();
      if (!words.includes(state.selected)) state.selected = words[0] || null;
      if (!state.selected) state.detailOpen = false;
    }

    renderAll({ keepListScroll: true, keepDetailScroll: true });
    showToast(added
      ? 'Saved “' + truncate(item.word, 24) + '” to your collection.'
      : 'Removed “' + truncate(item.word, 24) + '” from saved.');
  }

  function copyCurrent() {
    const item = state.selected ? lookup(state.selected) : null;
    if (!item) return;
    const text = item.word + ' — ' + item.bn.join(', ');
    const done = () => showToast('Copied “' + truncate(item.word, 24) + '” with its Bengali meaning.');
    const fallback = () => {
      try {
        const area = document.createElement('textarea');
        area.value = text;
        area.setAttribute('readonly', '');
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        const ok = document.execCommand('copy');
        area.remove();
        if (ok) done();
        else showToast('Could not copy automatically. Select the text and copy it.');
      } catch (error) {
        showToast('Could not copy automatically. Select the text and copy it.');
      }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done).catch(fallback);
    } else {
      fallback();
    }
  }

  function speakCurrent() {
    const item = state.selected ? lookup(state.selected) : null;
    if (!item) return;
    if (!SPEECH_OK) {
      showToast('Speech is not available on this device.');
      return;
    }
    try {
      window.speechSynthesis.cancel();
      const utterance = new window.SpeechSynthesisUtterance(item.word);
      utterance.lang = 'en-US';
      utterance.rate = 0.88;
      const voices = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
      const voice = voices.find((entry) => /^en[-_]/i.test(entry.lang || ''));
      if (voice) utterance.voice = voice;
      window.speechSynthesis.speak(utterance);
    } catch (error) {
      showToast('Speech is not available on this device.');
    }
  }

  function shuffleWord() {
    state.view = 'discover';
    state.query = '';
    state.results = [];
    els.searchInput.value = '';
    const pool = WORD_OF_DAY_POOL.length ? WORD_OF_DAY_POOL : POPULAR;
    if (!pool.length) return;
    let index = Math.floor(Math.random() * pool.length);
    if (pool.length > 1 && pool[index] === state.selected) index = (index + 1) % pool.length;
    const key = pool[index];
    if (isMobile() && !state.detailOpen) state.listScrollPos = window.scrollY;
    state.selected = key;
    addRecent(key);
    state.detailOpen = true;
    renderAll({ keepListScroll: false, keepDetailScroll: false });
    if (isMobile()) window.scrollTo(0, 0);
  }

  function handleAction(action) {
    if (action === 'save') toggleSaved(state.selected);
    else if (action === 'copy') copyCurrent();
    else if (action === 'speak') speakCurrent();
    else if (action === 'back') goBack();
    else if (action === 'shuffle') shuffleWord();
  }

  function focusSearch() {
    els.searchInput.focus();
    els.searchInput.select();
  }

  function moveSelection(delta) {
    const words = currentList();
    if (!words.length) return;
    const currentIndex = words.indexOf(state.selected);
    const nextIndex = currentIndex === -1
      ? (delta > 0 ? 0 : words.length - 1)
      : (currentIndex + delta + words.length) % words.length;
    state.selected = words[nextIndex];
    state.detailOpen = false;
    renderAll({ keepListScroll: true, keepDetailScroll: false });
    const active = els.wordList.querySelector('.word-item.is-active');
    if (active && typeof active.scrollIntoView === 'function') {
      active.scrollIntoView({ block: 'nearest' });
    }
  }

  // ---------- Events ----------
  function bindEvents() {
    els.searchInput.addEventListener('input', handleInput);

    els.searchInput.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowDown') {
        event.preventDefault();
        moveSelection(1);
      } else if (event.key === 'ArrowUp') {
        event.preventDefault();
        moveSelection(-1);
      } else if (event.key === 'Enter') {
        event.preventDefault();
        const words = currentList();
        if (!words.length) return;
        const target = words.includes(state.selected) ? state.selected : words[0];
        selectWord(target);
        if (isMobile()) els.searchInput.blur();
      } else if (event.key === 'Escape') {
        event.stopPropagation();
        if (els.searchInput.value) clearSearch();
        else els.searchInput.blur();
      }
    });

    if (els.clearSearch) {
      els.clearSearch.addEventListener('click', () => {
        clearSearch();
      });
    }

    if (els.shuffleBtn) {
      els.shuffleBtn.addEventListener('click', shuffleWord);
    }

    els.wordList.addEventListener('keydown', (event) => {
      const target = event.target;
      if ((event.key === 'Enter' || event.key === ' ') && target && target.classList && target.classList.contains('word-item')) {
        event.preventDefault();
        selectWord(target.dataset.word);
      }
    });

    document.addEventListener('click', (event) => {
      const target = event.target;
      if (!target || typeof target.closest !== 'function') return;

      const themeButton = target.closest('[data-theme-toggle]');
      if (themeButton) {
        toggleTheme();
        return;
      }

      const viewButton = target.closest('[data-view]');
      if (viewButton) {
        setView(viewButton.dataset.view);
        return;
      }

      const saveButton = target.closest('[data-save]');
      if (saveButton) {
        event.stopPropagation();
        toggleSaved(saveButton.dataset.save);
        return;
      }

      const jumpButton = target.closest('[data-jump]');
      if (jumpButton) {
        jumpToWord(jumpButton.dataset.jump);
        return;
      }

      const actionButton = target.closest('[data-action]');
      if (actionButton) {
        handleAction(actionButton.dataset.action);
        return;
      }

      const wordElement = target.closest('[data-word]');
      if (wordElement) {
        selectWord(wordElement.dataset.word);
        return;
      }

      const suggestButton = target.closest('[data-suggest]');
      if (suggestButton) {
        submitSearch(suggestButton.dataset.suggest);
      }
    });

    document.addEventListener('keydown', (event) => {
      const target = event.target;
      const typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      const key = (event.key || '').toLowerCase();

      if ((event.ctrlKey || event.metaKey) && key === 'k') {
        event.preventDefault();
        focusSearch();
        return;
      }
      if (!typing && event.key === '/') {
        event.preventDefault();
        focusSearch();
        return;
      }
      if (!typing && event.key === 'Escape' && state.detailOpen && isMobile()) {
        event.preventDefault();
        goBack();
      }
    });
  }

  // ---------- Start ----------
  function init() {
    try {
      applyTheme(theme);
      bindEvents();
      state.view = 'discover';
      state.query = '';
      state.results = [];
      state.selected = WORD_OF_DAY;
      state.detailOpen = false;
      renderAll({ keepListScroll: false, keepDetailScroll: false });

      window.requestAnimationFrame(() => {
        window.requestAnimationFrame(() => {
          if (splash) {
            splash.classList.add('is-hidden');
            window.setTimeout(() => {
              if (splash && splash.parentNode) splash.parentNode.removeChild(splash);
            }, 650);
          }
        });
      });
    } catch (error) {
      if (window.console && console.error) console.error(error);
      if (splashNote) splashNote.textContent = 'Could not open the dictionary. ' + (error && error.message ? error.message : '');
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
