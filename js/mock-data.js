// =========================================================================
// DATA SIMULASI (MODE PREVIEW) - PLANT-1 & PLANT-2 PT. KBI
// =========================================================================

const STORAGE_KEY = "kbi_wip_packaging_preview_v1";

export function getInitialMockDb() {
  const now = Date.now();
  return {
    // [ID_Packaging, Tipe_Packaging, Plant_Aktif, Status_Kondisi, Lokasi_Aktual, Station_Opname, Last_Update, Last_Opname]
    packaging: [
      ["RACK-4L45W-001", "RACK-4L45W", "Plant-1", "Normal", "KBI Plant-1", "Plant-1 | Empty Area", now - 3600000 * 4, "14/12/2026 08:00"],
      ["RACK-4L45W-002", "RACK-4L45W", "Plant-1", "Normal", "KBI Plant-1", "Plant-1 | Blowmolding", now - 3600000 * 6, "14/12/2026 08:15"],
      ["RACK-4L45W-003", "RACK-4L45W", "Plant-1", "Abnormality", "PT. ADM Sunter", "Plant-1 | Storage", now - 86400000 * 9, "10/12/2026 09:00"],
      ["RACK-5H45-001", "RACK-5H45", "Plant-2", "Normal", "KBI Plant-2", "Plant-2 | Storage", now - 3600000 * 2, "14/12/2026 10:30"],
      ["RACK-5H45-002", "RACK-5H45", "Plant-2", "Normal", "KBI Plant-2", "Plant-2 | Finishing", now - 3600000 * 5, "14/12/2026 10:45"],
      ["RACK-5H45-003", "RACK-5H45", "Plant-2", "Abnormality", "PT. Honda Prospect Motor", "Plant-2 | Finishing", now - 86400000 * 4, "12/12/2026 14:00"],
      ["BOX-WIP-001", "BOX-WIP", "Plant-1", "Normal", "KBI Plant-1", "Plant-1 | Finishing", now - 3600000 * 12, "14/12/2026 08:40"],
      ["BOX-WIP-002", "BOX-WIP", "Plant-2", "Normal", "KBI Plant-2", "Plant-2 | Empty Area", now - 3600000 * 8, "14/12/2026 11:00"],
      ["RACK-STD-001", "RACK-STD", "Plant-1", "Rusak", "Area Maintenance/Repair", "Plant-1 | Storage", now - 86400000 * 2, "13/12/2026 16:00"]
    ],
    // [ID_Station, Plant, Nama_Station, Keterangan]
    stations: [
      ["STN-P1-01", "Plant-1", "Empty Area", "Area penyimpanan packaging kosong Plant-1"],
      ["STN-P1-02", "Plant-1", "Blowmolding", "Area mesin cetak Blowmolding Plant-1"],
      ["STN-P1-03", "Plant-1", "Storage", "Area buffer penyimpanan WIP Plant-1"],
      ["STN-P1-04", "Plant-1", "Finishing", "Area trimming, assembly & QC Plant-1"],
      ["STN-P2-01", "Plant-2", "Empty Area", "Area penyimpanan packaging kosong Plant-2"],
      ["STN-P2-02", "Plant-2", "Blowmolding", "Area mesin cetak Blowmolding Plant-2"],
      ["STN-P2-03", "Plant-2", "Storage", "Area buffer penyimpanan WIP Plant-2"],
      ["STN-P2-04", "Plant-2", "Finishing", "Area trimming, assembly & QC Plant-2"]
    ],
    // [ID_User, Username, Password_Pin, Role, Plant_Default]
    users: [
      ["USR-001", "admin", "1234", "Admin", "Plant-1"],
      ["USR-002", "operator", "", "Operator", "Plant-1"],
      ["USR-003", "op_plant2", "", "Operator", "Plant-2"]
    ],
    // [Timestamp, ID_Packaging, Jenis_Transaksi, Dari_Lokasi, Ke_Lokasi, Detail_Station_Opname, Operator, Catatan]
    logs: [
      ["15/12/2026 09:15", "RACK-5H45-001", "Transfer Plant", "KBI Plant-1", "KBI Plant-2", "-", "operator", "Suplai transfer ke Plant-2"],
      ["14/12/2026 10:45", "RACK-5H45-002", "Stock Opname", "KBI Plant-2", "KBI Plant-2", "Plant-2 | Finishing", "op_plant2", "Opname rutin shift 1"],
      ["11/12/2026 14:20", "RACK-5H45-003", "Abnormality Customer", "KBI Plant-2", "PT. Honda Prospect Motor", "-", "admin", "Kirim urgent part pengganti"]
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
