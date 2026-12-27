const DATA_DIR = "data/";
const LEVELS = ["1", "2", "3", "4", "5", "6"];
const STORAGE_KEY = "hsk_flashcards_v3";

const state = {
  deck: {},
  chapters: {},
  mode: "free",
  unlocked: 1,
  savedMastered: new Set(),
  level: null,
  chapter: "all",
  count: "all",
  order: "shuffle",
  pool: [],
  working: [],
  index: 0,
  attempts: new Map(),
  mastered: new Set(),
  firstTry: new Set(),
  hard: [],
  streak: 0,
  bestStreak: 0,
  revealed: false,
  startedAt: 0,
  reviewing: false,
  pendingTimer: null,
};

const els = {
  modeToggle: document.getElementById("mode-toggle"),
  levelButtons: document.getElementById("level-buttons"),
  hint: document.getElementById("hint"),
  retryBtn: document.getElementById("retry-btn"),
  setup: document.getElementById("setup"),
  chapterGroup: document.getElementById("chapter-group"),
  chapterSelect: document.getElementById("chapter-select"),
  countGroup: document.getElementById("count-group"),
  countOptions: document.getElementById("count-options"),
  orderOptions: document.getElementById("order-options"),
  startBtn: document.getElementById("start-btn"),
  game: document.getElementById("game"),
  progressBar: document.querySelector(".progress__bar"),
  progressFill: document.getElementById("progress-fill"),
  progressText: document.getElementById("progress-text"),
  streak: document.getElementById("streak"),
  card: document.getElementById("card"),
  hanzi: document.getElementById("hanzi"),
  listenBtn: document.getElementById("listen-btn"),
  reveal: document.getElementById("reveal"),
  feedback: document.getElementById("card-feedback"),
  revealPinyin: document.getElementById("reveal-pinyin"),
  revealMeaning: document.getElementById("reveal-meaning"),
  revealExample: document.getElementById("reveal-example"),
  revealExampleZh: document.getElementById("reveal-example-zh"),
  revealExampleEn: document.getElementById("reveal-example-en"),
  revealExampleSep: document.querySelector(".reveal__sep"),
  form: document.getElementById("answer-form"),
  input: document.getElementById("pinyin-input"),
  peekBtn: document.getElementById("peek-btn"),
  submitBtn: document.getElementById("submit-btn"),
  endScreen: document.getElementById("end-screen"),
  live: document.getElementById("live-region"),
  endTitle: document.getElementById("end-title"),
  endNote: document.getElementById("end-note"),
  statScore: document.getElementById("stat-score"),
  statAcc: document.getElementById("stat-acc"),
  statTime: document.getElementById("stat-time"),
  reviewBtn: document.getElementById("review-btn"),
  restartBtn: document.getElementById("restart-btn"),
  menuBtn: document.getElementById("menu-btn"),
  endStatus: document.getElementById("end-status"),
};

/* ---- pinyin matching ---- */

/**
 * Lowercase, remove tone marks and formatting, and keep only a-z.
 * Tone numbers, spaces, apostrophes, hyphens, "u:" and "v" for ü are accepted.
 */
function normalize(s) {
  return String(s)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/v/g, "u")
    .replace(/[^a-z]/g, "");
}

/**
 * Pinyin entries can contain optional parts and alternatives:
 * "méi(yǒu)" -> mei / meiyou, "shú/shóu" -> shu / shou.
 */
function expandOptionalParts(text) {
  const match = text.match(/[（(]([^()（）]*)[)）]/);
  if (!match) return [text];
  const before = text.slice(0, match.index);
  const after = text.slice(match.index + match[0].length);
  return [
    ...expandOptionalParts(before + after),
    ...expandOptionalParts(before + match[1] + after),
  ];
}

