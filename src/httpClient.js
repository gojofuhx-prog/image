// ============================================================
//  Image Upscaler Pro — Zero-Dependency HTTP client
//  Powered by @cyber_bot01
// ============================================================
//  Pure Node built-ins (https, http, url, zlib). No external deps.

import https from "https";
import http  from "http";
import { URL } from "url";
import zlib  from "zlib";

const DEBUG = process.env.DEBUG === "1";

function pickAgent(u) {
  return u.protocol === "https:"
    ? new https.Agent({ keepAlive: true, maxSockets: 10 })
    : new http.Agent({  keepAlive: true, maxSockets: 10 });
}

function parseCookies(setCookieArr) {
  if (!setCookieArr) return "";
  return setCookieArr.map(c => c.split(";")[0]).join("; ");
}

function decodeChunked(body) {
  // node IncomingMessage already strips chunked when content-length exists,
  // but keep just in case.
  return body;
}

function buildReq({ method = "GET", urlObj, headers = {}, body = null, timeout = 60000, responseType = "text" }) {
  return new Promise((resolve, reject) => {
    const lib   = urlObj.protocol === "https:" ? https : http;
    const agent = pickAgent(urlObj);

    const opts = {
      method,
      hostname: urlObj.hostname,
      port:     urlObj.port || (urlObj.protocol === "https:" ? 443 : 80),
      path:     urlObj.pathname + urlObj.search,
      headers,
      agent,
    };

    const req = lib.request(opts, (res) => {
      const chunks = [];
      res.on("data", d => chunks.push(d));
      res.on("end", () => {
        const buf = Buffer.concat(chunks);
        if (DEBUG) console.error(`< ${res.statusCode}  ${urlObj.href}  (${buf.length} bytes)`);
        resolve({
          status: res.statusCode,
          headers: res.headers,
          ok: res.statusCode >= 200 && res.statusCode < 300,
          cookies: parseCookies(res.headers["set-cookie"]),
          text: () => buf.toString("utf8"),
          json: () => { try { return JSON.parse(buf.toString("utf8")); } catch (e) { throw new Error("invalid JSON: " + e.message); } },
          buffer: () => buf,
        });
      });
      res.on("error", reject);
    });

    req.on("error", reject);
    req.setTimeout(timeout, () => req.destroy(new Error(`timeout after ${timeout}ms`)));

    if (body) req.write(body);
    req.end();
  });
}

// ── public API (axios-like) ───────────────────────────────
export const client = {
  async get(url, opts = {}) {
    const u = new URL(url);
    return buildReq({ ...opts, method: "GET", urlObj: u, headers: opts.headers || {} });
  },
  async post(url, body, opts = {}) {
    const u = new URL(url);
    return buildReq({ ...opts, method: "POST", urlObj: u, body, headers: opts.headers || {} });
  },
};
