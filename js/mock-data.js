// =========================================================================
// DATA SIMULASI (MODE PREVIEW) - PLANT-1 & PLANT-2 PT. KBI
// =========================================================================

const STORAGE_KEY = "kbi_wip_packaging_preview_v2";

export function getInitialMockDb() {
  const now = Date.now();
  return {
    // [ID_Packaging, Tipe_Packaging, Plant_Aktif, Status_Kondisi, Lokasi_Aktual, Station_Opname, Last_Update, Last_Opname]
    packaging: [
      ["RACK-DAISHA-001", "RACK-DAISHA", "Plant-1", "Normal", "KBI Plant-1", "Plant-1 | Empty Area", now - 3600000 * 4, "15/12/2026 08:00"],
      ["RACK-DAISHA-002", "RACK-DAISHA", "Plant-1", "Normal", "KBI Plant-1", "Plant-1 | Storage WIP", now - 3600000 * 6, "15/12/2026 08:00"],
      ["RACK-DAISHA-003", "RACK-DAISHA", "Plant-1", "Normal", "KBI Plant-1", "Plant-1 | Storage FG", now - 3600000 * 5, "15/12/2026 08:00"],
      ["RACK-DAISHA-004", "RACK-DAISHA", "Plant-1", "Normal", "KBI Plant-1", "Plant-1 | Part NG", now - 3600000 * 3, "15/12/2026 08:00"],
      ["RACK-DAISHA-005", "RACK-DAISHA", "Plant-1", "Rusak", "Area Maintenance/Repair", "Plant-1 | Storage WIP", now - 86400000 * 2, "15/12/2026 08:00"],
      ["RACK-DAISHA-006", "RACK-DAISHA", "Plant-2", "Normal", "KBI Plant-2", "Plant-2 | Empty Area", now - 3600000 * 2, "15/12/2026 08:00"],
      ["RACK-DAISHA-007", "RACK-DAISHA", "Plant-2", "Normal", "KBI Plant-2", "Plant-2 | Storage WIP", now - 3600000 * 7, "15/12/2026 08:00"],
      ["RACK-DAISHA-008", "RACK-DAISHA", "Plant-2", "Normal", "KBI Plant-2", "Plant-2 | Storage FG", now - 3600000 * 4, "15/12/2026 08:00"],
      ["RACK-DAISHA-009", "RACK-DAISHA", "Plant-2", "Rusak", "Area Maintenance/Repair", "Plant-2 | Storage WIP", now - 86400000 * 1, "15/12/2026 08:00"],
      ["RACK-DAISHA-010", "RACK-DAISHA", "Plant-1", "Abnormality", "Supplier (Opuco)", "Plant-1 | Storage WIP", now - 86400000 * 8, "15/12/2026 08:00"]
    ],
    // [ID_Station, Plant, Nama_Station, Keterangan]
    stations: [
      ["STN-P1-01", "Plant-1", "Empty Area", "Area penyimpanan rak kosong Plant-1 (KBI-1)"],
      ["STN-P1-02", "Plant-1", "Storage WIP", "Area penyimpanan rak WIP Plant-1 (KBI-1)"],
      ["STN-P1-03", "Plant-1", "Storage FG", "Area penyimpanan rak Finish Good Plant-1 (KBI-1)"],
      ["STN-P1-04", "Plant-1", "Part NG", "Area rak dengan Part NG Plant-1 (KBI-1)"],
      ["STN-P2-01", "Plant-2", "Empty Area", "Area penyimpanan rak kosong Plant-2 (KBI-2)"],
      ["STN-P2-02", "Plant-2", "Storage WIP", "Area penyimpanan rak WIP Plant-2 (KBI-2)"],
      ["STN-P2-03", "Plant-2", "Storage FG", "Area penyimpanan rak Finish Good Plant-2 (KBI-2)"],
      ["STN-P2-04", "Plant-2", "Part NG", "Area rak dengan Part NG Plant-2 (KBI-2)"]
    ],
    // [ID_User, Username, Password_Pin, Role, Plant_Default]
    users: [
      ["USR-001", "admin", "1234", "Admin", "Plant-1"],
      ["USR-002", "operator", "", "Operator", "Plant-1"],
      ["USR-003", "op_plant2", "", "Operator", "Plant-2"]
    ],
    // [Timestamp, ID_Packaging, Jenis_Transaksi, Dari_Lokasi, Ke_Lokasi, Detail_Station_Opname, Operator, Catatan]
    logs: [
      ["15/12/2026 08:00", "RACK-DAISHA-001", "Stock Opname", "KBI Plant-1", "KBI Plant-1", "Plant-1 | Empty Area", "admin", "Baseline data awal Stock Rak Daisha"],
      ["15/12/2026 08:00", "RACK-DAISHA-002", "Stock Opname", "KBI Plant-1", "KBI Plant-1", "Plant-1 | Storage WIP", "admin", "Baseline data awal Stock Rak Daisha"],
      ["15/12/2026 08:00", "RACK-DAISHA-010", "Abnormality Customer", "KBI Plant-1", "Supplier (Opuco)", "-", "admin", "Posisi rak di Supplier (Opuco)"]
    ]
  };
}

