/* ==========================================================================
 * 山海 (ShanHai) - game.js
 * 唯一資料來源：data/index.js 匯出之全域 window.DB
 * ========================================================================== */

(() => {
  "use strict";

  const STORAGE_KEY = "shanghai_game_save_v1";
  const DEFAULT_AREA_ID = "A00001"; // 洞府
  const STARTER_TARGET_ID = "A01001"; // 招搖之山
  const ELEMENTS = ["金", "木", "水", "火", "土"];

  const WU_XING_COUNTER = {
    木: "土",
    土: "水",
    水: "火",
    火: "金",
    金: "木",
  };

  const DB = {
    areas: [],
    monsters: [],
    items: [],
    recipes: [],
    tribes: [],
    scrolls: [],
    caveUpgrades: [],
    origins: [],
  };

  const INDEX = {
    areas: new Map(),
    monsters: new Map(),
    items: new Map(),
    recipes: new Map(),
    tribes: new Map(),
    scrolls: new Map(),
    caveUpgrades: new Map(),
    origins: new Map(),
  };

  let state = null;

  /* ------------------------------------------------------------------------
   * 1. 資料庫載入與索引
   * ------------------------------------------------------------------------ */
  function toArray(raw) {
    if (Array.isArray(raw)) return raw;
    if (raw && typeof raw === "object") return Object.values(raw);
    return [];
  }

  function resolveId(entry, prefix, idx) {
    return (
      entry?.id ??
      entry?.code ??
      entry?.area_id ??
      entry?.item_id ??
      entry?.monster_id ??
      `${prefix}_${idx}`
    );
  }

  function buildIndex(list, prefix) {
    const map = new Map();
    list.forEach((entry, idx) => {
      if (!entry || typeof entry !== "object") return;
      const id = String(resolveId(entry, prefix, idx));
      if (!entry.id) entry.id = id;
      map.set(id, entry);
    });
    return map;
  }

  function initDatabase() {
    const src = window.DB;
    if (!src || typeof src !== "object") {
      throw new Error("未偵測到 window.DB，請確認 index.html 已先載入 data/index.js。");
    }

    DB.areas = toArray(src.areas);
    DB.monsters = toArray(src.monsters);
    DB.items = toArray(src.items);
    DB.recipes = toArray(src.recipes);
    DB.tribes = toArray(src.tribes);
    DB.scrolls = toArray(src.scrolls);
    DB.caveUpgrades = toArray(src.cave_upgrades ?? src.caveUpgrades);
    DB.origins = toArray(src.origins);

    INDEX.areas = buildIndex(DB.areas, "A");
    INDEX.monsters = buildIndex(DB.monsters, "M");
    INDEX.items = buildIndex(DB.items, "I");
    INDEX.recipes = buildIndex(DB.recipes, "R");
    INDEX.tribes = buildIndex(DB.tribes, "T");
    INDEX.scrolls = buildIndex(DB.scrolls, "S");
    INDEX.caveUpgrades = buildIndex(DB.caveUpgrades, "C");
    INDEX.origins = buildIndex(DB.origins, "O");
  }

  /* ------------------------------------------------------------------------
   * 2. 狀態初始化與存檔管理
   * ------------------------------------------------------------------------ */
  function createInitialState(playerInput = {}) {
    const origin =
      INDEX.origins.get(String(playerInput.originId || "")) || DB.origins[0] || null;
    const element = ELEMENTS.includes(playerInput.element) ? playerInput.element : "木";
    const startAreaId = INDEX.areas.has(DEFAULT_AREA_ID)
      ? DEFAULT_AREA_ID
      : DB.areas[0]?.id || DEFAULT_AREA_ID;

    const inventory = {};
    const starterList = toArray(origin?.starterItems ?? origin?.starter_items);
    starterList.forEach((entry) => {
      const id = typeof entry === "string" ? entry : entry?.id ?? entry?.itemId;
      const qty = typeof entry === "string" ? 1 : Number(entry?.qty ?? entry?.count ?? 1);
      if (id) inventory[String(id)] = (inventory[String(id)] || 0) + Math.max(1, qty);
    });

    return {
      version: 1,
      player: {
        name: String(playerInput.name || "山海行者").trim() || "山海行者",
        originId: origin?.id || null,
        element,
        hp: 100,
        maxHp: 100,
        stamina: 100,
        maxStamina: 100,
        spiritStone: 50,
        atk: 15,
        def: 8,
      },
      currentAreaId: startAreaId,
      areaSurvey: {
        [startAreaId]: 100,
      },
      inventory,
      equippedCharmId: null,
      buffs: {},
      caveLevels: {},
      logs: [
        `於洞府（${startAreaId}）安頓行囊，五行屬「${element}」。`,
        `可前往「招搖之山」（${STARTER_TARGET_ID}）展開測繪。`,
      ],
    };
  }

  function saveGame() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      return true;
    } catch (err) {
      appendLog(`存檔失敗：${err.message}`);
      return false;
    }
  }

  function loadGame() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || !parsed.player) return null;
      return parsed;
    } catch {
      return null;
    }
  }

  function exportSaveJSON() {
    return JSON.stringify(state, null, 2);
  }

  function importSaveJSON(jsonText) {
    const parsed = JSON.parse(jsonText);
    if (!parsed || typeof parsed !== "object" || !parsed.player || !parsed.inventory) {
      throw new Error("存檔結構不完整");
    }
    state = parsed;
    state.areaSurvey = state.areaSurvey || {};
    state.buffs = state.buffs || {};
    state.caveLevels = state.caveLevels || {};
    state.logs = Array.isArray(state.logs) ? state.logs : [];
    saveGame();
    renderAll();
  }

  function appendLog(message) {
    if (!state) return;
    const stamp = new Date().toLocaleTimeString("zh-TW", { hour12: false });
    state.logs.unshift(`[${stamp}] ${message}`);
    if (state.logs.length > 150) state.logs.length = 150;
  }

  /* ------------------------------------------------------------------------
   * 3. 五行、加成與物品操作
   * ------------------------------------------------------------------------ */
  function getElementMultiplier(attackerEl, defenderEl) {
    if (!attackerEl || !defenderEl) return 1.0;
    if (WU_XING_COUNTER[attackerEl] === defenderEl) return 1.35;
    if (WU_XING_COUNTER[defenderEl] === attackerEl) return 0.75;
    return 1.0;
  }

  function getCaveBonus() {
    let maxHp = 0;
    let maxStamina = 0;
    let atk = 0;
    let def = 0;

    for (const [id, lv] of Object.entries(state.caveLevels || {})) {
      const upg = INDEX.caveUpgrades.get(String(id));
      const level = Number(lv || 0);
      if (!upg || level <= 0) continue;
      maxHp += Number(upg.hpPerLevel ?? upg.hp_bonus ?? 0) * level;
      maxStamina += Number(upg.staminaPerLevel ?? upg.stamina_bonus ?? 0) * level;
      atk += Number(upg.atkPerLevel ?? upg.atk_bonus ?? 0) * level;
      def += Number(upg.defPerLevel ?? upg.def_bonus ?? 0) * level;
    }

    return { maxHp, maxStamina, atk, def };
  }

  function addItem(itemId, qty = 1) {
    if (!itemId || qty <= 0) return;
    const key = String(itemId);
    state.inventory[key] = (state.inventory[key] || 0) + qty;
  }

  function consumeItem(itemId, qty = 1) {
    const key = String(itemId);
    const current = state.inventory[key] || 0;
    if (current < qty) return false;
    const next = current - qty;
    if (next <= 0) delete state.inventory[key];
    else state.inventory[key] = next;
    return true;
  }

  /* ------------------------------------------------------------------------
   * 4. 核心玩法
   * ------------------------------------------------------------------------ */
  function moveToArea(areaId) {
    const key = String(areaId);
    if (!INDEX.areas.has(key)) {
      appendLog(`查無區域：${key}`);
      renderAll();
      return;
    }
    state.currentAreaId = key;
    state.areaSurvey[key] = Math.max(Number(state.areaSurvey[key] || 0), 10);
    appendLog(`抵達 ${formatAreaLabel(key)}。`);
    saveGame();
    renderAll();
  }

  function exploreCurrentArea() {
    const p = state.player;
    const staminaCost = state.buffs.staminaSave ? 5 : 10;
    if (p.stamina < staminaCost) {
      appendLog("體力不足，請回洞府調息或使用膳食。");
      renderAll();
      return;
    }

    p.stamina -= staminaCost;
    const areaId = state.currentAreaId;
    const area = INDEX.areas.get(areaId);
    const nextSurvey = Math.min(100, Number(state.areaSurvey[areaId] || 0) + 15);
    state.areaSurvey[areaId] = nextSurvey;

    Object.keys(state.buffs).forEach((key) => {
      state.buffs[key] -= 1;
      if (state.buffs[key] <= 0) delete state.buffs[key];
    });

    appendLog(`測繪「${area?.name || areaId}」，測繪度達 ${nextSurvey}%。`);

    const areaMonsters = toArray(area?.monsters ?? area?.monsterIds)
      .map((id) => INDEX.monsters.get(String(id)))
      .filter(Boolean);

    if (Math.random() < 0.45 && areaMonsters.length > 0) {
      const target = areaMonsters[Math.floor(Math.random() * areaMonsters.length)];
      resolveEncounter(target);
    } else if (DB.items.length > 0) {
      const areaItems = toArray(area?.items ?? area?.itemIds)
        .map((id) => INDEX.items.get(String(id)))
        .filter(Boolean);
      const pool = areaItems.length > 0 ? areaItems : DB.items;
      const picked = pool[Math.floor(Math.random() * pool.length)];
      if (picked) {
        addItem(picked.id, 1);
        appendLog(`採集物產：${picked.name || picked.id} x1。`);
      }
    }

    saveGame();
    renderAll();
  }

  function resolveEncounter(monster) {
    const p = state.player;
    const bonus = getCaveBonus();
    const mElement = monster.element || "土";
    const mult = getElementMultiplier(p.element, mElement);

    const playerPower = Math.max(1, Math.round((p.atk + bonus.atk) * mult));
    const monsterHp = Math.max(1, Number(monster.hp || 30));
    const monsterAtk = Number(monster.atk || 10);
    const rounds = Math.max(1, Math.ceil(monsterHp / playerPower));
    const damage = Math.max(0, (rounds - 1) * Math.max(1, monsterAtk - (p.def + bonus.def)));

    p.hp = Math.max(1, p.hp - damage);
    const stoneGain = Number(monster.spiritStone ?? monster.spirit_stone ?? 10);
    p.spiritStone += stoneGain;

    appendLog(
      `遭遇「${monster.name || monster.id}」（${mElement}），五行倍率 ${mult}x，靈石 +${stoneGain}、承傷 ${damage}。`
    );

    const drops = toArray(monster.drops);
    if (drops.length > 0) {
      const dropId = drops[Math.floor(Math.random() * drops.length)];
      const item = INDEX.items.get(String(dropId));
      if (item) {
        addItem(item.id, 1);
        appendLog(`獲得掉落：${item.name || item.id} x1。`);
      }
    }
  }

  function useOrEquipItem(itemId) {
    const key = String(itemId);
    const item = INDEX.items.get(key);
    if (!item || !consumeItem(key, 1)) return;

    const kind = String(item.type ?? item.category ?? "food").toLowerCase();
    if (kind === "charm" || kind === "wear" || kind === "equip") {
      if (state.equippedCharmId) addItem(state.equippedCharmId, 1);
      state.equippedCharmId = key;
      appendLog(`佩之：穿戴「${item.name || key}」。`);
    } else {
      const bonus = getCaveBonus();
      const healHp = Number(item.healHp ?? item.hp ?? 30);
      const healStamina = Number(item.healStamina ?? item.stamina ?? 20);
      state.player.maxHp = 100 + bonus.maxHp;
      state.player.maxStamina = 100 + bonus.maxStamina;
      state.player.hp = Math.min(state.player.maxHp, state.player.hp + healHp);
      state.player.stamina = Math.min(state.player.maxStamina, state.player.stamina + healStamina);
      if (item.buffKey) {
        state.buffs[item.buffKey] = Number(item.buffSteps || 5);
      }
      appendLog(`食之：服用「${item.name || key}」（氣血 +${healHp}、體力 +${healStamina}）。`);
    }

    saveGame();
    renderAll();
  }

  function craftRecipe(recipeId) {
    const recipe = INDEX.recipes.get(String(recipeId));
    if (!recipe) return;

    const materials = toArray(recipe.materials ?? recipe.ingredients);
    for (const mat of materials) {
      const matId = String(mat.id ?? mat.itemId ?? mat.item_id);
      const need = Number(mat.qty ?? mat.count ?? 1);
      if ((state.inventory[matId] || 0) < need) {
        appendLog(`材料不足，無法煉製「${recipe.name || recipe.id}」。`);
        renderAll();
        return;
      }
    }

    for (const mat of materials) {
      const matId = String(mat.id ?? mat.itemId ?? mat.item_id);
      const need = Number(mat.qty ?? mat.count ?? 1);
      consumeItem(matId, need);
    }

    const outId = String(recipe.outputId ?? recipe.resultId ?? recipe.output_id ?? recipe.id);
    const outQty = Number(recipe.outputQty ?? recipe.output_qty ?? 1);
    addItem(outId, outQty);
    appendLog(`煉製成功：獲得 ${INDEX.items.get(outId)?.name || outId} x${outQty}。`);

    saveGame();
    renderAll();
  }

  function upgradeCave(upgradeId) {
    const key = String(upgradeId);
    const upg = INDEX.caveUpgrades.get(key);
    if (!upg) return;

    const lv = Number(state.caveLevels[key] || 0);
    const cost = Number(upg.baseCost ?? upg.cost ?? 30) * (lv + 1);
    if (state.player.spiritStone < cost) {
      appendLog(`靈石不足，建設「${upg.name || key}」需要 ${cost} 靈石。`);
      renderAll();
      return;
    }

    state.player.spiritStone -= cost;
    state.caveLevels[key] = lv + 1;

    const bonus = getCaveBonus();
    state.player.maxHp = 100 + bonus.maxHp;
    state.player.maxStamina = 100 + bonus.maxStamina;
    state.player.hp = state.player.maxHp;
    state.player.stamina = state.player.maxStamina;

    appendLog(`洞府建設完成：「${upg.name || key}」升至 Lv.${lv + 1}。`);
    saveGame();
    renderAll();
  }

  /* ------------------------------------------------------------------------
   * 5. DOM 渲染
   * ------------------------------------------------------------------------ */
  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatAreaLabel(areaId) {
    const area = INDEX.areas.get(String(areaId));
    return area ? `${area.name || areaId}（${areaId}）` : String(areaId);
  }

  function renderOriginOptions() {
    const select = document.getElementById("origin-select");
    if (!select) return;
    select.innerHTML = DB.origins
      .map((o) => `<option value="${escapeHtml(o.id)}">${escapeHtml(o.name || o.id)}</option>`)
      .join("");
  }

  function renderStatusBar() {
    const el = document.getElementById("status-bar");
    if (!el || !state) return;
    const p = state.player;
    const bonus = getCaveBonus();
    el.innerHTML = `
      <span>行者：<strong>${escapeHtml(p.name)}</strong>（${escapeHtml(p.element)}）</span>
      <span>氣血：${p.hp}/${p.maxHp}</span>
      <span>體力：${p.stamina}/${p.maxStamina}</span>
      <span>靈石：${p.spiritStone}</span>
      <span>攻勢：${p.atk + bonus.atk}</span>
      <span>所在：${escapeHtml(formatAreaLabel(state.currentAreaId))}</span>
    `;
  }

  function renderExplore() {
    const el = document.getElementById("tab-explore");
    if (!el || !state) return;
    const areaId = state.currentAreaId;
    const area = INDEX.areas.get(areaId);
    const survey = Number(state.areaSurvey[areaId] || 0);
    const quickTargets = [DEFAULT_AREA_ID, STARTER_TARGET_ID].filter((id) =>
      INDEX.areas.has(id)
    );

    el.innerHTML = `
      <div class="card">
        <h3>${escapeHtml(formatAreaLabel(areaId))} — 測繪度 ${survey}%</h3>
        <p class="muted">${escapeHtml(area?.description || "山海未竟之境，待行者記錄風物。")}</p>
        <div class="actions">
          <button id="btn-explore" type="button">探索測繪</button>
          ${quickTargets
            .map(
              (id) =>
                `<button type="button" data-move="${escapeHtml(id)}">前往 ${escapeHtml(formatAreaLabel(id))}</button>`
            )
            .join("")}
        </div>
      </div>
    `;

    el.querySelector("#btn-explore")?.addEventListener("click", exploreCurrentArea);
    el.querySelectorAll("[data-move]").forEach((btn) => {
      btn.addEventListener("click", () => moveToArea(btn.dataset.move));
    });
  }

  function renderInventory() {
    const el = document.getElementById("tab-inventory");
    if (!el || !state) return;
    const entries = Object.entries(state.inventory);
    if (entries.length === 0) {
      el.innerHTML = `<p class="muted">行囊目前為空。</p>`;
      return;
    }

    el.innerHTML = entries
      .map(([id, qty]) => {
        const item = INDEX.items.get(id);
        const equipped = state.equippedCharmId === id ? " [佩帶中]" : "";
        return `
          <div class="row">
            <span>${escapeHtml(item?.name || id)}${equipped} × ${qty}</span>
            <button type="button" data-use="${escapeHtml(id)}">使用／佩帶</button>
          </div>
        `;
      })
      .join("");

    el.querySelectorAll("[data-use]").forEach((btn) => {
      btn.addEventListener("click", () => useOrEquipItem(btn.dataset.use));
    });
  }

  function renderCraft() {
    const el = document.getElementById("tab-craft");
    if (!el || !state) return;
    el.innerHTML = DB.recipes
      .map((r) => {
        const mats = toArray(r.materials ?? r.ingredients)
          .map((m) => {
            const mId = String(m.id ?? m.itemId ?? m.item_id);
            const need = Number(m.qty ?? m.count ?? 1);
            const have = state.inventory[mId] || 0;
            return `${INDEX.items.get(mId)?.name || mId} ${have}/${need}`;
          })
          .join("、");

        return `
          <div class="row">
            <div>
              <strong>${escapeHtml(r.name || r.id)}</strong>
              <div class="muted">${escapeHtml(mats || "無材料需求")}</div>
            </div>
            <button type="button" data-craft="${escapeHtml(r.id)}">煉製</button>
          </div>
        `;
      })
      .join("");

    el.querySelectorAll("[data-craft]").forEach((btn) => {
      btn.addEventListener("click", () => craftRecipe(btn.dataset.craft));
    });
  }

  function renderCave() {
    const el = document.getElementById("tab-cave");
    if (!el || !state) return;
    el.innerHTML = DB.caveUpgrades
      .map((u) => {
        const lv = Number(state.caveLevels[u.id] || 0);
        const cost = Number(u.baseCost ?? u.cost ?? 30) * (lv + 1);
        return `
          <div class="row">
            <div>
              <strong>${escapeHtml(u.name || u.id)}</strong>（Lv.${lv}）
              <div class="muted">消耗靈石：${cost}</div>
            </div>
            <button type="button" data-cave="${escapeHtml(u.id)}">建設</button>
          </div>
        `;
      })
      .join("");

    el.querySelectorAll("[data-cave]").forEach((btn) => {
      btn.addEventListener("click", () => upgradeCave(btn.dataset.cave));
    });
  }

  function renderLogs() {
    const el = document.getElementById("log-list");
    if (!el || !state) return;
    el.innerHTML = state.logs.map((line) => `<li>${escapeHtml(line)}</li>`).join("");
  }

  function renderAll() {
    renderStatusBar();
    renderExplore();
    renderInventory();
    renderCraft();
    renderCave();
    renderLogs();
  }

  /* ------------------------------------------------------------------------
   * 6. 事件綁定與啟動
   * ------------------------------------------------------------------------ */
  function bindEvents() {
    document.querySelectorAll("[data-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = btn.dataset.tab;
        document.querySelectorAll(".tab-panel").forEach((panel) => {
          panel.classList.toggle("active", panel.id === `tab-${target}`);
        });
      });
    });

    const form = document.getElementById("create-char-form");
    form?.addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      state = createInitialState({
        name: fd.get("name"),
        originId: fd.get("originId"),
        element: fd.get("element"),
      });
      saveGame();
      renderAll();
      document.getElementById("create-modal")?.classList.remove("open");
    });

    document.getElementById("btn-export-save")?.addEventListener("click", () => {
      const box = document.getElementById("save-io-area");
      if (box) box.value = exportSaveJSON();
    });

    document.getElementById("btn-import-save")?.addEventListener("click", () => {
      const box = document.getElementById("save-io-area");
      if (!box?.value) return;
      try {
        importSaveJSON(box.value);
        appendLog("已匯入存檔。");
        renderLogs();
      } catch (err) {
        appendLog(`匯入失敗：${err.message}`);
        renderLogs();
      }
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    try {
      initDatabase();
      renderOriginOptions();
      state = loadGame() || createInitialState();
      bindEvents();
      renderAll();
    } catch (err) {
      const target = document.getElementById("tab-explore") || document.body;
      target.innerHTML = `<p class="error">${escapeHtml(err.message)}</p>`;
    }
  });
})();