// =========================================================================
// UI HELPERS, BADGES & AUDIO/HAPTIC FEEDBACK (DARK TELEMETRY)
// =========================================================================

export function showToast(message, type = "success") {
  const wrap = document.getElementById("toastNotification");
  const content = document.getElementById("toastContent");
  const icon = document.getElementById("toastIcon");
  const msg = document.getElementById("toastMessage");
  if (!wrap || !content || !msg) return;

  msg.innerText = message;
  if (type === "error") {
    content.className = "flex items-center gap-3 bg-[#1E2530] text-rose-200 px-4 py-3.5 rounded-xl shadow-2xl border border-rose-500/50 max-w-sm w-full sm:w-auto";
    icon.innerHTML = '<i data-lucide="x-circle" class="w-5 h-5 text-rose-400"></i>';
  } else if (type === "warning") {
    content.className = "flex items-center gap-3 bg-[#1E2530] text-amber-200 px-4 py-3.5 rounded-xl shadow-2xl border border-amber-500/50 max-w-sm w-full sm:w-auto";
    icon.innerHTML = '<i data-lucide="alert-triangle" class="w-5 h-5 text-amber-400"></i>';
  } else {
    content.className = "flex items-center gap-3 bg-[#1E2530] text-emerald-200 px-4 py-3.5 rounded-xl shadow-2xl border border-emerald-500/50 max-w-sm w-full sm:w-auto";
    icon.innerHTML = '<i data-lucide="check-circle-2" class="w-5 h-5 text-emerald-400"></i>';
  }

  if (window.lucide) window.lucide.createIcons();
  wrap.classList.remove("-translate-y-32", "opacity-0");
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => {
    wrap.classList.add("-translate-y-32", "opacity-0");
  }, 3000);
}

export function triggerFeedback(mode = "success", voiceText = "") {
  try {
    if (navigator.vibrate) {
      navigator.vibrate(mode === "success" ? [70] : [140, 60, 140]);
    }
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) {
      const ctx = new Ctx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = mode === "success" ? "sine" : "sawtooth";
      osc.frequency.value = mode === "success" ? 880 : 220;
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.18);
      osc.start();
      osc.stop(ctx.currentTime + 0.19);
    }
    if (voiceText && "speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(voiceText);
      u.lang = "id-ID";
      u.rate = 1.1;
      window.speechSynthesis.speak(u);
    }
  } catch (_) {}
}

export function getStatusBadgeHTML(status) {
  const st = String(status || "").trim();
  if (st === "Normal") {
    return '<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"><span class="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>Normal</span>';
  }
  if (st === "Abnormality") {
    return '<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-500/15 text-blue-400 border border-blue-500/30"><span class="w-1.5 h-1.5 rounded-full bg-blue-400"></span>Abnormality</span>';
  }
  if (st === "Rusak" || st === "Repair") {
    return `<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30"><span class="w-1.5 h-1.5 rounded-full bg-amber-400"></span>${st}</span>`;
  }
  if (st === "Hilang") {
    return '<span class="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-rose-500/15 text-rose-400 border border-rose-500/30"><span class="w-1.5 h-1.5 rounded-full bg-rose-400"></span>Hilang</span>';
  }
  return `<span class="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-700 text-slate-300">${st || "-"}</span>`;
}

export function getActivityBadgeHTML(activity) {
  const act = String(activity || "");
  if (act.includes("Transfer")) {
    return `<span class="px-2 py-0.5 rounded-md text-[11px] font-bold bg-indigo-500/15 text-indigo-300 border border-indigo-500/30">${act}</span>`;
  }
  if (act.includes("Abnormality")) {
    return `<span class="px-2 py-0.5 rounded-md text-[11px] font-bold bg-blue-500/15 text-blue-300 border border-blue-500/30">${act}</span>`;
  }
  if (act.includes("Opname")) {
    return `<span class="px-2 py-0.5 rounded-md text-[11px] font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">${act}</span>`;
  }
  if (act.includes("Rusak") || act.includes("Hilang")) {
    return `<span class="px-2 py-0.5 rounded-md text-[11px] font-bold bg-rose-500/15 text-rose-300 border border-rose-500/30">${act}</span>`;
  }
  return `<span class="px-2 py-0.5 rounded-md text-[11px] font-bold bg-slate-700 text-slate-200">${act || "-"}</span>`;
}

function parseTimestampMs(rawTs) {
  if (rawTs === null || rawTs === undefined || rawTs === "") return null;
  if (typeof rawTs === "number") {
    if (!Number.isFinite(rawTs) || rawTs <= 0) return null;
    return rawTs < 1e11 ? rawTs * 1000 : rawTs;
  }
  const num = Number(rawTs);
  if (Number.isFinite(num) && num > 0) {
    return num < 1e11 ? num * 1000 : num;
  }
  const parsed = Date.parse(String(rawTs));
  return Number.isNaN(parsed) ? null : parsed;
}

export function getAgingLabel(timestampMs, status, station = "") {
  const st = String(status || "").trim();
  const stn = String(station || "").toLowerCase().replace(/[_-]+/g, " ");

  const isAbnormality = st.toLowerCase() === "abnormality";
  const isRepairOrRusak = ["rusak", "repair"].includes(st.toLowerCase());
  const isPartNg = stn.includes("part ng");

  // Durasi HANYA aktif untuk Abnormality (Customer), Repair/Rusak, dan Part NG
  if (!isAbnormality && !isRepairOrRusak && !isPartNg) {
    return '<span class="text-slate-500 font-semibold">--</span>';
  }

  const startMs = parseTimestampMs(timestampMs);
  if (!startMs) {
    return '<span class="inline-block px-2.5 py-0.5 rounded-md bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[11px] font-bold tabular-nums">0 Jam</span>';
  }

  const diffMs = Math.max(0, Date.now() - startMs);
  const days = Math.floor(diffMs / 86400000);
  const hours = Math.floor((diffMs % 86400000) / 3600000);
  const mins = Math.floor((diffMs % 3600000) / 60000);

  const label = days > 0 ? `${days} Hari ${hours} Jam` : hours > 0 ? `${hours} Jam` : `${mins} min`;

  if (days >= 7) {
    return `<span class="inline-block px-2.5 py-0.5 rounded-md bg-rose-500 text-white text-[11px] font-extrabold tabular-nums shadow-xs">${label}</span>`;
  }
  if (days >= 3) {
    return `<span class="inline-block px-2.5 py-0.5 rounded-md bg-amber-500 text-slate-950 text-[11px] font-extrabold tabular-nums shadow-xs">${label}</span>`;
  }
  return `<span class="inline-block px-2.5 py-0.5 rounded-md bg-emerald-500/90 text-slate-950 text-[11px] font-extrabold tabular-nums shadow-xs">${label}</span>`;
}
