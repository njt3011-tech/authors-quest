// ============ CONFIG ============

const RANKS = [
  { level: 1, title: "Apprentice Scribe" },
  { level: 3, title: "Word Smith" },
  { level: 5, title: "Journeyman Author" },
  { level: 8, title: "Master Storyteller" },
  { level: 12, title: "Loremaster" },
  { level: 16, title: "Grand Archivist" },
  { level: 20, title: "Legendary Author" },
];

const DEFAULT_HABITS = [
  { id: "h1", icon: "✍️", name: "Write 500 words", xp: 50, cadence: "daily" },
  { id: "h2", icon: "📖", name: "Read for 20 min", xp: 25, cadence: "daily" },
  { id: "h3", icon: "🧠", name: "Outline a scene", xp: 40, cadence: "daily" },
  { id: "h4", icon: "📝", name: "Edit 1 page", xp: 35, cadence: "daily" },
  { id: "h5", icon: "🔥", name: "Deep writing session", xp: 100, cadence: "weekly", perWeek: 3 },
  { id: "h6", icon: "🌱", name: "Review story notes", xp: 30, cadence: "interval", everyDays: 3 },
  { id: "h7", icon: "🏁", name: "Finish first draft of chapter 1", xp: 250, cadence: "once" },
];

const GEAR = [
  { id: "g1", name: "Apprentice's Quill", icon: "🪶", rarity: "Common", reqLevel: 1, slot: "weapon" },
  { id: "g2", name: "Ink-Stained Journal", icon: "📓", rarity: "Common", reqLevel: 1, slot: "offhand" },
  { id: "g3", name: "Scholar's Spectacles", icon: "👓", rarity: "Uncommon", reqLevel: 2, slot: "head" },
  { id: "g4", name: "Cloak of Focus", icon: "🧥", rarity: "Uncommon", reqLevel: 3, slot: "body" },
  { id: "g5", name: "Thesaurus of Power", icon: "📚", rarity: "Rare", reqLevel: 5, slot: "relic" },
  { id: "g6", name: "Ring of Flow State", icon: "💍", rarity: "Rare", reqLevel: 7, slot: "ring" },
  { id: "g7", name: "Crown of the Bestseller", icon: "👑", rarity: "Legendary", reqLevel: 12, slot: "head" },
  { id: "g8", name: "Quill of the Muse", icon: "🖋️", rarity: "Legendary", reqLevel: 15, slot: "weapon" },
];

const BOSSES = [
  { id: "b1", name: "The Blank Page", icon: "📄", hp: 300, desc: "The terror of every writer. Defeat it by writing consistently.", reward: "Apprentice's Quill" },
  { id: "b2", name: "Procrastination Demon", icon: "😈", hp: 800, desc: "It whispers 'later'... resist and write.", reward: "Scholar's Spectacles" },
  { id: "b3", name: "The Dreaded Writer's Block", icon: "🧱", hp: 1500, desc: "A wall of silence. Break through with daily words.", reward: "Cloak of Focus" },
  { id: "b4", name: "Lord Revision", icon: "⚔️", hp: 2500, desc: "He demands you cut your darlings. Face him.", reward: "Thesaurus of Power" },
  { id: "b5", name: "The Midnight Editor", icon: "🌙", hp: 4000, desc: "Perfectionism incarnate. Defeat him by finishing.", reward: "Crown of the Bestseller" },
];

const LOOT_TABLE = [
  { id: "ink", name: "Ink Potion", icon: "🧪", effect: "xp25", desc: "+25 instant XP" },
  { id: "muse", name: "Muse Spark", icon: "✨", effect: "doubleNext", desc: "Double next habit XP" },
  { id: "coffee", name: "Writer's Coffee", icon: "☕", effect: "xp15", desc: "+15 instant XP" },
];

const XP_PER_LEVEL = (level) => Math.floor(100 * Math.pow(1.25, level - 1));

// ============ STATE ============

function defaultState() {
  return {
    hero: {
      name: "Wandering Scribe",
      level: 1,
      xp: 0,
      totalXp: 0,
      streak: 0,
      lastActiveDate: null,
      bossIndex: 0,
      bossHp: BOSSES[0].hp,
      equipped: {},
      doubleNext: false,
    },
    habits: DEFAULT_HABITS.map(h => ({ ...h })),
    completions: {},   // habitId -> array of ISO date strings (YYYY-MM-DD)
    logs: [],
    defeatedBosses: [],
    inventory: [],     // array of loot ids
  };
}

