// CIKUTRA99 · Starlight-style 6x5 tumble slot
// Demo only – semua RNG & saldo di sisi client.

// Konfigurasi dasar
const ROWS = 5;
const COLS = 6;

// Definisi simbol
const SYMBOLS = {
  P1: {
    id: "P1",
    role: "pay",
    payout: { 8: 1.5, 10: 3, 12: 6, 14: 12, 15: 25 },
    weightBase: 12
  },
  P2: {
    id: "P2",
    role: "pay",
    payout: { 8: 1.2, 10: 2.4, 12: 4.8, 14: 10, 15: 20 },
    weightBase: 13
  },
  P3: {
    id: "P3",
    role: "pay",
    payout: { 8: 1.0, 10: 2.0, 12: 4.0, 14: 8, 15: 16 },
    weightBase: 14
  },
  L1: {
    id: "L1",
    role: "pay",
    payout: { 8: 0.7, 10: 1.5, 12: 3, 14: 6, 15: 10 },
    weightBase: 16
  },
  L2: {
    id: "L2",
    role: "pay",
    payout: { 8: 0.5, 10: 1.0, 12: 2, 14: 4, 15: 8 },
    weightBase: 17
  },
  MULT: {
    id: "MULT",
    role: "mult",
    weightBase: 5
  },
  SC: {
    id: "SC",
    role: "scatter",
    weightBase: 3
  }
};

const MULT_VALUES_BASE = [2, 3, 4, 5, 6, 8, 10, 12];
const MULT_VALUES_FREE = [4, 6, 8, 10, 15, 20, 25, 50];

const VOLUME = {
  bgm: 0.8,  // volume background music (0.0 - 1.0)
  sfx: 0.6   // volume efek suara
};

// State game
const STATE = {
  balance: 100000, // demo IDR
  baseBet: 1000,
  bet: 1000,
  doubleChance: false,
  autoSpin: false,
  spinning: false,
  turbo: false,

  mode: "BASE", // BASE | FREE
  freeSpinsLeft: 0,
  globalMultiplier: 1,

  grid: []
};

// DOM
let reelGridEl,
  balanceEl,
  betHeaderEl,
  betDisplayEl,
  creditDisplayEl,
  lastWinEl,
  spinButtonEl,
  autoButtonEl,
  betUpEl,
  betDownEl,
  hintEl,
  buyFreeBtn,
  buySuperBtn,
  buyFreePriceEl,
  buySuperPriceEl,
  modeLabelEl,
  freeSpinsLabelEl,
  freeSpinsLeftEl,
  globalMultLabelEl,
  globalMultValueEl,
  doubleChanceBtn,
  doubleChanceStateEl,
  spinOverlayEl;

// AUDIO
let sfxSpinEl, sfxTumbleEl, sfxWinEl, sfxScatterEl, bgMusicEl;
let bgMusicStarted = false;

document.addEventListener("DOMContentLoaded", () => {
  // Bind DOM
  reelGridEl = document.getElementById("reelGrid");
  balanceEl = document.getElementById("balanceDisplay");
  betHeaderEl = document.getElementById("betDisplayHeader");
  betDisplayEl = document.getElementById("betDisplay");
  creditDisplayEl = document.getElementById("creditDisplay");
  lastWinEl = document.getElementById("lastWinDisplay");
  spinButtonEl = document.getElementById("spinButton");
  autoButtonEl = document.getElementById("autoSpinButton");
  betUpEl = document.getElementById("betUp");
  betDownEl = document.getElementById("betDown");
  hintEl = document.getElementById("hintText");
  buyFreeBtn = document.getElementById("buyFreeButton");
  buySuperBtn = document.getElementById("buySuperButton");
  buyFreePriceEl = document.getElementById("buyFreePrice");
  buySuperPriceEl = document.getElementById("buySuperPrice");
  modeLabelEl = document.getElementById("modeLabel");
  freeSpinsLabelEl = document.getElementById("freeSpinsLabel");
  freeSpinsLeftEl = document.getElementById("freeSpinsLeft");
  globalMultLabelEl = document.getElementById("globalMultiplierLabel");
  globalMultValueEl = document.getElementById("globalMultiplierValue");
  doubleChanceBtn = document.getElementById("doubleChanceButton");
  doubleChanceStateEl = document.getElementById("doubleChanceState");
  spinOverlayEl = document.getElementById("spinOverlay");

  // Bind audio
  sfxSpinEl = document.getElementById("sfxSpin");
  sfxTumbleEl = document.getElementById("sfxTumble");
  sfxWinEl = document.getElementById("sfxWin");
  sfxScatterEl = document.getElementById("sfxScatter");
  bgMusicEl = document.getElementById("bgMusic");

  attachHandlers();
  STATE.grid = generateGrid();
  updateBetRelated();
  updateHud();
  renderGrid();
});

