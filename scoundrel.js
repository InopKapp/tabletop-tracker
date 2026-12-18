(() => {
  const STORAGE_KEY = "scoundrel_tracker_v3";
  const MAX_HP = 20;
  const TOTAL_CARDS = 44;

  function createInitialState() {
    return {
      hp: MAX_HP,
      remainingCards: TOTAL_CARDS,
      roomNumber: 1,
      fledLastRoom: false,
      trackWeapon: false,
      committedWeapon: null, // null | 2..10
      committedDurabilityCap: null, // null ("Any") | 2..14
      weapon: null,
      durabilityCap: null,
      dmgDraft: 5,
      potionDraft: 5,
      weaponDraft: 5,
      roomQueue: [] // Array<{ type: "dmg" | "heal" | "weapon", value: number, mode?: "barehand" | "weapon", weaponUsed?: number }>
    };
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createInitialState();
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed.hp !== "number" || !Array.isArray(parsed.roomQueue)) {
        return createInitialState();
      }
      return { ...createInitialState(), ...parsed };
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
  const remainingCardsEl = document.getElementById("remaining-cards-val");
  const roomNumberEl = document.getElementById("room-number-val");
  const fleeStatusTextEl = document.getElementById("flee-status-text");
  const btnFleeRoom = document.getElementById("btn-flee-room");

  const hpValueEl = document.getElementById("hp-value");
  const hpBarFillEl = document.getElementById("hp-bar-fill");
  const projectedHpBadgeEl = document.getElementById("projected-hp-badge");
  const roomNetBadgeEl = document.getElementById("room-net-badge");

  const dmgDraftValEl = document.getElementById("dmg-draft-val");
  const potionDraftValEl = document.getElementById("potion-draft-val");
  const weaponDraftValEl = document.getElementById("weapon-draft-val");

  const btnAddDamage = document.getElementById("btn-add-damage");
  const btnAddPotion = document.getElementById("btn-add-potion");
  const btnEquipWeapon = document.getElementById("btn-equip-weapon");
  const btnClearQueue = document.getElementById("btn-clear-queue");
  const queueCountLabelEl = document.getElementById("queue-count-label");
  const roomQueueListEl = document.getElementById("room-queue-list");
  const btnNextRoom = document.getElementById("btn-next-room");

  const btnTrackWeapon = document.getElementById("btn-track-weapon");
  const weaponInputRowEl = document.getElementById("weapon-input-row");
  const weaponSectionEl = document.getElementById("weapon-section");
  const weaponValEl = document.getElementById("weapon-val");
  const durabilityValEl = document.getElementById("durability-val");

  const helpModal = document.getElementById("help-modal");
  const btnOpenHelp = document.getElementById("btn-open-help");
  const btnCloseHelp = document.getElementById("btn-close-help");

  const winModal = document.getElementById("win-modal");
  const winSummaryEl = document.getElementById("win-summary");
  const winHpInlineEl = document.getElementById("win-hp-inline");
  const btnWinNewGame = document.getElementById("btn-win-new-game");
  const btnWinClose = document.getElementById("btn-win-close");

  const loseModal = document.getElementById("lose-modal");
  const loseSummaryEl = document.getElementById("lose-summary");
  const loseCardsInlineEl = document.getElementById("lose-cards-inline");
  const btnLoseNewGame = document.getElementById("btn-lose-new-game");
  const btnLoseClose = document.getElementById("btn-lose-close");

  function recomputeWeaponState() {
    let w = state.committedWeapon;
    let cap = state.committedDurabilityCap;

    for (const item of state.roomQueue) {
      if (item.type === "weapon") {
        w = item.value;
        cap = null;
      } else if (item.type === "dmg") {
        if (state.trackWeapon && item.mode === "weapon") {
          if (w !== null && (cap === null || item.value <= cap)) {
            item.weaponUsed = w;
            cap = item.value;
          } else {
            item.mode = "barehand";
            delete item.weaponUsed;
          }
        } else {
          delete item.weaponUsed;
        }
      }
    }

    state.weapon = w;
    state.durabilityCap = cap;
  }

  function getWeaponStateBeforeIndex(targetIdx) {
    let w = state.committedWeapon;
    let cap = state.committedDurabilityCap;

    for (let i = 0; i < targetIdx; i++) {
      const item = state.roomQueue[i];
      if (item.type === "weapon") {
        w = item.value;
        cap = null;
      } else if (item.type === "dmg" && item.mode === "weapon") {
        if (w !== null && (cap === null || item.value <= cap)) {
          cap = item.value;
        }
      }
    }
    return { w, cap };
  }

  function getMonsterDamage(item) {
    if (state.trackWeapon && item.mode === "weapon" && typeof item.weaponUsed === "number") {
      return Math.max(0, item.value - item.weaponUsed);
    }
    return item.value;
  }

  function computeProjectedHp() {
    let simHp = state.hp;
    let usedPotion = false;
    for (const item of state.roomQueue) {
      if (item.type === "dmg") {
        simHp -= getMonsterDamage(item);
      } else if (item.type === "heal") {
        if (!usedPotion) {
          simHp = Math.min(MAX_HP, simHp + item.value);
          usedPotion = true;
        }
      }
    }
    return simHp;
  }

  function render() {
    recomputeWeaponState();

    const projectedHp = computeProjectedHp();
    const netDelta = projectedHp - state.hp;
    const isGameEnded = state.hp <= 0 || state.remainingCards <= 0;
    const isLastRoom = state.remainingCards <= 4;
    const maxQueueCards = isLastRoom ? 2 : 3;
    const queueFull = state.roomQueue.length >= maxQueueCards;

    remainingCardsEl.textContent = `${state.remainingCards} / ${TOTAL_CARDS}`;
    roomNumberEl.textContent = `Room ${state.roomNumber}`;

    if (state.fledLastRoom) {
      fleeStatusTextEl.textContent = "Fled last room - cannot flee now";
      btnFleeRoom.disabled = true;
      btnFleeRoom.textContent = "Cannot Flee Twice in a Row";
    } else {
      fleeStatusTextEl.textContent = "Flee available";
      btnFleeRoom.disabled = isGameEnded;
      btnFleeRoom.textContent = "Flee Room (Return 4 Cards)";
    }

    hpValueEl.textContent = state.hp;
    const hpPct = Math.max(0, Math.min(100, (state.hp / MAX_HP) * 100));
    hpBarFillEl.style.width = `${hpPct}%`;

    projectedHpBadgeEl.textContent = `Projected: ${projectedHp} HP`;
    roomNetBadgeEl.classList.remove("dmg", "heal");
    if (netDelta < 0) {
      roomNetBadgeEl.classList.add("dmg");
      roomNetBadgeEl.textContent = `Room Net: ${netDelta} HP`;
    } else if (netDelta > 0) {
      roomNetBadgeEl.classList.add("heal");
      roomNetBadgeEl.textContent = `Room Net: +${netDelta} HP`;
    } else {
      roomNetBadgeEl.textContent = "Room Net: 0 HP";
    }

    // Draft Stepper Displays
    dmgDraftValEl.textContent = `-${state.dmgDraft}`;
    potionDraftValEl.textContent = `+${state.potionDraft}`;
    weaponDraftValEl.textContent = `${state.weaponDraft}`;

    btnAddDamage.disabled = isGameEnded || queueFull;
    btnAddPotion.disabled = isGameEnded || queueFull;
    btnEquipWeapon.disabled = isGameEnded || queueFull || !state.trackWeapon;

    // Track Weapon Toggle & Sections
    btnTrackWeapon.setAttribute("aria-pressed", String(state.trackWeapon));
    btnTrackWeapon.textContent = state.trackWeapon ? "Track Weapon: On" : "Track Weapon: Off";
    weaponInputRowEl.classList.toggle("disabled", !state.trackWeapon);
    weaponSectionEl.classList.toggle("disabled", !state.trackWeapon);
    weaponValEl.textContent = state.weapon === null ? "None" : `♦ ${state.weapon}`;
    durabilityValEl.textContent = state.durabilityCap === null ? "Any" : `≤ ${state.durabilityCap}`;

    // Queue list
    queueCountLabelEl.textContent = isLastRoom
      ? `Current Room Queue (${state.roomQueue.length} / 2 max - final room)`
      : `Current Room Queue (${state.roomQueue.length} / 3 cards)`;

    roomQueueListEl.innerHTML = "";
    if (state.roomQueue.length === 0) {
      const emptyLi = document.createElement("li");
      emptyLi.className = "queue-empty";
      emptyLi.textContent = "No card effects logged yet for this room.";
      roomQueueListEl.appendChild(emptyLi);
    } else {
      let potionCount = 0;
      state.roomQueue.forEach((item, index) => {
        const li = document.createElement("li");
        const span = document.createElement("span");
        const rightWrap = document.createElement("div");
        rightWrap.className = "queue-item-right";

        if (item.type === "dmg") {
          li.className = "queue-item dmg";
          if (state.trackWeapon && item.mode === "weapon" && typeof item.weaponUsed === "number") {
            const netDmg = Math.max(0, item.value - item.weaponUsed);
            span.textContent = `Monster -${item.value} -> Weapon (♦${item.weaponUsed}): -${netDmg} HP`;
          } else {
            span.textContent = `Monster: -${item.value} HP`;
          }

          if (state.trackWeapon) {
            const { w, cap } = getWeaponStateBeforeIndex(index);
            const canUseWeapon = w !== null && (cap === null || item.value <= cap);

            const btnWeapon = document.createElement("button");
            btnWeapon.type = "button";
            btnWeapon.className = `btn btn-mode${item.mode === "weapon" ? " active-mode" : ""}`;
            btnWeapon.textContent = "Weapon";
            btnWeapon.disabled = !canUseWeapon;
            btnWeapon.addEventListener("click", () => {
              if (!canUseWeapon) return;
              item.mode = "weapon";
              recomputeWeaponState();
              saveState();
              render();
            });

            const btnBarehand = document.createElement("button");
            btnBarehand.type = "button";
            btnBarehand.className = `btn btn-mode${item.mode !== "weapon" ? " active-mode" : ""}`;
            btnBarehand.textContent = "Barehand";
            btnBarehand.addEventListener("click", () => {
              item.mode = "barehand";
              recomputeWeaponState();
              saveState();
              render();
            });

            rightWrap.appendChild(btnWeapon);
            rightWrap.appendChild(btnBarehand);
          }
        } else if (item.type === "heal") {
          potionCount++;
          const isDiscarded = potionCount > 1;
          li.className = `queue-item heal${isDiscarded ? " discarded" : ""}`;
          span.textContent = isDiscarded
            ? `Potion: +${item.value} HP (discarded: 1 potion/room)`
            : `Potion: +${item.value} HP`;
        } else if (item.type === "weapon") {
          li.className = "queue-item weapon-card";
          span.textContent = `Equipped Weapon: ♦ ${item.value}`;
        }

        const removeBtn = document.createElement("button");
        removeBtn.type = "button";
        removeBtn.className = "queue-remove";
        removeBtn.textContent = "✕";
        removeBtn.title = "Remove this card";
        removeBtn.addEventListener("click", () => {
          state.roomQueue.splice(index, 1);
          recomputeWeaponState();
          saveState();
          render();
        });

        rightWrap.appendChild(removeBtn);
        li.appendChild(span);
        li.appendChild(rightWrap);
        roomQueueListEl.appendChild(li);
      });
    }

    // Next Room Gate: only require 3 cards when Track Weapon is enabled (or 1+ in last room)
    const needsThreeCards = state.trackWeapon && !isLastRoom;
    const canProceed =
      !isGameEnded &&
      (!needsThreeCards || state.roomQueue.length >= 3) &&
      (!state.trackWeapon || !isLastRoom || state.roomQueue.length >= 1);

    btnNextRoom.disabled = !canProceed;
    if (isGameEnded) {
      btnNextRoom.textContent = state.hp <= 0 ? "Run Ended" : "Dungeon Cleared";
    } else if (needsThreeCards && state.roomQueue.length < 3) {
      btnNextRoom.textContent = `Add 3 Cards to Proceed (${state.roomQueue.length} / 3)`;
    } else if (state.trackWeapon && isLastRoom && state.roomQueue.length < 1) {
      btnNextRoom.textContent = "Add Final Room Card(s) to Proceed";
    } else {
      btnNextRoom.textContent = isLastRoom
        ? "Clear Final Room (Apply Effects) →"
        : "Next Room (Apply Effects & Discard 3 Cards) →";
    }
  }

  // Draft Stepper Handlers
  document.querySelectorAll("[data-dmg-step]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const delta = Number(btn.getAttribute("data-dmg-step"));
      state.dmgDraft = Math.max(2, Math.min(14, state.dmgDraft + delta));
      saveState();
      render();
    });
  });

  document.querySelectorAll("[data-potion-step]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const delta = Number(btn.getAttribute("data-potion-step"));
      state.potionDraft = Math.max(2, Math.min(10, state.potionDraft + delta));
      saveState();
      render();
    });
  });

  document.querySelectorAll("[data-weapon-step]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const delta = Number(btn.getAttribute("data-weapon-step"));
      state.weaponDraft = Math.max(2, Math.min(10, state.weaponDraft + delta));
      saveState();
      render();
    });
  });

  btnAddDamage.addEventListener("click", () => {
    const isLastRoom = state.remainingCards <= 4;
    const maxQueueCards = isLastRoom ? 2 : 3;
    if (state.roomQueue.length >= maxQueueCards) return;

    recomputeWeaponState();
    const canUseWeapon =
      state.trackWeapon &&
      state.weapon !== null &&
      (state.durabilityCap === null || state.dmgDraft <= state.durabilityCap);

    state.roomQueue.push({
      type: "dmg",
      value: state.dmgDraft,
      mode: canUseWeapon ? "weapon" : "barehand"
    });
    recomputeWeaponState();
    saveState();
    render();
  });

  btnAddPotion.addEventListener("click", () => {
    const isLastRoom = state.remainingCards <= 4;
    const maxQueueCards = isLastRoom ? 2 : 3;
    if (state.roomQueue.length >= maxQueueCards) return;

    state.roomQueue.push({ type: "heal", value: state.potionDraft });
    saveState();
    render();
  });

  btnEquipWeapon.addEventListener("click", () => {
    if (!state.trackWeapon) return;
    const isLastRoom = state.remainingCards <= 4;
    const maxQueueCards = isLastRoom ? 2 : 3;
    if (state.roomQueue.length >= maxQueueCards) return;

    state.roomQueue.push({ type: "weapon", value: state.weaponDraft });
    recomputeWeaponState();
    saveState();
    render();
  });

  btnClearQueue.addEventListener("click", () => {
    state.roomQueue = [];
    recomputeWeaponState();
    saveState();
    render();
  });

  btnTrackWeapon.addEventListener("click", () => {
    state.trackWeapon = !state.trackWeapon;
    recomputeWeaponState();
    saveState();
    render();
  });

  function showWinModal() {
    winSummaryEl.textContent = `You survived the dungeon in ${state.roomNumber - 1} rooms with ${state.hp} HP remaining.`;
    winHpInlineEl.textContent = String(state.hp);
    winModal.classList.remove("hidden");
  }

  function showLoseModal() {
    loseSummaryEl.textContent = `Your Health dropped to ${state.hp} HP in Room ${state.roomNumber}.`;
    loseCardsInlineEl.textContent = String(state.remainingCards);
    loseModal.classList.remove("hidden");
  }

  function closeResultModals() {
    winModal.classList.add("hidden");
    loseModal.classList.add("hidden");
  }

  btnNextRoom.addEventListener("click", () => {
    const isLastRoom = state.remainingCards <= 4;
    if (state.hp <= 0 || state.remainingCards <= 0) return;
    if (state.trackWeapon) {
      if (!isLastRoom && state.roomQueue.length < 3) return;
      if (isLastRoom && state.roomQueue.length < 1) return;
    }

    recomputeWeaponState();
    state.hp = computeProjectedHp();
    state.committedWeapon = state.weapon;
    state.committedDurabilityCap = state.durabilityCap;
    state.roomQueue = [];
    state.remainingCards = isLastRoom ? 0 : Math.max(0, state.remainingCards - 3);
    state.fledLastRoom = false;
    state.roomNumber += 1;
    saveState();
    render();

    if (state.hp <= 0) {
      showLoseModal();
    } else if (state.remainingCards === 0) {
      showWinModal();
    }
  });

  btnFleeRoom.addEventListener("click", () => {
    if (state.fledLastRoom || state.hp <= 0 || state.remainingCards <= 0) return;
    state.roomQueue = [];
    recomputeWeaponState();
    state.fledLastRoom = true;
    state.roomNumber += 1;
    saveState();
    render();
  });

  function resetRun() {
    const keepTrackWeapon = state.trackWeapon;
    state = createInitialState();
    state.trackWeapon = keepTrackWeapon;
    saveState();
    closeResultModals();
    render();
  }

  document.getElementById("btn-reset-game").addEventListener("click", resetRun);
  btnWinNewGame.addEventListener("click", resetRun);
  btnLoseNewGame.addEventListener("click", resetRun);

  btnWinClose.addEventListener("click", closeResultModals);
  btnLoseClose.addEventListener("click", closeResultModals);
  winModal.addEventListener("click", (e) => {
    if (e.target === winModal) closeResultModals();
  });
  loseModal.addEventListener("click", (e) => {
    if (e.target === loseModal) closeResultModals();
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
      closeResultModals();
    }
  });

  render();
  if (state.hp <= 0) showLoseModal();
  else if (state.remainingCards === 0) showWinModal();
})();
