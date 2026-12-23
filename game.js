const SAVE_KEY = "shanhai_save_v2";

const ELEMENT_COUNTER = {
  金: "木",
  木: "土",
  土: "水",
  水: "火",
  火: "金"
};

let activeTab = "explore";
let selectedOriginId = "";
let selectedElement = "木";
let currentEncounter = null;

function createDefaultState() {
  return {
    created: false,
    name: "山海行者",
    element: "木",
    originId: "O01",
    hp: 100,
    maxHp: 100,
    stamina: 60,
    maxStamina: 60,
    rep: 0,
    currentArea: "A01",
    inventory: {},
    survey: { A01: 0, A02: 0, A03: 0, A04: 0 },
    beasts: [],
    cave: { 藥圃: 1, 煉丹爐: 1, 藏書閣: 1 },
    solvedScrolls: [],
    seenMonsters: [],
    logs: []
  };
}

let state = loadState();

function loadState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return createDefaultState();
    const saved = JSON.parse(raw);
    return {
      ...createDefaultState(),
      ...saved,
      inventory: { ...(saved.inventory || {}) },
      survey: { A01: 0, A02: 0, A03: 0, A04: 0, ...(saved.survey || {}) },
      cave: { 藥圃: 1, 煉丹爐: 1, 藏書閣: 1, ...(saved.cave || {}) },
      beasts: Array.isArray(saved.beasts) ? saved.beasts : [],
      solvedScrolls: Array.isArray(saved.solvedScrolls) ? saved.solvedScrolls : [],
      seenMonsters: Array.isArray(saved.seenMonsters) ? saved.seenMonsters : [],
      logs: Array.isArray(saved.logs) ? saved.logs : []
    };
  } catch {
    return createDefaultState();
  }
}

function saveState() {
  localStorage.setItem(SAVE_KEY, JSON.stringify(state));
}

function addLog(msg) {
  const time = new Date().toLocaleTimeString("zh-TW", { hour12: false, hour: "2-digit", minute: "2-digit" });
  state.logs.unshift(`[${time}] ${msg}`);
  if (state.logs.length > 60) state.logs.pop();
  saveState();
  renderLogs();
}

function parseItemPairs(str) {
  if (!str) return [];
  return str
    .split(",")
    .map(s => s.trim())
    .filter(Boolean)
    .map(pair => {
      const [id, qty] = pair.split(":");
      return { id: id.trim(), qty: Number(qty) || 1 };
    });
}

function getItem(id) {
  return (DB.Items || []).find(i => i.id === id) || { id, name: id, type: "未知", modern_note: "" };
}

function getArea(id) {
  return (DB.Areas || []).find(a => a.id === id) || DB.Areas[0];
}

function getOrigin(id) {
  return (DB.Origins || []).find(o => o.id === id) || (DB.Origins || [])[0];
}

function hasItems(pairs) {
  return pairs.every(p => (state.inventory[p.id] || 0) >= p.qty);
}

function addItem(id, qty = 1) {
  state.inventory[id] = (state.inventory[id] || 0) + qty;
}

function removeItems(pairs) {
  pairs.forEach(p => {
    state.inventory[p.id] = Math.max(0, (state.inventory[p.id] || 0) - p.qty);
    if (state.inventory[p.id] === 0) delete state.inventory[p.id];
  });
}

function renderHUD() {
  const origin = getOrigin(state.originId);
  document.getElementById("hudName").textContent = state.name;
  document.getElementById("hudElement").textContent = state.element;
  document.getElementById("hudOrigin").textContent = origin ? origin.name : "旅人";
  document.getElementById("hudHp").textContent = `氣血 ${state.hp}/${state.maxHp}`;
  document.getElementById("hudStamina").textContent = `體力 ${state.stamina}/${state.maxStamina}`;
  document.getElementById("hudRep").textContent = `聲望 ${state.rep}`;
}

function renderLogs() {
  const logArea = document.getElementById("logArea");
  if (!logArea) return;
  logArea.innerHTML = state.logs
    .map(line => `<div class="log-entry">${line}</div>`)
    .join("");
}

