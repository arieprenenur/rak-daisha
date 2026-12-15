// =========================================================================
// MAIN CONTROLLER - WIP PACKAGING CONTROL (PT. KBI - DARK TELEMETRY UI)
// =========================================================================
import { APP_CONFIG } from "./config.js";
import { Api } from "./api.js";
import { AuthState, openLoginModal, closeLoginModal, switchLoginMode, submitLogin, logoutUser } from "./auth.js";
import { startCameraStream, stopCameraStream, setScannerPaused, toggleTorch, decodeQrFromImageFile } from "./scanner.js";
import { showToast, triggerFeedback, getStatusBadgeHTML, getActivityBadgeHTML, getAgingLabel } from "./ui.js";

const isMobileDevice = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent) || window.innerWidth < 768;
const DEFAULT_STATIONS = ["Empty Area", "Storage WIP", "Storage FG", "Part NG"];

let cachedDb = { packaging: [], stations: [], users: [], logs: [] };
let currentPage = "monitor";
let monitorPlantFilter = "ALL";
let deferredPrompt = null;

// State Transaksi Harian (Scan Packaging)
let selectedTxType = "";
let scanBehaviorMode = "single";
let isProcessingTx = false;
let txSessionHistory = [];

// State Stock Opname
let opnameSession = {
  active: false,
  plant: "Plant-1",
  station: "Empty Area",
  scannedList: [],
  pendingMismatch: null
};
let isProcessingOpname = false;

// =========================================================================
// INISIALISASI PWA & EVENT GLOBAL
// =========================================================================
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  deferredPrompt = e;
});

document.addEventListener("DOMContentLoaded", async () => {
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("/sw.js").catch(() => {});
  }

  if (APP_CONFIG.APP_MODE === "preview") {
    document.getElementById("previewModeBanner")?.classList.remove("hidden");
  }

  renderNavigation();
  await syncAllData();
  navigateTo("monitor");
  startAutoRefreshLoop();
  if (window.lucide) window.lucide.createIcons();
});

function startAutoRefreshLoop() {
  let sec = APP_CONFIG.AUTO_REFRESH_SECONDS;
  setInterval(async () => {
    if (currentPage !== "monitor") return;
    sec--;
    const el = document.getElementById("autoSyncCountdown");
    if (el) el.innerText = `${sec}s`;
    if (sec <= 0) {
      sec = APP_CONFIG.AUTO_REFRESH_SECONDS;
      await syncAllData(true);
    }
  }, 1000);
}

async function syncAllData(silent = false) {
  const icon = document.getElementById("globalSyncIcon");
  if (icon) icon.classList.add("animate-spin");
  try {
    cachedDb = await Api.getAllData();
    renderMonitorPage();
    renderMasterDataTables();
    renderAuditLogsTable();
    if (!silent) showToast("Data berhasil disinkronkan!");
  } catch (e) {
    showToast("Gagal memuat data: " + e.message, "error");
  } finally {
    if (icon) icon.classList.remove("animate-spin");
  }
}

// =========================================================================
// NAVIGASI RESPONSIF (SLIM ICON SIDEBAR DESKTOP & FLOATING BOTTOM NAV)
// =========================================================================
function renderNavigation() {
  const deskNav = document.getElementById("desktopNavList");
  const mobNav = document.getElementById("mobileBottomNav");
  if (!deskNav || !mobNav) return;

  const items = [
    { id: "monitor", label: "Live Monitor", icon: "home", public: true },
    { id: "scanner", label: "Scan", icon: "qr-code", public: false },
    { id: "opname", label: "Opname", icon: "clipboard-check", public: false },
    { id: "master", label: "Master", icon: "database", adminOnly: true },
    { id: "logs", label: "Audit Log", icon: "history", public: true }
  ];

  deskNav.innerHTML = "";
  mobNav.innerHTML = "";

  items.forEach((item) => {
    if (item.adminOnly && (!AuthState.isLoggedIn || AuthState.role.toLowerCase() !== "admin")) return;

    const lockDot = !item.public && !AuthState.isLoggedIn
      ? '<span class="w-1.5 h-1.5 rounded-full bg-amber-400 absolute top-2 right-2"></span>'
      : "";

    deskNav.innerHTML += `
      <button onclick="App.navigateTo('${item.id}')" id="desk-nav-${item.id}" title="${item.label}"
        class="desk-nav-item relative w-11 h-11 rounded-xl text-slate-400 hover:text-white hover:bg-[#1E2530] flex items-center justify-center transition">
        <i data-lucide="${item.icon}" class="w-5 h-5"></i>
        ${lockDot}
      </button>`;

    mobNav.innerHTML += `
      <button onclick="App.navigateTo('${item.id}')" id="mob-nav-${item.id}"
        class="mob-nav-item flex-1 min-h-[44px] py-1.5 rounded-xl flex flex-col items-center justify-center gap-1 text-slate-400 transition">
        <i data-lucide="${item.icon}" class="w-5 h-5"></i>
        <span class="text-[10px] font-bold leading-none">${item.label}</span>
      </button>`;
  });

  const authBoxDesk = document.getElementById("sidebarAuthBox");
  const authBtnMob = document.getElementById("mobileAuthBtn");

  if (AuthState.isLoggedIn) {
    if (authBoxDesk) {
      authBoxDesk.innerHTML = `
        <button onclick="App.handleLogout()" title="Logout (${AuthState.username} • ${AuthState.role})"
          class="w-10 h-10 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-400 flex items-center justify-center transition">
          <i data-lucide="log-out" class="w-4 h-4"></i>
        </button>`;
    }
    if (authBtnMob) {
      authBtnMob.innerHTML = `
        <button onclick="App.handleLogout()" class="h-9 px-3 bg-rose-500/15 border border-rose-500/30 text-rose-300 rounded-xl text-xs font-extrabold flex items-center gap-1.5">
          <i data-lucide="log-out" class="w-3.5 h-3.5"></i> ${AuthState.username}
        </button>`;
    }
  } else {
    if (authBoxDesk) {
      authBoxDesk.innerHTML = `
        <button onclick="App.openLogin('operator')" title="Login Operator / Admin"
          class="w-10 h-10 rounded-xl bg-[#F22B00] hover:bg-[#d92600] text-white flex items-center justify-center shadow-md transition">
          <i data-lucide="log-in" class="w-4 h-4"></i>
        </button>`;
    }
    if (authBtnMob) {
      authBtnMob.innerHTML = `
        <button onclick="App.openLogin('operator')" class="h-9 px-3 bg-[#F22B00] text-white rounded-xl text-xs font-extrabold flex items-center gap-1.5">
          <i data-lucide="log-in" class="w-3.5 h-3.5"></i> Login
        </button>`;
    }
  }

  if (window.lucide) window.lucide.createIcons();
}

