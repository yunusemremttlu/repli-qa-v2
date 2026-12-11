import { resolvePlayableClip, routeDetailed } from "../src/router.mjs";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.status(405).json({ error: "Yalnızca POST isteği desteklenir." });
    return;
  }

  let body = req.body;
  if (typeof body === "string") {
    try {
      body = JSON.parse(body);
    } catch {
      res.status(400).json({ error: "Geçerli JSON gövdesi gerekli." });
      return;
    }
  }

  if (!body || typeof body.query !== "string") {
    res.status(400).json({ error: "query alanı metin olmalı." });
    return;
  }

  const { decision, usage } = await routeDetailed(body.query);
  const clip = resolvePlayableClip(decision);
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({ decision, clip, usage });
}