function pinyinCandidates(pinyin) {
  const inputs = Array.isArray(pinyin) ? pinyin : [pinyin];
  const candidates = new Set();
  for (const input of inputs) {
    if (input == null) continue;
    for (const alternative of String(input).split(/[/／]/)) {
      for (const variant of expandOptionalParts(alternative)) {
        const normalized = normalize(variant);
        if (normalized) candidates.add(normalized);
      }
    }
  }
  return [...candidates];
}

/** True when a and b differ by one substitution, insertion, deletion or adjacent swap. */
function isOneEditAway(a, b) {
  if (a === b) return false;
  if (a.length === b.length) {
    const diffs = [];
    for (let i = 0; i < a.length; i += 1) {
      if (a[i] !== b[i]) {
        diffs.push(i);
        if (diffs.length > 2) return false;
      }
    }
    if (diffs.length === 1) return true;
    return (
      diffs.length === 2 &&
      diffs[1] === diffs[0] + 1 &&
      a[diffs[0]] === b[diffs[1]] &&
      a[diffs[1]] === b[diffs[0]]
    );
  }
  if (Math.abs(a.length - b.length) !== 1) return false;
  const shorter = a.length < b.length ? a : b;
  const longer = a.length < b.length ? b : a;
  let i = 0;
  let j = 0;
  let skipped = false;
  while (i < shorter.length && j < longer.length) {
    if (shorter[i] === longer[j]) {
      i += 1;
      j += 1;
    } else if (skipped) {
      return false;
    } else {
      skipped = true;
      j += 1;
    }
  }
  return true;
}

/**
 * Tone marks are always optional. Longer answers (4+ letters) also accept one
 * small typo, while short syllables stay strict enough to avoid confusion.
 */
function checkPinyin(input, pinyin) {
  const typed = normalize(input);
  if (!typed) return { ok: false, kind: "empty" };
  const candidates = pinyinCandidates(pinyin);
  if (candidates.includes(typed)) return { ok: true, kind: "exact" };
  for (const target of candidates) {
    if (
      target.length >= 4 &&
      typed.length >= 3 &&
      isOneEditAway(typed, target)
    ) {
      return { ok: true, kind: "close", target };
    }
  }
  return { ok: false, kind: "wrong" };
}

function isCorrect(input, pinyin) {
  return checkPinyin(input, pinyin).ok;
}

/* ---- helpers ---- */

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function fmtTime(ms) {
  const s = Math.round(ms / 1000);
  const m = Math.floor(s / 60);
  return (m ? m + "m " : "") + (s % 60) + "s";
}

function keyOf(item) {
  return item.id != null ? item.id : item.hanzi;
}

function masteryKeyOf(item) {
  const level = item.level != null && item.level !== "" ? item.level : state.level;
  const id = item.id != null ? item.id : item.hanzi;
  return String(level ?? "") + ":" + String(id);
}

function pinyinText(item) {
  return Array.isArray(item.pinyin) ? item.pinyin.join(" / ") : String(item.pinyin ?? "");
}

function announce(message) {
  if (els.live) els.live.textContent = message;
}

function hasFinePointer() {
  return window.matchMedia("(hover: hover) and (pointer: fine)").matches;
}

const speechSupported =
  typeof window.speechSynthesis !== "undefined" &&
  typeof window.SpeechSynthesisUtterance === "function";

function stopSpeech() {
  if (!speechSupported) return;
  try {
    window.speechSynthesis.cancel();
  } catch (err) {}
}

function speakCurrentWord() {
  if (!speechSupported) return;
  const item = state.working[state.index];
  if (!item) return;
  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    const utterance = new SpeechSynthesisUtterance(item.hanzi);
    utterance.lang = "zh-CN";
    utterance.rate = 0.82;
    const voices = synth.getVoices();
    const voice =
      voices.find((v) => /^zh[-_]?CN/i.test(v.lang)) ||
      voices.find((v) => /^zh/i.test(v.lang)) ||
      voices.find((v) => /chinese|mandarin/i.test(v.name));
    if (voice) utterance.voice = voice;
    synth.speak(utterance);
  } catch (err) {
    // Speech is a progressive enhancement; the rest of the app still works.
  }
}

