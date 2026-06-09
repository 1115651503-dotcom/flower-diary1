/* ===== 花事日记 · 核心逻辑 ============================== */

const PRESET_PLANTS = [
  { name: "多肉",      icon: "🌵" },
  { name: "绿萝",      icon: "🌿" },
  { name: "月季",      icon: "🌹" },
  { name: "茉莉",      icon: "🌼" },
  { name: "薄荷",      icon: "🌱" },
  { name: "向日葵",    icon: "🌻" },
  { name: "薰衣草",    icon: "💜" },
  { name: "君子兰",    icon: "🌷" },
  { name: "仙人掌",    icon: "🌵" },
  { name: "发财树",    icon: "🪴" },
  { name: "吊兰",      icon: "🌾" },
  { name: "兰花",      icon: "🌸" },
];

const STATUS_TAGS = [
  { label: "健康饱满 🌿", value: "健康饱满 🌿" },
  { label: "土壤偏干 🍂",  value: "土壤偏干 🍂" },
  { label: "新叶成长 🌱",  value: "新叶成长 🌱" },
  { label: "开花中 🌸",    value: "开花中 🌸" },
  { label: "有点蔫了 💧",  value: "有点蔫了 💧" },
  { label: "修剪过 ✂️",    value: "修剪过 ✂️" },
];

const STORAGE_KEY = "flower-diary-v2";

const S = {
  plants: [],
  records: [],
  selectedId: null,
  selectedStatus: [],
  pendingPhoto: null,
  viewY: new Date().getFullYear(),
  viewM: new Date().getMonth(),
  selectedDate: null,
};