function navigateTo(pageId) {
  if ((pageId === "scanner" || pageId === "opname" || pageId === "master") && !AuthState.isLoggedIn) {
    openLoginModal(pageId === "master" ? "admin" : "operator");
    return;
  }
  if (pageId === "master" && AuthState.role.toLowerCase() !== "admin") {
    showToast("Halaman Master Data khusus Admin!", "error");
    return;
  }

  stopCameraStream();
  currentPage = pageId;

  document.querySelectorAll(".app-section").forEach((el) => el.classList.add("hidden"));
  const target = document.getElementById(`section-${pageId}`);
  if (target) target.classList.remove("hidden");

  document.querySelectorAll(".desk-nav-item").forEach((el) => {
    el.className = "desk-nav-item relative w-11 h-11 rounded-xl text-slate-400 hover:text-white hover:bg-[#1E2530] flex items-center justify-center transition";
  });
  const activeDesk = document.getElementById(`desk-nav-${pageId}`);
  if (activeDesk) {
    activeDesk.className = "desk-nav-item relative w-11 h-11 rounded-xl bg-[#F22B00]/15 text-[#F22B00] border border-[#F22B00]/40 flex items-center justify-center shadow-xs transition";
  }

  document.querySelectorAll(".mob-nav-item").forEach((el) => {
    el.className = "mob-nav-item flex-1 min-h-[44px] py-1.5 rounded-xl flex flex-col items-center justify-center gap-1 text-slate-400 transition";
  });
  const activeMob = document.getElementById(`mob-nav-${pageId}`);
  if (activeMob) {
    activeMob.className = "mob-nav-item flex-1 min-h-[44px] py-1.5 rounded-xl flex flex-col items-center justify-center gap-1 text-[#F22B00] bg-[#F22B00]/10 transition";
  }

  const pageMeta = {
    monitor: ["KPI • Live Monitor", "Monitoring sebaran packaging PT. KBI Plant-1, Plant-2 & Abnormality Customer"],
    scanner: ["Scan Packaging", "Transfer antar-plant (Plant-1 ⇄ Plant-2), Abnormality Customer & Selesai Repair"],
    opname: ["Stock Opname", "Verifikasi fisik detail per station (Empty Area, Storage WIP, Storage FG, Part NG)"],
    master: ["Master Data & QR", "Kelola database packaging, station opname, pengguna & cetak label QR"],
    logs: ["Audit Log", "Riwayat kronologis transfer antar-plant, abnormality, repair & hasil Stock Opname"]
  };
  if (pageMeta[pageId]) {
    const titleEl = document.getElementById("headerPageTitle");
    const subEl = document.getElementById("headerPageSubtitle");
    if (titleEl) titleEl.innerText = pageMeta[pageId][0];
    if (subEl) subEl.innerText = pageMeta[pageId][1];
  }

  if (pageId === "opname") {
    populateOpnameStations();
  }
  if (pageId === "master") {
    renderMasterDataTables();
    updateAutoPackagingId();
  }
}

// =========================================================================
// MENU 1: LIVE MONITOR PACKAGING & DETAIL KLIK CARD
// =========================================================================
function setMonitorPlantFilter(plant) {
  monitorPlantFilter = plant;
  ["ALL", "Plant-1", "Plant-2"].forEach((p) => {
    const btn = document.getElementById(`filterPlant-${p}`);
    if (!btn) return;
    btn.className = p === plant
      ? "h-8 px-3.5 rounded-lg font-bold text-xs bg-[#F22B00] text-white shadow-xs transition"
      : "h-8 px-3.5 rounded-lg font-semibold text-xs bg-[#161B22] text-slate-300 border border-slate-700 hover:border-slate-500 transition";
  });
  renderMonitorPage();
}

function groupPackagingByKey(items, keyFn) {
  const map = new Map();
  items.forEach((item) => {
    const k = (keyFn(item) || "Tidak Diketahui").trim() || "Tidak Diketahui";
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(item[0]);
  });
  return Array.from(map.entries())
    .map(([groupName, ids]) => ({ groupName, ids, count: ids.length }))
    .sort((a, b) => b.count - a.count || a.groupName.localeCompare(b.groupName));
}

function renderGroupedDetailHtml(groups, badgeColorClass = "bg-[#F22B00] text-white") {
  if (!groups.length) {
    return '<p class="text-xs text-slate-400 italic text-center py-6">Tidak ada data unit pada kategori ini.</p>';
  }
  return groups.map((g) => `
    <div class="p-3.5 rounded-xl bg-[#161B22] border border-slate-700/80 space-y-2.5">
      <div class="flex items-center justify-between gap-2">
        <span class="font-bold text-white text-xs">${g.groupName}</span>
        <span class="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold tabular-nums ${badgeColorClass}">${g.count} Unit</span>
      </div>
      <div class="flex flex-wrap gap-1.5">
        ${g.ids.map((id) => `<span class="px-2 py-1 rounded-lg bg-[#1E2530] border border-slate-700 font-bold text-[11px] text-slate-200 tabular-nums">${id}</span>`).join("")}
      </div>
    </div>
  `).join("");
}

function openCardDetail(cardType) {
  const allPack = cachedDb.packaging || [];
  const modal = document.getElementById("cardDetailModal");
  const titleEl = document.getElementById("cardDetailTitle");
  const subEl = document.getElementById("cardDetailSubtitle");
  const bodyEl = document.getElementById("cardDetailBody");
  if (!modal || !titleEl || !subEl || !bodyEl) return;

  if (cardType === "plant1") {
    const items = allPack.filter((p) => p[3] === "Normal" && p[2] === "Plant-1");
    titleEl.innerText = `Detail Plant-1 (KBI-1) — ${items.length} Unit`;
    subEl.innerText = "Rincian jumlah dan nomor rak normal per station di Plant-1";
    bodyEl.innerHTML = renderGroupedDetailHtml(groupPackagingByKey(items, (p) => p[5] || "Tanpa Station"), "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40");
  } else if (cardType === "plant2") {
    const items = allPack.filter((p) => p[3] === "Normal" && p[2] === "Plant-2");
    titleEl.innerText = `Detail Plant-2 (KBI-2) — ${items.length} Unit`;
    subEl.innerText = "Rincian jumlah dan nomor rak normal per station di Plant-2";
    bodyEl.innerHTML = renderGroupedDetailHtml(groupPackagingByKey(items, (p) => p[5] || "Tanpa Station"), "bg-indigo-500/20 text-indigo-300 border border-indigo-400/40");
  } else if (cardType === "abnormality") {
    const items = allPack.filter((p) => p[3] === "Abnormality");
    titleEl.innerText = `Detail Abnormality — ${items.length} Unit`;
    subEl.innerText = "Rincian lokasi (Opuco / Customer / Supplier) dan nomor rak";
    bodyEl.innerHTML = renderGroupedDetailHtml(groupPackagingByKey(items, (p) => p[4] || "Lokasi Tidak Tercatat"), "bg-amber-500/20 text-amber-300 border border-amber-500/40");
  } else if (cardType === "ng") {
    const items = allPack.filter((p) => p[3] === "Rusak" || p[3] === "Repair" || p[3] === "Hilang");
    titleEl.innerText = `Detail Rusak / Hilang — ${items.length} Unit`;
    subEl.innerText = "Rincian status, lokasi, dan nomor rak yang rusak atau hilang";
    bodyEl.innerHTML = renderGroupedDetailHtml(
      groupPackagingByKey(items, (p) => `${p[3]} • ${p[4] || "-"}`),
      "bg-rose-500/20 text-rose-300 border border-rose-500/40"
    );
  } else {
    titleEl.innerText = `Detail Semua Packaging — ${allPack.length} Unit`;
    subEl.innerText = "Rincian jumlah dan nomor unit berdasarkan status & lokasi";
    bodyEl.innerHTML = renderGroupedDetailHtml(
      groupPackagingByKey(allPack, (p) => `${p[3]} • ${p[4] || p[2] || "-"}`),
      "bg-[#F22B00] text-white"
    );
  }

  modal.classList.remove("hidden");
  if (window.lucide) window.lucide.createIcons();
}