export function loadMockDb() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {}
  const init = getInitialMockDb();
  saveMockDb(init);
  return init;
}

export function saveMockDb(db) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch (e) {}
}

export function resetMockDb() {
  const init = getInitialMockDb();
  saveMockDb(init);
  return init;
}
```[cite: 28, 31]

---

### 2. Revisi Utuh: `js/app.js`

```javascript
// =========================================================================
// MAIN CONTROLLER - WIP PACKAGING CONTROL (PT. KBI)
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
let scanBehaviorMode = "single"; // "single" | "batch"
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

  // Banner Mode Preview
  if (APP_CONFIG.APP_MODE === "preview") {
    document.getElementById("previewModeBanner").classList.remove("hidden");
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
    if (el) el.innerText = `${sec}d`;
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
// NAVIGASI RESPONSIF (DESKTOP SIDEBAR & MOBILE FLOATING BOTTOM NAV)
// =========================================================================
function renderNavigation() {
  const deskNav = document.getElementById("desktopNavList");
  const mobNav = document.getElementById("mobileBottomNav");

  const items = [
    { id: "monitor", label: "Live Monitor", icon: "activity", public: true },
    { id: "scanner", label: "Scan Packaging", icon: "qr-code", public: false },
    { id: "opname", label: "Stock Opname", icon: "clipboard-check", public: false },
    { id: "master", label: "Master & QR", icon: "database", adminOnly: true },
    { id: "logs", label: "Audit Log", icon: "history", public: true }
  ];

  deskNav.innerHTML = "";
  mobNav.innerHTML = "";

  items.forEach((item) => {
    if (item.adminOnly && (!AuthState.isLoggedIn || AuthState.role.toLowerCase() !== "admin")) return;

    const lockBadge = !item.public && !AuthState.isLoggedIn
      ? '<i data-lucide="lock" class="w-3 h-3 text-slate-400 ml-auto"></i>'
      : "";

    deskNav.innerHTML += `
      <button onclick="App.navigateTo('${item.id}')" id="desk-nav-${item.id}"
        class="desk-nav-item w-full h-11 px-3.5 rounded-xl font-bold text-xs text-slate-600 hover:bg-slate-100 flex items-center gap-3 transition">
        <i data-lucide="${item.icon}" class="w-4 h-4 shrink-0"></i>
        <span class="sidebar-text truncate">${item.label}</span>
        ${lockBadge}
      </button>`;

    mobNav.innerHTML += `
      <button onclick="App.navigateTo('${item.id}')" id="mob-nav-${item.id}"
        class="mob-nav-item flex-1 min-h-[44px] py-1.5 rounded-xl flex flex-col items-center justify-center gap-1 text-slate-500 transition">
        <i data-lucide="${item.icon}" class="w-5 h-5"></i>
        <span class="text-[10px] font-bold leading-none">${item.label}</span>
      </button>`;
  });

  // Update Status Akun di Header/Sidebar
  const authBoxDesk = document.getElementById("sidebarAuthBox");
  const authBtnMob = document.getElementById("mobileAuthBtn");

  if (AuthState.isLoggedIn) {
    authBoxDesk.innerHTML = `
      <div class="flex items-center justify-between bg-slate-900 text-white p-2.5 rounded-xl">
        <div class="flex items-center gap-2 overflow-hidden">
          <div class="w-8 h-8 rounded-lg bg-[#F22B00] text-white flex items-center justify-center font-black text-xs shrink-0">
            ${AuthState.username.charAt(0).toUpperCase()}
          </div>
          <div class="sidebar-text truncate">
            <p class="text-xs font-extrabold truncate">${AuthState.username}</p>
            <p class="text-[10px] text-emerald-400 font-bold uppercase">${AuthState.role}</p>
          </div>
        </div>
        <button onclick="App.handleLogout()" class="p-2 text-rose-400 hover:bg-white/10 rounded-lg transition shrink-0" title="Logout">
          <i data-lucide="log-out" class="w-4 h-4"></i>
        </button>
      </div>`;

    authBtnMob.innerHTML = `
      <button onclick="App.handleLogout()" class="h-9 px-3 bg-rose-50 text-rose-600 rounded-xl text-xs font-extrabold flex items-center gap-1.5">
        <i data-lucide="log-out" class="w-3.5 h-3.5"></i> ${AuthState.username}
      </button>`;
  } else {
    authBoxDesk.innerHTML = `
      <button onclick="App.openLogin('operator')" class="w-full h-11 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 shadow-md transition">
        <i data-lucide="log-in" class="w-4 h-4 text-[#F22B00]"></i>
        <span class="sidebar-text">Login Update</span>
      </button>`;

    authBtnMob.innerHTML = `
      <button onclick="App.openLogin('operator')" class="h-9 px-3 bg-slate-900 text-white rounded-xl text-xs font-extrabold flex items-center gap-1.5">
        <i data-lucide="log-in" class="w-3.5 h-3.5 text-[#F22B00]"></i> Login
      </button>`;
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
    el.className = "desk-nav-item w-full h-11 px-3.5 rounded-xl font-bold text-xs text-slate-600 hover:bg-slate-100 flex items-center gap-3 transition";
  });
  const activeDesk = document.getElementById(`desk-nav-${pageId}`);
  if (activeDesk) {
    activeDesk.className = "desk-nav-item w-full h-11 px-3.5 rounded-xl font-extrabold text-xs bg-slate-900 text-white shadow-md flex items-center gap-3 transition";
  }

  document.querySelectorAll(".mob-nav-item").forEach((el) => {
    el.className = "mob-nav-item flex-1 min-h-[44px] py-1.5 rounded-xl flex flex-col items-center justify-center gap-1 text-slate-500 transition";
  });
  const activeMob = document.getElementById(`mob-nav-${pageId}`);
  if (activeMob) {
    activeMob.className = "mob-nav-item flex-1 min-h-[44px] py-1.5 rounded-xl flex flex-col items-center justify-center gap-1 text-[#F22B00] bg-orange-50/80 transition";
  }

  const pageMeta = {
    monitor: ["Live Monitor Packaging", "Monitoring sebaran packaging PT. KBI Plant-1, Plant-2 & Abnormality Customer"],
    scanner: ["Scan Packaging (Transaksi Harian)", "Transfer antar-plant (Plant-1 ⇄ Plant-2) & Abnormality ke Customer"],
    opname: ["Stock Opname Packaging", "Verifikasi fisik detail per station (Empty Area, Storage WIP, Storage FG, Part NG)"],
    master: ["Master Data & Label QR", "Kelola database packaging, station opname, pengguna & cetak label QR"],
    logs: ["Audit Log Packaging", "Riwayat kronologis transfer antar-plant, abnormality & hasil Stock Opname"]
  };
  if (pageMeta[pageId]) {
    document.getElementById("headerPageTitle").innerText = pageMeta[pageId][0];
    document.getElementById("headerPageSubtitle").innerText = pageMeta[pageId][1];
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
// MENU 1: LIVE MONITOR PACKAGING
// =========================================================================
function setMonitorPlantFilter(plant) {
  monitorPlantFilter = plant;
  ["ALL", "Plant-1", "Plant-2"].forEach((p) => {
    const btn = document.getElementById(`filterPlant-${p}`);
    if (!btn) return;
    btn.className = p === plant
      ? "h-9 px-3.5 rounded-xl font-extrabold text-xs bg-slate-900 text-white shadow-xs transition"
      : "h-9 px-3.5 rounded-xl font-bold text-xs bg-white text-slate-600 border border-slate-200 hover:bg-slate-50 transition";
  });
  renderMonitorPage();
}

function renderMonitorPage() {
  const allPack = cachedDb.packaging || [];
  let countP1 = 0, countP2 = 0, countAbn = 0, countNg = 0;

  allPack.forEach((p) => {
    if (p[3] === "Normal" && p[2] === "Plant-1") countP1++;
    else if (p[3] === "Normal" && p[2] === "Plant-2") countP2++;
    else if (p[3] === "Abnormality") countAbn++;
    else if (p[3] === "Rusak" || p[3] === "Hilang") countNg++;
  });

  document.getElementById("kpiPlant1").innerText = countP1;
  document.getElementById("kpiPlant2").innerText = countP2;
  document.getElementById("kpiAbnormality").innerText = countAbn;
  document.getElementById("kpiRusakHilang").innerText = countNg;
  document.getElementById("kpiTotalUnit").innerText = `${allPack.length} Unit`;

  const buildStationBreakdown = (plantName, containerId) => {
    const el = document.getElementById(containerId);
    if (!el) return;
    const rows = DEFAULT_STATIONS.map((st) => {
      const tag = `${plantName} | ${st}`;
      const cnt = allPack.filter((p) => p[3] === "Normal" && p[2] === plantName && (p[5] || "").toLowerCase() === tag.toLowerCase()).length;
      return `
        <div class="flex items-center justify-between py-2 px-3 rounded-xl bg-slate-50 border border-slate-200/70">
          <span class="text-xs font-bold text-slate-700">${st}</span>
          <span class="px-2.5 py-0.5 rounded-lg bg-slate-900 text-white font-extrabold text-[11px]">${cnt} Unit</span>
        </div>`;
    }).join("");
    el.innerHTML = rows;
  };
  buildStationBreakdown("Plant-1", "breakdownPlant1");
  buildStationBreakdown("Plant-2", "breakdownPlant2");

  const abnList = allPack
    .filter((p) => p[3] === "Abnormality")
    .sort((a, b) => (a[6] || 0) - (b[6] || 0));

  const abnContainer = document.getElementById("abnormalityWarningList");
  abnContainer.innerHTML = abnList.length === 0
    ? '<p class="text-xs text-slate-400 italic text-center py-4">Tidak ada packaging abnormality di customer.</p>'
    : abnList.map((item) => {
        const days = Math.floor((Date.now() - (item[6] || Date.now())) / 86400000);
        const pct = Math.min(100, Math.round((days / APP_CONFIG.SLA_CUSTOMER_DAYS) * 100));
        const barCol = days >= 7 ? "bg-rose-600" : days >= 3 ? "bg-amber-500" : "bg-blue-500";
        return `
          <div class="p-3 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-1.5">
            <div class="flex items-center justify-between font-extrabold text-xs">
              <span class="text-slate-900">${item[0]}</span>
              <span class="text-blue-700 truncate max-w-[140px]">${item[4]}</span>
            </div>
            <div class="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
              <div class="h-full ${barCol}" style="width:${pct}%"></div>
            </div>
            <div class="flex justify-between text-[10px] text-slate-500 font-semibold">
              <span>Durasi di Customer: ${days} Hari</span>
              <span>SLA: ${APP_CONFIG.SLA_CUSTOMER_DAYS} Hari</span>
            </div>
          </div>`;
      }).join("");

  const q = (document.getElementById("monitorSearchInput")?.value || "").toLowerCase();
  const statusFilter = document.getElementById("monitorStatusFilter")?.value || "";

  const filtered = allPack.filter((p) => {
    const matchPlant = monitorPlantFilter === "ALL" || p[2] === monitorPlantFilter;
    const matchStatus = !statusFilter || p[3] === statusFilter;
    const matchQuery = !q || p.join(" ").toLowerCase().includes(q);
    return matchPlant && matchStatus && matchQuery;
  });

  const tbody = document.getElementById("monitorTableBody");
  if (filtered.length === 0) {
    tbody.innerHTML = '<tr><td colspan="6" class="py-10 text-center text-slate-400 italic">Belum ada data packaging yang sesuai filter.</td></tr>';
  } else {
    tbody.innerHTML = filtered.map((p) => `
      <tr class="hover:bg-slate-50/90 transition">
        <td class="py-3 px-3 font-extrabold text-slate-900">${p[0]}</td>
        <td class="py-3 px-2 text-slate-600 font-semibold">${p[1]}</td>
        <td class="py-3 px-2">${getStatusBadgeHTML(p[3])}</td>
        <td class="py-3 px-2 font-bold text-slate-800">${p[4]}</td>
        <td class="py-3 px-2 text-xs text-slate-600 font-semibold">${p[5] || "-"}</td>
        <td class="py-3 px-3">${getAgingLabel(p[6], p[3])}</td>
      </tr>
    `).join("");
  }
}

// =========================================================================
// MENU 2: SCAN PACKAGING (TRANSFER PLANT & ABNORMALITY CUSTOMER)
// =========================================================================
function selectTransactionAction(txType) {
  selectedTxType = txType;
  document.querySelectorAll(".tx-action-btn").forEach((btn) => {
    const btnTx = btn.getAttribute("data-tx");
    const isSel = btnTx === txType;
    const isP1ToP2 = btn.classList.contains("transfer-p1-to-p2");
    const isP2ToP1 = btn.classList.contains("transfer-p2-to-p1");

    let cls = "tx-action-btn rounded-2xl border-2 font-bold text-xs flex flex-col items-center justify-center transition ";
    if (isP1ToP2) {
      cls += "transfer-p1-to-p2 h-22 p-3 gap-1 ";
    } else if (isP2ToP1) {
      cls += "transfer-p2-to-p1 h-22 p-3 gap-1 ";
    } else {
      cls += "h-20 p-3 gap-1.5 bg-white text-slate-700 hover:bg-slate-50 border-slate-200 ";
    }

    if (isSel) {
      cls += "ring-4 ring-slate-900/20 scale-[1.02] shadow-md ";
      if (!isP1ToP2 && !isP2ToP1) {
        cls = "tx-action-btn h-20 p-3 rounded-2xl border-2 border-slate-900 bg-slate-900 text-white font-extrabold text-xs flex flex-col items-center justify-center gap-1.5 shadow-lg transition scale-[1.01] ";
      }
    }

    btn.className = cls.trim();
  });

  const custWrap = document.getElementById("txCustomerWrapper");
  const returnWrap = document.getElementById("txReturnPlantWrapper");
  custWrap.classList.add("hidden");
  returnWrap.classList.add("hidden");

  if (txType === "Abnormality Customer") {
    custWrap.classList.remove("hidden");
  } else if (txType === "Kembali ke Plant") {
    returnWrap.classList.remove("hidden");
  }

  if (window.lucide) window.lucide.createIcons();
}

function setTxScanBehavior(mode) {
  scanBehaviorMode = mode;
  document.getElementById("btnTxSingle").className = mode === "single"
    ? "h-10 px-3 rounded-xl font-extrabold text-xs bg-slate-900 text-white flex items-center justify-center gap-1.5 transition"
    : "h-10 px-3 rounded-xl font-bold text-xs bg-white text-slate-600 border border-slate-200 flex items-center justify-center gap-1.5 transition";
  document.getElementById("btnTxBatch").className = mode === "batch"
    ? "h-10 px-3 rounded-xl font-extrabold text-xs bg-slate-900 text-white flex items-center justify-center gap-1.5 transition"
    : "h-10 px-3 rounded-xl font-bold text-xs bg-white text-slate-600 border border-slate-200 flex items-center justify-center gap-1.5 transition";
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
    ? "h-11 rounded-xl font-extrabold text-xs bg-white text-slate-900 shadow-xs flex items-center justify-center gap-2 transition"
    : "h-11 rounded-xl font-bold text-xs text-slate-500 flex items-center justify-center gap-2 transition";
  document.getElementById("tabTxManual").className = !isCam
    ? "h-11 rounded-xl font-extrabold text-xs bg-white text-slate-900 shadow-xs flex items-center justify-center gap-2 transition"
    : "h-11 rounded-xl font-bold text-xs text-slate-500 flex items-center justify-center gap-2 transition";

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
    setTimeout(() => document.getElementById("txManualInput").focus(), 100);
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
    if (selectedTxType === "Abnormality Customer") {
      targetTujuan = document.getElementById("txCustomerInput").value.trim();
    } else if (selectedTxType === "Kembali ke Plant") {
      targetTujuan = document.getElementById("txReturnPlantSelect").value;
    }
    const notes = document.getElementById("txNotesInput").value.trim();

    const saveRes = await Api.saveDailyTransaction(code, selectedTxType, targetTujuan, AuthState.username, notes);
    if (saveRes.success) {
      triggerFeedback("success", `Oke, ${code} tersimpan`);
      showToast(saveRes.message, "success");
      txSessionHistory.unshift({
        id: code,
        tx: selectedTxType,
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
  if (txSessionHistory.length === 0) {
    box.innerHTML = '<p class="text-xs text-slate-400 italic text-center py-4">Arahkan kamera ke QR Packaging — otomatis tersimpan.</p>';
    return;
  }
  box.innerHTML = txSessionHistory.map((item) => `
    <div class="flex items-center justify-between bg-emerald-50/70 border border-emerald-200 px-3.5 py-2.5 rounded-2xl">
      <div>
        <p class="text-xs font-extrabold text-slate-900">${item.id}</p>
        <p class="text-[10px] font-bold text-emerald-700">${item.tx}</p>
      </div>
      <span class="text-[10px] font-bold text-slate-400">${item.time}</span>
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
    ? "h-11 rounded-xl font-extrabold text-xs bg-white text-slate-900 shadow-xs flex items-center justify-center gap-2 transition"
    : "h-11 rounded-xl font-bold text-xs text-slate-500 flex items-center justify-center gap-2 transition";
  document.getElementById("tabOpManual").className = !isCam
    ? "h-11 rounded-xl font-extrabold text-xs bg-white text-slate-900 shadow-xs flex items-center justify-center gap-2 transition"
    : "h-11 rounded-xl font-bold text-xs text-slate-500 flex items-center justify-center gap-2 transition";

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
    setTimeout(() => document.getElementById("opManualInput").focus(), 100);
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
    ? '<p class="text-xs text-slate-400 italic text-center py-4">Belum ada rak di-scan pada station ini.</p>'
    : opnameSession.scannedList.map((x) => `
      <div class="flex items-center justify-between px-3 py-2 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs">
        <div>
          <span class="font-extrabold text-slate-900">${x.id}</span>
          <span class="text-[10px] text-slate-500 ml-1">(${x.tipe})</span>
          ${x.synced ? '<span class="ml-1.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[9px] font-extrabold">Disinkronkan</span>' : ""}
        </div>
        <span class="text-[10px] font-bold text-emerald-700">✓ ${x.time}</span>
      </div>
    `).join("");

  const missingEl = document.getElementById("opMissingList");
  missingEl.innerHTML = missingItems.length === 0
    ? '<p class="text-xs text-emerald-600 font-bold text-center py-3">Semua unit tercatat pada station ini sudah ditemukan!</p>'
    : missingItems.map((m) => `
      <div class="flex items-center justify-between px-3 py-2 rounded-xl bg-rose-50/70 border border-rose-200 text-xs">
        <span class="font-extrabold text-rose-800">${m[0]}</span>
        <span class="text-[10px] text-rose-600 font-semibold">${m[1]}</span>
      </div>
    `).join("");
}

// =========================================================================
// MENU 4: MASTER DATA & CETAK LABEL QR (KHUSUS ADMIN)
// =========================================================================
function switchMasterTab(tab) {
  ["packaging", "station", "user"].forEach((t) => {
    document.getElementById(`mTab-${t}`).className = t === tab
      ? "h-10 px-4 rounded-xl font-extrabold text-xs bg-slate-900 text-white shadow-xs shrink-0 transition"
      : "h-10 px-4 rounded-xl font-bold text-xs bg-white text-slate-600 border border-slate-200 shrink-0 transition";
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
      <tr class="hover:bg-slate-50">
        <td class="py-2.5 px-3"><input type="checkbox" class="qr-check w-4 h-4 accent-slate-900" data-id="${p[0]}" data-tipe="${p[1]}" data-plant="${p[2]}" onchange="App.updateQrSelectedCount()"></td>
        <td class="py-2.5 px-2 font-extrabold text-slate-900">${p[0]}</td>
        <td class="py-2.5 px-2">${p[1]}</td>
        <td class="py-2.5 px-2 font-bold">${p[2]}</td>
        <td class="py-2.5 px-2">${getStatusBadgeHTML(p[3])}</td>
        <td class="py-2.5 px-3 text-center">
          <div class="inline-flex gap-1">
            <button onclick="App.printQrLabels([{id:'${p[0]}',tipe:'${p[1]}',plant:'${p[2]}'}])" class="p-1.5 text-slate-700 hover:bg-slate-100 rounded-lg" title="Cetak QR"><i data-lucide="printer" class="w-4 h-4"></i></button>
            <button onclick="App.confirmDeleteRow('Master_Packaging','${p[0]}')" class="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg" title="Hapus"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
          </div>
        </td>
      </tr>
    `).join("");
  }

  const stBody = document.getElementById("masterStationBody");
  if (stBody) {
    stBody.innerHTML = (cachedDb.stations || []).map((s) => `
      <tr class="hover:bg-slate-50">
        <td class="py-2.5 px-3 font-bold">${s[0]}</td>
        <td class="py-2.5 px-2 font-extrabold text-slate-900">${s[1]}</td>
        <td class="py-2.5 px-2 font-bold text-indigo-700">${s[2]}</td>
        <td class="py-2.5 px-2 text-slate-500">${s[3]}</td>
        <td class="py-2.5 px-3 text-center">
          <button onclick="App.confirmDeleteRow('Master_Station','${s[0]}')" class="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
        </td>
      </tr>
    `).join("");
  }

  const usrBody = document.getElementById("masterUserBody");
  if (usrBody) {
    usrBody.innerHTML = (cachedDb.users || []).map((u) => `
      <tr class="hover:bg-slate-50">
        <td class="py-2.5 px-3 font-bold">${u[0]}</td>
        <td class="py-2.5 px-2 font-extrabold text-slate-900">${u[1]}</td>
        <td class="py-2.5 px-2"><span class="px-2 py-0.5 rounded text-[10px] font-bold ${u[3] === "Admin" ? "bg-purple-100 text-purple-700" : "bg-emerald-100 text-emerald-700"}">${u[3]}</span></td>
        <td class="py-2.5 px-2 font-semibold">${u[4] || "Plant-1"}</td>
        <td class="py-2.5 px-3 text-center">
          <button onclick="App.confirmDeleteRow('Master_User','${u[0]}')" class="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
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
        <span class="header-sub">WIP PACKAGING CONTROL • ${it.plant.toUpperCase()}</span>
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
    body { font-family: system-ui, sans-serif; margin: 0; background: #f1f5f9; display: flex; flex-direction: column; align-items: center; }
    .bar { position: sticky; top: 0; width: 100%; background: #fff; padding: 14px 24px; box-shadow: 0 2px 10px rgba(0,0,0,.08); display: flex; justify-content: space-between; align-items: center; box-sizing: border-box; }
    .btn { background: #0f172a; color: #fff; border: none; padding: 10px 20px; border-radius: 8px; font-weight: 800; cursor: pointer; }
    select { padding: 8px 12px; border-radius: 8px; border: 1px solid #cbd5e1; font-weight: 700; }
    .grid { display: flex; flex-direction: column; gap: 20px; padding: 24px; }
    .qr-label { background: #fff; border: 1px solid #cbd5e1; border-radius: 10px; display: flex; flex-direction: column; align-items: center; justify-content: space-between; page-break-after: always; box-sizing: border-box; }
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
    tbody.innerHTML = '<tr><td colspan="8" class="py-10 text-center text-slate-400 italic">Belum ada catatan aktivitas yang sesuai.</td></tr>';
    return;
  }

  tbody.innerHTML = filtered.map((l) => `
    <tr class="hover:bg-slate-50">
      <td class="py-2.5 px-3 text-slate-500 font-semibold whitespace-nowrap">${l[0]}</td>
      <td class="py-2.5 px-2 font-extrabold text-slate-900">${l[1]}</td>
      <td class="py-2.5 px-2">${getActivityBadgeHTML(l[2])}</td>
      <td class="py-2.5 px-2 text-slate-600 font-semibold">${l[3]}</td>
      <td class="py-2.5 px-2 text-slate-800 font-bold">${l[4]}</td>
      <td class="py-2.5 px-2 text-indigo-700 font-bold">${l[5] || "-"}</td>
      <td class="py-2.5 px-2 text-slate-600">${l[6]}</td>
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
  document.getElementById("installGuideModal").classList.remove("hidden");
}

window.App = {
  navigateTo,
  syncAllData,
  setMonitorPlantFilter,
  renderMonitorPage,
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
```[cite: 25]

---

### 3. Revisi Fungsi Seed Google Apps Script (`seedInitialRakDaisha`)

Jika Anda memakai backend Google Sheets/Apps Script, ganti fungsi `seedInitialRakDaisha()` dengan versi revisi berikut agar station-nya sudah menggunakan `Empty Area`, `Storage WIP`, `Storage FG`, dan `Part NG`[cite: 25, 31]:

```javascript
function seedInitialRakDaisha() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = ss.getSheetByName("Master_Packaging");
  if (!sheet) throw new Error("Sheet Master_Packaging tidak ditemukan!");

  const nowMs = Date.now();
  const nowStr = "15/12/2026 08:00";
  const rows = [];
  let counter = 1;

  const pushBatch = (count, plant, status, lokasi, station) => {
    for (let i = 0; i < count; i++) {
      const id = "RACK-DAISHA-" + String(counter).padStart(3, "0");
      rows.push([id, "RACK-DAISHA", plant, status, lokasi, station, nowMs, nowStr]);
      counter++;
    }
  };

  // KBI-1 (Plant-1 = 345 unit)
  pushBatch(59,  "Plant-1", "Normal", "KBI Plant-1", "Plant-1 | Empty Area");
  pushBatch(261, "Plant-1", "Normal", "KBI Plant-1", "Plant-1 | Storage WIP");
  pushBatch(17,  "Plant-1", "Normal", "KBI Plant-1", "Plant-1 | Storage FG");
  pushBatch(7,   "Plant-1", "Normal", "KBI Plant-1", "Plant-1 | Part NG");
  pushBatch(1,   "Plant-1", "Rusak",  "Area Maintenance/Repair", "Plant-1 | Storage WIP");

  // KBI-2 (Plant-2 = 149 unit)
  pushBatch(2,   "Plant-2", "Normal", "KBI Plant-2", "Plant-2 | Empty Area");
  pushBatch(129, "Plant-2", "Normal", "KBI Plant-2", "Plant-2 | Storage WIP");
  pushBatch(17,  "Plant-2", "Normal", "KBI Plant-2", "Plant-2 | Storage FG");
  pushBatch(1,   "Plant-2", "Rusak",  "Area Maintenance/Repair", "Plant-2 | Storage WIP");

  // Supplier / Opuco (3 unit)
  pushBatch(3,   "Plant-1", "Abnormality", "Supplier (Opuco)", "Plant-1 | Storage WIP");

  if (sheet.getLastRow() > 1) {
    sheet.getRange(2, 1, sheet.getLastRow() - 1, 8).clearContent();
  }
  sheet.getRange(2, 1, rows.length, 8).setValues(rows);
  SpreadsheetApp.flush();
}
