// =========================================================================
// BACKEND & DATABASE ENGINE - WIP PACKAGING CONTROL (PT. KBI)
// Mendukung REST API JSON (Vercel/GitHub Pages) & HtmlService Internal
// =========================================================================

var TOKEN_TTL_SECONDS = 28800; // 8 jam (1 shift kerja)

function doGet(e) {
  if (e && e.parameter && e.parameter.action) {
    return handleApiRequest(e.parameter.action, [], e.parameter.token || "");
  }
  return ContentService
    .createTextOutput(JSON.stringify({
      status: "online",
      app: "WIP Packaging Control - PT. Kyoraku Blowmolding Indonesia",
      message: "Gunakan HTTP POST JSON untuk komunikasi API dari Frontend Vercel."
    }))
    .setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  try {
    var payload = JSON.parse(e.postData.contents);
    var action = payload.action || "";
    var args = payload.args || [];
    var token = payload.token || "";
    return handleApiRequest(action, args, token);
  } catch (err) {
    return createJsonResponse({ success: false, message: "Invalid JSON Payload: " + err.message });
  }
}

function handleApiRequest(action, args, token) {
  var publicActions = {
    "checkLogin": checkLogin,
    "getAllData": getAllData
  };

  var protectedActions = {
    "validatePackaging": validatePackaging,
    "saveDailyTransaction": saveDailyTransaction,
    "recordStockOpname": recordStockOpname,
    "getNextPackagingId": getNextPackagingId,
    "addPackaging": addPackaging,
    "addStation": addStation,
    "addUser": addUser,
    "deleteRow": deleteRow
  };

  try {
    if (publicActions[action]) {
      return createJsonResponse(publicActions[action].apply(null, args));
    }
    if (protectedActions[action]) {
      if (!verifySessionToken(token)) {
        return createJsonResponse({ success: false, message: "Sesi login berakhir atau tidak valid. Silakan login ulang!" });
      }
      return createJsonResponse(protectedActions[action].apply(null, args));
    }
    return createJsonResponse({ success: false, message: "Action API tidak dikenal: " + action });
  } catch (err) {
    return createJsonResponse({ success: false, message: err.message });
  }
}

function createJsonResponse(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

function getActiveSS() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error("Spreadsheet tidak terdeteksi! Jalankan skrip dari Ekstensi > Apps Script di dalam Google Sheets.");
  }
  return ss;
}

// =========================================================================
// SETUP DATABASE OTOMATIS (JALANKAN SEKALI DARI EDITOR APPS SCRIPT)
// =========================================================================
function setupDatabase() {
  var ss = getActiveSS();
  var schemas = [
    {
      name: "Master_Packaging",
      headers: ["ID_Packaging", "Tipe_Packaging", "Plant_Aktif", "Status_Kondisi", "Lokasi_Aktual", "Station_Opname", "Last_Update", "Last_Opname"],
      rows: [
        ["RACK-4L45W-001", "RACK-4L45W", "Plant-1", "Normal", "KBI Plant-1", "Plant-1 | Empty Area", new Date(), "-"],
        ["RACK-5H45-001", "RACK-5H45", "Plant-2", "Normal", "KBI Plant-2", "Plant-2 | Storage", new Date(), "-"]
      ]
    },
    {
      name: "Master_Station",
      headers: ["ID_Station", "Plant", "Nama_Station", "Keterangan"],
      rows: [
        ["STN-P1-01", "Plant-1", "Empty Area", "Area penyimpanan packaging kosong Plant-1"],
        ["STN-P1-02", "Plant-1", "Blowmolding", "Area mesin cetak Blowmolding Plant-1"],
        ["STN-P1-03", "Plant-1", "Storage", "Area buffer penyimpanan WIP Plant-1"],
        ["STN-P1-04", "Plant-1", "Finishing", "Area trimming, assembly & QC Plant-1"],
        ["STN-P2-01", "Plant-2", "Empty Area", "Area penyimpanan packaging kosong Plant-2"],
        ["STN-P2-02", "Plant-2", "Blowmolding", "Area mesin cetak Blowmolding Plant-2"],
        ["STN-P2-03", "Plant-2", "Storage", "Area buffer penyimpanan WIP Plant-2"],
        ["STN-P2-04", "Plant-2", "Finishing", "Area trimming, assembly & QC Plant-2"]
      ]
    },
    {
      name: "Master_User",
      headers: ["ID_User", "Username", "Password_Hash", "Role", "Plant_Default"],
      rows: [
        ["USR-001", "admin", hashPin("1234"), "Admin", "Plant-1"],
        ["USR-002", "operator", "", "Operator", "Plant-1"]
      ]
    },
    {
      name: "Log_Packaging",
      headers: ["Timestamp", "ID_Packaging", "Jenis_Transaksi", "Dari_Lokasi", "Ke_Lokasi", "Detail_Station_Opname", "Operator", "Catatan"],
      rows: []
    }
  ];

  schemas.forEach(function(sc) {
    var sheet = ss.getSheetByName(sc.name);
    if (!sheet) {
      sheet = ss.insertSheet(sc.name);
    }
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(sc.headers);
      sheet.getRange(1, 1, 1, sc.headers.length).setFontWeight("bold").setBackground("#0F172A").setFontColor("#FFFFFF");
      sheet.setFrozenRows(1);
      if (sc.rows.length > 0) {
        sheet.getRange(2, 1, sc.rows.length, sc.headers.length).setValues(sc.rows);
      }
    }
  });

  SpreadsheetApp.flush();
  Logger.log("Setup database WIP Packaging Control selesai pada Spreadsheet ID: " + ss.getId());
}

