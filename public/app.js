// ============================================================
//  Image Upscaler Pro 3D — Frontend logic
//  Powered by @cyber_bot01
// ============================================================

const CREDIT = "@cyber_bot01";

const $ = (s) => document.querySelector(s);
const $$ = (s) => document.querySelectorAll(s);

const dropzone       = $("#dropzone");
const fileInput      = $("#fileInput");
const preview        = $("#preview");
const previewImg     = $("#previewImg");
const removeBtn      = $("#removeBtn");
const dropInner      = $("#dropInner");
const upscaleBtn     = $("#upscaleBtn");
const ctaText        = upscaleBtn.querySelector(".cta-text");
const resultCard     = $("#resultCard");
const errorCard      = $("#errorCard");
const errorMsg       = $("#errorMsg");
const errorDismiss   = $("#errorDismiss");
const resultOriginal = $("#resultOriginal");
const resultUpscaled = $("#resultUpscaled");
const downloadLink   = $("#downloadLink");
const newBtn         = $("#newBtn");
const tookTime       = $("#tookTime");
const scaleBadge     = $("#scaleBadge");
const scaleBadge2    = $("#scaleBadge2");
const remainingCreds = $("#remainingCredits");
const cursorGlow     = $("#cursorGlow");
const card3d         = $("#card3d");
const cardFace       = card3d.querySelector(".card-face");

let selectedFile  = null;
let selectedScale = "4x";

// ── 3D tilt on the main card ──────────────────────────────
card3d.addEventListener("mousemove", (e) => {
  const rect = card3d.getBoundingClientRect();
  const x = (e.clientX - rect.left) / rect.width  - 0.5;
  const y = (e.clientY - rect.top)  / rect.height - 0.5;
  cardFace.style.transform = `
    rotateY(${x * 8}deg)
    rotateX(${-y * 8}deg)
    translateZ(0)
  `;
});
card3d.addEventListener("mouseleave", () => {
  cardFace.style.transform = "rotateY(0deg) rotateX(0deg)";
});

// ── mouse-following glow ──────────────────────────────────
document.addEventListener("mousemove", (e) => {
  cursorGlow.style.transform = `translate(${e.clientX}px, ${e.clientY}px) translate(-50%, -50%)`;
});

// ── 3D particle background ────────────────────────────────
(function init3DBackground() {
  const canvas = document.getElementById("bg3d");
  const ctx    = canvas.getContext("2d");
  let W, H, particles = [];
  let mouseX = -1000, mouseY = -1000;

  const COLORS = [
    "rgba(139, 92, 246, 0.6)",   // violet
    "rgba(6, 182, 212, 0.6)",    // cyan
    "rgba(236, 72, 153, 0.5)",   // pink
    "rgba(255, 255, 255, 0.4)",
  ];

  function resize() {
    W = canvas.width  = window.innerWidth  * window.devicePixelRatio;
    H = canvas.height = window.innerHeight * window.devicePixelRatio;
    canvas.style.width  = window.innerWidth  + "px";
    canvas.style.height = window.innerHeight + "px";
  }
  resize();
  window.addEventListener("resize", resize);

  // spawn particles
  const count = Math.min(80, Math.floor((window.innerWidth * window.innerHeight) / 25000));
  for (let i = 0; i < count; i++) {
    particles.push({
      x:  Math.random() * W,
      y:  Math.random() * H,
      z:  Math.random() * 1.5 + 0.3,    // depth
      vx: (Math.random() - 0.5) * 0.4,
      vy: (Math.random() - 0.5) * 0.4,
      r:  Math.random() * 2.5 + 0.8,
      c:  COLORS[Math.floor(Math.random() * COLORS.length)],
    });
  }

  document.addEventListener("mousemove", (e) => {
    mouseX = e.clientX * window.devicePixelRatio;
    mouseY = e.clientY * window.devicePixelRatio;
  });

  function draw() {
    ctx.clearRect(0, 0, W, H);

    // draw connecting lines first (behind particles)
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const a = particles[i], b = particles[j];
        const dx = a.x - b.x, dy = a.y - b.y;
        const dist = Math.sqrt(dx*dx + dy*dy);
        const maxDist = 140 * window.devicePixelRatio * ((a.z + b.z) / 2);
        if (dist < maxDist) {
          const alpha = (1 - dist / maxDist) * 0.18;
          ctx.strokeStyle = `rgba(139, 92, 246, ${alpha})`;
          ctx.lineWidth = 0.5 * window.devicePixelRatio;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }
    }

    // draw particles
    for (const p of particles) {
      // 3D parallax with mouse
      const px = (mouseX - W/2) * 0.02 * p.z;
      const py = (mouseY - H/2) * 0.02 * p.z;

      ctx.beginPath();
      ctx.arc(p.x + px, p.y + py, p.r * p.z * window.devicePixelRatio, 0, Math.PI * 2);
      ctx.fillStyle = p.c;
      ctx.fill();

      // glow
      const grad = ctx.createRadialGradient(
        p.x + px, p.y + py, 0,
        p.x + px, p.y + py, p.r * 6 * window.devicePixelRatio
      );
      grad.addColorStop(0, p.c.replace(/[\d.]+\)/, "0.15)"));
      grad.addColorStop(1, p.c.replace(/[\d.]+\)/, "0)"));
      ctx.fillStyle = grad;
      ctx.fillRect(
        p.x + px - p.r * 6 * window.devicePixelRatio,
        p.y + py - p.r * 6 * window.devicePixelRatio,
        p.r * 12 * window.devicePixelRatio,
        p.r * 12 * window.devicePixelRatio
      );

      // move
      p.x += p.vx * p.z;
      p.y += p.vy * p.z;

      // wrap
      if (p.x < 0) p.x = W;
      if (p.x > W) p.x = 0;
      if (p.y < 0) p.y = H;
      if (p.y > H) p.y = 0;
    }

    requestAnimationFrame(draw);
  }
  draw();
})();