function closeEndScreen() {
  if (!els.endScreen) return;
  if (els.endScreen.open) els.endScreen.close();
  else els.endScreen.removeAttribute("open");
}

/* ---- data ---- */

let loadToken = 0;

async function loadAll() {
  const token = ++loadToken;
  els.retryBtn.hidden = true;
  els.hint.hidden = false;
  els.hint.textContent = "Loading levels…";
  els.levelButtons.setAttribute("aria-busy", "true");
  els.levelButtons.innerHTML = "";
  els.modeToggle
    .querySelectorAll(".mode")
    .forEach((btn) => (btn.disabled = true));

  let networkErrors = false;

  let available = LEVELS;
  try {
    const res = await fetch(DATA_DIR + "index.json");
    if (res.ok) {
      const manifest = await res.json();
      if (Array.isArray(manifest.levels)) {
        available = manifest.levels
          .map(String)
          .filter((level) => LEVELS.includes(level));
      }
    } else if (res.status !== 404) {
      networkErrors = true;
    }
  } catch (err) {
    networkErrors = true;
  }

  for (const level of LEVELS) {
    state.deck[level] = [];
    state.chapters[level] = {};
  }

  const results = await Promise.all(
    available.map(async (level) => {
      for (const name of ["HSK" + level + ".json", "hsk" + level + ".json"]) {
        try {
          const res = await fetch(DATA_DIR + name);
          if (res.ok) {
            const data = await res.json();
            return { level, data };
          }
          if (res.status !== 404) networkErrors = true;
        } catch (err) {
          networkErrors = true;
        }
      }
      return { level, data: null };
    })
  );

  if (token !== loadToken) return;

  for (const { level, data } of results) {
    state.deck[level] = data ? normalizeItems(data, level) : [];
    state.chapters[level] = data ? data.chapter_names || {} : {};
  }

  els.levelButtons.removeAttribute("aria-busy");
  els.modeToggle
    .querySelectorAll(".mode")
    .forEach((btn) => (btn.disabled = false));
  const any = renderLevels();

  if (!any) {
    els.hint.textContent =
      "Couldn't load the levels. Check your connection and try again.";
    els.retryBtn.hidden = false;
    els.retryBtn.focus();
  } else if (networkErrors) {
    els.hint.textContent = "Some levels couldn't be loaded.";
    els.retryBtn.hidden = false;
  }
}

function normalizeItems(data, level) {
  const list = Array.isArray(data) ? data : Array.isArray(data.words) ? data.words : [];
  return list
    .filter((d) => d && d.hanzi)
    .map((d) => ({
      id: d.id != null ? d.id : null,
      level:
        level != null
          ? String(level)
          : d.hsk_level != null
          ? String(d.hsk_level)
          : "",
      hanzi: String(d.hanzi).trim(),
      pinyin: d.pinyin,
      meaning: d.meaning ? String(d.meaning) : "",
      examples: Array.isArray(d.examples) ? d.examples : [],
      chapter: d.chapter != null ? Number(d.chapter) : null,
    }));
}

/* ---- progress (localStorage) ---- */

function loadProgress() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return;
    const p = JSON.parse(raw);
    if (!p || typeof p !== "object") return;

    if (typeof p.unlocked === "number" && Number.isFinite(p.unlocked)) {
      state.unlocked = Math.max(
        1,
        Math.min(LEVELS.length, Math.floor(p.unlocked))
      );
    }

    if (Array.isArray(p.mastered)) {
      state.savedMastered = new Set(p.mastered.map(String));
    } else if (p.mastered && typeof p.mastered === "object") {
      state.savedMastered = new Set(
        Object.keys(p.mastered).filter((key) => p.mastered[key])
      );
    }

    if (p.mode === "free" || p.mode === "progression") {
      state.mode = p.mode;
    } else if (state.unlocked > 1) {
      // Older saves only recorded unlocked levels, which came from Guided mode.
      state.mode = "progression";
    }
  } catch (err) {}
}