let state = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem("authors_quest_v2");
    if (raw) {
      const parsed = JSON.parse(raw);
      const d = defaultState();
      const merged = { ...d, ...parsed, hero: { ...d.hero, ...parsed.hero } };
      // migrate old completedToday if present
      if (parsed.completedToday) {
        merged.completions = merged.completions || {};
        for (const [date, ids] of Object.entries(parsed.completedToday)) {
          for (const id of ids) {
            if (!merged.completions[id]) merged.completions[id] = [];
            if (!merged.completions[id].includes(date)) merged.completions[id].push(date);
          }
        }
      }
      return merged;
    }
    // fall back to v1
    const v1 = localStorage.getItem("authors_quest_state");
    if (v1) {
      const parsed = JSON.parse(v1);
      const d = defaultState();
      const merged = { ...d, ...parsed, hero: { ...d.hero, ...parsed.hero } };
      if (parsed.completedToday) {
        merged.completions = {};
        for (const [date, ids] of Object.entries(parsed.completedToday)) {
          for (const id of ids) {
            if (!merged.completions[id]) merged.completions[id] = [];
            merged.completions[id].push(date);
          }
        }
      }
      return merged;
    }
  } catch (e) { console.warn("Load failed", e); }
  return defaultState();
}

function saveState() {
  try {
    localStorage.setItem("authors_quest_v2", JSON.stringify(state));
  } catch (e) { console.warn("Save failed", e); }
}

// ============ HELPERS ============

function todayStr() { return new Date().toISOString().slice(0, 10); }

function daysBetween(a, b) {
  const da = new Date(a + "T00:00:00");
  const db = new Date(b + "T00:00:00");
  return Math.round((db - da) / 86400000);
}

function startOfWeek() {
  const d = new Date();
  const day = d.getDay(); // 0 Sun
  const diff = (day === 0 ? -6 : 1 - day); // Monday start
  d.setDate(d.getDate() + diff);
  d.setHours(0,0,0,0);
  return d.toISOString().slice(0, 10);
}

function getRank(level) {
  let title = RANKS[0].title;
  for (const r of RANKS) if (level >= r.level) title = r.title;
  return title;
}

function xpForNextLevel(level) { return XP_PER_LEVEL(level); }

function currentBoss() { return BOSSES[state.hero.bossIndex] || null; }

function isHabitDone(h) {
  const dates = state.completions[h.id] || [];
  const today = todayStr();
  if (h.cadence === "daily") return dates.includes(today);
  if (h.cadence === "weekly") {
    const sow = startOfWeek();
    const doneThisWeek = dates.filter(d => d >= sow).length;
    return doneThisWeek >= (h.perWeek || 1);
  }
  if (h.cadence === "interval") {
    if (!dates.length) return false;
    const last = dates.slice().sort().pop();
    const elapsed = daysBetween(last, today);
    return elapsed < (h.everyDays || 3);
  }
  if (h.cadence === "once") return dates.length > 0;
  return false;
}

function habitMeta(h) {
  const dates = state.completions[h.id] || [];
  const today = todayStr();
  if (h.cadence === "daily") {
    return `${h.xp} XP · daily`;
  }
  if (h.cadence === "weekly") {
    const sow = startOfWeek();
    const done = dates.filter(d => d >= sow).length;
    return `${h.xp} XP · ${done}/${h.perWeek || 1} this week`;
  }
  if (h.cadence === "interval") {
    const every = h.everyDays || 3;
    if (!dates.length) return `${h.xp} XP · ready now`;
    const last = dates.slice().sort().pop();
    const elapsed = daysBetween(last, today);
    const remaining = Math.max(0, every - elapsed);
    return remaining === 0 ? `${h.xp} XP · ready now` : `${h.xp} XP · ready in ${remaining}d`;
  }
  if (h.cadence === "once") {
    return dates.length ? `${h.xp} XP · completed` : `${h.xp} XP · one-time milestone`;
  }
  return `${h.xp} XP`;
}

function cadenceBadge(h) {
  if (h.cadence === "weekly") return `<span class="habit-badge weekly">weekly</span>`;
  if (h.cadence === "interval") return `<span class="habit-badge interval">every ${h.everyDays}d</span>`;
  if (h.cadence === "once") return `<span class="habit-badge once">milestone</span>`;
  return "";
}