function hashPin(rawPin) {
  if (!rawPin) return "";
  var salted = "KBI_WIP_SALT_2026_" + rawPin.toString().trim();
  var digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salted, Utilities.Charset.UTF_8);
  return digest.map(function(b) {
    var v = (b < 0) ? b + 256 : b;
    return ("0" + v.toString(16)).slice(-2);
  }).join("");
}

function issueSessionToken(username, role) {
  var token = Utilities.getUuid();
  var cache = CacheService.getScriptCache();
  cache.put("SES_" + token, JSON.stringify({ username: username, role: role }), TOKEN_TTL_SECONDS);
  return token;
}

function verifySessionToken(token) {
  if (!token) return false;
  var cache = CacheService.getScriptCache();
  return cache.get("SES_" + token) !== null;
}

// =========================================================================
// 1. OTENTIKASI DUAL-LOGIN
// =========================================================================
function checkLogin(username, password, loginType) {
  var ss = getActiveSS();
  var sheet = ss.getSheetByName("Master_User");
  if (!sheet) return { success: false, message: "Sheet 'Master_User' belum dibuat. Jalankan setupDatabase() terlebih dahulu!" };

  var data = sheet.getDataRange().getValues();
  var inputUser = (username || "").toString().trim().toLowerCase();
  var inputPass = (password || "").toString().trim();
  var mode = (loginType || "operator").toString().trim().toLowerCase();

  for (var i = 1; i < data.length; i++) {
    var sheetUser = (data[i][1] || "").toString().trim().toLowerCase();
    var sheetPassHash = (data[i][2] || "").toString().trim();
    var sheetRole = (data[i][3] || "Operator").toString().trim();
    var plantDef = (data[i][4] || "Plant-1").toString().trim();

    if (sheetUser === inputUser) {
      if (mode === "operator") {
        var opToken = issueSessionToken(data[i][1].toString().trim(), sheetRole);
        return {
          success: true,
          username: data[i][1].toString().trim(),
          role: sheetRole,
          plantDefault: plantDef,
          token: opToken
        };
      } else {
        if (sheetRole.toLowerCase() !== "admin") {
          return { success: false, message: "Akun '" + data[i][1] + "' bukan Admin!" };
        }
        var inputHash = hashPin(inputPass);
        // Mendukung PIN yang sudah di-hash SHA-256 maupun PIN polos jika admin mengedit manual di Sheet
        if (sheetPassHash === inputHash || sheetPassHash === inputPass) {
          var adToken = issueSessionToken(data[i][1].toString().trim(), "Admin");
          return {
            success: true,
            username: data[i][1].toString().trim(),
            role: "Admin",
            plantDefault: plantDef,
            token: adToken
          };
        } else {
          return { success: false, message: "PIN / Password Admin salah!" };
        }
      }
    }
  }
  return { success: false, message: "Username / NIK '" + username + "' tidak terdaftar!" };
}

