// ============ GAME CONFIG ============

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
  { id: "h1", icon: "✍️", name: "Write 500 words", xp: 50, type: "daily" },
  { id: "h2", icon: "📖", name: "Read for 20 min", xp: 25, type: "daily" },
  { id: "h3", icon: "🧠", name: "Outline a scene", xp: 40, type: "daily" },
  { id: "h4", icon: "📝", name: "Edit 1 page", xp: 35, type: "daily" },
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
    },
    habits: DEFAULT_HABITS.map(h => ({ ...h })),
    completedToday: {},
    logs: [],
    defeatedBosses: [],
  };
}

let state = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem("authors_quest_state");
    if (raw) {
      const parsed = JSON.parse(raw);
      // migrate: ensure fields exist
      const d = defaultState();
      return { ...d, ...parsed, hero: { ...d.hero, ...parsed.hero } };
    }
  } catch (e) { console.error("Load failed", e); }
  return defaultState();
}

function saveState() {
  localStorage.setItem("authors_quest_state", JSON.stringify(state));
}

// ============ HELPERS ============

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function getRank(level) {
  let title = RANKS[0].title;
  for (const r of RANKS) if (level >= r.level) title = r.title;
  return title;
}

function xpForNextLevel(level) {
  return XP_PER_LEVEL(level);
}

function ownedGear() {
  return GEAR.filter(g => state.hero.level >= g.reqLevel);
}

function currentBoss() {
  return BOSSES[state.hero.bossIndex] || null;
}

// ============ ACTIONS ============

function completeHabit(habitId) {
  const today = todayStr();
  if (state.completedToday[today]?.includes(habitId)) return;

  const habit = state.habits.find(h => h.id === habitId);
  if (!habit) return;

  if (!state.completedToday[today]) state.completedToday[today] = [];
  state.completedToday[today].push(habitId);

  // Streak logic
  const last = state.hero.lastActiveDate;
  if (last !== today) {
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    if (last === yesterday) state.hero.streak += 1;
    else state.hero.streak = 1;
    state.hero.lastActiveDate = today;
  }

  grantXp(habit.xp, `Completed: ${habit.name}`);
  damageBoss(habit.xp);
  saveState();
  render();
}

function grantXp(amount, reason) {
  state.hero.xp += amount;
  state.hero.totalXp += amount;
  state.logs.unshift({ date: new Date().toISOString(), reason, xp: amount });

  let leveledUp = false;
  while (state.hero.xp >= xpForNextLevel(state.hero.level)) {
    state.hero.xp -= xpForNextLevel(state.hero.level);
    state.hero.level += 1;
    leveledUp = true;
  }
  if (leveledUp) showLevelUp();
  if (state.logs.length > 100) state.logs = state.logs.slice(0, 100);
}

function damageBoss(amount) {
  const boss = currentBoss();
  if (!boss) return;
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

function equipGear(gearId) {
  const g = GEAR.find(x => x.id === gearId);
  if (!g || state.hero.level < g.reqLevel) return;
  state.hero.equipped[g.slot] = gearId;
  saveState();
  render();
}

function unequipSlot(slot) {
  delete state.hero.equipped[slot];
  saveState();
  render();
}

function addHabit(name, icon, xp) {
  if (!name.trim()) return;
  const id = "h" + Date.now();
  state.habits.push({ id, name: name.trim(), icon: icon || "✍️", xp: Number(xp) || 25, type: "daily" });
  saveState();
  render();
}

function removeHabit(habitId) {
  state.habits = state.habits.filter(h => h.id !== habitId);
  saveState();
  render();
}

function resetProgress() {
  if (!confirm("Reset ALL progress? This cannot be undone.")) return;
  state = defaultState();
  saveState();
  render();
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

function showLevelUp() {
  const overlay = document.createElement("div");
  overlay.className = "levelup-overlay";
  overlay.innerHTML = `
    <div class="levelup-box">
      <h2>⬆ LEVEL UP!</h2>
      <p>You reached Level ${state.hero.level}</p>
      <p style="color:var(--accent);font-size:1.2rem;margin-top:1rem">${getRank(state.hero.level)}</p>
      <button class="btn" style="margin-top:1.5rem" onclick="this.closest('.levelup-overlay').remove()">Continue</button>
    </div>
  `;
  document.body.appendChild(overlay);
}

// ============ RENDER ============

function render() {
  const app = document.getElementById("app");
  const today = todayStr();
  const doneToday = state.completedToday[today] || [];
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
            <div class="small" style="margin-top:0.25rem">🔥 Streak: ${state.hero.streak} day${state.hero.streak !== 1 ? 's' : ''}</div>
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
          <div class="stat"><div class="val">${Object.keys(state.completedToday).length}</div><div class="lbl">Days Active</div></div>
        </div>
      </div>

      <!-- HABITS -->
      <div class="panel">
        <h2>📜 Daily Quests</h2>
        ${state.habits.length === 0 ? '<div class="empty">No habits yet. Add one below!</div>' : ''}
        ${state.habits.map(h => {
          const done = doneToday.includes(h.id);
          return `
            <div class="habit-row ${done ? 'done' : ''}">
              <div class="habit-icon">${h.icon}</div>
              <div class="habit-info">
                <div class="habit-name">${h.name}</div>
                <div class="habit-meta">+${h.xp} XP</div>
              </div>
              <button class="check-btn" onclick="completeHabit('${h.id}')" title="Complete">${done ? '✓' : '+'}</button>
              <button class="btn secondary" style="padding:0.25rem 0.5rem;font-size:0.7rem" onclick="removeHabit('${h.id}')" title="Remove">✕</button>
            </div>
          `;
        }).join("")}
        <form class="add-form" onsubmit="event.preventDefault(); addHabit(this.name.value, this.icon.value, this.xp.value); this.reset();">
          <input name="icon" placeholder="Icon" value="✍️" style="max-width:60px" />
          <input name="name" placeholder="New habit..." required />
          <input name="xp" type="number" placeholder="XP" value="25" style="max-width:70px" />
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

// Expose functions for inline handlers
window.completeHabit = completeHabit;
window.addHabit = addHabit;
window.removeHabit = removeHabit;
window.equipGear = equipGear;
window.resetProgress = resetProgress;
window.saveState = saveState;
window.render = render;
window.state = state;

// Init
render();