const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const $ = (id) => document.getElementById(id);
const pad = (n) => (n < 10 ? "0" + n : "" + n);
const dk = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayKey = () => dk(new Date());
const fmtTime = (ts) => {
  const d = new Date(ts);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
const fmtFull = (ts) => {
  const d = new Date(ts);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${fmtTime(ts)}`;
};
const topDateLabel = () => {
  const d = new Date();
  const weeks = ["周日","周一","周二","周三","周四","周五","周六"];
  return `${d.getMonth() + 1}月${d.getDate()}日 · ${weeks[d.getDay()]}`;
};

const esc = (s) =>
  String(s || "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function compressImg(file, max = 900, q = 0.8) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let w = img.width, h = img.height;
        if (w > max || h > max) {
          if (w > h) { h = Math.round(h * (max / w)); w = max; }
          else { w = Math.round(w * (max / h)); h = max; }
        }
        const c = document.createElement("canvas");
        c.width = w; c.height = h;
        c.getContext("2d").drawImage(img, 0, 0, w, h);
        resolve(c.toDataURL("image/jpeg", q));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      plants: S.plants,
      records: S.records,
      selectedId: S.selectedId,
    }));
  } catch (e) { showToast("存储空间可能已满"); }
}
function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const d = JSON.parse(raw);
    S.plants = d.plants || [];
    S.records = d.records || [];
    S.selectedId = d.selectedId || null;
    return true;
  } catch (e) { return false; }
}
function seed() {
  if (S.plants.length) return;
  const now = Date.now();
  S.plants = [
    { id: uid(), name: "窗台的绿萝", icon: "🌿", ts: now },
    { id: uid(), name: "小多肉",      icon: "🌵", ts: now },
    { id: uid(), name: "阳台月季",    icon: "🌹", ts: now },
  ];
  save();
}

function showToast(msg) {
  const t = $("toast");
  t.textContent = msg;
  t.hidden = false;
  void t.offsetWidth;
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => { t.hidden = true; }, 2200);
}

/* ===== 渲染：植物列表 ============================== */
function renderPlantList() {
  const list = $("plantList");
  if (!S.plants.length) {
    list.innerHTML = `<p style="font-size:13px;color:var(--ink-3);text-align:center;padding:20px 0;">还没有植物，点右侧 + 添加 🌱</p>`;
    return;
  }
  list.innerHTML = "";
  S.plants.forEach((p) => {
    const recs = S.records.filter((r) => r.plantId === p.id);
    const last = recs.length ? recs[recs.length - 1] : null;
    const daysAgo = last ? Math.max(0, Math.floor((Date.now() - last.ts) / 86400000)) : null;

    const card = document.createElement("div");
    card.className = "plant-card" + (S.selectedId === p.id ? " selected" : "");
    card.innerHTML = `
      <div class="plant-pic">${p.icon}</div>
      <div class="plant-info">
        <div class="plant-pname">${esc(p.name)}</div>
        <div class="plant-ptime">${last ? `${daysAgo}天前浇过` : "还未记录"}</div>
      </div>
      <button class="plant-rm" data-id="${p.id}" title="删除">×</button>
    `;
    card.addEventListener("click", (e) => {
      if (e.target.matches("[data-id]")) {
        e.stopPropagation();
        if (confirm("删除「" + p.name + "」？记录也会清除。")) {
          S.plants = S.plants.filter((x) => x.id !== p.id);
          S.records = S.records.filter((r) => r.plantId !== p.id);
          if (S.selectedId === p.id) S.selectedId = null;
          save();
          renderAll();
        }
        return;
      }
      S.selectedId = p.id;
      save();
      renderPlantList();
      renderSelectedPlant();
    });
    list.appendChild(card);
  });
}

/* ===== 渲染：已选植物 ============================== */
function renderSelectedPlant() {
  const p = S.plants.find((x) => x.id === S.selectedId);
  if (p) {
    $("selIcon").textContent = p.icon;
    $("selName").textContent = p.name;
    $("selSub").textContent = "已选中 · 准备记录";
  } else {
    $("selIcon").textContent = "🌱";
    $("selName").textContent = "选择一株植物";
    $("selSub").textContent = "从左侧花园点选";
  }
}

/* ===== 渲染：状态标签 ============================== */
function renderStatusGrid() {
  const grid = $("statusGrid");
  grid.innerHTML = "";
  STATUS_TAGS.forEach((s) => {
    const btn = document.createElement("button");
    btn.className = "status-tag" + (S.selectedStatus.includes(s.value) ? " on" : "");
    btn.textContent = s.label;
    btn.addEventListener("click", () => {
      if (S.selectedStatus.includes(s.value)) {
        S.selectedStatus = S.selectedStatus.filter((x) => x !== s.value);
      } else {
        S.selectedStatus.push(s.value);
      }
      renderStatusGrid();
    });
    grid.appendChild(btn);
  });
}

/* ===== 渲染：今日概览 ============================== */
function renderTodayStats() {
  const today = todayKey();
  const todayRecs = S.records.filter((r) => r.dateKey === today);
  const stats = $("todayStats");
  stats.innerHTML = `
    <div class="stat-box">
      <div class="stat-n">${todayRecs.length}</div>
      <div class="stat-l">今日浇水</div>
    </div>
    <div class="stat-box">
      <div class="stat-n">${S.plants.length}</div>
      <div class="stat-l">我的植物</div>
    </div>
  `;

  const log = $("todayLog");
  if (!todayRecs.length) {
    log.innerHTML = `<div class="today-empty">今天还没有记录 💧</div>`;
    return;
  }
  log.innerHTML = "";
  todayRecs.sort((a, b) => a.ts - b.ts).forEach((r) => {
    const p = S.plants.find((x) => x.id === r.plantId);
    const icon = p ? p.icon : "🌱";
    const name = p ? p.name : "（已删除）";
    const item = document.createElement("div");
    item.className = "today-log-item";
    item.innerHTML = `
      <span class="tli-icon">${icon}</span>
      <span class="tli-name">${esc(name)}</span>
      <span class="tli-time">${fmtTime(r.ts)}</span>
    `;
    log.appendChild(item);
  });
}

/* ===== 渲染：日历 ============================== */
function renderCalendar() {
  const y = S.viewY, m = S.viewM;
  $("calYm").textContent = `${y} 年 ${m + 1} 月`;

  const first = new Date(y, m, 1);
  const startW = first.getDay();
  const daysInM = new Date(y, m + 1, 0).getDate();
  const prevDays = new Date(y, m, 0).getDate();
  const today = todayKey();

  const byDate = {};
  S.records.forEach((r) => {
    if (!byDate[r.dateKey]) byDate[r.dateKey] = 0;
    byDate[r.dateKey]++;
  });

  const grid = $("calGrid");
  grid.innerHTML = "";

  for (let i = startW - 1; i >= 0; i--) {
    const cell = document.createElement("div");
    cell.className = "cal-day empty";
    cell.textContent = prevDays - i;
    grid.appendChild(cell);
  }

  for (let d = 1; d <= daysInM; d++) {
    const key = `${y}-${pad(m + 1)}-${pad(d)}`;
    const cell = document.createElement("div");
    cell.className = "cal-day";
    if (key === today) cell.classList.add("today");
    if (byDate[key]) cell.classList.add("has");
    if (key === S.selectedDate) cell.classList.add("on");

    const count = byDate[key] || 0;
    const dots = Array.from({ length: Math.min(count, 3) }, () => '<span class="cd-dot"></span>').join("");

    cell.innerHTML = `<span>${d}</span>${count ? `<span class="cd-dots">${dots}</span>` : ""}`;
    cell.addEventListener("click", () => {
      S.selectedDate = key;
      renderCalendar();
      renderDayPanel();
    });
    grid.appendChild(cell);
  }

  const total = startW + daysInM;
  const trailing = (7 - (total % 7)) % 7;
  for (let i = 1; i <= trailing; i++) {
    const cell = document.createElement("div");
    cell.className = "cal-day empty";
    cell.textContent = i;
    grid.appendChild(cell);
  }
}

function renderDayPanel() {
  const panel = $("dayPanel");
  const key = S.selectedDate;
  if (!key) { panel.hidden = true; return; }

  const recs = S.records.filter((r) => r.dateKey === key).sort((a, b) => a.ts - b.ts);
  $("dayPanelHead").textContent = `${key} · ${recs.length} 条记录`;

  const body = $("dayPanelBody");
  if (!recs.length) {
    body.innerHTML = `<div style="font-size:13px;color:var(--ink-3);text-align:center;padding:10px;">这一天没有记录 🌙</div>`;
  } else {
    body.innerHTML = "";
    recs.forEach((r) => {
      const p = S.plants.find((x) => x.id === r.plantId);
      const item = document.createElement("div");
      item.className = "dp-item";
      item.innerHTML = `
        <span class="dp-icon">${p ? p.icon : "🌱"}</span>
        <div class="dp-info">
          <div class="dp-pname">${esc(p ? p.name : "（已删除）")}</div>
          <div class="dp-time">${fmtTime(r.ts)}</div>
          ${r.note ? `<div class="dp-note">${esc(r.note)}</div>` : ""}
        </div>
        ${r.photo ? `<img class="dp-img" src="${r.photo}" alt="" />` : ""}
      `;
      body.appendChild(item);
    });
  }
  panel.hidden = false;
}

/* ===== 渲染：历史记录 ============================== */
function renderHistory() {
  const list = $("historyList");
  const empty = $("emptyState");
  const sorted = [...S.records].sort((a, b) => b.ts - a.ts).slice(0, 15);

  if (!sorted.length) {
    list.innerHTML = "";
    empty.hidden = false;
    return;
  }
  empty.hidden = true;
  list.innerHTML = "";
  sorted.forEach((r) => {
    const p = S.plants.find((x) => x.id === r.plantId);
    const li = document.createElement("li");
    li.className = "hi";
    li.innerHTML = `
      <span class="hi-icon">${p ? p.icon : "🌱"}</span>
      <div class="hi-body">
        <div class="hi-head">
          <span class="hi-name">${esc(p ? p.name : "（已删除）")}</span>
          <span class="hi-time">${fmtFull(r.ts)}</span>
        </div>
        ${r.status ? `<span class="hi-tag">${esc(r.status)}</span>` : ""}
        ${r.note ? `<div class="hi-note">${esc(r.note)}</div>` : ""}
      </div>
      ${r.photo ? `<img class="hi-img" src="${r.photo}" alt="" />` : ""}
    `;
    list.appendChild(li);
  });
}

/* ===== 渲染：预设植物 ============================== */
function renderPresets() {
  const grid = $("presetGrid");
  grid.innerHTML = "";
  PRESET_PLANTS.forEach((p) => {
    const btn = document.createElement("button");
    btn.className = "preset-btn";
    btn.innerHTML = `<span class="pi">${p.icon}</span><span class="pn">${p.name}</span>`;
    btn.addEventListener("click", () => {
      S.plants.push({ id: uid(), name: p.name, icon: p.icon, ts: Date.now() });
      save();
      $("presetWrap").hidden = true;
      renderPlantList();
      renderTodayStats();
      showToast(`已加入「${p.name}」🌿`);
    });
    grid.appendChild(btn);
  });
}

/* ===== 动作：提交记录 ============================== */
async function handleRecord() {
  if (!S.selectedId) { showToast("请先从左侧选择一株植物"); return; }

  const btn = $("btnRecord");
  btn.classList.add("rippled");
  setTimeout(() => btn.classList.remove("rippled"), 600);

  const now = new Date();
  const rec = {
    id: uid(),
    plantId: S.selectedId,
    ts: now.getTime(),
    dateKey: dk(now),
    status: S.selectedStatus.join(" "),
    note: $("noteInput").value.trim(),
    photo: null,
  };

  const fileInput = $("photoInput");
  if (fileInput.files && fileInput.files[0]) {
    try { rec.photo = await compressImg(fileInput.files[0]); }
    catch (e) { showToast("图片处理失败"); }
  }

  S.records.push(rec);
  save();

  // reset
  S.selectedStatus = [];
  $("noteInput").value = "";
  clearPhoto();
  S.selectedDate = dk(now);
  S.viewY = now.getFullYear();
  S.viewM = now.getMonth();

  renderStatusGrid();
  renderPlantList();
  renderSelectedPlant();
  renderTodayStats();
  renderCalendar();
  renderDayPanel();
  renderHistory();

  const p = S.plants.find((x) => x.id === S.selectedId);
  showToast(`已记录「${p ? p.name : ""}」· ${fmtTime(rec.ts)} 💧`);
}

function clearPhoto() {
  S.pendingPhoto = null;
  $("photoInput").value = "";
  $("photoThumb").hidden = true;
  $("thumbImg").src = "";
}

/* ===== 全量渲染 ============================== */
function renderAll() {
  renderPlantList();
  renderSelectedPlant();
  renderStatusGrid();
  renderTodayStats();
  renderCalendar();
  if (S.selectedDate) renderDayPanel();
  renderHistory();
}

/* ===== 事件绑定 ============================== */
function bind() {
  $("btnAddPlant").addEventListener("click", () => {
    const wrap = $("presetWrap");
    wrap.hidden = !wrap.hidden;
  });

  $("btnConfirm").addEventListener("click", () => {
    const name = $("customName").value.trim();
    if (!name) { showToast("请输入植物名称"); return; }
    S.plants.push({ id: uid(), name, icon: "🌱", ts: Date.now() });
    $("customName").value = "";
    $("presetWrap").hidden = true;
    save();
    renderPlantList();
    renderTodayStats();
    showToast(`已加入「${name}」🌿`);
  });

  $("btnRecord").addEventListener("click", handleRecord);

  $("photoInput").addEventListener("change", async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      const data = await compressImg(file);
      S.pendingPhoto = data;
      $("thumbImg").src = data;
      $("photoThumb").hidden = false;
    } catch (err) { showToast("读取图片失败"); }
  });

  $("thumbRm").addEventListener("click", clearPhoto);

  $("prevM").addEventListener("click", () => {
    S.viewM--;
    if (S.viewM < 0) { S.viewM = 11; S.viewY--; }
    renderCalendar();
    if (S.selectedDate) renderDayPanel();
  });

  $("nextM").addEventListener("click", () => {
    S.viewM++;
    if (S.viewM > 11) { S.viewM = 0; S.viewY++; }
    renderCalendar();
    if (S.selectedDate) renderDayPanel();
  });

  $("btnClear").addEventListener("click", () => {
    if (!confirm("确认清空所有植物与记录？")) return;
    S.plants = [];
    S.records = [];
    S.selectedId = null;
    S.selectedDate = null;
    save();
    renderAll();
    showToast("已清空");
  });
}

/* ===== 启动 ============================== */
function init() {
  const existed = load();
  if (!existed) seed();
  $("topDate").textContent = topDateLabel();
  renderPresets();
  bind();
  renderAll();
  S.selectedDate = todayKey();
  renderCalendar();
  renderDayPanel();
}

document.addEventListener("DOMContentLoaded", init);
