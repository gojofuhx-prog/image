// ============================================================
//  Image Upscaler Pro — Minimal multipart/form-data parser
//  Powered by @cyber_bot01
//  No external deps. Handles small-to-medium file uploads.
// ============================================================

import fs from "fs";
import path from "path";

const MAX_FILE_SIZE = 15 * 1024 * 1024; // 15 MB

export function parseMultipart(req, tmpDir) {
  return new Promise((resolve, reject) => {
    const ctype = req.headers["content-type"] || "";
    const m = ctype.match(/^multipart\/form-data;\s*boundary=(?:"([^"]+)"|([^;]+))/i);
    if (!m) return reject(new Error("expected multipart/form-data"));
    const boundary = "--" + (m[1] || m[2]);

    const chunks = [];
    let total = 0;
    let aborted = false;

    req.on("data", (d) => {
      if (aborted) return;
      total += d.length;
      if (total > MAX_FILE_SIZE + 1024 * 1024) {
        aborted = true;
        return reject(new Error("payload too large"));
      }
      chunks.push(d);
    });

    req.on("end", () => {
      if (aborted) return;
      try {
        const buf = Buffer.concat(chunks);
        const fields = {};
        const files  = [];

        const parts = splitBuffer(buf, Buffer.from(boundary));
        for (const part of parts) {
          if (part.length < 4) continue;
          // strip leading \r\n
          let p = part;
          if (p[0] === 0x0d && p[1] === 0x0a) p = p.slice(2);
          // terminating boundary has "--" after; skip
          if (p[0] === 0x2d && p[1] === 0x2d) continue;

          const headerEnd = indexOf(p, Buffer.from("\r\n\r\n"));
          if (headerEnd === -1) continue;
          const headerBuf = p.slice(0, headerEnd);
          let body = p.slice(headerEnd + 4);
          // strip trailing \r\n
          if (body.length >= 2 && body[body.length - 2] === 0x0d && body[body.length - 1] === 0x0a) {
            body = body.slice(0, -2);
          }
          const header = headerBuf.toString("utf8");

          const nameMatch  = header.match(/name="([^"]+)"/i);
          const fileMatch  = header.match(/filename="([^"]*)"/i);
          const ctypeMatch = header.match(/Content-Type:\s*([^\r\n]+)/i);

          if (!nameMatch) continue;
          const fieldName = nameMatch[1];

          if (fileMatch && fileMatch[1]) {
            const origName = path.basename(fileMatch[1]);
            const mime     = (ctypeMatch && ctypeMatch[1].trim()) || "application/octet-stream";
            if (body.length > MAX_FILE_SIZE) return reject(new Error(`file '${origName}' exceeds 15 MB`));
            const safe = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}_${origName}`;
            const dest = path.join(tmpDir, safe);
            fs.writeFileSync(dest, body);
            files.push({ fieldName, originalName: origName, mime, size: body.length, path: dest });
          } else {
            fields[fieldName] = body.toString("utf8");
          }
        }

        resolve({ fields, files });
      } catch (e) {
        reject(e);
      }
    });

    req.on("error", reject);
  });
}

function indexOf(buf, needle) {
  // small, dependency-free search
  outer: for (let i = 0; i <= buf.length - needle.length; i++) {
    for (let j = 0; j < needle.length; j++) {
      if (buf[i + j] !== needle[j]) continue outer;
    }
    return i;
  }
  return -1;
}

function splitBuffer(buf, sep) {
  const out = [];
  let i = 0;
  while (i < buf.length) {
    const idx = indexOf(buf.slice(i), sep);
    if (idx === -1) { out.push(buf.slice(i)); break; }
    out.push(buf.slice(i, i + idx));
    i += idx + sep.length;
  }
  return out;
}