/* UTIL */

function formatIDR(value) {
  const neg = value < 0 ? "-" : "";
  const abs = Math.abs(value);
  return (
    neg +
    "Rp " +
    abs
      .toFixed(2)
      .replace(".", ",")
      .replace(/\B(?=(\d{3})+(?!\d))/g, ".")
  );
}

function rndChoice(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// helper mainkan sfx
function playSfx(audioEl, volume) {
  if (!audioEl) return;
  try {
    if (typeof volume === "number") {
      audioEl.volume = volume;
    }
    audioEl.currentTime = 0;
    audioEl.play();
  } catch (e) {
    // autoplay bisa ter-block, diamkan saja
  }
}

// pastikan backsound jalan (dipanggil setelah interaksi user)
function ensureBgMusicPlaying() {
  if (!bgMusicEl) return;
  try {
    if (!bgMusicStarted) {
      bgMusicEl.loop = true;
      bgMusicEl.volume = VOLUME.bgm; // lebih pelan dari sfx
      bgMusicStarted = true;
    }
    if (bgMusicEl.paused) {
      bgMusicEl.play();
    }
  } catch (e) {
    // kalau gagal (autoplay block), abaikan
  }
}

/* RNG GRID */

function buildSymbolPool() {
  const pool = [];
  const scatterBoost = STATE.doubleChance && STATE.mode === "BASE" ? 1.8 : 1.0;

  Object.values(SYMBOLS).forEach((sym) => {
    let weight = sym.weightBase;
    if (sym.id === "SC") {
      weight = Math.round(sym.weightBase * scatterBoost);
    }
    for (let i = 0; i < weight; i++) {
      pool.push(sym.id);
    }
  });

  return pool;
}

function createRandomCell() {
  const pool = buildSymbolPool();
  const id = rndChoice(pool);
  const sym = SYMBOLS[id];

  if (sym.role === "mult") {
    const source = STATE.mode === "FREE" ? MULT_VALUES_FREE : MULT_VALUES_BASE;
    const mult = rndChoice(source);
    return { id, mult };
  }

  return { id };
}

function generateGrid() {
  const grid = [];
  for (let r = 0; r < ROWS; r++) {
    const row = [];
    for (let c = 0; c < COLS; c++) {
      row.push(createRandomCell());
    }
    grid.push(row);
  }
  return grid;
}

/* RENDER */

function renderGrid(highlightMask) {
  reelGridEl.innerHTML = "";

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const cell = STATE.grid[r][c];
      const sym = SYMBOLS[cell.id];
      const cellEl = document.createElement("div");
      cellEl.className = "symbol-cell";
      cellEl.dataset.row = String(r);
      cellEl.dataset.col = String(c);

      const inner = document.createElement("div");
      inner.className = "symbol-inner";

      const img = document.createElement("img");
      img.className = "symbol-img";

      let asset = "assets/gem_blue.png";
      switch (cell.id) {
        case "P1":
          asset = "assets/gem_purple.png";
          break;
        case "P2":
          asset = "assets/gem_red.png";
          break;
        case "P3":
          asset = "assets/gem_green.png";
          break;
        case "L1":
          asset = "assets/gem_blue.png";
          break;
        case "L2":
          asset = "assets/gem_yellow.png";
          break;
        case "MULT":
          asset = "assets/gem_wing.png";
          break;
        case "SC":
          asset = "assets/gem_scatter.png";
          break;
      }

      img.src = asset;
      img.alt = sym.id;

      inner.appendChild(img);

      if (cell.id === "MULT" && cell.mult) {
        const badge = document.createElement("span");
        badge.className = "multiplier-badge";
        badge.textContent = `x${cell.mult}`;
        inner.appendChild(badge);
      }

      if (cell.id === "SC") {
        const badge = document.createElement("span");
        badge.className = "scatter-badge";
        badge.textContent = "SC";
        inner.appendChild(badge);
      }

      cellEl.appendChild(inner);

      if (highlightMask && highlightMask[r][c]) {
        cellEl.classList.add("is-winning");
      }

      reelGridEl.appendChild(cellEl);
    }
  }
}

