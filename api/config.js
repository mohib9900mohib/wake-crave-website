import { put, get } from "@vercel/blob";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "wake2026";
const DEFAULTS = { deliveryMinutes: 45, deliveryCharge: 0, isOpen: true, announcement: "", minOrder: 0 };
function send(res, code, data) { res.status(code).setHeader("Content-Type", "application/json"); res.end(JSON.stringify(data)); }
export default async function handler(req, res) {
  try {
    if (req.method === "GET") {
      try {
        const r = await get("config.json", { access: "private" });
        if (r && r.stream) {
          const cfg = JSON.parse(await new Response(r.stream).text());
          return send(res, 200, { config: { ...DEFAULTS, ...cfg } });
        }
      } catch {}
      return send(res, 200, { config: DEFAULTS });
    }
    if (req.method === "POST") {
      if (req.headers["x-admin-password"] !== ADMIN_PASSWORD) return send(res, 401, { error: "Unauthorized" });
      const b = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
      const cfg = {
        deliveryMinutes: Math.min(180, Math.max(5, Number(b.deliveryMinutes) || 45)),
        deliveryCharge: Math.max(0, Number(b.deliveryCharge) || 0),
        isOpen: b.isOpen !== false,
        announcement: String(b.announcement || "").trim().slice(0, 160),
        minOrder: Math.max(0, Number(b.minOrder) || 0)
      };
      await put("config.json", JSON.stringify(cfg), { access: "private", contentType: "application/json", addRandomSuffix: false, allowOverwrite: true });
      return send(res, 200, { config: cfg });
    }
    return send(res, 405, { error: "Method not allowed" });
  } catch (e) { return send(res, 500, { error: "Config error" }); }
}