function saveProgress() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        unlocked: state.unlocked,
        mode: state.mode,
        mastered: [...state.savedMastered].sort(),
      })
    );
  } catch (err) {}
}

/* ---- level rendering ---- */

function renderModeButtons() {
  els.modeToggle.querySelectorAll(".mode").forEach((b) => {
    const active = b.dataset.mode === state.mode;
    b.classList.toggle("active", active);
    b.setAttribute("aria-pressed", String(active));
  });
}

function renderLevels() {
  els.levelButtons.innerHTML = "";
  let any = false;
  for (const level of LEVELS) {
    const items = state.deck[level] || [];
    const count = items.length;
    const mastered = items.reduce(
      (n, item) => n + (state.savedMastered.has(masteryKeyOf(item)) ? 1 : 0),
      0
    );
    if (count) any = true;
    const locked = state.mode === "progression" && Number(level) > state.unlocked;
    const missing = !count;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "level";
    btn.dataset.level = level;
    const name = document.createElement("span");
    name.className = "level__name";
    name.textContent = "HSK " + level;
    const countEl = document.createElement("span");
    countEl.className = "level__count";
    countEl.textContent = count ? count.toLocaleString("en-US") + " words" : "—";
    btn.replaceChildren(name, countEl);
    if (mastered > 0) {
      const masteredEl = document.createElement("span");
      masteredEl.className = "level__mastered";
      masteredEl.textContent = mastered.toLocaleString("en-US") + " mastered";
      btn.append(masteredEl);
    }
    btn.setAttribute("aria-pressed", state.level === level ? "true" : "false");
    btn.disabled = missing || locked;
    if (missing) {
      btn.title = "Content unavailable";
      const note = document.createElement("span");
      note.className = "sr-only";
      note.textContent = "Content unavailable";
      btn.append(note);
    } else if (locked) {
      btn.classList.add("level--locked");
      btn.title = "Complete HSK " + (Number(level) - 1) + " to unlock";
      const lock = document.createElement("span");
      lock.className = "lock";
      lock.setAttribute("aria-hidden", "true");
      const note = document.createElement("span");
      note.className = "sr-only";
      note.textContent = "Complete HSK " + (Number(level) - 1) + " to unlock";
      btn.prepend(lock);
      btn.append(note);
    } else {
      btn.addEventListener("click", () => selectLevel(level));
    }
    els.levelButtons.appendChild(btn);
  }
  if (!any) {
    els.hint.textContent =
      "Couldn't load the levels. Check your connection and try again.";
  } else {
    els.hint.textContent =
      state.mode === "progression"
        ? "Start at HSK 1 and unlock levels"
        : "Choose a level to start";
  }
  return any;
}

/* ---- modes ---- */

function setMode(mode) {
  state.mode = mode;
  stopSpeech();
  closeEndScreen();
  renderModeButtons();
  saveProgress();
  els.setup.hidden = true;
  els.game.hidden = true;
  els.hint.hidden = false;
  document.body.classList.remove("is-playing");
  renderLevels();
}

/* ---- selection ---- */

function selectLevel(level) {
  state.level = level;
  stopSpeech();
  closeEndScreen();
  els.levelButtons.querySelectorAll(".level").forEach((b) => {
    const active = b.dataset.level === level;
    b.classList.toggle("active", active);
    b.setAttribute("aria-pressed", String(active));
  });
  els.hint.hidden = true;
  els.setup.hidden = false;
  els.game.hidden = true;
  document.body.classList.remove("is-playing");
  renderSetup();
}