// =========================================================================
// 2. PENGAMBILAN DATA REAL-TIME
// =========================================================================
function getAllData() {
  var ss = getActiveSS();
  var tz = Session.getScriptTimeZone();
  var result = { packaging: [], stations: [], users: [], logs: [] };

  var shPack = ss.getSheetByName("Master_Packaging");
  if (shPack && shPack.getLastRow() > 1) {
    var rawPack = shPack.getRange(2, 1, shPack.getLastRow() - 1, 8).getValues();
    result.packaging = rawPack
      .filter(function(r) { return r[0] && r[0].toString().trim() !== ""; })
      .map(function(r) {
        var ts = null;
        if (r[6]) {
          var d = new Date(r[6]);
          if (!isNaN(d.getTime())) ts = d.getTime();
        }
        return [
          r[0].toString().trim(),
          (r[1] || "-").toString().trim(),
          (r[2] || "Plant-1").toString().trim(),
          (r[3] || "Normal").toString().trim(),
          (r[4] || "KBI Plant-1").toString().trim(),
          (r[5] || "-").toString().trim(),
          ts,
          (r[7] || "-").toString().trim()
        ];
      });
  }

  var shSt = ss.getSheetByName("Master_Station");
  if (shSt && shSt.getLastRow() > 1) {
    var rawSt = shSt.getRange(2, 1, shSt.getLastRow() - 1, 4).getValues();
    result.stations = rawSt
      .filter(function(r) { return r[0] && r[0].toString().trim() !== ""; })
      .map(function(r) {
        return [
          r[0].toString().trim(),
          (r[1] || "Plant-1").toString().trim(),
          (r[2] || "-").toString().trim(),
          (r[3] || "-").toString().trim()
        ];
      });
  }

  var shUser = ss.getSheetByName("Master_User");
  if (shUser && shUser.getLastRow() > 1) {
    var rawUsr = shUser.getRange(2, 1, shUser.getLastRow() - 1, 5).getValues();
    result.users = rawUsr
      .filter(function(r) { return r[0] && r[0].toString().trim() !== ""; })
      .map(function(r) {
        return [
          r[0].toString().trim(),
          (r[1] || "-").toString().trim(),
          "****",
          (r[3] || "Operator").toString().trim(),
          (r[4] || "Plant-1").toString().trim()
        ];
      });
  }

  var shLog = ss.getSheetByName("Log_Packaging");
  if (shLog && shLog.getLastRow() > 1) {
    var rawLogs = shLog.getRange(2, 1, shLog.getLastRow() - 1, 8).getValues();
    result.logs = rawLogs
      .filter(function(r) { return r[1] && r[1].toString().trim() !== ""; })
      .map(function(r) {
        var tStr = "-";
        if (r[0]) {
          var d = new Date(r[0]);
          tStr = !isNaN(d.getTime()) ? Utilities.formatDate(d, tz, "dd/MM/yyyy HH:mm") : r[0].toString();
        }
        return [
          tStr,
          r[1].toString().trim(),
          (r[2] || "-").toString().trim(),
          (r[3] || "-").toString().trim(),
          (r[4] || "-").toString().trim(),
          (r[5] || "-").toString().trim(),
          (r[6] || "-").toString().trim(),
          (r[7] || "-").toString().trim()
        ];
      })
      .reverse();
  }

  return result;
}

// =========================================================================
// 3. VALIDASI & TRANSAKSI HARIAN (TRANSFER PLANT & ABNORMALITY CUSTOMER)
// =========================================================================
function validatePackaging(idPackaging) {
  var ss = getActiveSS();
  var sheet = ss.getSheetByName("Master_Packaging");
  if (!sheet) return { success: false, message: "Sheet Master_Packaging tidak ditemukan!" };

  var searchId = (idPackaging || "").toString().trim().toUpperCase();
  var data = sheet.getDataRange().getValues();
  for (var i = 1; i < data.length; i++) {
    if ((data[i][0] || "").toString().trim().toUpperCase() === searchId) {
      return {
        success: true,
        idPackaging: data[i][0].toString().trim(),
        tipePackaging: (data[i][1] || "-").toString().trim(),
        plantAktif: (data[i][2] || "Plant-1").toString().trim(),
        statusKondisi: (data[i][3] || "Normal").toString().trim(),
        lokasiAktual: (data[i][4] || "KBI Plant-1").toString().trim(),
        stationOpname: (data[i][5] || "-").toString().trim()
      };
    }
  }
  return { success: false, message: "QR '" + idPackaging + "' tidak terdaftar di Master_Packaging!" };
}

