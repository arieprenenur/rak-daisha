// =========================================================================
// DATA ADAPTER (MOCK PREVIEW vs LIVE GOOGLE APPS SCRIPT)
// =========================================================================
import { APP_CONFIG } from "./config.js";
import { loadMockDb, saveMockDb, resetMockDb } from "./mock-data.js";

const isGasInternal = typeof window !== "undefined" && window.google && window.google.script && window.google.script.run;

function formatNowId() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

const MockAdapter = {
  async checkLogin(username, password, loginType) {
    const db = loadMockDb();
    const u = (username || "").trim().toLowerCase();
    const p = (password || "").trim();
    const found = db.users.find((row) => row[1].toLowerCase() === u);
    if (!found) {
      return { success: false, message: `Username '${username}' tidak terdaftar! (Preview: gunakan 'operator' atau 'admin')` };
    }
    if (loginType === "operator") {
      return { success: true, username: found[1], role: found[3], plantDefault: found[4] || "Plant-1", token: "preview-op-token" };
    }
    if (found[3].toLowerCase() !== "admin") {
      return { success: false, message: `Akun '${found[1]}' tidak memiliki hak akses Admin!` };
    }
    if (found[2] !== p) {
      return { success: false, message: "PIN Admin salah! (Preview PIN: 1234)" };
    }
    return { success: true, username: found[1], role: "Admin", plantDefault: found[4] || "Plant-1", token: "preview-admin-token" };
  },

  async getAllData() {
    const db = loadMockDb();
    return {
      packaging: db.packaging,
      stations: db.stations,
      users: db.users.map((u) => [u[0], u[1], "****", u[3], u[4]]),
      logs: db.logs
    };
  },

  async validatePackaging(idPackaging) {
    const db = loadMockDb();
    const key = (idPackaging || "").trim().toUpperCase();
    const item = db.packaging.find((p) => p[0].toUpperCase() === key);
    if (!item) {
      return { success: false, message: `QR '${idPackaging}' tidak terdaftar di Master_Packaging!` };
    }
    return {
      success: true,
      idPackaging: item[0],
      tipePackaging: item[1],
      plantAktif: item[2],
      statusKondisi: item[3],
      lokasiAktual: item[4],
      stationOpname: item[5]
    };
  },

  async saveDailyTransaction(idPackaging, jenisTransaksi, targetTujuan, operator, catatan) {
    const db = loadMockDb();
    const key = idPackaging.trim().toUpperCase();
    const row = db.packaging.find((p) => p[0].toUpperCase() === key);
    if (!row) return { success: false, message: "ID Packaging tidak ditemukan!" };

    const dariLokasi = row[4];
    let keLokasi = dariLokasi;
    let plantBaru = row[2];
    let statusBaru = row[3];

    if (jenisTransaksi === "Transfer ke Plant-2") {
      plantBaru = "Plant-2";
      statusBaru = "Normal";
      keLokasi = "KBI Plant-2";
    } else if (jenisTransaksi === "Transfer ke Plant-1") {
      plantBaru = "Plant-1";
      statusBaru = "Normal";
      keLokasi = "KBI Plant-1";
    } else if (jenisTransaksi === "Abnormality Customer") {
      statusBaru = "Abnormality";
      keLokasi = targetTujuan;
    } else if (jenisTransaksi === "Kembali ke Plant") {
      plantBaru = targetTujuan; // "Plant-1" atau "Plant-2"
      statusBaru = "Normal";
      keLokasi = `KBI ${targetTujuan}`;
    } else if (jenisTransaksi === "Rusak") {
      statusBaru = "Rusak";
      keLokasi = "Area Maintenance/Repair";
    } else if (jenisTransaksi === "Hilang") {
      statusBaru = "Hilang";
      keLokasi = "-";
    }

    row[2] = plantBaru;
    row[3] = statusBaru;
    row[4] = keLokasi;
    row[6] = Date.now();

    db.logs.unshift([
      formatNowId(),
      row[0],
      jenisTransaksi,
      dariLokasi,
      keLokasi,
      "-",
      operator,
      catatan || "-"
    ]);

    saveMockDb(db);
    return {
      success: true,
      message: `${row[0]} berhasil diproses (${jenisTransaksi})!`,
      updatedItem: row
    };
  },

  async recordStockOpname(idPackaging, plantOpname, stationOpname, operator, forceSyncLocation = false) {
    const db = loadMockDb();
    const key = idPackaging.trim().toUpperCase();
    const row = db.packaging.find((p) => p[0].toUpperCase() === key);
    if (!row) return { success: false, message: `QR '${idPackaging}' tidak terdaftar!` };

    const expectedLokasi = `KBI ${plantOpname}`;
    const hasMismatch = row[3] !== "Normal" || row[2] !== plantOpname;

    if (hasMismatch && !forceSyncLocation) {
      return {
        success: false,
        mismatch: true,
        message: `Selisih lokasi! Sistem mencatat ${row[0]} di '${row[4]}' (${row[3]}), sedangkan opname di '${plantOpname} - ${stationOpname}'.`,
        item: {
          idPackaging: row[0],
          tipePackaging: row[1],
          plantAktif: row[2],
          statusKondisi: row[3],
          lokasiAktual: row[4]
        }
      };
    }

    const dariLokasi = row[4];
    const detailStation = `${plantOpname} | ${stationOpname}`;
    const nowStr = formatNowId();

    row[2] = plantOpname;
    row[3] = "Normal";
    row[4] = expectedLokasi;
    row[5] = detailStation;
    row[6] = Date.now();
    row[7] = nowStr;

    db.logs.unshift([
      nowStr,
      row[0],
      "Stock Opname",
      dariLokasi,
      expectedLokasi,
      detailStation,
      operator,
      forceSyncLocation ? "Rekonsiliasi selisih lokasi saat Opname" : "Verifikasi fisik Opname"
    ]);

    saveMockDb(db);
    return {
      success: true,
      message: `${row[0]} terverifikasi di ${detailStation}`,
      item: {
        idPackaging: row[0],
        tipePackaging: row[1],
        stationOpname: detailStation,
        lastOpname: nowStr
      }
    };
  },

  async getNextPackagingId(tipe) {
    const db = loadMockDb();
    const prefix = (tipe || "RACK").trim().toUpperCase().replace(/\s+/g, "-");
    let maxNum = 0;
    db.packaging.forEach((p) => {
      if (p[1].toUpperCase() === tipe.trim().toUpperCase()) {
        const m = p[0].match(/\d+$/);
        if (m) maxNum = Math.max(maxNum, parseInt(m[0], 10));
      }
    });
    return { success: true, nextId: `${prefix}-${String(maxNum + 1).padStart(3, "0")}` };
  },

  async addPackaging(id, tipe, plantAwal) {
    const db = loadMockDb();
    const cleanId = id.trim().toUpperCase();
    if (db.packaging.some((p) => p[0].toUpperCase() === cleanId)) {
      return { success: false, message: `ID ${cleanId} sudah terdaftar!` };
    }
    db.packaging.push([cleanId, tipe.trim(), plantAwal, "Normal", `KBI ${plantAwal}`, `${plantAwal} | Empty Area`, Date.now(), "-"]);
    saveMockDb(db);
    return { success: true, message: `Unit ${cleanId} berhasil didaftarkan di ${plantAwal}!` };
  },

  async addStation(id, plant, namaStation, keterangan) {
    const db = loadMockDb();
    if (db.stations.some((s) => s[0].toUpperCase() === id.trim().toUpperCase())) {
      return { success: false, message: "ID Station sudah ada!" };
    }
    db.stations.push([id.trim().toUpperCase(), plant, namaStation.trim(), keterangan.trim() || "-"]);
    saveMockDb(db);
    return { success: true, message: `Station ${namaStation} (${plant}) ditambahkan!` };
  },

  async addUser(id, username, pin, role, plantDefault) {
    const db = loadMockDb();
    if (db.users.some((u) => u[1].toLowerCase() === username.trim().toLowerCase())) {
      return { success: false, message: "Username sudah terdaftar!" };
    }
    db.users.push([id.trim().toUpperCase(), username.trim(), pin.trim(), role, plantDefault]);
    saveMockDb(db);
    return { success: true, message: `Akun ${username} (${role}) ditambahkan!` };
  },

  async deleteRow(sheetName, keyId) {
    const db = loadMockDb();
    if (sheetName === "Master_Packaging") db.packaging = db.packaging.filter((r) => r[0] !== keyId);
    if (sheetName === "Master_Station") db.stations = db.stations.filter((r) => r[0] !== keyId);
    if (sheetName === "Master_User") db.users = db.users.filter((r) => r[0] !== keyId);
    saveMockDb(db);
    return { success: true, message: `Data ${keyId} berhasil dihapus!` };
  },

  async resetDemo() {
    resetMockDb();
    return { success: true, message: "Data simulasi Preview berhasil di-reset ke kondisi awal!" };
  }
};