function renderSetup() {
  const chapters = state.chapters[state.level] || {};
  const hasChapters = Object.keys(chapters).length > 0;
  els.chapterGroup.hidden = !(state.mode === "free" && hasChapters);
  els.countGroup.hidden = state.mode === "progression";

  els.chapterSelect.innerHTML = "";
  const allOpt = document.createElement("option");
  allOpt.value = "all";
  allOpt.textContent = "All chapters";
  els.chapterSelect.appendChild(allOpt);
  const ids = Object.keys(chapters).sort((a, b) => Number(a) - Number(b));
  for (const id of ids) {
    const opt = document.createElement("option");
    opt.value = id;
    opt.textContent = id + " — " + chapters[id];
    els.chapterSelect.appendChild(opt);
  }
  els.chapterSelect.value = "all";
  state.chapter = "all";
}

function buildPool() {
  let list = state.deck[state.level] || [];
  if (state.mode === "free" && state.chapter !== "all") {
    list = list.filter((d) => String(d.chapter) === String(state.chapter));
  }
  if (state.order === "seq") {
    list.sort((a, b) => (a.id || 0) - (b.id || 0));
  } else {
    list = shuffle(list);
  }
  if (state.mode === "free" && state.count !== "all") {
    list = list.slice(0, Math.min(Number(state.count), list.length));
  }
  return list;
}

/* ---- session ---- */

function startGame(items, reviewing) {
  state.reviewing = !!reviewing;
  const pool = items ? shuffle(items) : buildPool();
  if (!pool.length) return;

  closeEndScreen();
  state.pool = pool;
  state.working = [...pool];
  state.index = 0;
  state.attempts = new Map();
  state.mastered = new Set();
  state.firstTry = new Set();
  state.hard = [];
  state.streak = 0;
  state.bestStreak = 0;
  state.revealed = false;
  state.startedAt = Date.now();
  if (state.pendingTimer) clearTimeout(state.pendingTimer);

  els.setup.hidden = true;
  els.game.hidden = false;
  document.body.classList.add("is-playing");
  showCard();
}

function showCard() {
  stopSpeech();
  const item = state.working[state.index];
  els.hanzi.textContent = item.hanzi;
  if (els.listenBtn) {
    const label = "Listen to " + item.hanzi;
    els.listenBtn.setAttribute("aria-label", label);
    els.listenBtn.title = label;
  }
  setFeedback("", "");
  els.reveal.hidden = true;
  els.card.className = "card";
  els.input.value = "";
  els.input.disabled = false;
  if (hasFinePointer()) els.input.focus();
  els.form.className = "answer";
  els.submitBtn.textContent = "OK";
  state.revealed = false;
  updateProgress();
}

function updateProgress() {
  const total = state.pool.length;
  const done = state.mastered.size;
  const pct = total ? Math.min(100, (done / total) * 100) : 0;
  els.progressFill.style.width = pct + "%";
  els.progressBar.setAttribute("aria-valuenow", String(Math.round(pct)));
  els.progressBar.setAttribute(
    "aria-valuetext",
    done + " of " + total + " words mastered"
  );
  els.progressText.textContent = "Mastered " + done + " / " + total;
  els.streak.hidden = state.streak < 2;
  els.streak.textContent = "Streak " + state.streak;
}

function reveal(item, good) {
  els.reveal.hidden = false;
  els.revealPinyin.textContent = pinyinText(item);
  els.revealMeaning.textContent = item.meaning;
  const ex = item.examples && item.examples[0];
  if (ex) {
    els.revealExample.hidden = false;
    els.revealExampleZh.textContent = ex.zh;
    els.revealExampleEn.textContent = ex.en || "";
    els.revealExampleEn.hidden = !ex.en;
    els.revealExampleSep.hidden = !ex.en;
  } else {
    els.revealExample.hidden = true;
  }
  els.reveal.className = "reveal reveal--" + (good ? "good" : "bad");
}