function saveDailyTransaction(idPackaging, jenisTransaksi, targetTujuan, operator, catatan) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    var ss = getActiveSS();
    var shPack = ss.getSheetByName("Master_Packaging");
    var shLog = ss.getSheetByName("Log_Packaging");
    if (!shPack || !shLog) return { success: false, message: "Database sheet belum lengkap!" };

    var key = idPackaging.toString().trim().toUpperCase();
    var data = shPack.getDataRange().getValues();
    var foundRow = -1;
    for (var i = 1; i < data.length; i++) {
      if ((data[i][0] || "").toString().trim().toUpperCase() === key) {
        foundRow = i + 1;
        break;
      }
    }
    if (foundRow === -1) return { success: false, message: "ID Packaging tidak ditemukan!" };

    var rowVals = data[foundRow - 1];
    var dariLokasi = (rowVals[4] || "-").toString().trim();
    var plantBaru = (rowVals[2] || "Plant-1").toString().trim();
    var statusBaru = (rowVals[3] || "Normal").toString().trim();
    var keLokasi = dariLokasi;
    var now = new Date();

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
      keLokasi = (targetTujuan || "Customer").toString().trim();
    } else if (jenisTransaksi === "Kembali ke Plant") {
      plantBaru = (targetTujuan || "Plant-1").toString().trim();
      statusBaru = "Normal";
      keLokasi = "KBI " + plantBaru;
    } else if (jenisTransaksi === "Rusak") {
      statusBaru = "Rusak";
      keLokasi = "Area Maintenance/Repair";
    } else if (jenisTransaksi === "Hilang") {
      statusBaru = "Hilang";
      keLokasi = "-";
    }

    shPack.getRange(foundRow, 3, 1, 5).setValues([[plantBaru, statusBaru, keLokasi, rowVals[5] || "-", now]]);
    shLog.appendRow([now, rowVals[0], jenisTransaksi, dariLokasi, keLokasi, "-", operator, catatan || "-"]);
    SpreadsheetApp.flush();

    return { success: true, message: rowVals[0] + " berhasil diproses (" + jenisTransaksi + ")!" };
  } catch (e) {
    return { success: false, message: "Gagal simpan transaksi: " + e.message };
  } finally {
    lock.releaseLock();
  }
}

// =========================================================================
// 4. STOCK OPNAME (DETAIL STATION PER PLANT + REKONSILIASI SELISIH)
// =========================================================================
function recordStockOpname(idPackaging, plantOpname, stationOpname, operator, forceSyncLocation) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    var ss = getActiveSS();
    var tz = Session.getScriptTimeZone();
    var shPack = ss.getSheetByName("Master_Packaging");
    var shLog = ss.getSheetByName("Log_Packaging");
    if (!shPack || !shLog) return { success: false, message: "Database sheet belum lengkap!" };

    var key = idPackaging.toString().trim().toUpperCase();
    var data = shPack.getDataRange().getValues();
    var foundRow = -1;
    for (var i = 1; i < data.length; i++) {
      if ((data[i][0] || "").toString().trim().toUpperCase() === key) {
        foundRow = i + 1;
        break;
      }
    }
    if (foundRow === -1) return { success: false, message: "QR '" + idPackaging + "' tidak terdaftar!" };

    var rowVals = data[foundRow - 1];
    var currPlant = (rowVals[2] || "Plant-1").toString().trim();
    var currStatus = (rowVals[3] || "Normal").toString().trim();
    var currLokasi = (rowVals[4] || "-").toString().trim();

    var hasMismatch = (currStatus !== "Normal" || currPlant !== plantOpname);
    if (hasMismatch && !forceSyncLocation) {
      return {
        success: false,
        mismatch: true,
        message: "Selisih lokasi! Sistem mencatat " + rowVals[0] + " di '" + currLokasi + "' (" + currStatus + "), sedangkan opname di '" + plantOpname + " - " + stationOpname + "'."
      };
    }

    var now = new Date();
    var nowStr = Utilities.formatDate(now, tz, "dd/MM/yyyy HH:mm");
    var expectedLokasi = "KBI " + plantOpname;
    var detailStation = plantOpname + " | " + stationOpname;

    shPack.getRange(foundRow, 3, 1, 6).setValues([[plantOpname, "Normal", expectedLokasi, detailStation, now, nowStr]]);
    shLog.appendRow([
      now,
      rowVals[0],
      "Stock Opname",
      currLokasi,
      expectedLokasi,
      detailStation,
      operator,
      forceSyncLocation ? "Rekonsiliasi selisih lokasi saat Opname" : "Verifikasi fisik Opname"
    ]);
    SpreadsheetApp.flush();

    return {
      success: true,
      message: rowVals[0] + " terverifikasi di " + detailStation,
      item: {
        idPackaging: rowVals[0],
        tipePackaging: rowVals[1],
        stationOpname: detailStation,
        lastOpname: nowStr
      }
    };
  } catch (e) {
    return { success: false, message: "Gagal simpan Opname: " + e.message };
  } finally {
    lock.releaseLock();
  }
}