// ── file picking ──────────────────────────────────────────
dropzone.addEventListener("click", (e) => {
  if (e.target.closest(".remove-btn")) return;
  fileInput.click();
});
dropzone.addEventListener("dragover", (e) => {
  e.preventDefault();
  dropzone.classList.add("dragover");
});
dropzone.addEventListener("dragleave", () => dropzone.classList.remove("dragover"));
dropzone.addEventListener("drop", (e) => {
  e.preventDefault();
  dropzone.classList.remove("dragover");
  if (e.dataTransfer.files[0]) handleFile(e.dataTransfer.files[0]);
});
fileInput.addEventListener("change", (e) => {
  if (e.target.files[0]) handleFile(e.target.files[0]);
});
removeBtn.addEventListener("click", (e) => {
  e.stopPropagation();
  clearFile();
});

function handleFile(file) {
  if (!/^image\/(png|jpe?g|webp)$/i.test(file.type)) {
    return showError("Unsupported file. Use PNG, JPG or WEBP.");
  }
  if (file.size > 15 * 1024 * 1024) {
    return showError("File too large. Max 15 MB.");
  }
  selectedFile = file;
  const url = URL.createObjectURL(file);
  previewImg.src = url;
  preview.hidden  = false;
  dropInner.style.display = "none";
  upscaleBtn.disabled = false;
  hideError();
  resultCard.hidden = true;
}

function clearFile() {
  selectedFile = null;
  fileInput.value = "";
  previewImg.src = "";
  preview.hidden  = true;
  dropInner.style.display = "";
  upscaleBtn.disabled = true;
}

// ── scale buttons ─────────────────────────────────────────
$$(".scale-btn").forEach(btn => {
  btn.addEventListener("click", () => {
    $$(".scale-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    selectedScale = btn.dataset.scale;
  });
});

// ── upscale ───────────────────────────────────────────────
upscaleBtn.addEventListener("click", async () => {
  if (!selectedFile) return;
  setLoading(true);
  hideError();

  const formData = new FormData();
  formData.append("image", selectedFile);
  formData.append("scale", selectedScale);

  try {
    const t0 = Date.now();
    const res  = await fetch("/api/upscale", { method: "POST", body: formData });
    const json = await res.json();

    if (!res.ok || !json.success) {
      throw new Error(json.error || `server returned ${res.status}`);
    }

    resultOriginal.src = previewImg.src;
    resultUpscaled.src = json.result.upscaled_url;
    downloadLink.href  = json.result.upscaled_url;
    downloadLink.setAttribute("download",
      (json.result.name || "upscaled") + "_" + selectedScale + ".jpg");
    scaleBadge.textContent  = selectedScale;
    scaleBadge2.textContent = selectedScale;
    tookTime.textContent    = `${json.took_ms} ms`;
    remainingCreds.textContent = `${json.result.remaining_credits ?? "?"} credits left`;
    resultCard.hidden = false;
    resultCard.scrollIntoView({ behavior: "smooth", block: "center" });
  } catch (err) {
    showError(err.message);
  } finally {
    setLoading(false);
  }
});

// ── reset / dismiss ───────────────────────────────────────
newBtn.addEventListener("click", () => {
  resultCard.hidden = true;
  clearFile();
  window.scrollTo({ top: 0, behavior: "smooth" });
});
errorDismiss.addEventListener("click", hideError);

// ── helpers ───────────────────────────────────────────────
function setLoading(on) {
  upscaleBtn.disabled = on;
  upscaleBtn.classList.toggle("loading", on);
  ctaText.textContent = on ? "Upscaling magic…" : "✨ Upscale Now";
}
function showError(msg) {
  errorMsg.textContent = msg;
  errorCard.hidden    = false;
  errorCard.scrollIntoView({ behavior: "smooth", block: "center" });
}
function hideError() { errorCard.hidden = true; }

// ── health badge ──────────────────────────────────────────
fetch("/api/health")
  .then(r => r.json())
  .then(d => console.log(`%c✔ ${d.powered_by} — Image Upscaler Pro 3D ready`, "color:#8b5cf6;font-weight:bold;font-size:14px"))
  .catch(() => {});