async function callLiveGas(action, args = []) {
  const token = sessionStorage.getItem("kbi_session_token") || "";
  if (isGasInternal) {
    return new Promise((resolve, reject) => {
      window.google.script.run
        .withSuccessHandler(resolve)
        .withFailureHandler(reject)[action](...args);
    });
  }

  const res = await fetch(APP_CONFIG.GAS_WEB_APP_URL, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=utf-8" },
    body: JSON.stringify({ action, args, token })
  });
  if (!res.ok) throw new Error(`HTTP Error ${res.status} dari server GAS`);
  return await res.json();
}

const LiveAdapter = {
  checkLogin: (username, password, loginType) => callLiveGas("checkLogin", [username, password, loginType]),
  getAllData: () => callLiveGas("getAllData", []),
  validatePackaging: (idPackaging) => callLiveGas("validatePackaging", [idPackaging]),
  saveDailyTransaction: (idPackaging, jenisTransaksi, targetTujuan, operator, catatan) =>
    callLiveGas("saveDailyTransaction", [idPackaging, jenisTransaksi, targetTujuan, operator, catatan]),
  recordStockOpname: (idPackaging, plantOpname, stationOpname, operator, forceSyncLocation = false) =>
    callLiveGas("recordStockOpname", [idPackaging, plantOpname, stationOpname, operator, forceSyncLocation]),
  getNextPackagingId: (tipe) => callLiveGas("getNextPackagingId", [tipe]),
  addPackaging: (id, tipe, plantAwal) => callLiveGas("addPackaging", [id, tipe, plantAwal]),
  addStation: (id, plant, namaStation, keterangan) => callLiveGas("addStation", [id, plant, namaStation, keterangan]),
  addUser: (id, username, pin, role, plantDefault) => callLiveGas("addUser", [id, username, pin, role, plantDefault]),
  deleteRow: (sheetName, keyId) => callLiveGas("deleteRow", [sheetName, keyId]),
  resetDemo: async () => ({ success: false, message: "Reset demo hanya tersedia pada mode Preview." })
};

export const Api = APP_CONFIG.APP_MODE === "live" ? LiveAdapter : MockAdapter;