/* HUD */

function updateHud() {
  balanceEl.textContent = formatIDR(STATE.balance);
  creditDisplayEl.textContent = formatIDR(STATE.balance);
}

function updateBetRelated() {
  betHeaderEl.textContent = formatIDR(STATE.bet);
  betDisplayEl.textContent = formatIDR(STATE.bet);

  const priceFree = STATE.bet * 100;
  const priceSuper = STATE.bet * 500;
  buyFreePriceEl.textContent = formatIDR(priceFree);
  buySuperPriceEl.textContent = formatIDR(priceSuper);
}

/* INTERACTION */

function attachHandlers() {
  spinButtonEl.addEventListener("click", () => {
    ensureBgMusicPlaying();
    if (!STATE.spinning) {
      spinFlow();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.code === "Space") {
      e.preventDefault();
      ensureBgMusicPlaying();
      STATE.turbo = true;
      hintEl.textContent = "Mode Turbo aktif (demo). Lepas SPASI untuk normal.";
      if (!STATE.spinning) {
        spinFlow();
      }
    }
  });

  document.addEventListener("keyup", (e) => {
    if (e.code === "Space") {
      STATE.turbo = false;
      hintEl.textContent = "Tahan SPASI untuk mode Turbo (demo).";
    }
  });

  autoButtonEl.addEventListener("click", () => {
    ensureBgMusicPlaying();
    STATE.autoSpin = !STATE.autoSpin;
    autoButtonEl.classList.toggle("active", STATE.autoSpin);
  });

  betUpEl.addEventListener("click", () => {
    if (STATE.spinning || STATE.mode === "FREE") return;
    ensureBgMusicPlaying();
    STATE.baseBet = Math.min(10000, STATE.baseBet + 200);
    recalcBet();
  });

  betDownEl.addEventListener("click", () => {
    if (STATE.spinning || STATE.mode === "FREE") return;
    ensureBgMusicPlaying();
    STATE.baseBet = Math.max(200, STATE.baseBet - 200);
    recalcBet();
  });

  buyFreeBtn.addEventListener("click", () => {
    if (STATE.spinning || STATE.mode === "FREE") return;
    ensureBgMusicPlaying();
    const cost = STATE.bet * 100;
    if (STATE.balance < cost) {
      flashHint("Saldo tidak cukup untuk beli putaran gratis.", true);
      return;
    }
    STATE.balance -= cost;
    STATE.mode = "FREE";
    STATE.freeSpinsLeft = 10;
    STATE.globalMultiplier = 1;
    updateModeLabels();
    updateHud();
    spinFlow();
  });

  buySuperBtn.addEventListener("click", () => {
    if (STATE.spinning || STATE.mode === "FREE") return;
    ensureBgMusicPlaying();
    const cost = STATE.bet * 500;
    if (STATE.balance < cost) {
      flashHint("Saldo tidak cukup untuk beli putaran gratis super.", true);
      return;
    }
    STATE.balance -= cost;
    STATE.mode = "FREE";
    STATE.freeSpinsLeft = 15;
    STATE.globalMultiplier = 5;
    updateModeLabels();
    updateHud();
    spinFlow();
  });

  doubleChanceBtn.addEventListener("click", () => {
    if (STATE.spinning || STATE.mode === "FREE") return;
    ensureBgMusicPlaying();
    STATE.doubleChance = !STATE.doubleChance;
    doubleChanceBtn.classList.toggle("active", STATE.doubleChance);
    doubleChanceStateEl.textContent = STATE.doubleChance ? "AKTIF" : "NONAKTIF";
    recalcBet();
  });

  // fallback: klik di mana saja juga mencoba start bgm
  document.body.addEventListener("click", () => {
    ensureBgMusicPlaying();
  });
}