// ============ ACTIONS ============

function completeHabit(habitId, evt) {
  const h = state.habits.find(x => x.id === habitId);
  if (!h) return;
  if (isHabitDone(h)) return;

  // For interval habits, prevent completing again until ready
  if (h.cadence === "interval") {
    const dates = state.completions[h.id] || [];
    if (dates.length) {
      const last = dates.slice().sort().pop();
      if (daysBetween(last, todayStr()) < (h.everyDays || 3)) return;
    }
  }

  // record completion
  const today = todayStr();
  if (!state.completions[h.id]) state.completions[h.id] = [];
  if (!state.completions[h.id].includes(today)) state.completions[h.id].push(today);

  // streak update (any habit counts as active day)
  const last = state.hero.lastActiveDate;
  if (last !== today) {
    const yest = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    if (last === yest) state.hero.streak += 1;
    else state.hero.streak = 1;
    state.hero.lastActiveDate = today;
  }

  // compute XP (doubleNext logic)
  let xp = h.xp;
  let doubled = false;
  if (state.hero.doubleNext) {
    xp = Math.round(xp * 2);
    state.hero.doubleNext = false;
    doubled = true;
  }

  // visual feedback: flash row
  if (evt && evt.currentTarget) {
    const row = evt.currentTarget.closest(".habit-row");
    if (row) {
      row.classList.add("flash");
      setTimeout(() => row.classList.remove("flash"), 650);
    }
  }

  // spawn floating +XP at click position or top center
  if (evt) spawnXpPop(`+${xp} XP`, evt.clientX || window.innerWidth / 2, evt.clientY || 120);

  grantXp(xp, `Completed: ${h.name}${doubled ? " (double!)" : ""}`, true);
  damageBoss(xp);
  maybeDropLoot();
  saveState();
  render();
}

function spawnXpPop(text, x, y) {
  const el = document.createElement("div");
  el.className = "xp-pop";
  el.textContent = text;
  el.style.left = (x - 20) + "px";
  el.style.top = (y - 20) + "px";
  document.body.appendChild(el);
  setTimeout(() => el.remove(), 950);
}

function spawnDmgPop(amount) {
  const bossCard = document.querySelector(".boss-card");
  if (!bossCard) return;
  bossCard.classList.add("shake");
  const pop = document.createElement("div");
  pop.className = "dmg-pop";
  pop.textContent = `-${amount}`;
  bossCard.appendChild(pop);
  setTimeout(() => pop.remove(), 1150);
  setTimeout(() => bossCard.classList.remove("shake"), 400);
}

function grantXp(amount, reason, skipRender) {
  state.hero.xp += amount;
  state.hero.totalXp += amount;
  state.logs.unshift({ date: new Date().toISOString(), reason, xp: amount });

  let leveledUp = false;
  let levelsGained = 0;
  while (state.hero.xp >= xpForNextLevel(state.hero.level)) {
    state.hero.xp -= xpForNextLevel(state.hero.level);
    state.hero.level += 1;
    levelsGained++;
    leveledUp = true;
  }
  if (state.logs.length > 120) state.logs = state.logs.slice(0, 120);
  if (leveledUp) showLevelUp(levelsGained);
}

function damageBoss(amount) {
  const boss = currentBoss();
  if (!boss) return;
  spawnDmgPop(amount);
  state.hero.bossHp = Math.max(0, state.hero.bossHp - amount);
  if (state.hero.bossHp === 0) {
    state.defeatedBosses.push(boss.id);
    state.hero.bossIndex += 1;
    const next = BOSSES[state.hero.bossIndex];
    if (next) {
      state.hero.bossHp = next.hp;
      toast(`🏆 Defeated ${boss.name}! Reward: ${boss.reward}`, "success");
    } else {
      toast(`🏆 You defeated the final boss! You are a Legendary Author!`, "success");
    }
  }
}

function maybeDropLoot() {
  // ~18% chance
  if (Math.random() < 0.18) {
    const drop = LOOT_TABLE[Math.floor(Math.random() * LOOT_TABLE.length)];
    state.inventory.push(drop.id);
    toast(`🎁 Loot drop: ${drop.icon} ${drop.name} — ${drop.desc}`, "success");
  }
}

