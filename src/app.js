/* Rahid English to Bengali dictionary - Retro Windows-style offline app */
(function () {
  'use strict';

  const DATA = window.RAHID_DATA;
  const APP_VERSION = '2.1.0';
  const SEARCH_LIMIT = 80;
  const BROWSE_STEP = 80;
  const SAVED_KEY = 'rahid.saved.v1';
  const LETTERS = 'abcdefghijklmnopqrstuvwxyz'.split('');

  const bootNote = document.getElementById('bootNote');

  if (!DATA) {
    if (bootNote) bootNote.textContent = 'Dictionary data could not be loaded.';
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
  const extMap = DATA.ext || {};
  const fullKeys = Array.from(fullMap.keys());
  const fullKeysSorted = fullKeys.slice().sort();
  const allWords = fullKeys.concat(Object.keys(extMap)).sort();

  const POPULAR = [
    'love', 'friend', 'dream', 'hope', 'courage', 'knowledge', 'freedom', 'peace',
    'home', 'mother', 'nature', 'ocean', 'star', 'light', 'heart', 'smile',
    'journey', 'wonder', 'harmony', 'blossom', 'breeze', 'sunrise', 'beautiful', 'happy',
    'book', 'water', 'music', 'family', 'memory', 'kindness', 'truth', 'wisdom',
    'garden', 'rain', 'flower', 'moon', 'fire', 'sky', 'tea', 'cat', 'dog', 'eat',
    'serendipity', 'resilience', 'empathy'
  ].filter((word) => lookup(word));

  const EXAM_POOL = [
    'serendipity', 'ephemeral', 'resilience', 'empathy', 'nostalgia', 'euphoria', 'eloquent',
    'wanderlust', 'solitude', 'gratitude', 'mellifluous', 'luminous', 'serene', 'zephyr',
    'petrichor', 'halcyon', 'iridescent', 'sanguine', 'blossom', 'horizon', 'cascade',
    'tranquil', 'reverie', 'radiance', 'felicity', 'aesthetic', 'whimsical', 'benevolent',
    'tenacious', 'ethereal', 'vivid', 'cherish', 'flourish', 'dazzle', 'moonlight', 'sunrise'
  ].filter((word) => fullMap.has(word));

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
    return String(value == null ? '' : value).replace(/\s+/g, ' ').trim().toLowerCase().normalize('NFC');
  }

  function esc(value) {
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

  function countLetter(source, letter) {
    return lowerBound(source, letter + '\uFFFF') - lowerBound(source, letter);
  }

  function browseSlice(source, letter, limit) {
    let index = lowerBound(source, letter);
    const out = [];
    while (index < source.length && source[index].startsWith(letter)) {
      out.push(source[index]);
      index += 1;
      if (out.length >= limit) break;
    }
    return out;
  }

  function shuffle(list) {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function loadSaved() {
    try {
      const parsed = JSON.parse(localStorage.getItem(SAVED_KEY) || '[]');
      if (!Array.isArray(parsed)) return [];
      const seen = new Set();
      const out = [];
      for (const value of parsed) {
        if (typeof value !== 'string') continue;
        const key = value.toLowerCase();
        if (seen.has(key) || !lookup(key)) continue;
        seen.add(key);
        out.push(key);
        if (out.length >= 500) break;
      }
      return out;
    } catch (error) {
      return [];
    }
  }

  function persistSaved() {
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify(savedWords));
    } catch (error) {
      /* Storage may be disabled; saving still works for this session. */
    }
  }

  const savedWords = loadSaved();

  // ---------- Dictionaries and search ----------
  const MODES = {
    e2b: {
      title: 'Dictionary',
      bnTitle: '( ইংরেজি থেকে বাংলা )',
      label: 'TYPE THE WORD',
      placeholder: 'Type an English word...',
      lang: 'en',
      browse: true
    },
    b2e: {
      title: 'Dictionary',
      bnTitle: '( বাংলা থেকে ইংরেজি )',
      label: 'বাংলা শব্দ বা অর্থ লিখুন',
      placeholder: 'বাংলা অর্থ লিখুন...',
      lang: 'bn',
      browse: false
    },
    e2e: {
      title: 'Dictionary',
      bnTitle: '( ইংরেজি থেকে ইংরেজি )',
      label: 'TYPE THE WORD',
      placeholder: 'Type an English word...',
      lang: 'en',
      browse: true
    },
    saved: {
      title: 'Dictionary',
      bnTitle: '( সংরক্ষিত শব্দ )',
      label: 'FILTER SAVED WORDS',
      placeholder: 'Filter saved words...',
      lang: 'en',
      browse: false
    }
  };

  function searchEnglish(rawQuery, richOnly) {
    const q = normalize(rawQuery);
    if (!q) return [];
    const seen = new Set();
    const out = [];
    const push = (word) => {
      const key = String(word).toLowerCase();
      if (key && !seen.has(key)) {
        seen.add(key);
        out.push(key);
      }
    };

    if (!richOnly || fullMap.has(q)) {
      if (lookup(q)) push(q);
    }
    for (const word of POPULAR) {
      if ((!richOnly || fullMap.has(word)) && word.startsWith(q)) push(word);
    }

    const source = richOnly ? fullKeysSorted : allWords;
    let index = lowerBound(source, q);
    const prefix = [];
    while (index < source.length && source[index].startsWith(q) && prefix.length < 900) {
      prefix.push(source[index]);
      index += 1;
    }
    prefix.sort((a, b) => a.length - b.length || (a < b ? -1 : a > b ? 1 : 0));
    for (const word of prefix) {
      push(word);
      if (out.length >= SEARCH_LIMIT) break;
    }

    if (out.length < 12) {
      for (const word of fullKeysSorted) {
        if (word.includes(q)) {
          push(word);
          if (out.length >= SEARCH_LIMIT) break;
        }
      }
    }
    if (out.length < 12 && !richOnly) {
      for (const word of allWords) {
        if (word.includes(q)) {
          push(word);
          if (out.length >= SEARCH_LIMIT) break;
        }
      }
    }
    return out.slice(0, SEARCH_LIMIT);
  }

  let bengaliIndex = null;
  function getBengaliIndex() {
    if (bengaliIndex) return bengaliIndex;
    bengaliIndex = [];
    for (const item of fullMap.values()) {
      const bnNorm = item.bn.map((b) => normalize(b)).filter(Boolean);
      if (!bnNorm.length) continue;
      bengaliIndex.push({ key: item.key, word: item.word, bnNorm });
    }
    return bengaliIndex;
  }

  function reverseSearch(rawQuery) {
    const query = normalize(rawQuery);
    if (!query) return [];
    const index = getBengaliIndex();
    const matched = [];
    for (const entry of index) {
      let rank = 3;
      for (const b of entry.bnNorm) {
        if (b === query) { rank = 0; break; }
        if (b.startsWith(query)) rank = Math.min(rank, 1);
        else if (b.includes(query)) rank = Math.min(rank, 2);
      }
      if (rank < 3) matched.push({ key: entry.key, word: entry.word, rank, len: entry.word.length });
    }
    matched.sort((a, b) => a.rank - b.rank || a.len - b.len || (a.word < b.word ? -1 : a.word > b.word ? 1 : 0));
    return matched.slice(0, SEARCH_LIMIT).map((m) => m.key);
  }

  // ---------- State ----------
  const state = {
    screen: 'menu',
    dict: {
      mode: 'e2b',
      query: '',
      results: [],
      selected: null,
      browseLetter: 'a',
      browseLimit: BROWSE_STEP,
      status: ''
    },
    vocab: {
      kind: 'multimedia',
      category: 'everyday',
      words: [],
      selected: null,
      status: ''
    },
    grammar: { tab: 0 },
    quiz: {
      type: 'ant',
      questions: [],
      index: 0,
      started: false,
      finished: false,
      answers: [],
      right: 0,
      wrong: 0,
      feedback: '',
      feedbackKind: ''
    }
  };

  let dialogOpen = false;
  let ignoreNextPop = false;
  const screenEl = document.getElementById('screen');
  const windowTitleEl = document.getElementById('windowTitle');
  const windowButtonsEl = document.getElementById('windowButtons');
  const dialogBackdrop = document.getElementById('dialogBackdrop');
  const dialogWindow = document.getElementById('dialogWindow');
  const dialogTitle = document.getElementById('dialogTitle');
  const dialogBody = document.getElementById('dialogBody');
  const dialogOk = document.getElementById('dialogOk');
  const dialogClose = document.getElementById('dialogClose');

  // ---------- Dialogs ----------
  function openDialog(title, html) {
    if (dialogOpen) {
      dialogTitle.textContent = title;
      dialogBody.innerHTML = html;
      return;
    }
    dialogTitle.textContent = title;
    dialogBody.innerHTML = html;
    dialogBackdrop.hidden = false;
    dialogOpen = true;
    history.pushState({ dialog: true }, '');
    dialogOk.focus();
  }

  function hideDialog() {
    dialogBackdrop.hidden = true;
    dialogOpen = false;
  }

  function closeDialog() {
    if (!dialogOpen) return;
    hideDialog();
    if (history.state && history.state.dialog) {
      ignoreNextPop = true;
      history.back();
    }
  }

  function showHelp() {
    openDialog('Help', '' +
      '<p><strong>Rahid English to Bengali dictionary</strong> is a talking offline dictionary for your phone.</p>' +
      '<ul>' +
        '<li><strong>Main Menu:</strong> open a dictionary mode, word cards, grammar or a quiz.</li>' +
        '<li><strong>English to Bengali:</strong> type an English word or browse by letter. Tap a word to read its Bengali meaning.</li>' +
        '<li><strong>Bengali to English:</strong> type a Bengali word or meaning to find English entries. This search covers the 20,145 full dictionary entries.</li>' +
        '<li><strong>English to English:</strong> read English definitions, synonyms and antonyms from the full entries.</li>' +
        '<li><strong>Saved Words:</strong> words you save stay on this device. Clear the filter to see them all.</li>' +
        '<li><strong>SOUND:</strong> uses your device text-to-speech voice. On Android, make sure a text-to-speech voice is installed.</li>' +
        '<li><strong>Phrases and words:</strong> the extended glossary gives a Bengali meaning for more than 300,000 extra English words.</li>' +
      '</ul>' +
      '<p>The app works fully offline. It has no account, no ads and no internet permission on Android.</p>');
  }

  // ---------- Menu ----------
  function renderMenu() {
    return '' +
      '<header class="masthead">' +
        '<h1 class="masthead-title">Rahid Digital Talking Dictionary and Vocabulary</h1>' +
        '<p class="masthead-sub">Rahid English to Bengali dictionary</p>' +
      '</header>' +
      '<div class="menu-columns">' +
        '<fieldset class="group">' +
          '<legend>Vocabulary</legend>' +
          '<div class="group-panel">' +
            '<button type="button" class="menu-btn" data-go="vocab" data-vocab="multimedia">Multimedia Vocabulary</button>' +
            '<button type="button" class="menu-btn" data-go="vocab" data-vocab="exam">TOEFL, GRE, SAT, IELTS</button>' +
            '<button type="button" class="menu-btn" data-go="grammar">Structural Grammar</button>' +
            '<button type="button" class="menu-btn" data-go="quiz" data-quiz="ant">Antonyms Quiz</button>' +
            '<button type="button" class="menu-btn" data-go="quiz" data-quiz="syn">Synonyms Test</button>' +
            '<button type="button" class="menu-btn" data-go="quiz" data-quiz="vocab">Vocabulary Test</button>' +
          '</div>' +
        '</fieldset>' +
        '<fieldset class="group">' +
          '<legend>Dictionary</legend>' +
          '<div class="group-panel">' +
            '<button type="button" class="menu-btn" data-go="dictionary" data-mode="e2b">English to Bengali</button>' +
            '<button type="button" class="menu-btn" data-go="dictionary" data-mode="b2e">Bengali to English</button>' +
            '<button type="button" class="menu-btn" data-go="dictionary" data-mode="e2e">English to English</button>' +
            '<button type="button" class="menu-btn" data-go="dictionary" data-mode="saved">Saved Words</button>' +
            '<button type="button" class="menu-btn" data-go="help">Help</button>' +
            '<button type="button" class="menu-btn" data-go="about">About</button>' +
          '</div>' +
        '</fieldset>' +
      '</div>' +
      '<footer class="menu-footer">' +
        '<p class="menu-contact">rahid7us @ yahoo.com</p>' +
      '</footer>';
  }

  // ---------- Dictionary screen ----------
  function defaultDictStatus(mode) {
    if (mode === 'b2e') return 'বাংলা অর্থ দিয়ে খুঁজুন।';
    if (mode === 'saved') return 'Saved words stay on this device.';
    return 'Ready. Type a word or tap a word from the list.';
  }

  function initDictionary(mode) {
    const D = state.dict;
    D.mode = MODES[mode] ? mode : 'e2b';
    D.query = '';
    D.results = [];
    D.selected = null;
    D.browseLetter = 'a';
    D.browseLimit = BROWSE_STEP;
    D.status = defaultDictStatus(D.mode);
    if (D.mode === 'saved') D.selected = savedWords[0] || null;
  }

  function currentDictWords() {
    const D = state.dict;
    const q = normalize(D.query);
    if (D.mode === 'b2e') return q ? D.results : [];
    if (D.mode === 'saved') {
      let list = savedWords.slice();
      if (q) list = list.filter((key) => key.startsWith(q) || key.includes(q));
      return list;
    }
    if (q) return D.results;
    return browseSlice(fullKeysSorted, D.browseLetter, D.browseLimit);
  }

  function describeDictList(words) {
    const D = state.dict;
    const q = normalize(D.query);
    if (D.mode === 'saved') {
      if (q) return words.length + ' of ' + savedWords.length + ' saved';
      return savedWords.length + (savedWords.length === 1 ? ' saved word' : ' saved words');
    }
    if (D.mode === 'b2e') {
      if (!q) return 'Search ' + formatNumber(meta.full) + ' full entries';
      return words.length >= SEARCH_LIMIT ? 'Top ' + SEARCH_LIMIT + ' matches' : formatNumber(words.length) + (words.length === 1 ? ' match' : ' matches');
    }
    if (q) {
      const matchText = words.length >= SEARCH_LIMIT ? 'Top ' + SEARCH_LIMIT + ' matches' : formatNumber(words.length) + (words.length === 1 ? ' match' : ' matches');
      return D.mode === 'e2e' ? matchText + ' · full entries' : matchText;
    }
    return D.browseLetter.toUpperCase() + ': ' + formatNumber(countLetter(fullKeysSorted, D.browseLetter)) + ' full entries';
  }

  function renderDictionaryShell() {
    const D = state.dict;
    const info = MODES[D.mode];
    const letters = LETTERS.map((letter) => '<option value="' + letter + '">' + letter.toUpperCase() + '</option>').join('');
    const labelClass = 'dict-search-label' + (D.mode === 'b2e' ? ' dict-search-label--bn' : '');
    const ornament = '<svg viewBox="0 0 26 22" width="26" height="22" aria-hidden="true" focusable="false"><rect x="2" y="2" width="22" height="18" fill="#1f4fb0" stroke="#00123a" stroke-width="2"/><rect x="5" y="4" width="7" height="14" fill="#f3f7ff" stroke="#5a6a8c"/><rect x="14" y="4" width="7" height="14" fill="#f3f7ff" stroke="#5a6a8c"/><path d="M13 4v14" stroke="#5a6a8c"/><rect x="17" y="2" width="4" height="7" fill="#e53935"/></svg>';
    return '' +
      '<div class="dict-masthead">' +
        '<div class="dict-title-row">' +
          '<span class="dict-ornament" aria-hidden="true">' + ornament + '</span>' +
          '<div class="dict-title-bn" lang="bn">রাহিদ ডিজিটাল ডিকশনারী</div>' +
          '<span class="dict-ornament" aria-hidden="true">' + ornament + '</span>' +
        '</div>' +
        '<div class="dict-title-sub" lang="bn">' + esc(info.bnTitle) + '</div>' +
      '</div>' +
      '<div class="dict-search-row">' +
        '<div class="dict-search-top">' +
          '<label class="' + labelClass + '" for="dictInput"' + (D.mode === 'b2e' ? ' lang="bn"' : '') + '>' + esc(info.label) + '</label>' +
          '<span class="dict-meta" id="dictMeta"></span>' +
        '</div>' +
        '<div class="retro-input-wrap">' +
          '<input id="dictInput" type="text" value="" placeholder="' + esc(info.placeholder) + '" lang="' + info.lang + '" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" enterkeyhint="search" aria-label="' + esc(info.label) + '">' +
          '<button class="input-clear" id="dictClear" type="button" aria-label="Clear search" hidden>×</button>' +
        '</div>' +
      '</div>' +
      '<div class="dict-grid">' +
        '<section class="dict-pane" aria-label="Word list">' +
          '<div class="pane-head">' +
            '<span class="pane-title">WORD LIST</span>' +
            '<label class="browse-wrap" id="dictBrowseWrap">BROWSE <select id="dictBrowse" aria-label="Browse words by first letter">' + letters + '</select></label>' +
          '</div>' +
          '<div class="word-list" id="wordList" role="listbox" aria-label="Word list"></div>' +
        '</section>' +
        '<section class="dict-pane dict-pane--meaning" aria-label="Meaning">' +
          '<div class="pane-head"><span class="pane-title pane-title--bn" lang="bn">উচ্চারণ ও বাংলা অর্থ:-</span></div>' +
          '<div class="meaning-paper" id="meaningBox"></div>' +
        '</section>' +
        '<div class="control-panel">' +
          '<div class="control-title">CONTROL</div>' +
          '<div class="control-buttons">' +
            '<button type="button" class="ctrl-btn ctrl-sound" data-dict-action="sound">SOUND</button>' +
            '<button type="button" class="ctrl-btn ctrl-save" id="dictSaveBtn" data-dict-action="save">SAVE</button>' +
            '<button type="button" class="ctrl-btn ctrl-copy" data-dict-action="copy">COPY</button>' +
            '<button type="button" class="ctrl-btn ctrl-about" data-dict-action="about">ABOUT</button>' +
            '<button type="button" class="ctrl-btn ctrl-help" data-dict-action="help">HELP</button>' +
            '<button type="button" class="ctrl-btn ctrl-menu" data-dict-action="menu">MENU</button>' +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="dict-status" id="dictStatus" role="status" aria-live="polite"></div>' +
      '<div class="learn-banner" aria-hidden="true"><span class="lb-blue">LEARN</span><span class="lb-tan">DISCOVER</span><span class="lb-red">EXCEL</span></div>';
  }

  function renderDictListHtml(words) {
    const D = state.dict;
    if (D.mode === 'saved' && !savedWords.length) {
      return '<div class="list-note">No saved words yet.<br>Open a word and press SAVE.</div>';
    }
    if (!words.length) {
      if (D.mode === 'b2e') {
        return '<div class="list-note">বাংলা অর্থ দিয়ে খুঁজুন।<br>Type a Bengali word above.</div>';
      }
      if (normalize(D.query)) {
        return '<div class="list-note">No match for “' + esc(truncate(D.query.trim(), 26)) + '”.</div>';
      }
      if (D.mode === 'saved') {
        return '<div class="list-note">No saved words match that filter.</div>';
      }
      return '<div class="list-note">No words here.</div>';
    }

    let html = words.map((key) => {
      const item = lookup(key);
      if (!item) return '';
      const isSelected = key === D.selected;
      const savedMark = savedWords.includes(key) ? '<span class="wi-mark" title="Saved">*</span>' : '';
      if (D.mode === 'b2e') {
        return '<button type="button" class="word-item word-item--bn' + (isSelected ? ' is-selected' : '') + '" data-word="' + esc(key) + '" role="option" aria-selected="' + (isSelected ? 'true' : 'false') + '">' +
          '<span class="wi-en">' + esc(item.word) + '</span>' +
          '<span class="wi-bn" lang="bn">' + esc(item.bn[0] || '') + '</span>' +
        '</button>';
      }
      return '<button type="button" class="word-item' + (isSelected ? ' is-selected' : '') + '" data-word="' + esc(key) + '" role="option" aria-selected="' + (isSelected ? 'true' : 'false') + '">' +
        '<span class="wi-en">' + esc(item.word) + '</span>' + savedMark +
      '</button>';
    }).join('');

    if (!normalize(D.query) && (D.mode === 'e2b' || D.mode === 'e2e')) {
      if (countLetter(fullKeysSorted, D.browseLetter) > D.browseLimit) {
        html += '<button type="button" class="word-more" data-dict-more="1">SHOW MORE WORDS...</button>';
      }
    }
    return html;
  }

  function quickLinksHtml(words, extraClass) {
    return '<div class="quick-links">' + words.map((word) =>
      '<button type="button" class="quick-link' + (extraClass ? ' ' + extraClass : '') + '" data-suggest="' + esc(word) + '">' + esc(word) + '</button>'
    ).join('') + '</div>';
  }

  function renderDictPlaceholder() {
    const D = state.dict;
    const q = normalize(D.query);
    if (D.mode === 'b2e') {
      if (!q) {
        return '<div class="paper-hint">' +
          '<p><strong lang="bn">বাংলা শব্দ বা অর্থ লিখুন</strong></p>' +
          '<p>Type a Bengali word or meaning above to find the English word. Search covers the full dictionary entries.</p>' +
          '<p>Try one of these:</p>' +
          quickLinksHtml(['বিড়াল', 'সুন্দর', 'ভালো', 'বই'], 'quick-link--bn') +
        '</div>';
      }
      return '<div class="paper-hint">' +
        '<div class="paper-word">No match for “' + esc(truncate(D.query.trim(), 26)) + '”</div>' +
        '<p>Check the Bengali spelling or try a shorter word.</p>' +
        quickLinksHtml(['বিড়াল', 'সুন্দর', 'ভালো'], 'quick-link--bn') +
      '</div>';
    }
    if (D.mode === 'saved') {
      if (savedWords.length) {
        return '<div class="paper-hint"><div class="paper-word">No matching saved word</div><p>Tap a word in the list or clear the filter.</p></div>';
      }
      return '<div class="paper-hint">' +
        '<div class="paper-word">No saved words yet</div>' +
        '<p>Open any word and press SAVE to keep it here. Saved words stay on this device.</p>' +
        '<div class="quick-links"><button type="button" class="quick-link" data-go="dictionary" data-mode="e2b">OPEN ENGLISH TO BENGALI</button></div>' +
      '</div>';
    }
    if (q) {
      return '<div class="paper-hint">' +
        '<div class="paper-word">No word found for “' + esc(truncate(D.query.trim(), 28)) + '”</div>' +
        '<p>Check the spelling or try a shorter word.</p>' +
        quickLinksHtml(['cat', 'book', 'love', 'dream']) +
      '</div>';
    }
    return '<div class="paper-hint">' +
      '<div class="paper-word">Type a word above</div>' +
      '<p>Search ' + formatNumber(meta.total) + ' English words offline, or pick a word from the WORD LIST. Press SOUND to hear it.</p>' +
      quickLinksHtml(['cat', 'book', 'love', 'dream']) +
    '</div>';
  }

  function renderRelations(item, clickable) {
    if (!item.syn.length && !item.ant.length) return '';
    let html = '<div class="paper-section"><div class="paper-block-title">RELATED WORDS</div>';
    const groups = [
      ['Synonyms', item.syn],
      ['Antonyms', item.ant]
    ];
    for (const [label, list] of groups) {
      if (!list.length) continue;
      const shown = list.slice(0, 8);
      const moreCount = list.length - shown.length;
      html += '<div class="rel-group"><span class="rel-title">' + label + ':</span>';
      html += shown.map((word) => {
        const key = normalize(word);
        const canJump = clickable && !!lookup(key);
        if (canJump) {
          return '<button type="button" class="rel-chip" data-jump="' + esc(key) + '">' + esc(word) + '</button>';
        }
        return '<span class="rel-chip">' + esc(word) + '</span>';
      }).join('');
      if (moreCount > 0) html += '<span class="rel-more">+' + formatNumber(moreCount) + ' more</span>';
      html += '</div>';
    }
    html += '</div>';
    return html;
  }

  function renderDictEntry(item) {
    const D = state.dict;
    let html = '<div class="paper-word" lang="en">' + esc(item.word) + '</div>';

    let bnHtml = '';
    if (item.bn.length) {
      bnHtml += '<div class="paper-bn" lang="bn">' + esc(item.bn[0]) + '</div>';
      if (item.bn.length > 1) {
        bnHtml += '<div class="paper-bn-more" lang="bn">' + item.bn.slice(1, 6).map((m) => esc(m)).join(' · ') + '</div>';
      }
    }

    let defsHtml = '';
    if (item.def.length) {
      defsHtml = '<div class="paper-section"><div class="paper-block-title">' + (item.def.length > 1 ? 'ENGLISH DEFINITIONS' : 'ENGLISH DEFINITION') + '</div>' +
        '<ol class="paper-defs">' + item.def.slice(0, 3).map((definition) => '<li>' + esc(definition) + '</li>').join('') + '</ol>';
      if (item.def.length > 3) {
        const extra = item.def.length - 3;
        defsHtml += '<p class="paper-more-note">...and ' + formatNumber(extra) + ' more sense' + (extra === 1 ? '' : 's') + '.</p>';
      }
      defsHtml += '</div>';
    }

    if (D.mode === 'e2e') {
      html += defsHtml;
      if (bnHtml) html += '<div class="paper-section"><div class="paper-block-title">BENGALI MEANING</div>' + bnHtml + '</div>';
    } else {
      html += bnHtml;
      html += defsHtml;
    }

    const canJump = D.mode === 'e2b' || (D.mode === 'e2e' && fullMap.has(item.key));
    html += renderRelations(item, canJump);

    if (!item.rich) {
      html += '<p class="paper-note">Extended glossary entry: this word has a Bengali meaning only.</p>';
    }
    const sourceLabel = item.rich
      ? (item.curated ? 'Hand-checked essential' : 'e2b_dictionary (MIT)')
      : 'Word Voyager glossary (CC BY-SA 4.0)';
    html += '<p class="paper-source">Source: ' + esc(sourceLabel) + ' · Rahid English to Bengali dictionary</p>';
    return html;
  }

  function renderDictPaper(item) {
    return item ? renderDictEntry(item) : renderDictPlaceholder();
  }

  function revealSelectedIn(listEl) {
    if (!listEl) return;
    const active = listEl.querySelector('.is-selected');
    if (!active) return;
    const top = active.offsetTop;
    const bottom = top + active.offsetHeight;
    if (top < listEl.scrollTop) listEl.scrollTop = top;
    else if (bottom > listEl.scrollTop + listEl.clientHeight) listEl.scrollTop = bottom - listEl.clientHeight;
  }

  function refreshDictionary(reveal, keepScroll) {
    if (state.screen !== 'dictionary') return;
    const D = state.dict;
    const listEl = document.getElementById('wordList');
    if (!listEl) return;
    const words = currentDictWords();
    const prevScroll = listEl.scrollTop;
    listEl.innerHTML = renderDictListHtml(words);
    if (keepScroll) listEl.scrollTop = prevScroll;
    else listEl.scrollTop = 0;
    if (reveal) revealSelectedIn(listEl);

    const inputEl = document.getElementById('dictInput');
    const clearEl = document.getElementById('dictClear');
    if (clearEl && inputEl) clearEl.hidden = inputEl.value.length === 0;

    const metaEl = document.getElementById('dictMeta');
    if (metaEl) metaEl.textContent = describeDictList(words);

    const browseWrap = document.getElementById('dictBrowseWrap');
    const browseSelect = document.getElementById('dictBrowse');
    if (browseWrap) {
      const showBrowse = MODES[D.mode].browse && !normalize(D.query);
      browseWrap.hidden = !showBrowse;
      if (showBrowse && browseSelect) browseSelect.value = D.browseLetter;
    }

    const paperEl = document.getElementById('meaningBox');
    if (paperEl) {
      const item = D.selected ? lookup(D.selected) : null;
      paperEl.innerHTML = renderDictPaper(item);
      paperEl.scrollTop = 0;
    }

    const statusEl = document.getElementById('dictStatus');
    if (statusEl) statusEl.textContent = D.status;

    const saveBtn = document.getElementById('dictSaveBtn');
    if (saveBtn) {
      const isSaved = !!D.selected && savedWords.includes(D.selected);
      saveBtn.textContent = isSaved ? 'SAVED' : 'SAVE';
      saveBtn.setAttribute('aria-pressed', isSaved ? 'true' : 'false');
    }
  }

  function setDictStatus(message) {
    state.dict.status = message;
    const el = document.getElementById('dictStatus');
    if (el) el.textContent = message;
  }

  function handleDictInput(value) {
    const D = state.dict;
    D.query = value;
    const q = normalize(value);
    D.results = [];
    if (D.mode === 'b2e') {
      D.results = q ? reverseSearch(value) : [];
      D.selected = D.results[0] || null;
      D.status = !q ? defaultDictStatus('b2e') : (D.results.length ? 'Tap a word to read it.' : 'কোনো মিল পাওয়া যায়নি।');
    } else if (D.mode === 'saved') {
      const list = currentDictWords();
      if (q) {
        D.selected = list.includes(D.selected) ? D.selected : (list[0] || null);
        D.status = list.length ? list.length + ' saved word' + (list.length === 1 ? '' : 's') + ' shown.' : 'No saved words match that filter.';
      } else {
        D.selected = savedWords.includes(D.selected) ? D.selected : (savedWords[0] || null);
        D.status = defaultDictStatus('saved');
      }
    } else {
      D.results = q ? searchEnglish(value, D.mode === 'e2e') : [];
      D.selected = q ? (D.results[0] || null) : null;
      D.status = !q ? defaultDictStatus(D.mode)
        : (D.results.length ? 'Tap a word to open it.' : 'No match found.');
    }
    refreshDictionary(false, false);
  }

  function selectDictWord(key) {
    const item = lookup(key);
    if (!item) return;
    const D = state.dict;
    D.selected = item.key;
    D.status = 'Selected “' + truncate(item.word, 26) + '”.';
    refreshDictionary(true, true);
  }

  function submitDictQuery(word) {
    const D = state.dict;
    const inputEl = document.getElementById('dictInput');
    if (inputEl) inputEl.value = word;
    D.query = word;
    const q = normalize(word);
    if (D.mode === 'b2e') {
      D.results = q ? reverseSearch(word) : [];
      D.selected = D.results[0] || null;
    } else if (D.mode === 'saved') {
      const list = currentDictWords();
      D.selected = list[0] || null;
    } else {
      D.results = q ? searchEnglish(word, D.mode === 'e2e') : [];
      D.selected = D.results[0] || null;
    }
    const item = D.selected ? lookup(D.selected) : null;
    D.status = item ? 'Selected “' + truncate(item.word, 26) + '”.' : 'No match found.';
    refreshDictionary(true, false);
  }

  function clearDictSearch() {
    const inputEl = document.getElementById('dictInput');
    if (inputEl) {
      inputEl.value = '';
      handleDictInput('');
      inputEl.focus();
    }
  }

  function jumpToWord(rawWord) {
    const D = state.dict;
    if (D.mode !== 'e2b' && D.mode !== 'e2e') return;
    const key = normalize(rawWord);
    const item = lookup(key);
    if (!item) return;
    if (D.mode === 'e2e' && !fullMap.has(key)) return;
    const inputEl = document.getElementById('dictInput');
    if (inputEl) inputEl.value = item.word;
    D.query = item.word;
    D.results = searchEnglish(item.word, D.mode === 'e2e');
    D.selected = key;
    D.status = 'Selected “' + truncate(item.word, 26) + '”.';
    refreshDictionary(true, false);
  }

  function moveDictSelection(delta) {
    const D = state.dict;
    const words = currentDictWords();
    if (!words.length) return;
    const current = words.indexOf(D.selected);
    const next = current === -1
      ? (delta > 0 ? 0 : words.length - 1)
      : (current + delta + words.length) % words.length;
    D.selected = words[next];
    D.status = 'Selected “' + truncate(lookup(words[next]).word, 26) + '”.';
    refreshDictionary(true, true);
  }

  function toggleSavedKey(key) {
    const item = lookup(key);
    if (!item) return null;
    const index = savedWords.indexOf(item.key);
    let added = false;
    if (index !== -1) {
      savedWords.splice(index, 1);
    } else {
      savedWords.unshift(item.key);
      added = true;
    }
    persistSaved();
    return { added, item };
  }

  function copyText(text, callback) {
    const done = (ok) => callback(!!ok);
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
        done(ok);
      } catch (error) {
        done(false);
      }
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(() => done(true)).catch(fallback);
    } else {
      fallback();
    }
  }

  function speakWord(word) {
    const clean = String(word || '').trim();
    if (!clean) return false;
    const nativeTts = window.RahidTTS;
    if (nativeTts && typeof nativeTts.speak === 'function') {
      try {
        nativeTts.speak(clean);
        return true;
      } catch (error) {
        /* Fall through to Web Speech if the native bridge is unavailable. */
      }
    }
    if (SPEECH_OK) {
      try {
        window.speechSynthesis.cancel();
        const utterance = new window.SpeechSynthesisUtterance(clean);
        utterance.lang = 'en-US';
        utterance.rate = 0.9;
        const voices = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
        const voice = voices.find((entry) => /^en[-_]/i.test(entry.lang || ''));
        if (voice) utterance.voice = voice;
        window.speechSynthesis.speak(utterance);
        return true;
      } catch (error) {
        return false;
      }
    }
    return false;
  }

  function dictionaryAction(action) {
    if (action === 'about') {
      go('about', {}, 'push');
      return;
    }
    if (action === 'help') {
      showHelp();
      return;
    }
    if (action === 'menu') {
      go('menu', {}, 'replace');
      return;
    }
    const D = state.dict;
    const item = D.selected ? lookup(D.selected) : null;
    if (action === 'sound') {
      if (!item) {
        setDictStatus('Choose a word first.');
        return;
      }
      const ok = speakWord(item.word);
      setDictStatus(ok ? 'Speaking “' + truncate(item.word, 26) + '”.' : 'Sound is not available on this device.');
      return;
    }
    if (action === 'copy') {
      if (!item) {
        setDictStatus('Choose a word first.');
        return;
      }
      const text = item.word + ' — ' + item.bn.join(', ');
      copyText(text, (ok) => {
        D.status = ok ? 'Copied “' + truncate(item.word, 26) + '” with its Bengali meaning.' : 'Could not copy automatically.';
        setDictStatus(D.status);
      });
      return;
    }
    if (action === 'save') {
      if (!item) {
        setDictStatus('Choose a word first.');
        return;
      }
      const result = toggleSavedKey(item.key);
      if (!result) return;
      if (D.mode === 'saved' && !result.added) {
        const list = currentDictWords();
        if (!D.selected || !list.includes(D.selected)) D.selected = list[0] || null;
      }
      D.status = result.added
        ? 'Saved “' + truncate(item.word, 26) + '” on this device.'
        : 'Removed “' + truncate(item.word, 26) + '” from saved words.';
      refreshDictionary(true, true);
    }
  }

  // ---------- Vocabulary word cards ----------
  function vocabWordsFor(kind, category) {
    const pool = kind === 'exam' ? EXAM_POOL : (category === 'advanced' ? EXAM_POOL : POPULAR);
    return pool.filter((word) => lookup(word));
  }

  function initVocab(kind) {
    const V = state.vocab;
    V.kind = kind === 'exam' ? 'exam' : 'multimedia';
    V.category = V.kind === 'exam' ? 'advanced' : 'everyday';
    V.words = vocabWordsFor(V.kind, V.category);
    V.selected = V.words[0] || null;
    V.status = V.kind === 'exam' ? 'Advanced words for exam practice.' : 'Tap SOUND to hear the word.';
  }

  function renderVocabShell() {
    const V = state.vocab;
    const isExam = V.kind === 'exam';
    const title = isExam ? 'TOEFL, GRE, SAT, IELTS' : 'Multimedia Vocabulary';
    const sub = isExam ? 'Advanced English words for exam practice.' : 'Talking word cards for everyday English.';
    const toolbar = isExam
      ? '<span class="vocab-count" id="vocabCount"></span>'
      : '<span class="vocab-count" id="vocabCount"></span><label class="vocab-toolbar">LIST <select id="vocabCategory" aria-label="Vocabulary list"><option value="everyday">Everyday words</option><option value="advanced">Advanced words</option></select></label>';
    return '' +
      '<h2 class="retro-banner retro-banner--green">' + esc(title) + '</h2>' +
      '<p class="retro-sub">' + esc(sub) + '</p>' +
      '<fieldset class="retro-fieldset">' +
        '<legend>Word List</legend>' +
        '<div class="group-panel-gray">' +
          '<div class="vocab-layout">' +
            '<div class="list-head-row">' + toolbar + '</div>' +
            '<div class="word-list" id="vocabList" role="listbox" aria-label="Vocabulary words"></div>' +
            '<div class="meaning-paper vocab-paper" id="vocabPaper"></div>' +
          '</div>' +
        '</div>' +
      '</fieldset>' +
      '<div class="control-panel gray-control">' +
        '<div class="control-title">CONTROL</div>' +
        '<div class="vocab-controls">' +
          '<button type="button" class="ctrl-btn ctrl-sound" data-vocab-action="sound">SOUND</button>' +
          '<button type="button" class="ctrl-btn ctrl-save" data-vocab-action="save">SAVE</button>' +
          '<button type="button" class="ctrl-btn ctrl-next" data-vocab-action="next">NEXT WORD</button>' +
          '<button type="button" class="ctrl-btn ctrl-back" data-vocab-action="back">BACK</button>' +
        '</div>' +
      '</div>' +
      '<div class="status-line" id="vocabStatus" role="status" aria-live="polite"></div>';
  }

  function renderVocabListHtml(words) {
    return words.map((key) => {
      const item = lookup(key);
      if (!item) return '';
      const isSelected = key === state.vocab.selected;
      const savedMark = savedWords.includes(key) ? '<span class="wi-mark" title="Saved">*</span>' : '';
      return '<button type="button" class="word-item' + (isSelected ? ' is-selected' : '') + '" data-vocab-word="' + esc(key) + '" role="option" aria-selected="' + (isSelected ? 'true' : 'false') + '">' +
        '<span class="wi-en">' + esc(item.word) + '</span>' + savedMark +
      '</button>';
    }).join('');
  }

  function renderVocabPaper(item) {
    if (!item) return '<div class="paper-hint"><p>No word selected.</p></div>';
    let html = '<div class="paper-word" lang="en">' + esc(item.word) + '</div>';
    if (item.bn.length) {
      html += '<div class="paper-bn" lang="bn">' + esc(item.bn[0]) + '</div>';
      if (item.bn.length > 1) html += '<div class="paper-bn-more" lang="bn">' + item.bn.slice(1, 5).map((m) => esc(m)).join(' · ') + '</div>';
    }
    if (item.def.length) {
      html += '<div class="paper-section"><div class="paper-block-title">ENGLISH DEFINITION</div><ol class="paper-defs">' + item.def.slice(0, 2).map((d) => '<li>' + esc(d) + '</li>').join('') + '</ol></div>';
    }
    if (!item.rich) html += '<p class="paper-note">Extended glossary entry: Bengali meaning only.</p>';
    html += '<p class="paper-source">Source: ' + esc(item.rich ? 'e2b_dictionary (MIT) / hand-checked' : 'Word Voyager glossary (CC BY-SA 4.0)') + '</p>';
    return html;
  }

  function refreshVocab(reveal, keepScroll) {
    if (state.screen !== 'vocab') return;
    const V = state.vocab;
    const listEl = document.getElementById('vocabList');
    if (!listEl) return;
    const prevScroll = listEl.scrollTop;
    listEl.innerHTML = renderVocabListHtml(V.words);
    if (keepScroll) listEl.scrollTop = prevScroll;
    else listEl.scrollTop = 0;
    if (reveal) revealSelectedIn(listEl);

    const item = V.selected ? lookup(V.selected) : null;
    const paperEl = document.getElementById('vocabPaper');
    if (paperEl) {
      paperEl.innerHTML = renderVocabPaper(item);
      paperEl.scrollTop = 0;
    }
    const countEl = document.getElementById('vocabCount');
    if (countEl) countEl.textContent = V.words.length + ' words';
    const cat = document.getElementById('vocabCategory');
    if (cat) cat.value = V.category;
    const saveBtn = document.querySelector('[data-vocab-action="save"]');
    if (saveBtn) {
      const isSaved = !!item && savedWords.includes(item.key);
      saveBtn.textContent = isSaved ? 'SAVED' : 'SAVE';
      saveBtn.setAttribute('aria-pressed', isSaved ? 'true' : 'false');
    }
    const statusEl = document.getElementById('vocabStatus');
    if (statusEl) statusEl.textContent = V.status || 'Ready.';
  }

  function vocabAction(action) {
    const V = state.vocab;
    if (action === 'back') {
      go('menu', {}, 'replace');
      return;
    }
    const item = V.selected ? lookup(V.selected) : null;
    if (action === 'next') {
      if (!V.words.length) return;
      const idx = V.words.indexOf(V.selected);
      V.selected = V.words[(idx + 1 + V.words.length) % V.words.length];
      V.status = 'Word ' + ((idx + 1) % V.words.length + 1) + ' of ' + V.words.length + '.';
      refreshVocab(true, true);
      return;
    }
    if (action === 'sound') {
      if (!item) return;
      const ok = speakWord(item.word);
      V.status = ok ? 'Speaking “' + truncate(item.word, 26) + '”.' : 'Sound is not available on this device.';
      refreshVocab(false, true);
      return;
    }
    if (action === 'save') {
      if (!item) return;
      const result = toggleSavedKey(item.key);
      if (!result) return;
      V.status = result.added
        ? 'Saved “' + truncate(item.word, 26) + '” on this device.'
        : 'Removed “' + truncate(item.word, 26) + '” from saved words.';
      refreshVocab(false, true);
    }
  }

  // ---------- Grammar guide ----------
  const GRAMMAR_TOPICS = [
    {
      tab: 'Parts of Speech',
      html: '' +
        '<h3>Parts of Speech</h3>' +
        '<p>Every English word has a job in the sentence. Learn these eight jobs first; the rest of grammar becomes easier.</p>' +
        '<ul>' +
          '<li><strong>Noun</strong> — a person, place, thing or idea. <span class="example">Dhaka is a busy city.</span></li>' +
          '<li><strong>Pronoun</strong> — replaces a noun. <span class="example">Rahid reads; he learns.</span></li>' +
          '<li><strong>Verb</strong> — shows an action or a state. <span class="example">She writes a letter.</span></li>' +
          '<li><strong>Adjective</strong> — describes a noun. <span class="example">a quiet room</span></li>' +
          '<li><strong>Adverb</strong> — describes a verb, adjective or another adverb. <span class="example">He speaks slowly.</span></li>' +
          '<li><strong>Preposition</strong> — shows the relation of a noun or pronoun to another word. <span class="example">The book is on the table.</span></li>' +
          '<li><strong>Conjunction</strong> — joins words or clauses. <span class="example">tea and bread; I came because you called</span></li>' +
          '<li><strong>Interjection</strong> — shows a sudden feeling. <span class="example">Oh! What a surprise!</span></li>' +
        '</ul>'
    },
    {
      tab: 'Sentences',
      html: '' +
        '<h3>Sentence Structure</h3>' +
        '<p>A simple sentence usually follows one of these five patterns.</p>' +
        '<ul>' +
          '<li><strong>S + V</strong> — Birds fly.</li>' +
          '<li><strong>S + V + O</strong> — She reads a book.</li>' +
          '<li><strong>S + V + C</strong> — The soup is hot.</li>' +
          '<li><strong>S + V + IO + DO</strong> — Father gave me a pen.</li>' +
          '<li><strong>S + V + O + C</strong> — They elected him captain.</li>' +
        '</ul>' +
        '<h4>Three kinds of sentence</h4>' +
        '<ul>' +
          '<li><strong>Simple:</strong> one independent clause. <span class="example">I study English.</span></li>' +
          '<li><strong>Compound:</strong> two independent clauses joined by and, but or so. <span class="example">I studied hard, so I passed.</span></li>' +
          '<li><strong>Complex:</strong> one independent clause and one dependent clause. <span class="example">Although it rained, we went out.</span></li>' +
        '</ul>' +
        '<p><strong>Tip:</strong> Find the verb first. Then ask “who or what?” to find the subject, and “what?” to find the object.</p>'
    },
    {
      tab: 'Articles',
      html: '' +
        '<h3>Articles: a, an, the</h3>' +
        '<h4>a / an = one of many</h4>' +
        '<ul>' +
          '<li>Use <strong>a</strong> before a consonant sound: <span class="example">a book, a university, a one-rupee coin</span></li>' +
          '<li>Use <strong>an</strong> before a vowel sound: <span class="example">an apple, an hour, an honest man</span></li>' +
        '</ul>' +
        '<h4>the = a known or specific thing</h4>' +
        '<ul>' +
          '<li>Use <strong>the</strong> when the listener knows which one: <span class="example">the book on my desk</span></li>' +
          '<li>Use <strong>the</strong> with unique things, rivers, seas, mountain ranges and superlatives: <span class="example">the sun, the Padma, the Himalayas, the best student</span></li>' +
          '<li>Do not use an article before most proper names, languages or meals: <span class="example">Dhaka, Bengali, breakfast</span></li>' +
        '</ul>'
    },
    {
      tab: 'Tenses',
      html: '' +
        '<h3>Tenses at a Glance</h3>' +
        '<h4>Present</h4>' +
        '<ul>' +
          '<li><strong>Simple:</strong> I write. / He writes.</li>' +
          '<li><strong>Continuous:</strong> I am writing.</li>' +
          '<li><strong>Perfect:</strong> I have written.</li>' +
        '</ul>' +
        '<h4>Past</h4>' +
        '<ul>' +
          '<li><strong>Simple:</strong> I wrote.</li>' +
          '<li><strong>Continuous:</strong> I was writing.</li>' +
          '<li><strong>Perfect:</strong> I had written.</li>' +
        '</ul>' +
        '<h4>Future</h4>' +
        '<ul>' +
          '<li><strong>Simple:</strong> I will write.</li>' +
          '<li><strong>Continuous:</strong> I will be writing.</li>' +
          '<li><strong>Perfect:</strong> I will have written.</li>' +
        '</ul>' +
        '<p><strong>Tip:</strong> Use the simple tense for facts and habits, the continuous tense for actions in progress, and the perfect tense for actions that connect two times.</p>'
    },
    {
      tab: 'Prepositions',
      html: '' +
        '<h3>Prepositions</h3>' +
        '<h4>Time: in, on, at</h4>' +
        '<ul>' +
          '<li><strong>in</strong> — months, years, seasons and parts of the day: <span class="example">in May, in 2026, in winter, in the morning</span></li>' +
          '<li><strong>on</strong> — days and dates: <span class="example">on Friday, on 21 February</span></li>' +
          '<li><strong>at</strong> — clock times and exact points: <span class="example">at 7 o’clock, at noon, at the bus stop</span></li>' +
        '</ul>' +
        '<h4>Place: in, on, at</h4>' +
        '<ul>' +
          '<li><strong>in</strong> — an enclosed space: <span class="example">in the room, in Dhaka</span></li>' +
          '<li><strong>on</strong> — a surface: <span class="example">on the table, on the wall</span></li>' +
          '<li><strong>at</strong> — a point or place: <span class="example">at the door, at school</span></li>' +
        '</ul>' +
        '<h4>since / for</h4>' +
        '<ul>' +
          '<li><strong>since</strong> — a starting point: <span class="example">since 2020, since Monday</span></li>' +
          '<li><strong>for</strong> — a length of time: <span class="example">for two years, for ten minutes</span></li>' +
        '</ul>'
    },
    {
      tab: 'Mistakes',
      html: '' +
        '<h3>Common Mistakes</h3>' +
        '<ul>' +
          '<li><strong>Subject–verb agreement:</strong> He goes. / They go. Use a plural verb with two subjects joined by and: <span class="example">Rina and Mina are here.</span></li>' +
          '<li><strong>its / it’s:</strong> its = belonging to it; it’s = it is. <span class="example">The cat licked its paw. It’s cold.</span></li>' +
          '<li><strong>your / you’re:</strong> your = belonging to you; you’re = you are. <span class="example">Your book is here. You’re early.</span></li>' +
          '<li><strong>fewer / less:</strong> fewer books (countable); less water (uncountable).</li>' +
          '<li><strong>Double negative:</strong> Say “I did not see anything”, not “I did not see nothing”.</li>' +
          '<li><strong>since / for with time:</strong> I have lived here for five years. I have lived here since 2021.</li>' +
          '<li><strong>Articles with singular countable nouns:</strong> Say “She is a teacher”, not “She is teacher”.</li>' +
        '</ul>'
    }
  ];

  function initGrammar(tab) {
    const index = Number.isInteger(tab) && GRAMMAR_TOPICS[tab] ? tab : 0;
    state.grammar.tab = index;
  }

  function renderGrammarShell() {
    const tabs = GRAMMAR_TOPICS.map((topic, index) =>
      '<button type="button" class="grammar-tab' + (index === state.grammar.tab ? ' is-active' : '') + '" role="tab" id="grammarTab' + index + '" aria-selected="' + (index === state.grammar.tab ? 'true' : 'false') + '" aria-controls="grammarPaper" data-grammar-tab="' + index + '">' + esc(topic.tab) + '</button>'
    ).join('');
    return '' +
      '<h2 class="retro-banner">STRUCTURAL GRAMMAR</h2>' +
      '<p class="retro-sub">A quick grammar guide for exams and everyday English.</p>' +
      '<div class="grammar-tabs" role="tablist" aria-label="Grammar topics">' + tabs + '</div>' +
      '<div class="grammar-paper" id="grammarPaper" role="tabpanel" tabindex="0"></div>' +
      '<div class="control-panel gray-control">' +
        '<div class="control-title">CONTROL</div>' +
        '<div class="control-buttons cols-2">' +
          '<button type="button" class="ctrl-btn ctrl-save" data-go="quiz" data-quiz="vocab">VOCABULARY TEST</button>' +
          '<button type="button" class="ctrl-btn ctrl-menu" data-go="menu">MAIN MENU</button>' +
        '</div>' +
      '</div>';
  }

  function fillGrammarPaper() {
    const paper = document.getElementById('grammarPaper');
    if (!paper) return;
    const topic = GRAMMAR_TOPICS[state.grammar.tab] || GRAMMAR_TOPICS[0];
    paper.innerHTML = topic.html;
    paper.scrollTop = 0;
  }

  // ---------- Quiz engine ----------
  const QUIZ_META = {
    ant: { title: 'Antonym Quiz', banner: 'ANTONYM QUIZ', prompt: 'Click on the Antonym of this Word' },
    syn: { title: 'Synonyms Test', banner: 'SYNONYMS TEST', prompt: 'Click on the Synonym of this Word' },
    vocab: { title: 'Vocabulary Test', banner: 'VOCABULARY TEST', prompt: 'Choose the correct Bengali meaning' }
  };

  let quizCache = null;
  let commonWordSet = null;

  function validRelationWord(word) {
    const text = String(word || '').trim();
    return text.length > 0 && text.length <= 22 && /^[A-Za-z][A-Za-z'-]*$/.test(text);
  }

  function getQuizCaches() {
    if (quizCache) return quizCache;
    const pools = { ant: [], syn: [], vocab: [], vocabCommon: [], distractors: [] };
    const seenDistractors = new Set();
    commonWordSet = new Set();
    for (const word of POPULAR.concat(EXAM_POOL)) commonWordSet.add(word);
    for (const item of DATA.full) {
      if (item[5] === 1) commonWordSet.add(String(item[0]).toLowerCase());
    }
    for (const item of DATA.full) {
      const key = String(item[0]).toLowerCase();
      const bns = item[1] || [];
      const syns = item[3] || [];
      const ants = item[4] || [];
      if (/^[a-z][a-z'-]{2,15}$/.test(key) && bns.length) {
        const entry = { word: item[0], key, bns };
        pools.vocab.push(entry);
        if (commonWordSet.has(key)) pools.vocabCommon.push(entry);
      }
      const validSyn = syns.filter((word) => validRelationWord(word) && word.toLowerCase() !== key);
      const validAnt = ants.filter((word) => validRelationWord(word) && word.toLowerCase() !== key);
      const avoid = new Set(validSyn.concat(validAnt).map((word) => word.toLowerCase()));
      for (const word of validSyn.concat(validAnt)) {
        const w = word.trim();
        const k = w.toLowerCase();
        if (!seenDistractors.has(k)) {
          seenDistractors.add(k);
          pools.distractors.push(w);
        }
      }
      if (validAnt.length) pools.ant.push({ word: item[0], key, answers: validAnt, avoid });
      if (validSyn.length) pools.syn.push({ word: item[0], key, answers: validSyn, avoid });
    }
    quizCache = pools;
    return quizCache;
  }

  function prepareQuestion(type, q, pools) {
    if (type === 'vocab') {
      const correct = q.bns[0];
      const options = [correct];
      const distractorPool = pools.vocabCommon.length >= 8 ? pools.vocabCommon : pools.vocab;
      let guard = 0;
      while (options.length < 4 && guard < 500) {
        guard += 1;
        const other = distractorPool[Math.floor(Math.random() * distractorPool.length)];
        if (!other || other.key === q.key) continue;
        const bn = other.bns[0];
        if (bn && !options.includes(bn)) options.push(bn);
      }
      while (options.length < 4) options.push('—');
      const shuffled = shuffle(options);
      return { word: q.word, key: q.key, type, options: shuffled, correctSet: [correct], prompt: 'Choose the correct Bengali meaning' };
    }
    const relation = q.answers;
    const correctPicked = shuffle(relation).slice(0, Math.min(2, relation.length));
    const options = correctPicked.slice();
    let guard = 0;
    while (options.length < 4 && guard < 600) {
      guard += 1;
      const candidate = pools.distractors[Math.floor(Math.random() * pools.distractors.length)];
      if (!candidate) continue;
      const k = candidate.toLowerCase();
      if (k === q.key || q.avoid.has(k)) continue;
      if (options.some((o) => o.toLowerCase() === k)) continue;
      options.push(candidate);
    }
    while (options.length < 4) options.push('—');
    const shuffled = shuffle(options);
    return {
      word: q.word,
      key: q.key,
      type,
      options: shuffled,
      correctSet: relation.map((word) => word.toLowerCase()),
      prompt: type === 'ant' ? 'Click on the Antonym of this Word' : 'Click on the Synonym of this Word'
    };
  }

  function buildQuizQuestions(type) {
    const pools = getQuizCaches();
    const source = type === 'vocab' ? pools.vocab : type === 'ant' ? pools.ant : pools.syn;
    let pool = source.filter((q) => q.word.length >= 3 && q.word.length <= 15 && /^[a-z][a-z'-]*$/i.test(q.key));
    if (type === 'vocab') pool = pool.filter((q) => q.bns[0] && q.bns[0].length <= 40 && q.bns[0] !== '—');
    const picked = [];
    const used = new Set();
    const take = (list, max) => {
      const arr = shuffle(list);
      for (const q of arr) {
        if (picked.length >= max) break;
        if (used.has(q.key)) continue;
        used.add(q.key);
        picked.push(q);
      }
    };
    const preferred = pool.filter((q) => commonWordSet && commonWordSet.has(q.key));
    if (type === 'vocab') {
      take(preferred, 10);
      take(pool, 15);
    } else {
      take(preferred, 7);
      take(pool, 15);
    }
    if (picked.length < 15) take(pool, 15);
    return picked.slice(0, 15).map((q) => prepareQuestion(type, q, pools));
  }

  function initQuiz(type) {
    const t = QUIZ_META[type] ? type : 'ant';
    const q = state.quiz;
    q.type = t;
    q.questions = [];
    q.index = 0;
    q.started = false;
    q.finished = false;
    q.answers = [];
    q.right = 0;
    q.wrong = 0;
    q.feedback = '';
    q.feedbackKind = '';
  }

  function renderQuizShell() {
    const Q = state.quiz;
    const info = QUIZ_META[Q.type];
    return '' +
      '<h2 class="retro-banner retro-banner--green">' + esc(info.banner) + '</h2>' +
      '<div class="quiz-layout">' +
        '<section class="quiz-panel quiz-numbers-panel">' +
          '<h3 class="quiz-panel-title">Question List</h3>' +
          '<div class="quiz-numbers" id="quizNumbers" role="group" aria-label="Quiz question list"></div>' +
        '</section>' +
        '<section class="quiz-panel quiz-main-panel">' +
          '<p class="quiz-prompt" id="quizPrompt"></p>' +
          '<div class="quiz-word" id="quizWord"></div>' +
          '<div class="quiz-options" id="quizOptions"></div>' +
          '<p class="quiz-feedback" id="quizFeedback" role="status" aria-live="polite"></p>' +
        '</section>' +
        '<section class="quiz-results" aria-label="Quiz results">' +
          '<div class="result-cell"><span class="result-label">Record No</span><output class="result-value" id="quizRecord">0 / 15</output></div>' +
          '<div class="result-cell"><span class="result-label result-label--right">Right Answers</span><output class="result-value" id="quizRight">0</output></div>' +
          '<div class="result-cell"><span class="result-label result-label--wrong">Wrong Answers</span><output class="result-value" id="quizWrong">0</output></div>' +
        '</section>' +
        '<div class="quiz-actions">' +
          '<button type="button" class="retro-btn retro-btn--primary" id="quizPrimary">PRESS START</button>' +
          '<button type="button" class="retro-btn" data-go="dictionary" data-mode="e2b">SEARCH</button>' +
          '<button type="button" class="retro-btn" data-go="menu">EXIT</button>' +
        '</div>' +
      '</div>';
  }

  function isOptionCorrect(question, option) {
    if (question.type === 'vocab') return question.correctSet.includes(String(option).trim());
    return question.correctSet.includes(String(option).toLowerCase());
  }

  function renderQuizParts() {
    if (state.screen !== 'quiz') return;
    const host = document.getElementById('activeScreen');
    if (!host) return;
    const Q = state.quiz;
    const total = Q.questions.length || 15;
    const current = Q.questions[Q.index] || null;
    const answer = Q.answers[Q.index] || null;

    const numbersEl = document.getElementById('quizNumbers');
    if (numbersEl) {
      let html = '';
      for (let i = 0; i < 15; i += 1) {
        const a = Q.answers[i] || null;
        const classes = ['quiz-num'];
        if (Q.started && !Q.finished && i === Q.index) classes.push('is-current');
        if (a) classes.push(a.correct ? 'is-right' : 'is-wrong');
        const enabled = Q.started && !Q.finished;
        html += '<button type="button" class="' + classes.join(' ') + '" data-quiz-number="' + i + '"' +
          (enabled ? '' : ' disabled') +
          ' aria-label="Question ' + (i + 1) + (a ? (a.correct ? ', correct' : ', wrong') : '') + '"' +
          (i === Q.index ? ' aria-current="step"' : '') + '>' + (i + 1) + '</button>';
      }
      numbersEl.innerHTML = html;
    }

    const promptEl = document.getElementById('quizPrompt');
    if (promptEl) {
      promptEl.textContent = !Q.started ? (QUIZ_META[Q.type].prompt || '')
        : Q.finished ? 'Quiz complete'
          : (current ? current.prompt : '');
    }

    const wordEl = document.getElementById('quizWord');
    if (wordEl) {
      let wordText = '';
      if (Q.started && Q.finished) wordText = 'Quiz complete!';
      else if (Q.started && current) wordText = current.word;
      wordEl.textContent = wordText;
      wordEl.classList.toggle('is-long', wordText.length > 13);
      wordEl.classList.toggle('is-empty', !wordText);
    }

    const optionsEl = document.getElementById('quizOptions');
    if (optionsEl) {
      if (!Q.started || !current) {
        optionsEl.innerHTML = [0, 1, 2, 3].map((i) =>
          '<button type="button" class="quiz-option is-placeholder" disabled><span class="opt-num">' + (i + 1) + '</span><span class="opt-text"></span></button>'
        ).join('');
      } else {
        const answered = !!answer || Q.finished;
        const isBn = current.type === 'vocab';
        optionsEl.innerHTML = current.options.map((option, i) => {
          const classes = ['quiz-option'];
          if (isBn) classes.push('quiz-option--bn');
          if (answered) {
            if (isOptionCorrect(current, option)) classes.push('is-correct');
            else if (answer && answer.selected === option) classes.push('is-wrong');
          }
          return '<button type="button" class="' + classes.join(' ') + '" data-quiz-option="' + esc(option) + '"' + (answered ? ' disabled' : '') + '>' +
            '<span class="opt-num">' + (i + 1) + '</span><span class="opt-text">' + esc(option) + '</span>' +
          '</button>';
        }).join('');
      }
    }

    const feedbackEl = document.getElementById('quizFeedback');
    if (feedbackEl) {
      feedbackEl.textContent = Q.feedback || '';
      feedbackEl.classList.toggle('is-right', Q.feedbackKind === 'right');
      feedbackEl.classList.toggle('is-wrong', Q.feedbackKind === 'wrong');
    }

    const recordEl = document.getElementById('quizRecord');
    if (recordEl) recordEl.textContent = (Q.started ? Q.index + 1 : 0) + ' / ' + total;
    const rightEl = document.getElementById('quizRight');
    if (rightEl) rightEl.textContent = String(Q.right);
    const wrongEl = document.getElementById('quizWrong');
    if (wrongEl) wrongEl.textContent = String(Q.wrong);

    const primaryEl = document.getElementById('quizPrimary');
    if (primaryEl) {
      let label = 'PRESS START';
      let disabled = false;
      if (Q.started && !Q.finished) {
        if (answer) {
          label = Q.index === total - 1 ? 'FINISH' : 'NEXT';
        } else {
          label = 'PICK ANSWER';
          disabled = true;
        }
      } else if (Q.finished) {
        label = 'PLAY AGAIN';
      }
      primaryEl.textContent = label;
      primaryEl.disabled = disabled;
    }
  }

  function startQuiz() {
    const Q = state.quiz;
    Q.questions = buildQuizQuestions(Q.type);
    Q.index = 0;
    Q.started = true;
    Q.finished = false;
    Q.answers = new Array(Q.questions.length).fill(null);
    Q.right = 0;
    Q.wrong = 0;
    Q.feedback = '';
    Q.feedbackKind = '';
    renderQuizParts();
  }

  function quizAnswerFeedback(question, answer) {
    if (answer && answer.correct) return 'Correct!';
    const correctDisplay = question.options.filter((opt) => isOptionCorrect(question, opt)).join(' / ');
    return 'Wrong. Correct answer: ' + correctDisplay;
  }

  function answerQuizOption(option) {
    const Q = state.quiz;
    if (!Q.started || Q.finished) return;
    if (Q.answers[Q.index]) return;
    const current = Q.questions[Q.index];
    if (!current) return;
    const correct = isOptionCorrect(current, option);
    Q.answers[Q.index] = { selected: option, correct };
    if (correct) Q.right += 1;
    else Q.wrong += 1;
    Q.feedback = quizAnswerFeedback(current, Q.answers[Q.index]);
    Q.feedbackKind = correct ? 'right' : 'wrong';
    renderQuizParts();
  }

  function primaryQuizAction() {
    const Q = state.quiz;
    if (!Q.started || Q.finished) {
      startQuiz();
      return;
    }
    const total = Q.questions.length;
    if (!Q.answers[Q.index]) return;
    if (Q.index < total - 1) {
      Q.index += 1;
      Q.feedback = '';
      Q.feedbackKind = '';
      renderQuizParts();
    } else {
      Q.finished = true;
      Q.feedback = 'Final score: ' + Q.right + ' / ' + total + '. Press Play Again for a new quiz.';
      Q.feedbackKind = Q.right >= 12 ? 'right' : (Q.right < 8 ? 'wrong' : '');
      renderQuizParts();
    }
  }

  function selectQuizNumber(index) {
    const Q = state.quiz;
    if (!Q.started || Q.finished) return;
    if (!Number.isInteger(index) || index < 0 || index >= (Q.questions.length || 15)) return;
    Q.index = index;
    const answer = Q.answers[index];
    const question = Q.questions[index];
    if (answer && question) {
      Q.feedback = quizAnswerFeedback(question, answer);
      Q.feedbackKind = answer.correct ? 'right' : 'wrong';
    } else {
      Q.feedback = '';
      Q.feedbackKind = '';
    }
    renderQuizParts();
  }

  // ---------- About ----------
  function renderAbout() {
    return '' +
      '<h2 class="retro-banner">ABOUT</h2>' +
      '<p class="retro-sub">Rahid English to Bengali dictionary</p>' +
      '<div class="about-paper">' +
        '<div class="about-head">' +
          '<img class="about-icon" src="assets/icon.png" alt="" width="50" height="50">' +
          '<div>' +
            '<h3 class="about-title">Rahid English to Bengali dictionary</h3>' +
            '<p class="about-version">Version ' + esc(APP_VERSION) + ' · Retro Edition · Offline</p>' +
          '</div>' +
        '</div>' +
        '<p>A talking English–Bengali dictionary in the old Windows style. Search ' + formatNumber(meta.total) + ' English words, read Bengali meanings, hear the English word, save favourites, revise grammar and play vocabulary quizzes. It works fully offline and has no account, no ads and no analytics.</p>' +
        '<div class="about-stats">' +
          '<div class="about-stat"><strong>' + formatNumber(meta.total) + '</strong><span>English words offline</span></div>' +
          '<div class="about-stat"><strong>' + formatNumber(meta.full) + '</strong><span>full entries with definitions</span></div>' +
          '<div class="about-stat"><strong>' + formatNumber(meta.extended) + '</strong><span>extended glossary entries</span></div>' +
          '<div class="about-stat"><strong>' + formatNumber(meta.curated) + '</strong><span>hand-checked essential words</span></div>' +
        '</div>' +
        '<h3>Dictionary data and thanks</h3>' +
        '<ul>' +
          '<li><strong>e2b_dictionary</strong> by Towfik Ahmed Razin (MIT License) — Bengali meanings, English definitions, synonyms and antonyms for the full entries.<span class="about-url">https://github.com/towfikahmed0/e2b_dictionary</span></li>' +
          '<li><strong>Word Voyager English–Bengali glossary</strong> by Tiyas Banerjee (CC BY-SA 4.0) — the wider word list with Bengali meanings.<span class="about-url">https://www.kaggle.com/datasets/tiyasb/over-315k-english-words-with-bengali-meaning</span></li>' +
          '<li><strong>Hand-checked essentials</strong> by Rahid (MIT License) — checked meanings for common short words.</li>' +
        '</ul>' +
        '<h3>Fonts and software</h3>' +
        '<ul>' +
          '<li><strong>W95FA</strong> by Arne Ekberg, MadeByArne.com (SIL Open Font License 1.1) — the old Windows-style interface letters.</li>' +
          '<li><strong>Hind Siliguri</strong> by the Hind Siliguri Project Authors (SIL OFL 1.1) — Bengali letters.</li>' +
          '<li><strong>Capacitor</strong> (MIT License) and <strong>Electron</strong> (MIT License).</li>' +
        '</ul>' +
        '<p>The combined dictionary data is shared under CC BY-SA 4.0. Full license texts and attribution are in <strong>LICENSES.md</strong> in the project folder.</p>' +
        '<p>Made by Rahid · rahid7us @ yahoo.com</p>' +
      '</div>' +
      '<div class="about-actions">' +
        '<button type="button" class="retro-btn retro-btn--primary" data-go="help">HELP</button>' +
        '<button type="button" class="retro-btn" data-go="menu">MAIN MENU</button>' +
      '</div>';
  }

  // ---------- Screen shell ----------
  function screenTitle() {
    switch (state.screen) {
      case 'dictionary': return 'Dictionary';
      case 'vocab': return state.vocab.kind === 'exam' ? 'Exam Vocabulary' : 'Multimedia Vocabulary';
      case 'grammar': return 'Structural Grammar';
      case 'quiz': return QUIZ_META[state.quiz.type].title;
      case 'about': return 'About';
      default: return 'Main Menu';
    }
  }

  function renderScreen() {
    const screen = state.screen;
    windowTitleEl.textContent = screenTitle();
    windowButtonsEl.innerHTML = '' +
      '<button type="button" class="win-btn" data-title-action="help" aria-label="Open help" title="Help">?</button>' +
      (screen === 'menu' ? '' : '<button type="button" class="win-btn" data-title-action="close" aria-label="Close window" title="Close">×</button>');

    let inner = '';
    let extraClass = '';
    if (screen === 'menu') {
      inner = renderMenu();
    } else if (screen === 'dictionary') {
      inner = renderDictionaryShell();
    } else if (screen === 'vocab') {
      inner = renderVocabShell();
      extraClass = ' screen-gray';
    } else if (screen === 'grammar') {
      inner = renderGrammarShell();
      extraClass = ' screen-gray';
    } else if (screen === 'quiz') {
      inner = renderQuizShell();
      extraClass = ' screen-gray';
    } else if (screen === 'about') {
      inner = renderAbout();
      extraClass = ' screen-gray';
    }

    const screenClass = screen === 'dictionary' ? 'dict' : screen;
    screenEl.innerHTML = '<section class="screen screen-' + screenClass + extraClass + '" id="activeScreen">' + inner + '</section>';
    const active = document.getElementById('activeScreen');
    if (active) active.scrollTop = 0;

    if (screen === 'dictionary') refreshDictionary(false, false);
    else if (screen === 'vocab') refreshVocab(true, false);
    else if (screen === 'grammar') fillGrammarPaper();
    else if (screen === 'quiz') renderQuizParts();
  }

  function go(screen, params, historyMode) {
    const opts = params || {};
    if (screen === 'dictionary') {
      initDictionary(opts.mode || 'e2b');
    } else if (screen === 'vocab') {
      initVocab(opts.vocab || 'multimedia');
    } else if (screen === 'grammar') {
      initGrammar(opts.tab);
    } else if (screen === 'quiz') {
      initQuiz(opts.quiz || 'ant');
    }
    state.screen = screen;
    if (historyMode === 'push') {
      history.pushState({ screen, params: opts }, '');
    } else if (historyMode === 'replace') {
      history.replaceState({ screen, params: opts }, '');
    }
    renderScreen();
  }

  function onPopState(event) {
    if (dialogOpen) {
      hideDialog();
      return;
    }
    if (ignoreNextPop) {
      ignoreNextPop = false;
      return;
    }
    const st = event.state;
    if (st && st.dialog) return;
    if (st && st.screen) {
      go(st.screen, st.params || {}, 'none');
    } else {
      go('menu', {}, 'none');
    }
  }

  // ---------- Events ----------
  function bindEvents() {
    screenEl.addEventListener('input', (event) => {
      const target = event.target;
      if (target && target.id === 'dictInput') handleDictInput(target.value);
    });

    screenEl.addEventListener('change', (event) => {
      const target = event.target;
      if (!target) return;
      if (target.id === 'dictBrowse') {
        const D = state.dict;
        D.browseLetter = LETTERS.includes(target.value) ? target.value : 'a';
        D.browseLimit = BROWSE_STEP;
        const first = currentDictWords()[0] || null;
        D.selected = first;
        D.status = 'Browsing words that start with ' + D.browseLetter.toUpperCase() + (first ? '. Showing “' + truncate(lookup(first).word, 26) + '”.' : '.');
        refreshDictionary(true, false);
        const listEl = document.getElementById('wordList');
        if (listEl) listEl.scrollTop = 0;
      } else if (target.id === 'vocabCategory') {
        const V = state.vocab;
        V.category = target.value === 'advanced' ? 'advanced' : 'everyday';
        V.words = vocabWordsFor(V.kind, V.category);
        V.selected = V.words[0] || null;
        V.status = V.category === 'advanced' ? 'Advanced word list.' : 'Everyday word list.';
        refreshVocab(true, false);
      }
    });

    screenEl.addEventListener('keydown', (event) => {
      const target = event.target;
      if (!target || target.id !== 'dictInput') return;
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        moveDictSelection(event.key === 'ArrowDown' ? 1 : -1);
      } else if (event.key === 'Enter') {
        event.preventDefault();
        const words = currentDictWords();
        if (words.length) {
          if (!state.dict.selected) {
            state.dict.selected = words[0];
            setDictStatus('Selected “' + truncate(lookup(words[0]).word, 26) + '”.');
            refreshDictionary(true, true);
          }
          target.blur();
        }
      } else if (event.key === 'Escape' && target.value) {
        event.preventDefault();
        target.value = '';
        handleDictInput('');
      }
    });

    document.addEventListener('click', (event) => {
      const target = event.target;
      if (!target || typeof target.closest !== 'function') return;

      if (dialogOpen) {
        if (target.closest('#dialogOk') || target.closest('#dialogClose')) {
          closeDialog();
          return;
        }
        if (!dialogWindow.contains(target)) closeDialog();
        return;
      }

      const titleButton = target.closest('[data-title-action]');
      if (titleButton) {
        const action = titleButton.getAttribute('data-title-action');
        if (action === 'help') showHelp();
        else if (action === 'close') go('menu', {}, 'replace');
        return;
      }

      if (target.closest('#quizPrimary')) {
        primaryQuizAction();
        return;
      }

      const quizOption = target.closest('[data-quiz-option]');
      if (quizOption) {
        answerQuizOption(quizOption.getAttribute('data-quiz-option') || '');
        return;
      }

      const quizNumber = target.closest('[data-quiz-number]');
      if (quizNumber) {
        selectQuizNumber(Number(quizNumber.getAttribute('data-quiz-number')));
        return;
      }

      const moreButton = target.closest('[data-dict-more]');
      if (moreButton) {
        const D = state.dict;
        D.browseLimit += BROWSE_STEP;
        refreshDictionary(false, true);
        return;
      }

      const wordButton = target.closest('[data-word]');
      if (wordButton) {
        selectDictWord(wordButton.getAttribute('data-word') || '');
        return;
      }

      const suggestButton = target.closest('[data-suggest]');
      if (suggestButton) {
        submitDictQuery(suggestButton.getAttribute('data-suggest') || '');
        return;
      }

      const jumpButton = target.closest('[data-jump]');
      if (jumpButton) {
        jumpToWord(jumpButton.getAttribute('data-jump') || '');
        return;
      }

      const dictActionButton = target.closest('[data-dict-action]');
      if (dictActionButton) {
        dictionaryAction(dictActionButton.getAttribute('data-dict-action') || '');
        return;
      }

      const vocabWord = target.closest('[data-vocab-word]');
      if (vocabWord) {
        const V = state.vocab;
        const key = vocabWord.getAttribute('data-vocab-word') || '';
        const item = lookup(key);
        if (item) {
          V.selected = item.key;
          V.status = 'Selected “' + truncate(item.word, 26) + '”.';
          refreshVocab(true, true);
        }
        return;
      }

      const vocabActionButton = target.closest('[data-vocab-action]');
      if (vocabActionButton) {
        vocabAction(vocabActionButton.getAttribute('data-vocab-action') || '');
        return;
      }

      const grammarTab = target.closest('[data-grammar-tab]');
      if (grammarTab) {
        const index = Number(grammarTab.getAttribute('data-grammar-tab'));
        if (Number.isInteger(index) && GRAMMAR_TOPICS[index]) {
          state.grammar.tab = index;
          document.querySelectorAll('.grammar-tab').forEach((tab, i) => {
            const active = i === index;
            tab.classList.toggle('is-active', active);
            tab.setAttribute('aria-selected', active ? 'true' : 'false');
          });
          fillGrammarPaper();
        }
        return;
      }

      const goButton = target.closest('[data-go]');
      if (goButton) {
        const dest = goButton.getAttribute('data-go');
        if (dest === 'help') {
          showHelp();
        } else if (dest === 'menu') {
          go('menu', {}, 'replace');
        } else if (dest === 'dictionary') {
          go('dictionary', { mode: goButton.getAttribute('data-mode') || 'e2b' }, 'push');
        } else if (dest === 'vocab') {
          go('vocab', { vocab: goButton.getAttribute('data-vocab') || 'multimedia' }, 'push');
        } else if (dest === 'quiz') {
          go('quiz', { quiz: goButton.getAttribute('data-quiz') || 'ant' }, 'push');
        } else if (dest === 'grammar') {
          go('grammar', {}, 'push');
        } else if (dest === 'about') {
          go('about', {}, 'push');
        }
      }
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && dialogOpen) {
        event.preventDefault();
        closeDialog();
        return;
      }
      const target = event.target;
      const typing = target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if (state.screen === 'dictionary' && !dialogOpen && !typing) {
        const key = (event.key || '').toLowerCase();
        if ((event.ctrlKey || event.metaKey) && key === 'k') {
          event.preventDefault();
          const inputEl = document.getElementById('dictInput');
          if (inputEl) inputEl.focus();
        } else if (event.key === '/') {
          event.preventDefault();
          const inputEl = document.getElementById('dictInput');
          if (inputEl) inputEl.focus();
        }
      }
    });

    window.addEventListener('popstate', onPopState);
  }

  // ---------- Start ----------
  function init() {
    try {
      history.replaceState({ screen: 'menu' }, '');
      bindEvents();
      state.screen = 'menu';
      renderScreen();
      const boot = document.getElementById('boot');
      if (boot && boot.parentNode) boot.parentNode.removeChild(boot);
    } catch (error) {
      if (window.console && console.error) console.error(error);
      if (bootNote) bootNote.textContent = 'Could not start the dictionary. ' + (error && error.message ? error.message : '');
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