function recalcBet() {
  const factor = STATE.doubleChance ? 1.25 : 1;
  STATE.bet = Math.round(STATE.baseBet * factor);
  updateBetRelated();
  updateHud();
}

function updateModeLabels() {
  if (STATE.mode === "BASE") {
    modeLabelEl.textContent = "MODE DASAR";
    freeSpinsLabelEl.classList.add("hidden");
    globalMultLabelEl.classList.add("hidden");
  } else {
    modeLabelEl.textContent = "PUTARAN GRATIS";
    freeSpinsLabelEl.classList.remove("hidden");
    globalMultLabelEl.classList.remove("hidden");
    freeSpinsLeftEl.textContent = String(STATE.freeSpinsLeft);
    globalMultValueEl.textContent = String(STATE.globalMultiplier);
  }
}

function flashHint(text, isError) {
  hintEl.textContent = text;
  if (isError) {
    hintEl.style.color = "#ffdfdf";
  } else {
    hintEl.style.color = "";
  }
  setTimeout(() => {
    hintEl.style.color = "";
    if (!STATE.turbo) {
      hintEl.textContent = "Tahan SPASI untuk mode Turbo (demo).";
    }
  }, 1500);
}

/* SPIN FLOW */

async function spinFlow() {
  if (STATE.spinning) return;

  const spinCost = STATE.mode === "BASE" ? STATE.bet : 0;

  if (STATE.balance < spinCost) {
    flashHint("Saldo tidak cukup. Turunkan taruhan.", true);
    return;
  }

  STATE.spinning = true;
  autoButtonEl.disabled = true;

  // Sound saat spin mulai
  playSfx(sfxSpinEl, VOLUME.sfx);

  if (spinCost > 0) {
    STATE.balance -= spinCost;
  }
  updateHud();

  // Animasi spin
  reelGridEl.classList.add("is-spinning");
  spinOverlayEl.classList.add("hidden");

  const spinDelay = STATE.turbo ? 220 : 650;
  await sleep(spinDelay);

  // RNG hasil baru
  STATE.grid = generateGrid();
  renderGrid();

  reelGridEl.classList.remove("is-spinning");

  // Evaluasi & tumble
  let totalWinThisSpin = 0;
  let multiplierSumThisSpin = 0;

  while (true) {
    const result = evaluateGrid();
    if (!result.hasWin) break;

    multiplierSumThisSpin += result.appliedMultiplier;
    totalWinThisSpin += result.totalWin;

    // Animasi winning cells
    applyWinAnimation(result.mask);

    await sleep(STATE.turbo ? 220 : 450);

    // Tumble + sound pecah
    await applyTumble(result.mask);

    await sleep(STATE.turbo ? 150 : 260);
  }

  if (totalWinThisSpin > 0) {
    let finalWin = totalWinThisSpin;

    if (STATE.mode === "FREE") {
      finalWin *= STATE.globalMultiplier;
      if (multiplierSumThisSpin > 0) {
        STATE.globalMultiplier += Math.max(1, Math.floor(multiplierSumThisSpin / 5));
      }
    }

    STATE.balance += finalWin;
    lastWinEl.textContent = formatIDR(finalWin);
    updateHud();
    updateModeLabels();

    // Sound menang
    playSfx(sfxWinEl, VOLUME.sfx);

    spinOverlayEl.classList.remove("hidden");
    await sleep(STATE.turbo ? 260 : 600);
    spinOverlayEl.classList.add("hidden");
  } else {
    lastWinEl.textContent = formatIDR(0);
  }

  // Scatter trigger free spin di base
  if (STATE.mode === "BASE") {
    const scatterCount = countScatter();
    if (scatterCount >= 4) {
      playSfx(sfxScatterEl, VOLUME.sfx);

      STATE.mode = "FREE";
      STATE.freeSpinsLeft = 10;
      STATE.globalMultiplier = 1;
      updateModeLabels();
      flashHint("Putaran Gratis dimulai!", false);
    }
  } else if (STATE.mode === "FREE") {
    STATE.freeSpinsLeft -= 1;
    if (STATE.freeSpinsLeft <= 0) {
      STATE.mode = "BASE";
      STATE.freeSpinsLeft = 0;
      STATE.globalMultiplier = 1;
      updateModeLabels();
      flashHint("Putaran Gratis selesai.", false);
    } else {
      updateModeLabels();
    }
  }

  STATE.spinning = false;
  autoButtonEl.disabled = false;

  if (STATE.autoSpin) {
    if (STATE.balance >= STATE.bet || STATE.mode === "FREE") {
      await sleep(STATE.turbo ? 100 : 400);
      spinFlow();
    } else {
      STATE.autoSpin = false;
      autoButtonEl.classList.remove("active");
    }
  }
}

