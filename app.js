(() => {
  const STORAGE_KEY = "regicide_tracker_v1";

  const RANKS = [
    { key: "J", label: "Jack", maxHp: 20, baseAtk: 10 },
    { key: "Q", label: "Queen", maxHp: 30, baseAtk: 15 },
    { key: "K", label: "King", maxHp: 40, baseAtk: 20 }
  ];

  const SUITS = [
    { key: "S", symbol: "♠", name: "Spades", isRed: false },
    { key: "H", symbol: "♥", name: "Hearts", isRed: true },
    { key: "C", symbol: "♣", name: "Clubs", isRed: false },
    { key: "D", symbol: "♦", name: "Diamonds", isRed: true }
  ];

  function createInitialState() {
    const enemies = {};
    for (const rank of RANKS) {
      for (const suit of SUITS) {
        const id = `${rank.key}-${suit.key}`;
        enemies[id] = {
          id,
          rank: rank.key,
          rankLabel: rank.label,
          suit: suit.key,
          suitSymbol: suit.symbol,
          suitName: suit.name,
          isRed: suit.isRed,
          maxHp: rank.maxHp,
          hp: rank.maxHp,
          baseAtk: rank.baseAtk,
          shields: 0,
          immunityCancelled: false,
          status: "alive" // "alive" | "overkill" | "exact"
        };
      }
    }
    return {
      activeId: "J-S",
      enemies
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createInitialState();
      const parsed = JSON.parse(raw);
      if (!parsed || !parsed.enemies || !parsed.activeId || !parsed.enemies[parsed.activeId]) {
        return createInitialState();
      }
      return parsed;
    } catch {
      return createInitialState();
    }
  }

  let state = loadState();

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }

  // DOM Elements
  const rosterEl = document.getElementById("royalty-roster");
  const castleProgressEl = document.getElementById("castle-progress");
  const enemySuitBadgeEl = document.getElementById("enemy-suit-badge");
  const enemyTitleEl = document.getElementById("enemy-title");
  const enemyMetaEl = document.getElementById("enemy-meta");
  const btnJesterToggle = document.getElementById("btn-jester-toggle");

  const defeatBannerEl = document.getElementById("defeat-banner");
  const defeatBannerTitleEl = document.getElementById("defeat-banner-title");
  const defeatBannerDescEl = document.getElementById("defeat-banner-desc");
  const btnConfirmDefeat = document.getElementById("btn-confirm-defeat");

  const hpValueEl = document.getElementById("hp-value");
  const hpMaxEl = document.getElementById("hp-max");
  const hpStatusTagEl = document.getElementById("hp-status-tag");
  const hpBarFillEl = document.getElementById("hp-bar-fill");

  const atkValueEl = document.getElementById("atk-value");
  const atkBaseEl = document.getElementById("atk-base");
  const atkNeededEl = document.getElementById("atk-needed");
  const shieldSummaryEl = document.getElementById("shield-summary");

  const attackCalcForm = document.getElementById("attack-calc-form");
  const attackInput = document.getElementById("attack-input");
  const clubsDoubleCheck = document.getElementById("clubs-double-check");
  const clubsCheckLabel = document.getElementById("clubs-check-label");

  const helpModal = document.getElementById("help-modal");
  const btnOpenHelp = document.getElementById("btn-open-help");
  const btnCloseHelp = document.getElementById("btn-close-help");

  const winModal = document.getElementById("win-modal");
  const winStatsEl = document.getElementById("win-stats");
  const btnWinNewGame = document.getElementById("btn-win-new-game");
  const btnWinClose = document.getElementById("btn-win-close");

  function getUnlockedTierIndex() {
    for (let i = 0; i < RANKS.length; i++) {
      const rank = RANKS[i];
      const hasAlive = SUITS.some((suit) => state.enemies[`${rank.key}-${suit.key}`].status === "alive");
      if (hasAlive) return i;
    }
    return RANKS.length - 1;
  }

  function areAllEnemiesDefeated() {
    return Object.values(state.enemies).every((e) => e.status !== "alive");
  }

  function getActiveEnemy() {
    return state.enemies[state.activeId];
  }

  function findNextAliveEnemyId(currentId) {
    const unlockedIdx = getUnlockedTierIndex();
    const tierIds = SUITS.map((suit) => `${RANKS[unlockedIdx].key}-${suit.key}`);
    const idx = tierIds.indexOf(currentId);
    if (idx === -1) {
      return tierIds.find((id) => state.enemies[id].status === "alive") || null;
    }
    for (let offset = 1; offset <= tierIds.length; offset++) {
      const candidateId = tierIds[(idx + offset) % tierIds.length];
      if (state.enemies[candidateId].status === "alive") {
        return candidateId;
      }
    }
    return null;
  }

  function renderRoster() {
    rosterEl.innerHTML = "";
    let defeatedCount = 0;
    const unlockedTierIdx = getUnlockedTierIndex();

    for (let tierIdx = 0; tierIdx < RANKS.length; tierIdx++) {
      const rank = RANKS[tierIdx];
      const isLocked = tierIdx > unlockedTierIdx;
      const tierEl = document.createElement("div");
      tierEl.className = "roster-tier";
      if (isLocked) tierEl.classList.add("locked");

      const titleEl = document.createElement("div");
      titleEl.className = "roster-tier-title";
      titleEl.innerHTML = `<span>${rank.label}s</span><span>${rank.maxHp} HP / ${rank.baseAtk} ATK</span>`;
      tierEl.appendChild(titleEl);

      const cardsEl = document.createElement("div");
      cardsEl.className = "roster-cards";

      for (const suit of SUITS) {
        const id = `${rank.key}-${suit.key}`;
        const enemy = state.enemies[id];
        if (enemy.status !== "alive") defeatedCount++;

        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "royalty-chip";
        chip.disabled = isLocked;
        if (id === state.activeId) chip.classList.add("active");
        if (enemy.status === "overkill") chip.classList.add("defeated-overkill");
        if (enemy.status === "exact") chip.classList.add("defeated-exact");

        const suitSpan = `<span class="${enemy.isRed ? "suit-red" : ""}">${enemy.rank}${enemy.suitSymbol}</span>`;
        let badgeText = `${enemy.hp}hp`;
        if (enemy.status === "exact") badgeText = "★ 0";
        else if (enemy.status === "overkill") badgeText = "✓";

        chip.innerHTML = `${suitSpan}<span class="chip-badge">${badgeText}</span>`;
        chip.title = `${enemy.rankLabel} of ${enemy.suitName} (${enemy.hp}/${enemy.maxHp} HP, ${Math.max(0, enemy.baseAtk - enemy.shields)} ATK)`;
        chip.addEventListener("click", () => {
          if (isLocked) return;
          state.activeId = id;
          saveState();
          render();
        });

        cardsEl.appendChild(chip);
      }

      tierEl.appendChild(cardsEl);
      rosterEl.appendChild(tierEl);
    }

    castleProgressEl.textContent = `Castle: ${defeatedCount} / 12 Defeated`;
  }

  function renderActiveEnemy() {
    const enemy = getActiveEnemy();
    const effectiveAtk = Math.max(0, enemy.baseAtk - enemy.shields);

    enemySuitBadgeEl.textContent = enemy.suitSymbol;
    enemySuitBadgeEl.classList.toggle("suit-red", enemy.isRed);

    enemyTitleEl.textContent = `${enemy.rankLabel} of ${enemy.suitName}`;
    const immunityText = enemy.immunityCancelled
      ? "Immunity Cancelled (Joker)"
      : `Immune to ${enemy.suitName} (${enemy.suitSymbol})`;
    enemyMetaEl.textContent = `Base: ${enemy.maxHp} HP · ${enemy.baseAtk} ATK · ${immunityText}`;

    btnJesterToggle.setAttribute("aria-pressed", String(enemy.immunityCancelled));
    btnJesterToggle.textContent = enemy.immunityCancelled
      ? "🃏 Joker: Active"
      : "🃏 Joker: Activate";

    // Health
    hpValueEl.textContent = enemy.hp;
    hpMaxEl.textContent = `/ ${enemy.maxHp}`;
    const hpPct = Math.max(0, Math.min(100, (enemy.hp / enemy.maxHp) * 100));
    hpBarFillEl.style.width = `${hpPct}%`;
    hpBarFillEl.classList.remove("low", "dead");
    if (enemy.hp <= 0) {
      hpBarFillEl.classList.add("dead");
    } else if (hpPct <= 35) {
      hpBarFillEl.classList.add("low");
    }

    if (enemy.status === "exact" || enemy.hp === 0) {
      hpStatusTagEl.textContent = "Exact Kill (0)";
    } else if (enemy.status === "overkill" || enemy.hp < 0) {
      hpStatusTagEl.textContent = "Overkill (<0)";
    } else {
      hpStatusTagEl.textContent = "Alive";
    }

    // Defeat banner
    if (enemy.hp <= 0) {
      defeatBannerEl.classList.remove("hidden");
      if (enemy.hp === 0) {
        defeatBannerEl.classList.add("exact");
        defeatBannerTitleEl.textContent = "Exact Kill! (Health = 0)";
        defeatBannerDescEl.textContent =
          "Place this enemy face down on TOP of the Tavern Deck, discard played cards, flip next enemy, and skip Step 4.";
      } else {
        defeatBannerEl.classList.remove("exact");
        defeatBannerTitleEl.textContent = "Overkill! (Health < 0)";
        defeatBannerDescEl.textContent =
          "Move this enemy & played cards to the Discard Pile, flip next enemy, and skip Step 4.";
      }
      btnConfirmDefeat.textContent =
        enemy.status === "alive" ? "Mark Defeated & Next →" : "Next Alive Enemy →";
    } else {
      defeatBannerEl.classList.add("hidden");
    }

    // Attack & Shields
    atkValueEl.textContent = effectiveAtk;
    atkBaseEl.textContent = `/ ${enemy.baseAtk} base`;
    atkNeededEl.textContent = effectiveAtk;
    shieldSummaryEl.textContent = `Base ${enemy.baseAtk} − ${enemy.shields} ♠ Shield`;

    // Clubs double damage checkbox (blocked if enemy is Clubs and immunity is active)
    const clubsBlocked = enemy.suit === "C" && !enemy.immunityCancelled;
    clubsDoubleCheck.disabled = clubsBlocked;
    if (clubsBlocked) clubsDoubleCheck.checked = false;
    clubsCheckLabel.classList.toggle("disabled", clubsBlocked);
    clubsCheckLabel.title = clubsBlocked
      ? "Enemy is immune to Clubs (♣) unless a Joker cancels immunity"
      : "Double damage with Clubs (♣)";
  }

  function renderSuitPowers() {
    const enemy = getActiveEnemy();
    for (const suit of SUITS) {
      const itemEl = document.querySelector(`.suit-item[data-suit="${suit.key}"]`);
      const pillEl = document.getElementById(`immune-${suit.key}`);
      const isImmune = enemy.suit === suit.key && !enemy.immunityCancelled;
      itemEl.classList.toggle("immune", isImmune);
      pillEl.classList.toggle("hidden", !isImmune);
    }
  }

  function render() {
    renderRoster();
    renderActiveEnemy();
    renderSuitPowers();
  }

  // Event Listeners
  document.querySelectorAll("[data-hp-delta]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const delta = Number(btn.getAttribute("data-hp-delta"));
      const enemy = getActiveEnemy();
      enemy.hp = Math.min(enemy.maxHp, enemy.hp + delta);
      if (enemy.hp > 0) enemy.status = "alive";
      saveState();
      render();
    });
  });

  document.getElementById("btn-reset-hp").addEventListener("click", () => {
    const enemy = getActiveEnemy();
    enemy.hp = enemy.maxHp;
    enemy.status = "alive";
    saveState();
    render();
  });

  attackCalcForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const val = Number(attackInput.value);
    if (!Number.isFinite(val) || val <= 0) return;
    const enemy = getActiveEnemy();
    const multiplier = clubsDoubleCheck.checked && !clubsDoubleCheck.disabled ? 2 : 1;
    enemy.hp -= val * multiplier;
    if (enemy.hp > 0) enemy.status = "alive";
    attackInput.value = "";
    clubsDoubleCheck.checked = false;
    saveState();
    render();
  });

  document.querySelectorAll("[data-shield-delta]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const delta = Number(btn.getAttribute("data-shield-delta"));
      const enemy = getActiveEnemy();
      enemy.shields = Math.max(0, enemy.shields + delta);
      saveState();
      render();
    });
  });

  document.getElementById("btn-reset-shields").addEventListener("click", () => {
    const enemy = getActiveEnemy();
    enemy.shields = 0;
    saveState();
    render();
  });

  btnJesterToggle.addEventListener("click", () => {
    const enemy = getActiveEnemy();
    enemy.immunityCancelled = !enemy.immunityCancelled;
    saveState();
    render();
  });

  function showWinScreen() {
    const all = Object.values(state.enemies);
    const exactCount = all.filter((e) => e.status === "exact").length;
    const overkillCount = all.filter((e) => e.status === "overkill").length;
    winStatsEl.innerHTML = `
      <span class="win-stat-pill">★ Exact Kills: ${exactCount}</span>
      <span class="win-stat-pill">✓ Overkills: ${overkillCount}</span>
    `;
    winModal.classList.remove("hidden");
  }

  function closeWinScreen() {
    winModal.classList.add("hidden");
  }

  function markDefeatedAndAdvance(type) {
    const enemy = getActiveEnemy();
    enemy.status = type;
    if (type === "exact") enemy.hp = 0;
    else if (type === "overkill" && enemy.hp >= 0) enemy.hp = -1;

    const allDefeated = areAllEnemiesDefeated();
    if (!allDefeated) {
      const nextId = findNextAliveEnemyId(enemy.id);
      if (nextId) {
        state.activeId = nextId;
      }
    }
    saveState();
    render();
    if (allDefeated) {
      showWinScreen();
    }
  }

  btnConfirmDefeat.addEventListener("click", () => {
    const enemy = getActiveEnemy();
    const type = enemy.hp === 0 ? "exact" : "overkill";
    markDefeatedAndAdvance(type);
  });

  document.getElementById("btn-mark-overkill").addEventListener("click", () => {
    markDefeatedAndAdvance("overkill");
  });

  document.getElementById("btn-mark-exact").addEventListener("click", () => {
    markDefeatedAndAdvance("exact");
  });

  document.getElementById("btn-reset-game").addEventListener("click", () => {
    state = createInitialState();
    saveState();
    closeWinScreen();
    render();
  });

  btnWinNewGame.addEventListener("click", () => {
    state = createInitialState();
    saveState();
    closeWinScreen();
    render();
  });

  btnWinClose.addEventListener("click", closeWinScreen);
  winModal.addEventListener("click", (e) => {
    if (e.target === winModal) closeWinScreen();
  });

  // Help Modal
  function openHelp() {
    helpModal.classList.remove("hidden");
  }

  function closeHelp() {
    helpModal.classList.add("hidden");
  }

  btnOpenHelp.addEventListener("click", openHelp);
  btnCloseHelp.addEventListener("click", closeHelp);
  helpModal.addEventListener("click", (e) => {
    if (e.target === helpModal) closeHelp();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!helpModal.classList.contains("hidden")) closeHelp();
      if (!winModal.classList.contains("hidden")) closeWinScreen();
    }
  });

  // Ensure activeId isn't pointing to a locked tier from older saved state
  const unlockedIdx = getUnlockedTierIndex();
  const activeTierIdx = RANKS.findIndex((r) => r.key === getActiveEnemy().rank);
  if (activeTierIdx > unlockedIdx) {
    const fallbackId = findNextAliveEnemyId(state.activeId);
    if (fallbackId) state.activeId = fallbackId;
  }

  render();
  if (areAllEnemiesDefeated()) {
    showWinScreen();
  }
})();