function renderCurrentTab() {
  renderHUD();
  const container = document.getElementById("tabContent");
  document.querySelectorAll("#navTabs .tab").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.tab === activeTab);
  });

  if (activeTab === "explore") renderExplore(container);
  else if (activeTab === "bag") renderBagAndCraft(container);
  else if (activeTab === "beasts") renderBeasts(container);
  else if (activeTab === "cave") renderCave(container);
  else if (activeTab === "tribes") renderTribes(container);
  else if (activeTab === "scrolls") renderScrolls(container);
  else if (activeTab === "codex") renderCodex(container);
}

/* ---------- 1. 輿圖探索與遭遇戰鬥 ---------- */
function renderExplore(el) {
  const area = getArea(state.currentArea);
  const progress = Math.min(100, state.survey[area.id] || 0);

  let html = `
    <div class="card">
      <h3>${area.name} <span class="badge muted">${area.region}</span></h3>
      <p class="muted-text">${area.chapter}｜${area.original_text}</p>
      <p>${area.modern_note}</p>
      <div class="muted-text">測繪度：${progress}% / ${area.max_survey || 100}%</div>
      <div class="progress-bar"><div class="progress-fill" style="width:${progress}%"></div></div>
      <div class="btn-row">
        <button class="btn-primary" id="btnExplore">深入探索（體力 -8）</button>
        <button class="btn-ghost" id="btnRest">營地歇息（恢復體力與氣血）</button>
      </div>
    </div>
  `;

  if (currentEncounter) {
    const m = currentEncounter;
    html += `
      <div class="card" style="border-color: var(--danger);">
        <h4>遭遇異獸：${m.name} <span class="badge">${m.element || "無"}</span></h4>
        <p class="muted-text">氣血：${m.curHp} / ${m.hp}｜攻擊：${m.atk}</p>
        <p class="muted-text">${m.modern_note}</p>
        <div class="btn-row">
          <button class="btn-primary" id="btnAttack">出手交戰</button>
          <button class="btn-ghost" id="btnCatch">投擲束靈繩（現有 ${state.inventory["I10"] || 0}）</button>
          <button class="btn-small" id="btnFlee">暫避退走</button>
        </div>
      </div>
    `;
  }

  html += `<div class="card"><h3>切換區域</h3><div class="card-grid">`;
  (DB.Areas || []).forEach(a => {
    const req = a.req_item_id;
    const locked = req && !(state.inventory[req] > 0);
    const reqName = req ? getItem(req).name : "";
    const cur = a.id === state.currentArea;
    html += `
      <div class="card" style="margin:0;">
        <h4>${a.name} ${cur ? '<span class="badge">所在</span>' : ""}</h4>
        <p class="muted-text">測繪：${state.survey[a.id] || 0}%</p>
        ${locked ? `<p class="muted-text">需持有：${reqName}</p>` : ""}
        <button class="btn-ghost btn-move" data-area="${a.id}" ${locked || cur ? "disabled" : ""}>
          ${cur ? "當前位置" : locked ? "條件未達" : "前往"}
        </button>
      </div>
    `;
  });
  html += `</div></div>`;

  el.innerHTML = html;

  document.getElementById("btnExplore").onclick = handleExplore;
  document.getElementById("btnRest").onclick = () => {
    state.stamina = state.maxStamina;
    state.hp = state.maxHp;
    addLog("於營地生火歇息，氣血與體力已恢復至滿值。");
    saveState();
    renderCurrentTab();
  };

  document.querySelectorAll(".btn-move").forEach(btn => {
    btn.onclick = () => {
      state.currentArea = btn.dataset.area;
      currentEncounter = null;
      addLog(`啟程前往「${getArea(state.currentArea).name}」。`);
      saveState();
      renderCurrentTab();
    };
  });

  if (currentEncounter) {
    document.getElementById("btnAttack").onclick = handleAttack;
    document.getElementById("btnCatch").onclick = handleCatch;
    document.getElementById("btnFlee").onclick = () => {
      addLog(`你小心避開了「${currentEncounter.name}」。`);
      currentEncounter = null;
      renderCurrentTab();
    };
  }
}

