// =========================================================================
// CAMERA WEBRTC + BARCODE DETECTOR / JSQR ENGINE (SCANNER & STOCK OPNAME)
// =========================================================================
import { showToast, triggerFeedback } from "./ui.js";

let activeStream = null;
let animFrameId = null;
let isRunning = false;
let isPaused = false;
let isTorchOn = false;
let currentVideoEl = null;
let currentCanvasEl = null;
let onDetectCallback = null;

export function setScannerPaused(paused) {
  isPaused = paused;
}

export async function startCameraStream({ videoEl, canvasEl, statusEl, alertEl, viewportEl, onDetect }) {
  await stopCameraStream();
  currentVideoEl = videoEl;
  currentCanvasEl = canvasEl;
  onDetectCallback = onDetect;

  if (alertEl) alertEl.classList.add("hidden");
  if (viewportEl) viewportEl.classList.remove("hidden");
  if (statusEl) {
    statusEl.innerHTML = '<span class="w-2 h-2 rounded-full bg-amber-400 animate-ping"></span> MEMBUKA KAMERA...';
  }

  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error("Browser tidak mendukung akses kamera langsung.");
    }

    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false
      });
    } catch (e) {
      stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    }

    activeStream = stream;
    videoEl.srcObject = stream;
    await videoEl.play();

    isRunning = true;
    isPaused = false;
    isTorchOn = false;

    if (statusEl) {
      statusEl.innerHTML = '<span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span> KAMERA AKTIF';
    }
    startDecodeLoop();
    return true;
  } catch (err) {
    isRunning = false;
    if (viewportEl) viewportEl.classList.add("hidden");
    if (alertEl) alertEl.classList.remove("hidden");
    return false;
  }
}

function startDecodeLoop() {
  if (!currentVideoEl || !currentCanvasEl) return;
  const ctx = currentCanvasEl.getContext("2d", { willReadFrequently: true });
  let nativeDetector = null;

  if ("BarcodeDetector" in window) {
    try {
      nativeDetector = new window.BarcodeDetector({ formats: ["qr_code", "code_128", "code_39", "ean_13"] });
    } catch (e) {
      nativeDetector = null;
    }
  }

  const tick = async () => {
    if (!isRunning) return;

    if (!isPaused && currentVideoEl.readyState === currentVideoEl.HAVE_ENOUGH_DATA) {
      try {
        if (nativeDetector) {
          const codes = await nativeDetector.detect(currentVideoEl);
          if (codes && codes.length > 0 && codes[0].rawValue) {
            if (onDetectCallback) onDetectCallback(codes[0].rawValue.trim());
          }
        }

        if (!isPaused && typeof window.jsQR !== "undefined") {
          const w = currentVideoEl.videoWidth;
          const h = currentVideoEl.videoHeight;
          if (w > 0 && h > 0) {
            const scale = Math.min(1, 640 / Math.max(w, h));
            currentCanvasEl.width = Math.floor(w * scale);
            currentCanvasEl.height = Math.floor(h * scale);
            ctx.drawImage(currentVideoEl, 0, 0, currentCanvasEl.width, currentCanvasEl.height);
            const imgData = ctx.getImageData(0, 0, currentCanvasEl.width, currentCanvasEl.height);
            const qr = window.jsQR(imgData.data, imgData.width, imgData.height, { inversionAttempts: "dontInvert" });
            if (qr && qr.data && onDetectCallback) {
              onDetectCallback(qr.data.trim());
            }
          }
        }
      } catch (e) {}
    }

    animFrameId = requestAnimationFrame(tick);
  };

  animFrameId = requestAnimationFrame(tick);
}

export async function stopCameraStream() {
  isRunning = false;
  isPaused = false;
  if (animFrameId) {
    cancelAnimationFrame(animFrameId);
    animFrameId = null;
  }
  if (activeStream) {
    activeStream.getTracks().forEach((t) => {
      try { t.stop(); } catch (e) {}
    });
    activeStream = null;
  }
  if (currentVideoEl) {
    currentVideoEl.srcObject = null;
  }
  isTorchOn = false;
}

export async function toggleTorch(labelEl) {
  try {
    const track = activeStream?.getVideoTracks()[0];
    if (!track) return;
    isTorchOn = !isTorchOn;
    await track.applyConstraints({ advanced: [{ torch: isTorchOn }] });
    if (labelEl) labelEl.innerText = isTorchOn ? "Senter: ON" : "Senter: OFF";
  } catch (e) {
    showToast("Senter tidak didukung pada perangkat ini", "error");
  }
}

export function decodeQrFromImageFile(file, onSuccess) {
  if (!file) return;
  showToast("Membaca QR dari foto...");
  const img = new Image();
  const url = URL.createObjectURL(file);
  img.onload = () => {
    const canvas = document.createElement("canvas");
    const scale = Math.min(1, 1000 / Math.max(img.width, img.height));
    canvas.width = Math.floor(img.width * scale);
    canvas.height = Math.floor(img.height * scale);
    const ctx = canvas.getContext("2d");
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    URL.revokeObjectURL(url);

    if (typeof window.jsQR !== "undefined") {
      const code = window.jsQR(imgData.data, imgData.width, imgData.height);
      if (code && code.data) {
        onSuccess(code.data.trim());
        return;
      }
    }
    triggerFeedback("error", "QR tidak terbaca");
    showToast("QR tidak terbaca dari foto. Pastikan gambar jelas & terang!", "error");
  };
  img.src = url;
}