function closeCardDetailModal() {
  const modal = document.getElementById("cardDetailModal");
  if (modal) modal.classList.add("hidden");
}

function renderMonitorPage() {
  const allPack = cachedDb.packaging || [];
  let countP1 = 0, countP2 = 0, countAbn = 0, countNg = 0;

  allPack.forEach((p) => {
    if (p[3] === "Normal" && p[2] === "Plant-1") countP1++;
    else if (p[3] === "Normal" && p[2] === "Plant-2") countP2++;
    else if (p[3] === "Abnormality") countAbn++;
    else if (p[3] === "Rusak" || p[3] === "Repair" || p[3] === "Hilang") countNg++;
  });

  document.getElementById("kpiPlant1").innerText = countP1;
  document.getElementById("kpiPlant2").innerText = countP2;
  document.getElementById("kpiAbnormality").innerText = countAbn;
  document.getElementById("kpiRusakHilang").innerText = countNg;
  document.getElementById("kpiTotalUnit").innerText = `${allPack.length} Unit`;

  // Update indikator SLA pada Card 3 (Abnormality)
  const abnItems = allPack.filter((p) => p[3] === "Abnormality");
  const abnTopLoc = document.getElementById("kpiAbnTopLoc");
  const abnSlaLabel = document.getElementById("kpiAbnSlaLabel");
  const abnSlaBar = document.getElementById("kpiAbnSlaBar");
  const abnSlaBadge = document.getElementById("kpiAbnSlaBadge");

  if (abnItems.length === 0) {
    if (abnTopLoc) abnTopLoc.innerText = "Tidak ada abnormality aktif";
    if (abnSlaLabel) abnSlaLabel.innerText = "0%";
    if (abnSlaBar) {
      abnSlaBar.style.width = "0%";
      abnSlaBar.className = "h-full bg-emerald-400 rounded-full transition-all duration-500";
    }
    if (abnSlaBadge) abnSlaBadge.classList.add("hidden");
  } else {
    const groupedAbn = groupPackagingByKey(abnItems, (p) => p[4] || "Customer");
    const summaryText = groupedAbn.slice(0, 2).map((g) => `${g.groupName}: ${g.count}`).join(" • ");
    const maxDays = abnItems.reduce((mx, item) => {
      const ts = Number(item[6]) || Date.parse(String(item[6] || "")) || Date.now();
      const d = Math.max(0, Math.floor((Date.now() - ts) / 86400000));
      return Math.max(mx, d);
    }, 0);
    const pct = Math.min(100, Math.max(20, Math.round((maxDays / APP_CONFIG.SLA_CUSTOMER_DAYS) * 100)));
    if (abnTopLoc) abnTopLoc.innerText = summaryText;
    if (abnSlaLabel) abnSlaLabel.innerText = `Max ${maxDays}d / ${APP_CONFIG.SLA_CUSTOMER_DAYS}d`;
    if (abnSlaBar) {
      abnSlaBar.style.width = `${pct}%`;
      abnSlaBar.className = `h-full rounded-full transition-all duration-500 ${maxDays >= 7 ? "bg-rose-500" : maxDays >= 3 ? "bg-amber-400" : "bg-emerald-400"}`;
    }
    if (abnSlaBadge) abnSlaBadge.classList.remove("hidden");
  }

  // Kartu Posisi Opname Split:
  // Empty Area = Hijau | Storage WIP = Kuning | Storage FG = Biru | Part NG = Merah
  const buildStationBreakdown = (plantName, containerId) => {
    const el = document.getElementById(containerId);
    if (!el) return;

    const stationMeta = [
      { name: "Empty Area", dot: "bg-emerald-400", bar: "bg-emerald-500 text-slate-950" },
      { name: "Storage WIP", dot: "bg-amber-400", bar: "bg-amber-400 text-slate-950" },
      { name: "Storage FG", dot: "bg-blue-400", bar: "bg-blue-500 text-white" },
      { name: "Part NG", dot: "bg-rose-500", bar: "bg-rose-500 text-white" }
    ];

    const counts = stationMeta.map((m) => {
      const tag = `${plantName} | ${m.name}`;
      const cnt = allPack.filter(
        (p) => p[3] === "Normal" && p[2] === plantName && (p[5] || "").toLowerCase() === tag.toLowerCase()
      ).length;
      return { ...m, count: cnt };
    });

    const total = counts.reduce((acc, c) => acc + c.count, 0);
    const activeTotal = counts.slice(0, 3).reduce((acc, c) => acc + c.count, 0);
    const readyPct = total > 0 ? Math.round((activeTotal / total) * 100) : 0;

    const barSegments = total === 0
      ? '<div class="w-full h-full bg-slate-800 flex items-center justify-center text-[11px] font-bold text-slate-500">0 Unit</div>'
      : counts.map((c) => {
          if (c.count <= 0) return "";
          const wPct = Math.max(8, (c.count / total) * 100);
          return `<div style="width:${wPct}%" class="h-full ${c.bar} flex items-center justify-center text-[11px] font-extrabold tabular-nums px-1 truncate" title="${c.name}: ${c.count} Unit">${c.count}</div>`;
        }).join("");

    const legendRows = counts.map((c) => `
      <div class="flex items-center justify-between text-xs py-0.5">
        <span class="flex items-center gap-2 text-slate-300 font-medium">
          <span class="w-2.5 h-2.5 rounded-xs ${c.dot} shrink-0"></span>
          <span>${c.name}</span>
        </span>
        <span class="font-bold text-white tabular-nums">${c.count}</span>
      </div>
    `).join("");

    el.innerHTML = `
      <div class="grid grid-cols-1 sm:grid-cols-12 gap-4 items-center pt-1">
        <div class="sm:col-span-7 space-y-2.5">
          <div class="w-full h-7 rounded-lg bg-[#161B22] border border-slate-700/80 overflow-hidden flex items-center">
            ${barSegments}
          </div>
          <div class="flex items-center justify-between text-xs">
            <span class="text-slate-400 font-medium">Total Teropname</span>
            <span class="font-extrabold text-white tabular-nums">${total} Unit <span class="text-slate-400 font-semibold">(${readyPct}%)</span></span>
          </div>
        </div>
        <div class="sm:col-span-5 sm:border-l sm:border-slate-700/70 sm:pl-4 space-y-1">
          <p class="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-1">Station:</p>
          ${legendRows}
        </div>
      </div>
    `;
  };

  buildStationBreakdown("Plant-1", "breakdownPlant1");
  buildStationBreakdown("Plant-2", "breakdownPlant2");

  // Tabel Monitoring Real-Time
  const q = (document.getElementById("monitorSearchInput")?.value || "").toLowerCase();
  const statusFilter = document.getElementById("monitorStatusFilter")?.value || "";

  const filtered = allPack.filter((p) => {
    const matchPlant = monitorPlantFilter === "ALL" || p[2] === monitorPlantFilter;
    const matchStatus = !statusFilter || p[3] === statusFilter;
    const matchQuery = !q || p.join(" ").toLowerCase().includes(q);
    return matchPlant && matchStatus && matchQuery;
  });

  const tbody = document.getElementById("monitorTableBody");
  if (!tbody) return;
  if (filtered.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" class="py-10 text-center text-slate-500 italic">Belum ada data packaging yang sesuai filter.</td></tr>';
  } else {
    tbody.innerHTML = filtered.map((p) => `
      <tr class="hover:bg-[#262F3D]/70 transition">
        <td class="py-3 px-3 font-bold text-white tabular-nums">${p[0]}</td>
        <td class="py-3 px-2 text-slate-300 font-medium">${p[1]}</td>
        <td class="py-3 px-2">${getStatusBadgeHTML(p[3])}</td>
        <td class="py-3 px-2 font-semibold text-slate-200">${p[4]}</td>
        <td class="py-3 px-2 text-xs text-slate-300 font-semibold">${p[5] || "-"}</td>
        <td class="py-3 px-3">${getAgingLabel(p[6], p[3], p[5] || p[4] || "")}</td>
      </tr>
    `).join("");
  }
}