// =========================================================================
// 5. CRUD MASTER DATA (ADMIN)
// =========================================================================
function getNextPackagingId(tipe) {
  var ss = getActiveSS();
  var sheet = ss.getSheetByName("Master_Packaging");
  var prefix = (tipe || "RACK").toString().trim().toUpperCase().replace(/\s+/g, "-");
  if (!sheet || sheet.getLastRow() < 2) return { success: true, nextId: prefix + "-001" };

  var data = sheet.getDataRange().getValues();
  var maxNum = 0;
  for (var i = 1; i < data.length; i++) {
    if ((data[i][1] || "").toString().trim().toUpperCase() === tipe.toString().trim().toUpperCase()) {
      var m = (data[i][0] || "").toString().match(/\d+$/);
      if (m) {
        var n = parseInt(m[0], 10);
        if (n > maxNum) maxNum = n;
      }
    }
  }
  var padded = ("000" + (maxNum + 1)).slice(-3);
  return { success: true, nextId: prefix + "-" + padded };
}

function addPackaging(id, tipe, plantAwal) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    var ss = getActiveSS();
    var sheet = ss.getSheetByName("Master_Packaging");
    var cleanId = id.toString().trim().toUpperCase();
    var data = sheet.getDataRange().getValues();
    for (var i = 1; i < data.length; i++) {
      if ((data[i][0] || "").toString().trim().toUpperCase() === cleanId) {
        return { success: false, message: "ID " + cleanId + " sudah terdaftar!" };
      }
    }
    sheet.appendRow([cleanId, tipe.toString().trim(), plantAwal, "Normal", "KBI " + plantAwal, plantAwal + " | Empty Area", new Date(), "-"]);
    SpreadsheetApp.flush();
    return { success: true, message: "Unit " + cleanId + " berhasil didaftarkan di " + plantAwal + "!" };
  } catch (e) {
    return { success: false, message: e.message };
  } finally {
    lock.releaseLock();
  }
}

function addStation(id, plant, namaStation, keterangan) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    var ss = getActiveSS();
    var sheet = ss.getSheetByName("Master_Station");
    var cleanId = id.toString().trim().toUpperCase();
    var data = sheet.getDataRange().getValues();
    for (var i = 1; i < data.length; i++) {
      if ((data[i][0] || "").toString().trim().toUpperCase() === cleanId) {
        return { success: false, message: "ID Station sudah ada!" };
      }
    }
    sheet.appendRow([cleanId, plant, namaStation.toString().trim(), (keterangan || "-").toString().trim()]);
    SpreadsheetApp.flush();
    return { success: true, message: "Station " + namaStation + " (" + plant + ") ditambahkan!" };
  } catch (e) {
    return { success: false, message: e.message };
  } finally {
    lock.releaseLock();
  }
}

function addUser(id, username, pin, role, plantDefault) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    var ss = getActiveSS();
    var sheet = ss.getSheetByName("Master_User");
    var cleanUser = username.toString().trim();
    var data = sheet.getDataRange().getValues();
    for (var i = 1; i < data.length; i++) {
      if ((data[i][1] || "").toString().trim().toLowerCase() === cleanUser.toLowerCase()) {
        return { success: false, message: "Username sudah terdaftar!" };
      }
    }
    var hashed = (role === "Admin" && pin) ? hashPin(pin) : "";
    sheet.appendRow([id.toString().trim().toUpperCase(), cleanUser, hashed, role, plantDefault || "Plant-1"]);
    SpreadsheetApp.flush();
    return { success: true, message: "Akun " + cleanUser + " (" + role + ") ditambahkan!" };
  } catch (e) {
    return { success: false, message: e.message };
  } finally {
    lock.releaseLock();
  }
}

function deleteRow(sheetName, keyId) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    var ss = getActiveSS();
    var sheet = ss.getSheetByName(sheetName);
    if (!sheet) return { success: false, message: "Sheet tidak ditemukan!" };
    var data = sheet.getDataRange().getValues();
    for (var i = 1; i < data.length; i++) {
      if ((data[i][0] || "").toString().trim() === keyId.toString().trim()) {
        sheet.deleteRow(i + 1);
        SpreadsheetApp.flush();
        return { success: true, message: "Data " + keyId + " berhasil dihapus!" };
      }
    }
    return { success: false, message: "Data tidak ditemukan!" };
  } catch (e) {
    return { success: false, message: e.message };
  } finally {
    lock.releaseLock();
  }
}
