// ============================================================
//  Image Upscaler Pro — Core engine
//  Powered by @cyber_bot01
//  Refactored from TEAM MRS original scraper.
//  Zero external deps (uses ./httpClient.js).
// ============================================================

import fs   from "fs";
import path from "path";
import { client } from "./httpClient.js";

const BASE = "https://imageupscaler.com";
const AJAX = `${BASE}/wp-admin/admin-ajax.php`;

const baseHeaders = (extra = {}) => ({
  "accept": "*/*",
  "accept-language": "id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7",
  "cache-control": "no-cache",
  "pragma": "no-cache",
  "priority": "u=1, i",
  "sec-ch-ua": "\"Mises\";v=\"141\", \"Not?A_Brand\";v=\"8\", \"Chromium\";v=\"141\"",
  "sec-ch-ua-mobile": "?1",
  "sec-ch-ua-platform": "\"Android\"",
  "sec-fetch-dest": "empty",
  "sec-fetch-mode": "cors",
  "sec-fetch-site": "same-origin",
  "user-agent": "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36",
  ...extra,
});

const genPid = () => {
  const a = Date.now().toString();
  const b = Math.random().toString().slice(2).padEnd(20, "0");
  return (a + b).slice(0, 30);
};

async function getSession(retries = 2) {
  let lastErr;
  for (let i = 0; i <= retries; i++) {
    try {
      const res = await client.get(`${BASE}/upscale-image-4x/`, { headers: baseHeaders({ referer: BASE }) });
      const html = res.text();

      const nonceMatch = html.match(/name="process_nonce"\s+value="([^"]+)"/);
      if (!nonceMatch) throw new Error("nonce not found in page");

      const pidMatch        = html.match(/["\s]pid["']?\s*[:=]\s*["']?([0-9]{20,35})/);
      const indexVisitorMatch = html.match(/indexVisitor["']?\s*[:=]\s*([0-9]+)/);

      return {
        nonce: nonceMatch[1],
        cookies: res.cookies,
        pid: pidMatch ? pidMatch[1] : null,
        indexVisitor: indexVisitorMatch ? indexVisitorMatch[1] : null,
      };
    } catch (e) {
      lastErr = e;
      if (i < retries) await new Promise(r => setTimeout(r, 800 * (i + 1)));
    }
  }
  throw new Error(`session failed: ${lastErr?.message}`);
}

function toBase64(p) {
  const buf = fs.readFileSync(p);
  const ext = path.extname(p).slice(1).toLowerCase();
  const mime = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp" }[ext] ?? "image/jpeg";
  return `data:${mime};base64,${buf.toString("base64")}`;
}

export async function upscaleImage(imgPath, scale = "4x") {
  if (!fs.existsSync(imgPath)) throw new Error(`file not found: ${imgPath}`);

  const increase = (scale === "2" || scale === "2x") ? "2" : "4";
  const fname    = path.basename(imgPath);
  const fileId   = `${Date.now()}_${fname}`;

  // 1. session
  const { nonce, cookies, pid: pagePid } = await getSession();
  const pid = pagePid ?? genPid();

  // 2. request
  const mediaData  = JSON.stringify([{ fileSrc: toBase64(imgPath), fileName: fname, fileId }]);
  const parameters = JSON.stringify({
    "upscale-type": "standard",
    "increase":     increase,
    "save-format":  "auto",
  });

  const body = new URLSearchParams({
    action: "processing_images_adv",
    nonce,
    pid,
    function: "upscale-image-4x",
    batch_number: "1",
    total_batches: "1",
    mediaData,
    parameters,
  }).toString();

  const res = await client.post(AJAX, body, {
    headers: baseHeaders({
      "content-type": "application/x-www-form-urlencoded",
      "referer":      `${BASE}/upscale-image-4x/`,
      ...(cookies ? { cookie: cookies } : {}),
    }),
    timeout: 120_000,
  });

  const data = res.json();
  if (!res.ok || !data.success || !data.data?.items?.length) {
    throw new Error("upstream rejected: " + JSON.stringify(data).slice(0, 300));
  }

  const item = data.data.items[0];
  return {
    upscaled: item.url,
    name:     item.name,
    credits:  data.data.remainingCredits,
  };
}