// =========================================================================
// MENU 2: SCAN PACKAGING (TRANSFER PLANT, ABNORMALITY & SELESAI REPAIR)
// =========================================================================
function selectTransactionAction(txType) {
  selectedTxType = txType;
  document.querySelectorAll(".tx-action-btn").forEach((btn) => {
    const btnTx = btn.getAttribute("data-tx");
    const isSel = btnTx === txType;
    const isP1ToP2 = btn.classList.contains("transfer-p1-to-p2");
    const isP2ToP1 = btn.classList.contains("transfer-p2-to-p1");
    const isFullSpan = btn.classList.contains("col-span-2");

    if (isP1ToP2) {
      btn.className = `tx-action-btn transfer-p1-to-p2 h-22 p-3 rounded-xl border border-blue-500/40 bg-blue-500/10 text-blue-200 font-extrabold text-xs flex flex-col items-center justify-center gap-1 transition ${isSel ? "ring-2 ring-[#F22B00] border-[#F22B00] scale-[1.02] shadow-lg" : ""}`;
    } else if (isP2ToP1) {
      btn.className = `tx-action-btn transfer-p2-to-p1 h-22 p-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-200 font-extrabold text-xs flex flex-col items-center justify-center gap-1 transition ${isSel ? "ring-2 ring-[#F22B00] border-[#F22B00] scale-[1.02] shadow-lg" : ""}`;
    } else if (isFullSpan) {
      btn.className = isSel
        ? "tx-action-btn col-span-2 h-14 p-3 rounded-xl border-2 border-[#F22B00] bg-[#F22B00]/15 text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-lg transition scale-[1.01]"
        : "tx-action-btn col-span-2 h-14 p-3 rounded-xl border border-slate-700 bg-[#161B22] text-slate-200 hover:border-rose-500/60 font-bold text-xs flex items-center justify-center gap-2 transition";
    } else {
      btn.className = isSel
        ? "tx-action-btn h-20 p-3 rounded-xl border-2 border-[#F22B00] bg-[#F22B00]/15 text-white font-extrabold text-xs flex flex-col items-center justify-center gap-1.5 shadow-lg transition scale-[1.01]"
        : "tx-action-btn h-20 p-3 rounded-xl border border-slate-700 bg-[#161B22] text-slate-200 hover:border-slate-500 font-bold text-xs flex flex-col items-center justify-center gap-1.5 transition";
    }
  });

  const custWrap = document.getElementById("txCustomerWrapper");
  const returnWrap = document.getElementById("txReturnPlantWrapper");
  const repairWrap = document.getElementById("txRepairWrapper");
  custWrap?.classList.add("hidden");
  returnWrap?.classList.add("hidden");
  repairWrap?.classList.add("hidden");

  if (txType === "Abnormality Customer") {
    custWrap?.classList.remove("hidden");
  } else if (txType === "Kembali ke Plant") {
    returnWrap?.classList.remove("hidden");
  } else if (txType === "Selesai Repair") {
    repairWrap?.classList.remove("hidden");
  }

  if (window.lucide) window.lucide.createIcons();
}

function setTxScanBehavior(mode) {
  scanBehaviorMode = mode;
  document.getElementById("btnTxSingle").className = mode === "single"
    ? "h-10 px-3 rounded-lg font-extrabold text-xs bg-[#F22B00] text-white flex items-center justify-center gap-1.5 transition"
    : "h-10 px-3 rounded-lg font-bold text-xs bg-[#1E2530] text-slate-300 border border-slate-700 flex items-center justify-center gap-1.5 transition";
  document.getElementById("btnTxBatch").className = mode === "batch"
    ? "h-10 px-3 rounded-lg font-extrabold text-xs bg-[#F22B00] text-white flex items-center justify-center gap-1.5 transition"
    : "h-10 px-3 rounded-lg font-bold text-xs bg-[#1E2530] text-slate-300 border border-slate-700 flex items-center justify-center gap-1.5 transition";
}

function startTransactionScan() {
  if (!selectedTxType) {
    showToast("Pilih jenis transaksi terlebih dahulu!", "error");
    return;
  }
  let targetLabel = selectedTxType;
  if (selectedTxType === "Abnormality Customer") {
    const cust = document.getElementById("txCustomerInput").value.trim();
    if (!cust) {
      showToast("Isi nama Customer tujuan abnormality!", "error");
      return;
    }
    targetLabel = `Abnormality ➔ ${cust}`;
  } else if (selectedTxType === "Kembali ke Plant") {
    const pl = document.getElementById("txReturnPlantSelect").value;
    targetLabel = `Kembali ➔ KBI ${pl}`;
  } else if (selectedTxType === "Selesai Repair") {
    const pl = document.getElementById("txRepairPlantSelect").value;
    const stn = document.getElementById("txRepairStationSelect").value;
    targetLabel = `Selesai Repair ➔ KBI ${pl} (${stn})`;
  }

  document.getElementById("txActiveBannerTitle").innerText = targetLabel;
  document.getElementById("txSetupCard").classList.add("hidden");
  document.getElementById("txScannerCard").classList.remove("hidden");
  txSessionHistory = [];
  renderTxSessionHistory();

  switchTxInputMode(isMobileDevice ? "camera" : "manual");
}

function stopTransactionScan() {
  stopCameraStream();
  document.getElementById("txScannerCard").classList.add("hidden");
  document.getElementById("txSetupCard").classList.remove("hidden");
}

function switchTxInputMode(mode) {
  const isCam = mode === "camera";
  document.getElementById("tabTxCam").className = isCam
    ? "h-10 rounded-lg font-extrabold text-xs bg-[#262F3D] text-white shadow-xs flex items-center justify-center gap-2 transition"
    : "h-10 rounded-lg font-bold text-xs text-slate-400 flex items-center justify-center gap-2 transition";
  document.getElementById("tabTxManual").className = !isCam
    ? "h-10 rounded-lg font-extrabold text-xs bg-[#262F3D] text-white shadow-xs flex items-center justify-center gap-2 transition"
    : "h-10 rounded-lg font-bold text-xs text-slate-400 flex items-center justify-center gap-2 transition";

  document.getElementById("txCameraBox").classList.toggle("hidden", !isCam);
  document.getElementById("txManualBox").classList.toggle("hidden", isCam);

  if (isCam) {
    startCameraStream({
      videoEl: document.getElementById("txVideoEl"),
      canvasEl: document.getElementById("txCanvasEl"),
      statusEl: document.getElementById("txCamStatus"),
      alertEl: document.getElementById("txCamAlert"),
      viewportEl: document.getElementById("txViewport"),
      onDetect: (code) => handleTxQrDetected(code)
    });
  } else {
    stopCameraStream();
    setTimeout(() => document.getElementById("txManualInput")?.focus(), 100);
  }
}