function handleExplore() {
  if (state.stamina < 8) {
    addLog("體力不足，請先「營地歇息」或食用「祝餘糕」。");
    return;
  }
  const origin = getOrigin(state.originId);
  state.stamina -= 8;

  const surveyBonus = origin && origin.bonus_type === "survey_bonus" ? Number(origin.bonus_val) || 0 : 0;
  const gain = 10 + surveyBonus;
  state.survey[state.currentArea] = Math.min(100, (state.survey[state.currentArea] || 0) + gain);

  if (Math.random() < (state.cave["藥圃"] >= 2 ? 0.35 : 0.15)) {
    addItem("I01", 1);
    addLog("洞府藥圃傳來收成：獲得「祝餘草 x1」。");
  }

  const roll = Math.random();
  if (roll < 0.45) {
    const areaMonsters = (DB.Monsters || []).filter(m => m.area_id === state.currentArea);
    const pool = areaMonsters.length ? areaMonsters : DB.Monsters;
    if (pool.length) {
      const m = pool[Math.floor(Math.random() * pool.length)];
      currentEncounter = { ...m, curHp: Number(m.hp) || 50 };
      if (!state.seenMonsters.includes(m.id)) state.seenMonsters.push(m.id);
      addLog(`深入探索（測繪 +${gain}%），迎面遭遇異獸「${m.name}」！`);
    }
  } else {
    const poolIds = ["I01", "I02", "I09", "I03"];
    const foundId = poolIds[Math.floor(Math.random() * poolIds.length)];
    let qty = 1;
    if (origin && origin.bonus_type === "gather_bonus" && Math.random() < Number(origin.bonus_val)) {
      qty = 2;
      addLog(`【${origin.name}天賦觸發】採集額外獲得！`);
    }
    addItem(foundId, qty);
    addLog(`深入探索（測繪 +${gain}%），採得「${getItem(foundId).name} x${qty}」。`);
  }

  saveState();
  renderCurrentTab();
}

function handleAttack() {
  if (!currentEncounter) return;
  const m = currentEncounter;
  let dmg = 18 + Math.floor(Math.random() * 8);
  const isCounter = ELEMENT_COUNTER[state.element] === m.element;
  if (isCounter) dmg = Math.round(dmg * 1.15);

  m.curHp -= dmg;
  addLog(`你對「${m.name}」造成 ${dmg} 點傷害${isCounter ? "（五行相剋 +15%）" : ""}。`);

  if (m.curHp <= 0) {
    const drop = m.drop_item || "I01";
    addItem(drop, 1);
    addLog(`擊退「${m.name}」，獲得「${getItem(drop).name} x1」！`);
    currentEncounter = null;
  } else {
    const mDmg = Math.max(3, (Number(m.atk) || 8) + Math.floor(Math.random() * 4) - 2);
    state.hp = Math.max(0, state.hp - mDmg);
    addLog(`「${m.name}」反擊，你損失 ${mDmg} 點氣血。`);
    if (state.hp === 0) {
      addLog("氣血耗盡，已退回營地療傷並恢復滿血。");
      state.hp = state.maxHp;
      currentEncounter = null;
    }
  }
  saveState();
  renderCurrentTab();
}

function handleCatch() {
  if (!currentEncounter) return;
  if ((state.inventory["I10"] || 0) < 1) {
    addLog("行囊中沒有「束靈繩」。");
    return;
  }
  const m = currentEncounter;
  const origin = getOrigin(state.originId);
  const bonus = origin && origin.bonus_type === "catch_bonus" ? Number(origin.bonus_val) || 0 : 0;
  const hpFactor = 1 - (m.curHp / (Number(m.hp) || 50)) * 0.5;
  const chance = Math.min(0.95, (Number(m.catch_rate) || 0.3) * hpFactor + bonus);

  removeItems([{ id: "I10", qty: 1 }]);
  if (Math.random() < chance) {
    state.beasts.push({ id: m.id, name: m.name, element: m.element || "無", talent_desc: m.talent_desc });
    addLog(`成功收服「${m.name}」為契靈！（捕獲率 ${(chance * 100).toFixed(0)}%）`);
    currentEncounter = null;
  } else {
    addLog(`「${m.name}」掙脫了束靈繩！（捕獲率 ${(chance * 100).toFixed(0)}%）`);
  }
  saveState();
  renderCurrentTab();
}