function useLoot(index) {
  const id = state.inventory[index];
  const item = LOOT_TABLE.find(x => x.id === id);
  if (!item) return;
  if (item.effect === "xp25") {
    grantXp(25, `Used ${item.name}`);
    toast(`Used ${item.icon} ${item.name}: +25 XP`);
  } else if (item.effect === "xp15") {
    grantXp(15, `Used ${item.name}`);
    toast(`Used ${item.icon} ${item.name}: +15 XP`);
  } else if (item.effect === "doubleNext") {
    state.hero.doubleNext = true;
    toast(`✨ Muse Spark active: next habit gives double XP!`);
  }
  state.inventory.splice(index, 1);
  saveState();
  render();
}

function equipGear(gearId) {
  const g = GEAR.find(x => x.id === gearId);
  if (!g || state.hero.level < g.reqLevel) return;
  state.hero.equipped[g.slot] = gearId;
  saveState();
  render();
}

function addHabit(name, icon, xp, cadence, extra) {
  if (!name.trim()) return;
  const id = "h" + Date.now();
  const h = { id, name: name.trim(), icon: icon || "✍️", xp: Number(xp) || 25, cadence };
  if (cadence === "weekly") h.perWeek = Number(extra) || 3;
  if (cadence === "interval") h.everyDays = Number(extra) || 3;
  state.habits.push(h);
  saveState();
  render();
}

function removeHabit(habitId) {
  state.habits = state.habits.filter(h => h.id !== habitId);
  delete state.completions[habitId];
  saveState();
  render();
}

function resetProgress() {
  if (!confirm("Reset ALL progress? This cannot be undone.")) return;
  state = defaultState();
  saveState();
  render();
}

// ============ WRITING SPRINT ============

let sprintInterval = null;
let sprintSeconds = 15 * 60;

function openSprint() {
  if (document.querySelector(".sprint-modal")) return;
  sprintSeconds = 15 * 60;
  const modal = document.createElement("div");
  modal.className = "sprint-modal";
  modal.innerHTML = `
    <div class="sprint-box">
      <h2 style="color:var(--accent)">✍️ Writing Sprint</h2>
      <div class="sprint-time" id="sprint-time">15:00</div>
      <div class="small" id="sprint-status">Focus. Write. Don't stop.</div>
      <div style="margin-top:1rem;display:flex;gap:0.5rem;justify-content:center">
        <button class="btn sprint" id="sprint-start">Start</button>
        <button class="btn secondary" id="sprint-cancel">Cancel</button>
      </div>
    </div>
  `;
  document.body.appendChild(modal);
  document.getElementById("sprint-cancel").onclick = () => {
    clearInterval(sprintInterval);
    sprintInterval = null;
    modal.remove();
  };
  document.getElementById("sprint-start").onclick = () => {
    if (sprintInterval) return;
    document.getElementById("sprint-start").textContent = "Writing…";
    document.getElementById("sprint-start").disabled = true;
    document.getElementById("sprint-status").textContent = "The muse is with you...";
    sprintInterval = setInterval(() => {
      sprintSeconds--;
      updateSprintDisplay();
      if (sprintSeconds <= 0) {
        clearInterval(sprintInterval);
        sprintInterval = null;
        finishSprint(modal);
      }
    }, 1000);
  };
  // allow completing early to skip waiting? no, better to reward full sprint.
}

function updateSprintDisplay() {
  const el = document.getElementById("sprint-time");
  if (!el) return;
  const m = Math.floor(sprintSeconds / 60);
  const s = sprintSeconds % 60;
  el.textContent = `${m}:${s.toString().padStart(2, "0")}`;
}

function finishSprint(modal) {
  const xp = 80;
  modal.innerHTML = `
    <div class="sprint-box">
      <h2 style="color:var(--accent)">🌅 Sprint Complete!</h2>
      <p style="margin:0.75rem 0;color:var(--text)">You wrote for 15 focused minutes.</p>
      <p style="color:var(--xp);font-size:1.5rem;font-weight:bold">+${xp} XP</p>
      <button class="btn" style="margin-top:1rem" id="sprint-claim">Claim Reward</button>
    </div>
  `;
  document.getElementById("sprint-claim").onclick = () => {
    modal.remove();
    grantXp(xp, "Writing Sprint (15 min)");
    damageBoss(xp);
    maybeDropLoot();
    saveState();
    render();
  };
}

// ============ TOASTS & MODALS ============

function toast(msg, type = "info") {
  let container = document.querySelector(".toast-container");
  if (!container) {
    container = document.createElement("div");
    container.className = "toast-container";
    document.body.appendChild(container);
  }
  const el = document.createElement("div");
  el.className = `toast ${type}`;
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3500);
}