async function handleTxQrDetected(rawCode) {
  const code = (rawCode || "").trim().toUpperCase();
  if (!code || isProcessingTx) return;

  if (txSessionHistory.some((x) => x.id === code)) {
    isProcessingTx = true;
    triggerFeedback("error", `Gagal, ${code} sudah discan`);
    showToast(`${code} sudah tersimpan di sesi ini!`, "error");
    setTimeout(() => { isProcessingTx = false; }, 1600);
    return;
  }

  isProcessingTx = true;
  setScannerPaused(true);

  try {
    const val = await Api.validatePackaging(code);
    if (!val.success) {
      triggerFeedback("error", "QR tidak terdaftar");
      showToast(val.message, "error");
      setTimeout(() => { isProcessingTx = false; setScannerPaused(false); }, 1500);
      return;
    }

    if (selectedTxType === "Transfer ke Plant-2" && val.plantAktif === "Plant-2" && val.statusKondisi === "Normal") {
      triggerFeedback("error", "Rak sudah di Plant 2");
      showToast(`${code} saat ini sudah berada di KBI Plant-2!`, "error");
      setTimeout(() => { isProcessingTx = false; setScannerPaused(false); }, 1500);
      return;
    }
    if (selectedTxType === "Transfer ke Plant-1" && val.plantAktif === "Plant-1" && val.statusKondisi === "Normal") {
      triggerFeedback("error", "Rak sudah di Plant 1");
      showToast(`${code} saat ini sudah berada di KBI Plant-1!`, "error");
      setTimeout(() => { isProcessingTx = false; setScannerPaused(false); }, 1500);
      return;
    }

    let targetTujuan = "";
    let repairStation = "";
    if (selectedTxType === "Abnormality Customer") {
      targetTujuan = document.getElementById("txCustomerInput").value.trim();
    } else if (selectedTxType === "Kembali ke Plant") {
      targetTujuan = document.getElementById("txReturnPlantSelect").value;
    } else if (selectedTxType === "Selesai Repair") {
      if (!["Rusak", "Repair"].includes(String(val.statusKondisi || ""))) {
        triggerFeedback("error", "Status rak bukan rusak");
        showToast(`${code} berstatus '${val.statusKondisi}', hanya unit Rusak/Repair yang bisa Selesai Repair.`, "warning");
        setTimeout(() => { isProcessingTx = false; setScannerPaused(false); }, 1600);
        return;
      }
      targetTujuan = document.getElementById("txRepairPlantSelect").value;
      repairStation = document.getElementById("txRepairStationSelect").value;
    }

    const baseNotes = document.getElementById("txNotesInput").value.trim();
    const notes = selectedTxType === "Selesai Repair"
      ? [baseNotes, `Station: ${repairStation}`].filter(Boolean).join(" • ")
      : baseNotes;

    const saveRes = await Api.saveDailyTransaction(code, selectedTxType, targetTujuan, AuthState.username, notes);
    if (saveRes.success) {
      if (selectedTxType === "Selesai Repair") {
        const row = (cachedDb.packaging || []).find((p) => String(p[0]).toUpperCase() === code);
        if (row) {
          row[2] = targetTujuan;
          row[3] = "Normal";
          row[4] = `KBI ${targetTujuan}`;
          row[5] = `${targetTujuan} | ${repairStation}`;
          row[6] = "";
        }
      }
      triggerFeedback("success", `Oke, ${code} tersimpan`);
      showToast(saveRes.message || `${code} berhasil disimpan!`, "success");
      txSessionHistory.unshift({
        id: code,
        tx: selectedTxType === "Selesai Repair" ? `Selesai Repair ➔ ${targetTujuan} (${repairStation})` : selectedTxType,
        time: new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })
      });
      renderTxSessionHistory();
      await syncAllData(true);

      document.getElementById("txManualInput").value = "";
      if (scanBehaviorMode === "single") {
        isProcessingTx = false;
        stopTransactionScan();
      } else {
        setTimeout(() => { isProcessingTx = false; setScannerPaused(false); }, 1200);
      }
    } else {
      triggerFeedback("error", "Gagal menyimpan");
      showToast(saveRes.message, "error");
      setTimeout(() => { isProcessingTx = false; setScannerPaused(false); }, 1500);
    }
  } catch (e) {
    showToast("Error: " + e.message, "error");
    isProcessingTx = false;
    setScannerPaused(false);
  }
}

function renderTxSessionHistory() {
  const box = document.getElementById("txHistoryList");
  document.getElementById("txSessionCount").innerText = `${txSessionHistory.length} Unit`;
  if (!box) return;
  if (txSessionHistory.length === 0) {
    box.innerHTML = '<p class="text-xs text-slate-500 italic text-center py-4">Arahkan kamera ke QR Packaging — otomatis tersimpan.</p>';
    return;
  }
  box.innerHTML = txSessionHistory.map((item) => `
    <div class="flex items-center justify-between bg-emerald-500/10 border border-emerald-500/30 px-3.5 py-2.5 rounded-xl">
      <div>
        <p class="text-xs font-extrabold text-white">${item.id}</p>
        <p class="text-[10px] font-bold text-emerald-400">${item.tx}</p>
      </div>
      <span class="text-[10px] font-bold text-slate-400 tabular-nums">${item.time}</span>
    </div>
  `).join("");
}

// =========================================================================
// MENU 3: STOCK OPNAME (INVENTORY DETAIL PER STATION)
// =========================================================================
function populateOpnameStations() {
  const plant = document.getElementById("opnamePlantSelect").value;
  const stationSelect = document.getElementById("opnameStationSelect");
  const stations = (cachedDb.stations || []).filter((s) => s[1] === plant);

  if (stations.length === 0) {
    stationSelect.innerHTML = DEFAULT_STATIONS.map((st) => `<option value="${st}">${st}</option>`).join("");
  } else {
    stationSelect.innerHTML = stations.map((s) => `<option value="${s[2]}">${s[2]} (${s[0]})</option>`).join("");
  }
}

function startOpnameSession() {
  const plant = document.getElementById("opnamePlantSelect").value;
  const station = document.getElementById("opnameStationSelect").value;
  opnameSession = {
    active: true,
    plant,
    station,
    scannedList: [],
    pendingMismatch: null
  };

  document.getElementById("opnameSetupCard").classList.add("hidden");
  document.getElementById("opnameActiveCard").classList.remove("hidden");
  document.getElementById("opnameMismatchAlert").classList.add("hidden");
  document.getElementById("opnameSessionTitle").innerText = `KBI ${plant} ➔ ${station}`;

  renderOpnameReconciliation();
  switchOpnameInputMode(isMobileDevice ? "camera" : "manual");
}

function finishOpnameSession() {
  stopCameraStream();
  opnameSession.active = false;
  document.getElementById("opnameActiveCard").classList.add("hidden");
  document.getElementById("opnameSetupCard").classList.remove("hidden");
  showToast(`Sesi Stock Opname selesai (${opnameSession.scannedList.length} unit terverifikasi).`);
}

