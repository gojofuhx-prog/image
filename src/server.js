// ============================================================
//  Image Upscaler Pro — Pure-Node HTTP server
//  Powered by @cyber_bot01
//  Zero external dependencies.  Node 18+ only.
// ============================================================

import http   from "http";
import fs     from "fs";
import path   from "path";
import { fileURLToPath } from "url";
import { parseMultipart } from "./multipart.js";
import { upscaleImage }   from "./upscaler.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname  = path.dirname(__filename);
const PUBLIC_DIR = path.join(__dirname, "..", "public");
const TMP_DIR    = path.join(__dirname, "..", "tmp");
const CREDIT     = "@cyber_bot01";
const PORT       = parseInt(process.env.PORT || "3000", 10);
const MAX_FILE   = 15 * 1024 * 1024;

if (!fs.existsSync(TMP_DIR)) fs.mkdirSync(TMP_DIR, { recursive: true });

// ── mime map ──────────────────────────────────────────────
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css":  "text/css; charset=utf-8",
  ".js":   "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png":  "image/png",
  ".jpg":  "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".svg":  "image/svg+xml",
  ".ico":  "image/x-icon",
  ".txt":  "text/plain; charset=utf-8",
};

// ── helpers ───────────────────────────────────────────────
function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "content-type":   "application/json; charset=utf-8",
    "content-length": Buffer.byteLength(body),
    "x-powered-by":   CREDIT,
    "access-control-allow-origin": "*",
  });
  res.end(body);
}

function sendText(res, status, msg) {
  res.writeHead(status, { "content-type": "text/plain; charset=utf-8", "x-powered-by": CREDIT });
  res.end(msg);
}

function serveStatic(req, res) {
  let rel = decodeURIComponent(req.url.split("?")[0]);
  if (rel === "/") rel = "/index.html";
  const filePath = path.join(PUBLIC_DIR, rel);
  if (!filePath.startsWith(PUBLIC_DIR)) return sendText(res, 403, "Forbidden");

  fs.stat(filePath, (err, st) => {
    if (err || !st.isFile()) return sendText(res, 404, "Not Found");
    const ext  = path.extname(filePath).toLowerCase();
    const mime = MIME[ext] || "application/octet-stream";
    res.writeHead(200, {
      "content-type":   mime,
      "content-length": st.size,
      "x-powered-by":   CREDIT,
      "cache-control":  "public, max-age=300",
    });
    fs.createReadStream(filePath).pipe(res);
  });
}

function unlinkSafe(p) { try { fs.unlinkSync(p); } catch {} }

// ── API handlers ──────────────────────────────────────────
function health(_req, res) {
  sendJson(res, 200, {
    status: "ok",
    powered_by: CREDIT,
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
}

function info(_req, res) {
  sendJson(res, 200, {
    name: "Image Upscaler Pro",
    version: "1.0.0",
    credit: CREDIT,
    supported_scales: ["2x", "4x"],
    max_file_size_mb: 15,
    formats: ["png", "jpg", "jpeg", "webp"],
    runtime: `Node ${process.version}`,
  });
}

async function upscale(req, res) {
  const t0 = Date.now();
  let filePath = null;

  try {
    const { files, fields } = await parseMultipart(req, TMP_DIR);
    // (validation below)
    const img  = files.find(f => f.fieldName === "image");
    if (!img) {
      files.forEach(f => unlinkSafe(f.path));
      return sendJson(res, 400, { success: false, error: "no image uploaded (field name: 'image')", credit: CREDIT });
    }

    if (!/^image\/(png|jpe?g|webp)$/i.test(img.mime)) {
      unlinkSafe(img.path);
      return sendJson(res, 400, { success: false, error: "only PNG / JPG / WEBP allowed", credit: CREDIT });
    }

    const scale = (fields.scale || "4x").toString();
    if (!["2", "4", "2x", "4x"].includes(scale)) {
      unlinkSafe(img.path);
      return sendJson(res, 400, { success: false, error: "scale must be 2x or 4x", credit: CREDIT });
    }

    filePath = img.path;
    const result = await upscaleImage(filePath, scale);
    unlinkSafe(filePath);

    sendJson(res, 200, {
      success: true,
      credit: CREDIT,
      took_ms: Date.now() - t0,
      result: {
        upscaled_url:      result.upscaled,
        name:              result.name,
        remaining_credits: result.credits,
      },
    });
  } catch (err) {
    unlinkSafe(filePath);
    console.error("upscale error →", err.message);
    const isClientErr = /no image|expected multipart|exceeds|too large|only PNG|2x or 4x/i.test(err.message);
    sendJson(res, isClientErr ? 400 : 500, { success: false, error: err.message, credit: CREDIT });
  }
}

// ── router ────────────────────────────────────────────────
const server = http.createServer((req, res) => {
  const url = req.url.split("?")[0];
  const method = req.method;

  if (method === "GET"  && url === "/api/health")  return health(req, res);
  if (method === "GET"  && url === "/api/info")    return info(req, res);
  if (method === "POST" && url === "/api/upscale")  return upscale(req, res);

  if (method === "OPTIONS") {
    res.writeHead(204, {
      "access-control-allow-origin":  "*",
      "access-control-allow-methods": "GET, POST, OPTIONS",
      "access-control-allow-headers": "content-type",
    });
    return res.end();
  }

  if (method === "GET") return serveStatic(req, res);

  sendJson(res, 404, { success: false, error: "not found", credit: CREDIT });
});

server.listen(PORT, () => {
  console.log(`✔ Image Upscaler Pro running → http://localhost:${PORT}`);
  console.log(`  Powered by ${CREDIT}`);
  console.log(`  Runtime: Node ${process.version} · Zero dependencies`);
});