function showLevelUp(levelsGained = 1) {
  const overlay = document.createElement("div");
  overlay.className = "levelup-overlay";
  overlay.innerHTML = `
    <div class="levelup-box">
      <h2>⬆ LEVEL UP!</h2>
      <p>You reached Level ${state.hero.level}${levelsGained > 1 ? ` (+${levelsGained})` : ""}</p>
      <p style="color:var(--accent);font-size:1.2rem;margin-top:1rem">${getRank(state.hero.level)}</p>
      <button class="btn" style="margin-top:1.5rem" onclick="this.closest('.levelup-overlay').remove()">Continue</button>
    </div>
  `;
  document.body.appendChild(overlay);
}

// ============ RENDER ============

function render() {
  const app = document.getElementById("app");
  const boss = currentBoss();
  const xpNeeded = xpForNextLevel(state.hero.level);
  const xpPct = Math.min(100, (state.hero.xp / xpNeeded) * 100);

  app.innerHTML = `
    <header>
      <h1>⚔ Author's Quest ⚔</h1>
      <p>Every word is a step on your hero's journey</p>
    </header>

    <div class="grid">
      <!-- HERO CARD -->
      <div class="panel hero-card">
        <div class="hero-top">
          <div class="avatar">🧙</div>
          <div class="hero-info">
            <h3>${state.hero.name}</h3>
            <div class="class">${getRank(state.hero.level)}</div>
            <div class="small" style="margin-top:0.25rem">🔥 Streak: ${state.hero.streak} day${state.hero.streak !== 1 ? 's' : ''} ${state.hero.doubleNext ? ' · ✨ Double XP armed' : ''}</div>
          </div>
          <div class="level-badge">
            <div class="lv">${state.hero.level}</div>
            <div class="lbl">Level</div>
          </div>
        </div>
        <div class="bar">
          <div class="bar-fill" style="width:${xpPct}%"></div>
          <div class="bar-label">${state.hero.xp} / ${xpNeeded} XP</div>
        </div>
        <div class="stats-row">
          <div class="stat"><div class="val">${state.hero.totalXp}</div><div class="lbl">Total XP</div></div>
          <div class="stat"><div class="val">${state.defeatedBosses.length}</div><div class="lbl">Bosses Slain</div></div>
          <div class="stat"><div class="val">${state.habits.length}</div><div class="lbl">Active Habits</div></div>
          <div class="stat"><div class="val">${state.hero.streak}</div><div class="lbl">Streak</div></div>
        </div>
        ${state.inventory.length ? `
          <div class="section-title">🎒 Inventory</div>
          <div class="inventory-strip">
            ${state.inventory.map((id, i) => {
              const item = LOOT_TABLE.find(x => x.id === id);
              return `<div class="inv-item" onclick="useLoot(${i})" title="${item.desc}">${item.icon} ${item.name}</div>`;
            }).join("")}
          </div>
        ` : ""}
      </div>

      <!-- HABITS -->
      <div class="panel">
        <div class="flex-between" style="margin-bottom:1rem">
          <h2 style="margin:0;border:none;padding:0">📜 Quests</h2>
          <button class="btn sprint" onclick="openSprint()">⏱ Sprint</button>
        </div>
        ${state.habits.length === 0 ? '<div class="empty">No habits yet. Add one below!</div>' : ''}
        ${state.habits.map(h => {
          const done = isHabitDone(h);
          return `
            <div class="habit-row ${done ? 'done' : ''}">
              <div class="habit-icon">${h.icon}</div>
              <div class="habit-info">
                <div class="habit-name">${h.name}${cadenceBadge(h)}</div>
                <div class="habit-meta">${habitMeta(h)}</div>
              </div>
              <button class="check-btn" onclick="completeHabit('${h.id}', event)" title="Complete">${done ? '✓' : '+'}</button>
              <button class="btn secondary" style="padding:0.25rem 0.5rem;font-size:0.7rem" onclick="removeHabit('${h.id}')" title="Remove">✕</button>
            </div>
          `;
        }).join("")}
        <form class="add-form" onsubmit="event.preventDefault(); addHabit(this.name.value, this.icon.value, this.xp.value, this.cadence.value, this.extra.value); this.reset();">
          <input name="icon" placeholder="Icon" value="✍️" style="max-width:55px" />
          <input name="name" placeholder="New quest..." required />
          <input name="xp" type="number" placeholder="XP" value="25" style="max-width:65px" />
          <select name="cadence" onchange="this.form.extra.style.display = (this.value==='weekly'||this.value==='interval') ? 'inline-block' : 'none'">
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
            <option value="interval">Interval</option>
            <option value="once">One-time</option>
          </select>
          <input name="extra" type="number" placeholder="X" value="3" style="max-width:55px;display:none" title="Times/week or every X days" />
          <button class="btn" type="submit">Add</button>
        </form>
      </div>

      <!-- BOSS -->
      <div class="panel boss-card">
        <h2>🐉 Current Boss</h2>
        ${boss ? `
          <div class="flex-between">
            <div class="boss-name">${boss.icon} ${boss.name}</div>
            <div class="small">${state.hero.bossHp} / ${boss.hp} HP</div>
          </div>
          <div class="boss-hp-bar">
            <div class="boss-hp-fill" style="width:${(state.hero.bossHp / boss.hp) * 100}%"></div>
          </div>
          <div class="boss-desc">${boss.desc}</div>
          <div class="boss-reward">💰 Reward: ${boss.reward}</div>
        ` : `
          <div class="empty">🏆 All bosses defeated! You are a Legendary Author!</div>
        `}
        <div class="section-title">Defeated Bosses (${state.defeatedBosses.length}/${BOSSES.length})</div>
        ${state.defeatedBosses.length === 0 ? '<div class="small">None yet...</div>' :
          state.defeatedBosses.map(id => {
            const b = BOSSES.find(x => x.id === id);
            return `<span style="margin-right:0.5rem">${b.icon} ${b.name}</span>`;
          }).join("")
        }
      </div>

      <!-- GEAR -->
      <div class="panel">
        <h2>⚔ Armory</h2>
        <div class="gear-grid">
          ${GEAR.map(g => {
            const owned = state.hero.level >= g.reqLevel;
            const equipped = state.hero.equipped[g.slot] === g.id;
            return `
              <div class="gear-item ${owned ? 'owned' : 'locked'} ${equipped ? 'equipped' : ''}">
                <div class="icon">${g.icon}</div>
                <div class="name">${g.name}</div>
                <div class="rarity" style="color:${rarityColor(g.rarity)}">${g.rarity}</div>
                ${!owned ? `<div class="small">Req. Lv ${g.reqLevel}</div>` :
                  equipped
                    ? `<div class="small" style="color:var(--success)">✓ Equipped</div>`
                    : `<button onclick="equipGear('${g.id}')">Equip</button>`
                }
              </div>
            `;
          }).join("")}
        </div>
      </div>

      <!-- LOG -->
      <div class="panel">
        <h2>📖 Adventure Log</h2>
        ${state.logs.length === 0 ? '<div class="empty">Your journey begins...</div>' :
          state.logs.slice(0, 15).map(l => `
            <div class="log-entry">
              <span>${new Date(l.date).toLocaleDateString()} — ${l.reason}</span>
              <span class="xp">+${l.xp}</span>
            </div>
          `).join("")
        }
      </div>

      <!-- SETTINGS -->
      <div class="panel">
        <h2>⚙ Settings</h2>
        <div style="display:flex;flex-direction:column;gap:0.75rem">
          <div>
            <label class="small">Hero Name</label>
            <input type="text" value="${state.hero.name}" style="width:100%;padding:0.5rem;border-radius:6px;border:1px solid var(--border);background:var(--panel-2);color:var(--text);font-family:inherit"
              onchange="state.hero.name=this.value;saveState();render()" />
          </div>
          <button class="btn danger" onclick="resetProgress()">Reset All Progress</button>
          <div class="small">Data is saved locally in your browser. No account needed.</div>
        </div>
      </div>
    </div>
  `;
}

function rarityColor(r) {
  return { Common: "#9a92b0", Uncommon: "#4caf7d", Rare: "#5aa9e6", Legendary: "#c9a227" }[r] || "#9a92b0";
}

// Expose
window.completeHabit = completeHabit;
window.addHabit = addHabit;
window.removeHabit = removeHabit;
window.equipGear = equipGear;
window.resetProgress = resetProgress;
window.useLoot = useLoot;
window.openSprint = openSprint;
window.saveState = saveState;
window.render = render;
window.state = state;

// Init
render();