function switchOpnameInputMode(mode) {
  const isCam = mode === "camera";
  document.getElementById("tabOpCam").className = isCam
    ? "h-10 rounded-lg font-extrabold text-xs bg-[#262F3D] text-white shadow-xs flex items-center justify-center gap-2 transition"
    : "h-10 rounded-lg font-bold text-xs text-slate-400 flex items-center justify-center gap-2 transition";
  document.getElementById("tabOpManual").className = !isCam
    ? "h-10 rounded-lg font-extrabold text-xs bg-[#262F3D] text-white shadow-xs flex items-center justify-center gap-2 transition"
    : "h-10 rounded-lg font-bold text-xs text-slate-400 flex items-center justify-center gap-2 transition";

  document.getElementById("opCameraBox").classList.toggle("hidden", !isCam);
  document.getElementById("opManualBox").classList.toggle("hidden", isCam);

  if (isCam) {
    startCameraStream({
      videoEl: document.getElementById("opVideoEl"),
      canvasEl: document.getElementById("opCanvasEl"),
      statusEl: document.getElementById("opCamStatus"),
      alertEl: document.getElementById("opCamAlert"),
      viewportEl: document.getElementById("opViewport"),
      onDetect: (code) => handleOpnameQrDetected(code, false)
    });
  } else {
    stopCameraStream();
    setTimeout(() => document.getElementById("opManualInput")?.focus(), 100);
  }
}

async function handleOpnameQrDetected(rawCode, forceSync = false) {
  const code = (rawCode || "").trim().toUpperCase();
  if (!code || isProcessingOpname) return;

  if (!forceSync && opnameSession.scannedList.some((x) => x.id === code)) {
    isProcessingOpname = true;
    triggerFeedback("error", `${code} sudah diopname`);
    showToast(`${code} sudah masuk daftar opname sesi ini!`, "warning");
    setTimeout(() => { isProcessingOpname = false; }, 1500);
    return;
  }

  isProcessingOpname = true;
  setScannerPaused(true);

  try {
    const res = await Api.recordStockOpname(code, opnameSession.plant, opnameSession.station, AuthState.username, forceSync);
    if (res.success) {
      document.getElementById("opnameMismatchAlert").classList.add("hidden");
      opnameSession.pendingMismatch = null;
      triggerFeedback("success", `Cocok, ${code}`);
      showToast(res.message, "success");

      if (!opnameSession.scannedList.some((x) => x.id === code)) {
        opnameSession.scannedList.unshift({
          id: code,
          tipe: res.item?.tipePackaging || "-",
          synced: forceSync,
          time: new Date().toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })
        });
      }
      await syncAllData(true);
      renderOpnameReconciliation();
      document.getElementById("opManualInput").value = "";
      setTimeout(() => { isProcessingOpname = false; setScannerPaused(false); }, 1100);
    } else if (res.mismatch) {
      triggerFeedback("error", "Perhatian, selisih lokasi");
      opnameSession.pendingMismatch = code;
      document.getElementById("opnameMismatchText").innerText = res.message;
      document.getElementById("opnameMismatchAlert").classList.remove("hidden");
      isProcessingOpname = false;
    } else {
      triggerFeedback("error", "QR tidak terdaftar");
      showToast(res.message, "error");
      setTimeout(() => { isProcessingOpname = false; setScannerPaused(false); }, 1500);
    }
  } catch (e) {
    showToast("Error Opname: " + e.message, "error");
    isProcessingOpname = false;
    setScannerPaused(false);
  }
}

function confirmOpnameMismatchSync() {
  if (opnameSession.pendingMismatch) {
    const code = opnameSession.pendingMismatch;
    handleOpnameQrDetected(code, true);
  }
}

function dismissOpnameMismatch() {
  opnameSession.pendingMismatch = null;
  document.getElementById("opnameMismatchAlert").classList.add("hidden");
  setScannerPaused(false);
}

function renderOpnameReconciliation() {
  const targetTag = `${opnameSession.plant} | ${opnameSession.station}`;
  const expectedBySystem = (cachedDb.packaging || []).filter(
    (p) => p[3] === "Normal" && p[2] === opnameSession.plant && (p[5] || "").toLowerCase() === targetTag.toLowerCase()
  );

  const scannedIds = new Set(opnameSession.scannedList.map((x) => x.id));
  const missingItems = expectedBySystem.filter((p) => !scannedIds.has(p[0]));

  document.getElementById("opStatScanned").innerText = opnameSession.scannedList.length;
  document.getElementById("opStatExpected").innerText = expectedBySystem.length;
  document.getElementById("opStatMissing").innerText = missingItems.length;

  const listEl = document.getElementById("opScannedList");
  listEl.innerHTML = opnameSession.scannedList.length === 0
    ? '<p class="text-xs text-slate-500 italic text-center py-4">Belum ada rak di-scan pada station ini.</p>'
    : opnameSession.scannedList.map((x) => `
      <div class="flex items-center justify-between px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs">
        <div>
          <span class="font-extrabold text-white">${x.id}</span>
          <span class="text-[10px] text-slate-400 ml-1">(${x.tipe})</span>
          ${x.synced ? '<span class="ml-1.5 px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[9px] font-extrabold">Disinkronkan</span>' : ""}
        </div>
        <span class="text-[10px] font-bold text-emerald-400 tabular-nums">&check; ${x.time}</span>
      </div>
    `).join("");

  const missingEl = document.getElementById("opMissingList");
  missingEl.innerHTML = missingItems.length === 0
    ? '<p class="text-xs text-emerald-400 font-bold text-center py-3">Semua unit tercatat pada station ini sudah ditemukan!</p>'
    : missingItems.map((m) => `
      <div class="flex items-center justify-between px-3 py-2 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs">
        <span class="font-extrabold text-rose-300">${m[0]}</span>
        <span class="text-[10px] text-rose-400 font-semibold">${m[1]}</span>
      </div>
    `).join("");
}

// =========================================================================
// MENU 4: MASTER DATA & CETAK LABEL QR (KHUSUS ADMIN)
// =========================================================================
function switchMasterTab(tab) {
  ["packaging", "station", "user"].forEach((t) => {
    document.getElementById(`mTab-${t}`).className = t === tab
      ? "h-9 px-4 rounded-xl font-extrabold text-xs bg-[#F22B00] text-white shadow-xs shrink-0 transition"
      : "h-9 px-4 rounded-xl font-bold text-xs bg-[#1E2530] text-slate-300 border border-slate-700 shrink-0 transition";
    document.getElementById(`mView-${t}`).classList.toggle("hidden", t !== tab);
  });
}

async function updateAutoPackagingId() {
  const tipe = document.getElementById("newPackType").value.trim();
  if (!tipe) return;
  const res = await Api.getNextPackagingId(tipe);
  if (res.success) document.getElementById("newPackId").value = res.nextId;
}

async function handleAddPackaging() {
  const id = document.getElementById("newPackId").value.trim().toUpperCase();
  const tipe = document.getElementById("newPackType").value.trim();
  const plant = document.getElementById("newPackPlant").value;
  if (!id || !tipe) {
    showToast("Lengkapi Tipe dan ID Packaging!", "error");
    return;
  }
  const res = await Api.addPackaging(id, tipe, plant);
  showToast(res.message, res.success ? "success" : "error");
  if (res.success) {
    await syncAllData(true);
    updateAutoPackagingId();
  }
}