/* ---------- 2. 行囊與煉製 ---------- */
function renderBagAndCraft(el) {
  const entries = Object.entries(state.inventory);
  let html = `<div class="card"><h3>行囊物資</h3>`;
  if (!entries.length) {
    html += `<p class="muted-text">行囊空空如也。</p>`;
  } else {
    html += `<div class="card-grid">`;
    entries.forEach(([id, qty]) => {
      const item = getItem(id);
      const canUse = item.effect_type === "restore_stamina";
      html += `
        <div class="card" style="margin:0;">
          <h4>${item.name} × ${qty} <span class="badge muted">${item.type}</span></h4>
          <p class="muted-text">${item.modern_note || ""}</p>
          ${canUse ? `<button class="btn-primary btn-use" data-id="${id}">食用</button>` : ""}
        </div>
      `;
    });
    html += `</div>`;
  }
  html += `</div><div class="card"><h3>食之／佩之煉製</h3><div class="card-grid">`;

  (DB.Recipes || []).forEach(r => {
    const out = getItem(r.output_item_id);
    const reqs = parseItemPairs(r.req_items);
    const ok = hasItems(reqs);
    const reqText = reqs.map(p => `${getItem(p.id).name}×${p.qty}`).join("、");
    html += `
      <div class="card" style="margin:0;">
        <h4>${out.name}</h4>
        <p class="muted-text">${r.desc}</p>
        <p class="muted-text">材料：${reqText}</p>
        <button class="btn-primary btn-craft" data-id="${r.id}" ${ok ? "" : "disabled"}>煉製</button>
      </div>
    `;
  });
  html += `</div></div>`;

  el.innerHTML = html;

  document.querySelectorAll(".btn-use").forEach(btn => {
    btn.onclick = () => {
      const id = btn.dataset.id;
      const item = getItem(id);
      removeItems([{ id, qty: 1 }]);
      state.stamina = Math.min(state.maxStamina, state.stamina + (Number(item.effect_val) || 30));
      state.hp = Math.min(state.maxHp, state.hp + 20);
      addLog(`食用「${item.name}」，恢復體力與氣血。`);
      saveState();
      renderCurrentTab();
    };
  });

  document.querySelectorAll(".btn-craft").forEach(btn => {
    btn.onclick = () => {
      const r = DB.Recipes.find(x => x.id === btn.dataset.id);
      const reqs = parseItemPairs(r.req_items);
      if (!hasItems(reqs)) return;
      removeItems(reqs);
      addItem(r.output_item_id, 1);
      addLog(`煉製成功：獲得「${getItem(r.output_item_id).name} x1」！`);
      saveState();
      renderCurrentTab();
    };
  });
}

/* ---------- 3. 異獸契靈 ---------- */
function renderBeasts(el) {
  let html = `<div class="card"><h3>已契合異獸（共 ${state.beasts.length} 隻）</h3>`;
  if (!state.beasts.length) {
    html += `<p class="muted-text">尚未收服任何異獸。探索時使用「束靈繩」即可嘗試捕獲。</p>`;
  } else {
    html += `<div class="card-grid">`;
    state.beasts.forEach(b => {
      html += `
        <div class="card" style="margin:0;">
          <h4>${b.name} <span class="badge">${b.element}</span></h4>
          <p class="muted-text">天賦：${b.talent_desc || "協助探索"}</p>
        </div>
      `;
    });
    html += `</div>`;
  }
  html += `</div>`;
  el.innerHTML = html;
}

/* ---------- 4. 洞府建設 ---------- */
function renderCave(el) {
  let html = `<div class="card"><h3>洞府設施</h3><div class="card-grid">`;
  (DB.Cave_Upgrades || []).forEach(u => {
    const curLv = state.cave[u.facility] || 1;
    const targetLv = Number(u.level) || 2;
    const done = curLv >= targetLv;
    const reqs = parseItemPairs(u.cost_items);
    const ok = hasItems(reqs);
    const reqText = reqs.map(p => `${getItem(p.id).name}×${p.qty}`).join("、");
    html += `
      <div class="card" style="margin:0;">
        <h4>${u.facility}（Lv.${curLv}）</h4>
        <p class="muted-text">${u.effect_desc}</p>
        <p class="muted-text">升級材料：${reqText}</p>
        <button class="btn-primary btn-upgrade" data-fac="${u.facility}" data-lv="${targetLv}" ${done || !ok ? "disabled" : ""}>
          ${done ? "已升級" : `升至 Lv.${targetLv}`}
        </button>
      </div>
    `;
  });
  html += `</div></div>`;
  el.innerHTML = html;

  document.querySelectorAll(".btn-upgrade").forEach(btn => {
    btn.onclick = () => {
      const fac = btn.dataset.fac;
      const u = DB.Cave_Upgrades.find(x => x.facility === fac);
      const reqs = parseItemPairs(u.cost_items);
      if (!hasItems(reqs)) return;
      removeItems(reqs);
      state.cave[fac] = Number(btn.dataset.lv) || 2;
      if (fac === "藏書閣") {
        state.maxStamina += 20;
        state.stamina = state.maxStamina;
      }
      addLog(`洞府「${fac}」已升至 Lv.${state.cave[fac]}！`);
      saveState();
      renderCurrentTab();
    };
  });
}