function setFeedback(text, tone) {
  els.feedback.hidden = !text;
  els.feedback.textContent = text || "";
  els.feedback.className = "reveal__status" + (tone ? " reveal__status--" + tone : "");
}

/* ---- answers ---- */

function handleAnswer(e) {
  e.preventDefault();
  if (!state.working.length) return;
  const item = state.working[state.index];

  if (state.revealed) {
    advance();
    return;
  }

  const match = checkPinyin(els.input.value, item.pinyin);
  if (match.ok) onCorrect(item, match);
  else onMiss(item);
}

function onCorrect(item, match = { kind: "exact" }) {
  const key = keyOf(item);
  const close = match.kind === "close";
  if (!state.attempts.has(key)) state.firstTry.add(key);
  state.mastered.add(key);
  state.savedMastered.add(masteryKeyOf(item));
  saveProgress();
  state.streak++;
  state.bestStreak = Math.max(state.bestStreak, state.streak);
  state.revealed = true;
  els.form.className = close ? "answer accepted" : "answer correct";
  els.input.disabled = true;
  els.card.classList.add("pop");
  reveal(item, true);
  setFeedback(close ? "Close enough" : "Correct", close ? "close" : "good");
  updateProgress();
  announce(
    close
      ? "Accepted with a small typo. Correct pinyin: " + pinyinText(item)
      : "Correct: " + pinyinText(item)
  );
  state.working.splice(state.index, 1);
  state.pendingTimer = setTimeout(
    () => {
      if (!state.working.length) endGame();
      else {
        if (state.index >= state.working.length) state.index = state.working.length - 1;
        showCard();
      }
    },
    close ? 1600 : 900
  );
}

function onMiss(item, viaPeek = false) {
  const key = keyOf(item);
  state.attempts.set(key, (state.attempts.get(key) || 0) + 1);
  state.streak = 0;
  state.revealed = true;
  els.form.className = "answer wrong";
  els.card.classList.add("shake");
  reveal(item, false);
  setFeedback(viaPeek ? "Answer revealed" : "Incorrect", "bad");
  announce(
    viaPeek
      ? "Answer revealed: " + pinyinText(item) + ". This word will come back later."
      : "Incorrect. The answer was " + pinyinText(item)
  );
  els.submitBtn.textContent = "→";
  const card = state.working.splice(state.index, 1)[0];
  const pos = Math.min(state.index + 3 + Math.floor(Math.random() * 3), state.working.length);
  state.working.splice(pos, 0, card);
}

function peek() {
  if (!state.working.length || state.index >= state.working.length) return;
  if (state.revealed) return;
  onMiss(state.working[state.index], true);
}

function advance() {
  if (state.pendingTimer) {
    clearTimeout(state.pendingTimer);
    state.pendingTimer = null;
  }
  if (!state.working.length) {
    endGame();
    return;
  }
  if (state.index >= state.working.length) state.index = state.working.length - 1;
  showCard();
}

/* ---- end ---- */

function endGame() {
  stopSpeech();
  els.game.hidden = true;
  document.body.classList.remove("is-playing");

  const total = state.pool.length;
  const first = state.firstTry.size;
  const hard = state.pool.filter((d) => state.attempts.has(keyOf(d)));
  state.hard = hard;

  els.endTitle.textContent = state.reviewing
    ? "Review complete"
    : state.mode === "progression"
    ? "HSK " + state.level + " complete"
    : "Session complete";
  els.statScore.textContent = state.mastered.size + " / " + total;
  els.statAcc.textContent = total ? Math.round((first / total) * 100) + "%" : "—";
  els.statTime.textContent = fmtTime(Date.now() - state.startedAt);

  let note = "";
  if (state.mode === "progression" && !state.reviewing) {
    const next = Number(state.level) + 1;
    if (next > state.unlocked && state.deck[next] && state.deck[next].length) {
      state.unlocked = next;
      saveProgress();
      note = "HSK " + next + " unlocked!";
    } else if (next > state.unlocked) {
      note = "All available levels are complete.";
    }
  }
  els.endNote.hidden = !note;
  els.endNote.textContent = note;

  els.reviewBtn.hidden = hard.length === 0;
  els.reviewBtn.textContent = "Review missed words (" + hard.length + ")";

  if (typeof els.endScreen.showModal === "function") {
    if (!els.endScreen.open) els.endScreen.showModal();
  } else {
    els.endScreen.setAttribute("open", "");
  }

  const firstAction = els.endScreen.querySelector("button:not([hidden])");
  if (firstAction) firstAction.focus();

  if (els.endStatus) {
    els.endStatus.textContent =
      "Session complete. " +
      state.mastered.size +
      " of " +
      total +
      " words mastered.";
  }
}