async function handleAddStation() {
  const id = document.getElementById("newStationId").value.trim();
  const plant = document.getElementById("newStationPlant").value;
  const nama = document.getElementById("newStationName").value.trim();
  const ket = document.getElementById("newStationNote").value.trim();
  if (!id || !nama) {
    showToast("Lengkapi ID Station dan Nama Station!", "error");
    return;
  }
  const res = await Api.addStation(id, plant, nama, ket);
  showToast(res.message, res.success ? "success" : "error");
  if (res.success) {
    document.getElementById("newStationId").value = "";
    document.getElementById("newStationName").value = "";
    document.getElementById("newStationNote").value = "";
    await syncAllData(true);
  }
}

async function handleAddUser() {
  const id = document.getElementById("newUserId").value.trim();
  const username = document.getElementById("newUserUsername").value.trim();
  const role = document.getElementById("newUserRole").value;
  const pin = document.getElementById("newUserPin").value.trim();
  const plant = document.getElementById("newUserPlant").value;
  if (!id || !username) {
    showToast("Lengkapi ID User dan Username!", "error");
    return;
  }
  if (role === "Admin" && !pin) {
    showToast("PIN wajib diisi untuk akun Admin!", "error");
    return;
  }
  const res = await Api.addUser(id, username, pin, role, plant);
  showToast(res.message, res.success ? "success" : "error");
  if (res.success) {
    document.getElementById("newUserId").value = "";
    document.getElementById("newUserUsername").value = "";
    document.getElementById("newUserPin").value = "";
    await syncAllData(true);
  }
}

function confirmDeleteRow(sheetName, keyId) {
  document.getElementById("confirmModalText").innerText = `Hapus permanen data '${keyId}' dari ${sheetName}?`;
  document.getElementById("btnConfirmAction").onclick = async () => {
    const res = await Api.deleteRow(sheetName, keyId);
    showToast(res.message, res.success ? "success" : "error");
    document.getElementById("confirmModal").classList.add("hidden");
    if (res.success) await syncAllData(true);
  };
  document.getElementById("confirmModal").classList.remove("hidden");
}

function renderMasterDataTables() {
  const packBody = document.getElementById("masterPackBody");
  if (packBody) {
    packBody.innerHTML = (cachedDb.packaging || []).map((p) => `
      <tr class="hover:bg-[#262F3D]/70">
        <td class="py-2.5 px-3"><input type="checkbox" class="qr-check w-4 h-4 accent-[#F22B00]" data-id="${p[0]}" data-tipe="${p[1]}" data-plant="${p[2]}" onchange="App.updateQrSelectedCount()"></td>
        <td class="py-2.5 px-2 font-bold text-white tabular-nums">${p[0]}</td>
        <td class="py-2.5 px-2 text-slate-300">${p[1]}</td>
        <td class="py-2.5 px-2 font-semibold text-slate-200">${p[2]}</td>
        <td class="py-2.5 px-2">${getStatusBadgeHTML(p[3])}</td>
        <td class="py-2.5 px-3 text-center">
          <div class="inline-flex gap-1">
            <button onclick="App.printQrLabels([{id:'${p[0]}',tipe:'${p[1]}',plant:'${p[2]}'}])" class="p-1.5 text-slate-300 hover:bg-slate-700 rounded-lg" title="Cetak QR"><i data-lucide="printer" class="w-4 h-4"></i></button>
            <button onclick="App.confirmDeleteRow('Master_Packaging','${p[0]}')" class="p-1.5 text-rose-400 hover:bg-rose-500/15 rounded-lg" title="Hapus"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
          </div>
        </td>
      </tr>
    `).join("");
  }

  const stBody = document.getElementById("masterStationBody");
  if (stBody) {
    stBody.innerHTML = (cachedDb.stations || []).map((s) => `
      <tr class="hover:bg-[#262F3D]/70">
        <td class="py-2.5 px-3 font-bold text-white">${s[0]}</td>
        <td class="py-2.5 px-2 font-bold text-slate-200">${s[1]}</td>
        <td class="py-2.5 px-2 font-bold text-indigo-300">${s[2]}</td>
        <td class="py-2.5 px-2 text-slate-400">${s[3]}</td>
        <td class="py-2.5 px-3 text-center">
          <button onclick="App.confirmDeleteRow('Master_Station','${s[0]}')" class="p-1.5 text-rose-400 hover:bg-rose-500/15 rounded-lg"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
        </td>
      </tr>
    `).join("");
  }

  const usrBody = document.getElementById("masterUserBody");
  if (usrBody) {
    usrBody.innerHTML = (cachedDb.users || []).map((u) => `
      <tr class="hover:bg-[#262F3D]/70">
        <td class="py-2.5 px-3 font-bold text-white">${u[0]}</td>
        <td class="py-2.5 px-2 font-bold text-slate-200">${u[1]}</td>
        <td class="py-2.5 px-2"><span class="px-2 py-0.5 rounded text-[10px] font-bold ${u[3] === "Admin" ? "bg-purple-500/20 text-purple-300 border border-purple-500/30" : "bg-emerald-500/20 text-emerald-300 border border-emerald-500/30"}">${u[3]}</span></td>
        <td class="py-2.5 px-2 font-semibold text-slate-300">${u[4] || "Plant-1"}</td>
        <td class="py-2.5 px-3 text-center">
          <button onclick="App.confirmDeleteRow('Master_User','${u[0]}')" class="p-1.5 text-rose-400 hover:bg-rose-500/15 rounded-lg"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
        </td>
      </tr>
    `).join("");
  }

  if (window.lucide) window.lucide.createIcons();
}

function toggleAllQrCheckboxes(masterCb) {
  document.querySelectorAll(".qr-check").forEach((cb) => { cb.checked = masterCb.checked; });
  updateQrSelectedCount();
}

function updateQrSelectedCount() {
  const n = document.querySelectorAll(".qr-check:checked").length;
  const el = document.getElementById("qrSelectedCount");
  if (el) el.innerText = n;
}

function printSelectedQrLabels() {
  const checked = Array.from(document.querySelectorAll(".qr-check:checked"));
  if (checked.length === 0) {
    showToast("Pilih minimal 1 unit packaging untuk dicetak!", "error");
    return;
  }
  const items = checked.map((cb) => ({
    id: cb.getAttribute("data-id"),
    tipe: cb.getAttribute("data-tipe"),
    plant: cb.getAttribute("data-plant")
  }));
  printQrLabels(items);
}