/* ---------- 5. 四方氏族 ---------- */
function renderTribes(el) {
  let html = `<div class="card"><h3>四方氏族貿易</h3><div class="card-grid">`;
  (DB.Tribes || []).forEach(t => {
    const wants = parseItemPairs(t.want_items);
    const offers = parseItemPairs(t.offer_items);
    const ok = hasItems(wants);
    html += `
      <div class="card" style="margin:0;">
        <h4>${t.name}</h4>
        <p class="muted-text">需求：${wants.map(p => `${getItem(p.id).name}×${p.qty}`).join("、")}</p>
        <p class="muted-text">交換：${offers.map(p => `${getItem(p.id).name}×${p.qty}`).join("、")}｜聲望 +${t.rep_rewards}</p>
        <button class="btn-primary btn-trade" data-id="${t.id}" ${ok ? "" : "disabled"}>交易</button>
      </div>
    `;
  });
  html += `</div></div>`;
  el.innerHTML = html;

  document.querySelectorAll(".btn-trade").forEach(btn => {
    btn.onclick = () => {
      const t = DB.Tribes.find(x => x.id === btn.dataset.id);
      const wants = parseItemPairs(t.want_items);
      const offers = parseItemPairs(t.offer_items);
      if (!hasItems(wants)) return;
      removeItems(wants);
      offers.forEach(p => addItem(p.id, p.qty));

      const origin = getOrigin(state.originId);
      const repBonus = origin && origin.bonus_type === "rep_bonus" ? Number(origin.bonus_val) || 0 : 0;
      const repGain = (Number(t.rep_rewards) || 0) + repBonus;
      state.rep += repGain;

      addLog(`與「${t.name}」交易完成，獲得聲望 +${repGain}。`);
      saveState();
      renderCurrentTab();
    };
  });
}

/* ---------- 6. 殘卷考據 ---------- */
function renderScrolls(el) {
  let html = `<div class="card"><h3>殘卷拼湊與考據</h3><div class="card-grid">`;
  (DB.Scrolls || []).forEach(s => {
    const solved = state.solvedScrolls.includes(s.id);
    const hasReq = !s.req_item_id || state.inventory[s.req_item_id] > 0;
    const atArea = state.currentArea === s.target_area;
    html += `
      <div class="card" style="margin:0;">
        <h4>${s.title} ${solved ? '<span class="badge">真解已亮</span>' : ""}</h4>
        <p class="muted-text">${s.chapter}</p>
        <p>${s.clue_text}</p>
        <button class="btn-primary btn-solve" data-id="${s.id}" ${solved || !hasReq || !atArea ? "disabled" : ""}>
          ${solved ? "已完成" : "點亮真解"}
        </button>
      </div>
    `;
  });
  html += `</div></div>`;
  el.innerHTML = html;

  document.querySelectorAll(".btn-solve").forEach(btn => {
    btn.onclick = () => {
      const s = DB.Scrolls.find(x => x.id === btn.dataset.id);
      if (state.solvedScrolls.includes(s.id)) return;
      state.solvedScrolls.push(s.id);
      if (s.reward_id) addItem(s.reward_id, 1);
      state.rep += 30;
      addLog(`考據殘卷「${s.title}」成功，點亮真解！獲得「${getItem(s.reward_id).name} x1」與聲望 +30。`);
      saveState();
      renderCurrentTab();
    };
  });
}

