import { CATALOG } from "../src/router.mjs";

export default function handler(_req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.status(200).json({ clips: CATALOG });
}