function restart() {
  closeEndScreen();
  startGame(state.reviewing ? state.hard : state.pool, state.reviewing);
}

function reviewHard() {
  if (!state.hard.length) return;
  closeEndScreen();
  startGame(state.hard, true);
}

function toMenu() {
  stopSpeech();
  closeEndScreen();
  els.game.hidden = true;
  els.setup.hidden = true;
  els.hint.hidden = false;
  document.body.classList.remove("is-playing");
  renderLevels();
  const target =
    els.levelButtons.querySelector(".level.active:not(:disabled)") ||
    els.levelButtons.querySelector(".level:not(:disabled)");
  if (target) target.focus();
}

/* ---- events ---- */

els.modeToggle.addEventListener("click", (e) => {
  const btn = e.target.closest(".mode");
  if (btn) setMode(btn.dataset.mode);
});

els.chapterSelect.addEventListener("change", () => {
  state.chapter = els.chapterSelect.value;
});

els.countOptions.addEventListener("click", (e) => {
  const btn = e.target.closest(".seg__btn");
  if (!btn) return;
  state.count = btn.dataset.count;
  els.countOptions.querySelectorAll(".seg__btn").forEach((b) => {
    const active = b === btn;
    b.classList.toggle("active", active);
    b.setAttribute("aria-pressed", String(active));
  });
});

els.orderOptions.addEventListener("click", (e) => {
  const btn = e.target.closest(".seg__btn");
  if (!btn) return;
  state.order = btn.dataset.order;
  els.orderOptions.querySelectorAll(".seg__btn").forEach((b) => {
    const active = b === btn;
    b.classList.toggle("active", active);
    b.setAttribute("aria-pressed", String(active));
  });
});

els.startBtn.addEventListener("click", () => startGame());
els.retryBtn.addEventListener("click", loadAll);
els.form.addEventListener("submit", handleAnswer);
els.peekBtn.addEventListener("click", peek);
if (els.listenBtn) els.listenBtn.addEventListener("click", speakCurrentWord);
els.restartBtn.addEventListener("click", restart);
els.reviewBtn.addEventListener("click", reviewHard);
els.menuBtn.addEventListener("click", toMenu);
els.endScreen.addEventListener("cancel", (e) => {
  e.preventDefault();
  toMenu();
});
els.endScreen.addEventListener("keydown", (e) => {
  if (e.key !== "Tab") return;
  const focusables = [
    ...els.endScreen.querySelectorAll("button:not([hidden])"),
  ].filter((el) => !el.disabled);
  if (!focusables.length) return;
  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && !els.game.hidden && !els.endScreen.open) peek();
});

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker.register("./sw.js").catch(() => {
    // Local test harnesses or insecure context: the app remains usable online.
  });
}

if (document.readyState === "complete") {
  registerServiceWorker();
} else {
  window.addEventListener("load", registerServiceWorker, { once: true });
}

if (speechSupported && els.listenBtn) els.listenBtn.hidden = false;

loadProgress();
renderModeButtons();
loadAll();