/* ---------- 7. 山海圖鑑 ---------- */
function renderCodex(el) {
  let html = `<div class="card"><h3>異獸原典圖鑑</h3><div class="card-grid">`;
  (DB.Monsters || []).forEach(m => {
    html += `
      <div class="card" style="margin:0;">
        <h4>${m.name} <span class="badge">${m.element || "無"}</span></h4>
        <p class="muted-text">${m.chapter}</p>
        <p class="muted-text">「${m.original_text}」</p>
        <p>${m.modern_note}</p>
      </div>
    `;
  });
  html += `</div></div>`;
  el.innerHTML = html;
}

/* ---------- 角色創建彈窗 ---------- */
function openOriginModal() {
  const modal = document.getElementById("originModal");
  const listEl = document.getElementById("originList");
  const origins = DB.Origins || [];
  if (!selectedOriginId && origins.length) {
    selectedOriginId = origins[0].id;
    selectedElement = origins[0].default_element || "木";
  }

  document.querySelectorAll("#elementPicker .el-btn").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.el === selectedElement);
  });

  listEl.innerHTML = origins
    .map(o => `
      <div class="card origin-card ${o.id === selectedOriginId ? "selected" : ""}" data-id="${o.id}">
        <h4>${o.name} <span class="badge muted">推薦：${o.default_element}</span></h4>
        <p class="muted-text">${o.desc}</p>
        <p style="font-size:0.85rem; color:var(--gold); margin:6px 0 0;">天賦：${o.bonus_desc}</p>
      </div>
    `)
    .join("");

  listEl.querySelectorAll(".origin-card").forEach(card => {
    card.onclick = () => {
      selectedOriginId = card.dataset.id;
      const picked = getOrigin(selectedOriginId);
      if (picked && picked.default_element) {
        selectedElement = picked.default_element;
      }
      openOriginModal();
    };
  });

  modal.classList.remove("hidden");
}

function initEvents() {
  document.querySelectorAll("#navTabs .tab").forEach(btn => {
    btn.onclick = () => {
      activeTab = btn.dataset.tab;
      renderCurrentTab();
    };
  });

  document.getElementById("btnClearLog").onclick = () => {
    state.logs = [];
    saveState();
    renderLogs();
  };

  document.querySelectorAll("#elementPicker .el-btn").forEach(btn => {
    btn.onclick = () => {
      selectedElement = btn.dataset.el;
      document.querySelectorAll("#elementPicker .el-btn").forEach(b => b.classList.toggle("active", b === btn));
    };
  });

  document.getElementById("btnConfirmOrigin").onclick = () => {
    const nameInput = document.getElementById("charNameInput").value.trim() || "山海行者";
    const origin = getOrigin(selectedOriginId);
    state = createDefaultState();
    state.created = true;
    state.name = nameInput;
    state.element = selectedElement;
    state.originId = origin ? origin.id : "O01";

    parseItemPairs(origin ? origin.start_items : "").forEach(p => addItem(p.id, p.qty));
    addLog(`歡迎「${state.name}」（命格：${state.element}｜出身：${origin.name}）踏入南山經！`);

    document.getElementById("originModal").classList.add("hidden");
    saveState();
    renderCurrentTab();
  };

  // 存檔管理
  const settingsModal = document.getElementById("settingsModal");
  document.getElementById("btnSettings").onclick = () => settingsModal.classList.remove("hidden");
  document.getElementById("btnCloseSettings").onclick = () => settingsModal.classList.add("hidden");

  document.getElementById("btnExportSave").onclick = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `shanhai_save_${state.name}.json`;
    a.click();
  };

  document.getElementById("importSaveInput").onchange = e => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const imported = JSON.parse(reader.result);
        state = { ...createDefaultState(), ...imported };
        saveState();
        renderCurrentTab();
        addLog("已成功匯入存檔！");
      } catch {
        alert("存檔格式錯誤，請確認為 JSON 檔。");
      }
    };
    reader.readAsText(file);
  };

  document.getElementById("btnResetGame").onclick = () => {
    if (!confirm("確定要重置進度並重新創建角色嗎？")) return;
    localStorage.removeItem(SAVE_KEY);
    state = createDefaultState();
    currentEncounter = null;
    settingsModal.classList.add("hidden");
    openOriginModal();
  };
}

initEvents();
renderLogs();
renderCurrentTab();
if (!state.created) {
  openOriginModal();
}