/* Evaluasi grid & tumble */

function evaluateGrid() {
  const counts = {};
  const positionsBySymbol = {};
  const mask = Array.from({ length: ROWS }, () =>
    Array.from({ length: COLS }, () => false)
  );

  let baseWin = 0;
  let sumMultiplier = 0;

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const cell = STATE.grid[r][c];
      const sym = SYMBOLS[cell.id];

      if (sym.role === "pay") {
        counts[cell.id] = (counts[cell.id] || 0) + 1;
        if (!positionsBySymbol[cell.id]) positionsBySymbol[cell.id] = [];
        positionsBySymbol[cell.id].push({ r, c });
      }

      if (sym.role === "mult" && cell.mult) {
        sumMultiplier += cell.mult;
      }
    }
  }

  for (const [id, count] of Object.entries(counts)) {
    const sym = SYMBOLS[id];
    let bestCount = 0;
    let payoutMult = 0;
    for (const [neededStr, mult] of Object.entries(sym.payout)) {
      const needed = parseInt(neededStr, 10);
      if (count >= needed && needed > bestCount) {
        bestCount = needed;
        payoutMult = mult;
      }
    }
    if (payoutMult > 0) {
      const win = STATE.bet * payoutMult;
      baseWin += win;
      (positionsBySymbol[id] || []).forEach((pos) => {
        mask[pos.r][pos.c] = true;
      });
    }
  }

  if (baseWin <= 0 && sumMultiplier === 0) {
    return { hasWin: false, totalWin: 0, mask, appliedMultiplier: 0 };
  }

  if (baseWin > 0 && sumMultiplier > 0) {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const cell = STATE.grid[r][c];
        if (cell.id === "MULT") {
          mask[r][c] = true;
        }
      }
    }
    baseWin *= sumMultiplier;
  }

  return {
    hasWin: baseWin > 0,
    totalWin: baseWin,
    mask,
    appliedMultiplier: sumMultiplier
  };
}

function applyWinAnimation(mask) {
  const cells = reelGridEl.querySelectorAll(".symbol-cell");
  cells.forEach((cellEl) => {
    const r = parseInt(cellEl.dataset.row, 10);
    const c = parseInt(cellEl.dataset.col, 10);
    if (mask[r][c]) {
      cellEl.classList.add("is-winning");
    } else {
      cellEl.classList.remove("is-winning");
    }
  });
}

async function applyTumble(mask) {
  const cells = reelGridEl.querySelectorAll(".symbol-cell");

  // Sound untuk simbol pecah / tumble
  playSfx(sfxTumbleEl, VOLUME.sfx);

  // Fade out yang menang
  cells.forEach((cellEl) => {
    const r = parseInt(cellEl.dataset.row, 10);
    const c = parseInt(cellEl.dataset.col, 10);
    if (mask[r][c]) {
      cellEl.classList.add("is-fading");
    }
  });

  await sleep(STATE.turbo ? 120 : 220);

  // Bangun grid baru
  const newGrid = Array.from({ length: ROWS }, () =>
    Array.from({ length: COLS }, () => null)
  );

  for (let c = 0; c < COLS; c++) {
    let writeRow = ROWS - 1;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (!mask[r][c]) {
        newGrid[writeRow][c] = STATE.grid[r][c];
        writeRow--;
      }
    }
    while (writeRow >= 0) {
      newGrid[writeRow][c] = createRandomCell();
      writeRow--;
    }
  }

  STATE.grid = newGrid;

  renderGrid();
  const newCells = reelGridEl.querySelectorAll(".symbol-cell");
  newCells.forEach((cellEl) => {
    cellEl.classList.add("pop-in");
    setTimeout(() => cellEl.classList.remove("pop-in"), 350);
  });
}

function countScatter() {
  let count = 0;
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      if (STATE.grid[r][c].id === "SC") count++;
    }
  }
  return count;
}
