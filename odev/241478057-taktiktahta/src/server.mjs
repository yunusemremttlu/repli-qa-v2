import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CATALOG, resolvePlayableClip, routeDetailed } from "./router.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 8000);

const STATIC_FILES = {
  "/": ["index.html", "text/html; charset=utf-8"],
  "/index.html": ["index.html", "text/html; charset=utf-8"],
  "/styles.css": ["styles.css", "text/css; charset=utf-8"],
  "/app.js": ["app.js", "text/javascript; charset=utf-8"],
  "/soccer-ball.svg": ["soccer-ball.svg", "image/svg+xml"],
};

function sendJson(res, status, payload) {
  const data = Buffer.from(JSON.stringify(payload), "utf-8");
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": data.length,
    "Cache-Control": "no-store",
  });
  res.end(data);
}

const server = http.createServer(async (req, res) => {
  const urlPath = (req.url || "/").split("?")[0];

  if (req.method === "GET") {
    if (urlPath === "/api/clips") {
      sendJson(res, 200, { clips: CATALOG });
      return;
    }
    if (urlPath === "/api/health") {
      sendJson(res, 200, { status: "ok", clips: CATALOG.length });
      return;
    }
    const entry = STATIC_FILES[urlPath];
    if (!entry) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    const [filename, contentType] = entry;
    const fileData = fs.readFileSync(path.join(__dirname, filename));
    res.writeHead(200, {
      "Content-Type": contentType,
      "Content-Length": fileData.length,
      "Cache-Control": "no-store",
    });
    res.end(fileData);
    return;
  }

  if (req.method === "POST" && urlPath === "/api/route") {
    let raw = "";
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > 4096) {
        sendJson(res, 413, { error: "Soru 4096 bayttan kısa olmalı." });
        return;
      }
    }
    let body;
    try {
      body = JSON.parse(raw);
    } catch {
      sendJson(res, 400, { error: "Geçerli JSON gövdesi gerekli." });
      return;
    }
    if (!body || typeof body.query !== "string") {
      sendJson(res, 400, { error: "query alanı metin olmalı." });
      return;
    }
    const { decision, usage } = await routeDetailed(body.query);
    const clip = resolvePlayableClip(decision);
    sendJson(res, 200, { decision, clip, usage });
    return;
  }

  res.writeHead(404);
  res.end("Not found");
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`TaktikTahta v2 çalışıyor: http://127.0.0.1:${PORT}`);
});