function printQrLabels(items) {
  const win = window.open("", "_blank", "width=840,height=680");
  if (!win) {
    showToast("Pop-up diblokir browser! Izinkan pop-up untuk mencetak label.", "error");
    return;
  }
  const cards = items.map((it, idx) => `
    <div class="qr-label size-a6">
      <div class="label-header">
        <span class="header-main">PT. KYORAKU BLOWMOLDING INDONESIA</span>
        <span class="header-sub">WIP PACKAGING CONTROL &bull; ${it.plant.toUpperCase()}</span>
      </div>
      <div id="qr-${idx}"></div>
      <div class="label-footer">
        <p class="label-id">${it.id}</p>
        <p class="label-type">${it.tipe}</p>
        <p class="label-meta">Cetak: ${new Date().toLocaleDateString("id-ID")}</p>
      </div>
    </div>
  `).join("");

  win.document.write(`<!DOCTYPE html>
<html>
<head>
  <title>Cetak Label QR WIP - PT. KBI</title>
  <style>
    body { font-family: system-ui, sans-serif; margin: 0; background: #161B22; display: flex; flex-direction: column; align-items: center; }
    .bar { position: sticky; top: 0; width: 100%; background: #11161D; color: #fff; padding: 14px 24px; border-bottom: 1px solid #2D3748; display: flex; justify-content: space-between; align-items: center; box-sizing: border-box; }
    .btn { background: #F22B00; color: #fff; border: none; padding: 10px 20px; border-radius: 8px; font-weight: 800; cursor: pointer; }
    select { padding: 8px 12px; border-radius: 8px; border: 1px solid #334155; background: #1E2530; color: #fff; font-weight: 700; }
    .grid { display: flex; flex-direction: column; gap: 20px; padding: 24px; }
    .qr-label { background: #fff; color: #0f172a; border: 1px solid #cbd5e1; border-radius: 10px; display: flex; flex-direction: column; align-items: center; justify-content: space-between; page-break-after: always; box-sizing: border-box; }
    .size-a6 { width: 105mm; height: 148mm; padding: 10mm 6mm; }
    .size-a5 { width: 148mm; height: 210mm; padding: 14mm 10mm; }
    .label-header { width: 100%; text-align: center; border-bottom: 2px solid #0f172a; padding-bottom: 6px; }
    .header-main { display: block; font-size: 10px; font-weight: 900; }
    .header-sub { font-size: 9px; font-weight: 800; color: #F22B00; }
    .label-footer { width: 100%; text-align: center; border-top: 2px solid #e2e8f0; padding-top: 8px; }
    .label-id { font-size: 22px; font-weight: 900; margin: 0; }
    .label-type { font-size: 12px; font-weight: 700; color: #475569; margin: 2px 0; }
    .label-meta { font-size: 8px; color: #94a3b8; margin: 0; }
    @media print {
      body { background: none; }
      .bar { display: none; }
      .grid { padding: 0; gap: 0; }
      .qr-label { border: none; border-radius: 0; }
    }
  </style>
  <script src="https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"><\/script>
</head>
<body>
  <div class="bar">
    <strong>Pratinjau Label QR (${items.length} Unit)</strong>
    <div style="display:flex;gap:10px;align-items:center;">
      <select onchange="changeSize(this.value)">
        <option value="A6" selected>Kertas A6 (105x148mm)</option>
        <option value="A5">Kertas A5 (148x210mm)</option>
      </select>
      <button class="btn" onclick="window.print()">Cetak Sekarang</button>
    </div>
  </div>
  <div class="grid">${cards}</div>
  <script>
    const items = ${JSON.stringify(items)};
    function renderQRs(sz) {
      items.forEach((it, i) => {
        const el = document.getElementById("qr-" + i);
        el.innerHTML = "";
        new QRCode(el, { text: it.id, width: sz, height: sz, correctLevel: QRCode.CorrectLevel.H });
      });
    }
    function changeSize(s) {
      document.querySelectorAll('.qr-label').forEach(l => l.className = 'qr-label ' + (s === 'A6' ? 'size-a6' : 'size-a5'));
      renderQRs(s === 'A6' ? 230 : 340);
    }
    renderQRs(230);
  <\/script>
</body>
</html>`);
  win.document.close();
}

// =========================================================================
// MENU 5: AUDIT LOG PACKAGING
// =========================================================================
function renderAuditLogsTable() {
  const q = (document.getElementById("logSearchInput")?.value || "").toLowerCase();
  const typeFilter = document.getElementById("logTypeFilter")?.value || "";

  const filtered = (cachedDb.logs || []).filter((l) => {
    const matchType = !typeFilter || l[2].toLowerCase().includes(typeFilter.toLowerCase());
    const matchQ = !q || l.join(" ").toLowerCase().includes(q);
    return matchType && matchQ;
  });

  const tbody = document.getElementById("auditLogsBody");
  if (!tbody) return;
  if (filtered.length === 0) {
    tbody.innerHTML = '<tr><td colspan="8" class="py-10 text-center text-slate-500 italic">Belum ada catatan aktivitas yang sesuai.</td></tr>';
    return;
  }

  tbody.innerHTML = filtered.map((l) => `
    <tr class="hover:bg-[#262F3D]/70">
      <td class="py-2.5 px-3 text-slate-400 font-semibold whitespace-nowrap tabular-nums">${l[0]}</td>
      <td class="py-2.5 px-2 font-bold text-white tabular-nums">${l[1]}</td>
      <td class="py-2.5 px-2">${getActivityBadgeHTML(l[2])}</td>
      <td class="py-2.5 px-2 text-slate-300 font-semibold">${l[3]}</td>
      <td class="py-2.5 px-2 text-white font-bold">${l[4]}</td>
      <td class="py-2.5 px-2 text-indigo-300 font-bold">${l[5] || "-"}</td>
      <td class="py-2.5 px-2 text-slate-300">${l[6]}</td>
      <td class="py-2.5 px-3 italic text-slate-400">${l[7]}</td>
    </tr>
  `).join("");
}

// =========================================================================
// INSTALL PWA & GLOBAL EXPORTS
// =========================================================================
async function promptInstallPwa() {
  if (deferredPrompt) {
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    return;
  }
  document.getElementById("installGuideModal")?.classList.remove("hidden");
}

window.App = {
  navigateTo,
  syncAllData,
  setMonitorPlantFilter,
  renderMonitorPage,
  openCardDetail,
  closeCardDetailModal,
  openLogin: openLoginModal,
  closeLogin: closeLoginModal,
  switchLoginMode,
  handleLoginSubmit: () =>
    submitLogin(() => {
      renderNavigation();
      navigateTo("scanner");
    }),
  handleLogout: () =>
    logoutUser(() => {
      stopCameraStream();
      renderNavigation();
      navigateTo("monitor");
    }),
  selectTransactionAction,
  setTxScanBehavior,
  startTransactionScan,
  stopTransactionScan,
  switchTxInputMode,
  submitManualTx: () => handleTxQrDetected(document.getElementById("txManualInput").value),
  handleTxPhoto: (ev) => decodeQrFromImageFile(ev.target.files?.[0], (code) => handleTxQrDetected(code)),
  toggleTxTorch: () => toggleTorch(document.getElementById("txTorchLabel")),

  populateOpnameStations,
  startOpnameSession,
  finishOpnameSession,
  switchOpnameInputMode,
  submitManualOpname: () => handleOpnameQrDetected(document.getElementById("opManualInput").value, false),
  handleOpnamePhoto: (ev) => decodeQrFromImageFile(ev.target.files?.[0], (code) => handleOpnameQrDetected(code, false)),
  toggleOpnameTorch: () => toggleTorch(document.getElementById("opTorchLabel")),
  confirmOpnameMismatchSync,
  dismissOpnameMismatch,

  switchMasterTab,
  updateAutoPackagingId,
  handleAddPackaging,
  handleAddStation,
  handleAddUser,
  confirmDeleteRow,
  toggleAllQrCheckboxes,
  updateQrSelectedCount,
  printSelectedQrLabels,
  printQrLabels,
  renderAuditLogsTable,
  promptInstallPwa,
  resetPreviewDemo: async () => {
    const res = await Api.resetDemo();
    showToast(res.message);
    await syncAllData(true);
  }
};
