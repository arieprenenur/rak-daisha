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
