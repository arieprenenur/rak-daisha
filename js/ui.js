// =========================================================================
// UI UTILITIES, TOAST, BADGES, & SOUND/TTS FEEDBACK
// =========================================================================

export function showToast(message, type = "success") {
  const toast = document.getElementById("toastNotification");
  const content = document.getElementById("toastContent");
  const icon = document.getElementById("toastIcon");
  const text = document.getElementById("toastMessage");
  if (!toast || !text) return;

  text.innerText = message;
  if (type === "success") {
    content.className = "flex items-center gap-3 bg-emerald-600 text-white px-4 py-3.5 rounded-2xl shadow-xl border border-emerald-500 max-w-sm w-full sm:w-auto";
    icon.innerHTML = '<i data-lucide="check-circle-2" class="w-5 h-5"></i>';
  } else if (type === "warning") {
    content.className = "flex items-center gap-3 bg-amber-500 text-white px-4 py-3.5 rounded-2xl shadow-xl border border-amber-400 max-w-sm w-full sm:w-auto";
    icon.innerHTML = '<i data-lucide="alert-triangle" class="w-5 h-5"></i>';
  } else {
    content.className = "flex items-center gap-3 bg-rose-600 text-white px-4 py-3.5 rounded-2xl shadow-xl border border-rose-500 max-w-sm w-full sm:w-auto";
    icon.innerHTML = '<i data-lucide="alert-circle" class="w-5 h-5"></i>';
  }
  if (window.lucide) window.lucide.createIcons();

  toast.classList.remove("-translate-y-32", "opacity-0");
  toast.classList.add("translate-y-0", "opacity-100");
  clearTimeout(window._kbiToastTimeout);
  window._kbiToastTimeout = setTimeout(() => {
    toast.classList.remove("translate-y-0", "opacity-100");
    toast.classList.add("-translate-y-32", "opacity-0");
  }, 3400);
}

export function speakNotification(text) {
  try {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "id-ID";
    utterance.rate = 1.08;
    const voices = window.speechSynthesis.getVoices();
    const idVoice = voices.find((v) => v.lang && v.lang.toLowerCase().includes("id"));
    if (idVoice) utterance.voice = idVoice;
    window.speechSynthesis.speak(utterance);
  } catch (e) {}
}

export function triggerFeedback(type, spokenText = "") {
  try {
    if (navigator.vibrate) {
      navigator.vibrate(type === "success" ? [90] : [180, 80, 180]);
    }
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.connect(gain);
    gain.connect(ctx.destination);
    if (type === "success") {
      osc.frequency.setValueAtTime(920, ctx.currentTime);
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      osc.start();
      osc.stop(ctx.currentTime + 0.12);
    } else {
      osc.frequency.setValueAtTime(220, ctx.currentTime);
      gain.gain.setValueAtTime(0.25, ctx.currentTime);
      osc.start();
      osc.stop(ctx.currentTime + 0.35);
    }
  } catch (e) {}

  if (spokenText) {
    setTimeout(() => speakNotification(spokenText), 130);
  }
}

export function getStatusBadgeHTML(status) {
  if (status === "Normal") {
    return '<span class="bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-md text-[10px] font-extrabold">Normal (In-Plant)</span>';
  }
  if (status === "Abnormality") {
    return '<span class="bg-blue-100 text-blue-800 px-2.5 py-0.5 rounded-md text-[10px] font-extrabold">Abnormality Customer</span>';
  }
  if (status === "Rusak") {
    return '<span class="bg-amber-100 text-amber-800 px-2.5 py-0.5 rounded-md text-[10px] font-extrabold">Rusak / Repair</span>';
  }
  return '<span class="bg-rose-100 text-rose-800 px-2.5 py-0.5 rounded-md text-[10px] font-extrabold">Hilang</span>';
}

export function getActivityBadgeHTML(act) {
  if (act.includes("Transfer")) {
    return `<span class="bg-indigo-50 text-indigo-700 border border-indigo-200 px-2 py-0.5 rounded text-[10px] font-extrabold">${act}</span>`;
  }
  if (act.includes("Abnormality")) {
    return `<span class="bg-blue-50 text-blue-700 border border-blue-200 px-2 py-0.5 rounded text-[10px] font-extrabold">${act}</span>`;
  }
  if (act.includes("Kembali")) {
    return `<span class="bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded text-[10px] font-extrabold">${act}</span>`;
  }
  if (act.includes("Opname")) {
    return `<span class="bg-purple-50 text-purple-700 border border-purple-200 px-2 py-0.5 rounded text-[10px] font-extrabold">${act}</span>`;
  }
  return `<span class="bg-amber-50 text-amber-700 border border-amber-200 px-2 py-0.5 rounded text-[10px] font-extrabold">${act}</span>`;
}

export function getAgingLabel(timestampMs, status, station = "") {
  const st = (status || "").trim();
  const stn = (station || "").toLowerCase();

  const isAbnormality = st === "Abnormality";
  const isRepairOrRusak = st === "Rusak" || st === "Repair";
  const isPartNg = stn.includes("part ng");

  // Durasi HANYA aktif untuk Abnormality, Repair/Rusak, dan Part NG
  if (!isAbnormality && !isRepairOrRusak && !isPartNg) {
    return '<span class="text-slate-300">-</span>';
  }

  if (!timestampMs) {
    return '<span class="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[11px] font-bold">0 Hari</span>';
  }

  const diffMs = Date.now() - Number(timestampMs);
  const days = Math.max(0, Math.floor(diffMs / 86400000));
  const hours = Math.max(0, Math.floor((diffMs % 86400000) / 3600000));

  const label = days > 0 ? `${days} Hari ${hours} Jam` : `${hours} Jam`;

  if (days >= 7) {
    return `<span class="px-2 py-0.5 rounded-md bg-rose-100 text-rose-700 text-[11px] font-extrabold">${label}</span>`;
  }
  if (days >= 3) {
    return `<span class="px-2 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[11px] font-bold">${label}</span>`;
  }
  return `<span class="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700 text-[11px] font-bold">${label}</span>`;
}
