// =========================================================================
// MANAJEMEN OTENTIKASI DUAL-LOGIN (OPERATOR TANPA PIN VS ADMIN DENGAN PIN)
// =========================================================================
import { Api } from "./api.js";
import { showToast } from "./ui.js";

export const AuthState = {
  isLoggedIn: false,
  username: "",
  role: "",
  plantDefault: "Plant-1"
};

let selectedLoginMode = "operator";

export function openLoginModal(defaultTab = "operator") {
  document.getElementById("loginError").classList.add("hidden");
  switchLoginMode(defaultTab);
  document.getElementById("loginModal").classList.remove("hidden");
  setTimeout(() => document.getElementById("usernameInput").focus(), 100);
}

export function closeLoginModal() {
  document.getElementById("loginModal").classList.add("hidden");
}

export function switchLoginMode(mode) {
  selectedLoginMode = mode;
  const tabOp = document.getElementById("tabLoginOperator");
  const tabAd = document.getElementById("tabLoginAdmin");
  const passWrap = document.getElementById("adminPasswordWrapper");
  const hint = document.getElementById("loginModeHint");
  const btn = document.getElementById("btnLogin");
  document.getElementById("loginError").classList.add("hidden");

  if (mode === "operator") {
    tabOp.className = "h-10 rounded-xl font-extrabold text-xs bg-white text-slate-900 shadow-xs flex items-center justify-center gap-1.5 transition";
    tabAd.className = "h-10 rounded-xl font-bold text-xs text-slate-500 hover:text-slate-800 flex items-center justify-center gap-1.5 transition";
    passWrap.classList.add("hidden");
    document.getElementById("passwordInput").value = "";
    hint.className = "text-[11px] text-emerald-700 bg-emerald-50/80 border border-emerald-200/70 px-3 py-2 rounded-xl font-medium";
    hint.innerText = "Mode Operator: Cukup masukkan Username / NIK terdaftar tanpa password untuk Scan Transaksi & Stock Opname.";
    btn.innerHTML = '<span>Masuk Mode Operator</span><i data-lucide="arrow-right" class="w-4 h-4"></i>';
  } else {
    tabAd.className = "h-10 rounded-xl font-extrabold text-xs bg-white text-slate-900 shadow-xs flex items-center justify-center gap-1.5 transition";
    tabOp.className = "h-10 rounded-xl font-bold text-xs text-slate-500 hover:text-slate-800 flex items-center justify-center gap-1.5 transition";
    passWrap.classList.remove("hidden");
    hint.className = "text-[11px] text-orange-700 bg-orange-50/80 border border-orange-200/70 px-3 py-2 rounded-xl font-medium";
    hint.innerText = "Mode Admin: Wajib memasukkan Username dan PIN/Password untuk akses Master Data, Cetak QR & Rekonsiliasi.";
    btn.innerHTML = '<span>Masuk Panel Admin</span><i data-lucide="arrow-right" class="w-4 h-4"></i>';
    setTimeout(() => document.getElementById("passwordInput").focus(), 100);
  }
  if (window.lucide) window.lucide.createIcons();
}

export async function submitLogin(onSuccessCallback) {
  const user = document.getElementById("usernameInput").value.trim();
  const pass = document.getElementById("passwordInput").value.trim();
  const btn = document.getElementById("btnLogin");
  const err = document.getElementById("loginError");

  if (!user) {
    showToast("Masukkan Username / NIK terlebih dahulu!", "error");
    return;
  }
  if (selectedLoginMode === "admin" && !pass) {
    showToast("Masukkan PIN / Password Admin!", "error");
    return;
  }

  btn.disabled = true;
  btn.innerHTML = "<span>Memvalidasi Akun...</span>";
  err.classList.add("hidden");

  try {
    const res = await Api.checkLogin(user, pass, selectedLoginMode);
    if (res.success) {
      AuthState.isLoggedIn = true;
      AuthState.username = res.username;
      AuthState.role = selectedLoginMode === "operator" ? "Operator" : res.role;
      AuthState.plantDefault = res.plantDefault || "Plant-1";
      if (res.token) sessionStorage.setItem("kbi_session_token", res.token);

      closeLoginModal();
      showToast(`Login berhasil sebagai ${AuthState.role}: ${AuthState.username}`);
      if (typeof onSuccessCallback === "function") onSuccessCallback(AuthState);
    } else {
      err.innerText = res.message;
      err.classList.remove("hidden");
    }
  } catch (e) {
    err.innerText = "Gagal terhubung: " + e.message;
    err.classList.remove("hidden");
  } finally {
    btn.disabled = false;
    switchLoginMode(selectedLoginMode);
  }
}

export function logoutUser(onLogoutCallback) {
  AuthState.isLoggedIn = false;
  AuthState.username = "";
  AuthState.role = "";
  sessionStorage.removeItem("kbi_session_token");
  if (typeof onLogoutCallback === "function") onLogoutCallback();
  showToast("Anda telah logout dari sesi update.");
}
