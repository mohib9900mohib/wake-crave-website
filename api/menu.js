import { put, get } from "@vercel/blob";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "wake2026";
function send(res, code, data) { res.status(code).setHeader("Content-Type", "application/json"); res.end(JSON.stringify(data)); }
export default async function handler(req, res) {
  try {
    if (req.method === "GET") {
      try {
        const r = await get("menu.json", { access: "private" });
        if (r && r.stream) return send(res, 200, JSON.parse(await new Response(r.stream).text()));
      } catch {}
      return send(res, 200, { menu: null, deals: null });
    }
    if (req.method === "POST") {
      if (req.headers["x-admin-password"] !== ADMIN_PASSWORD) return send(res, 401, { error: "Unauthorized" });
      const b = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
      if (!b.menu || typeof b.menu !== "object") return send(res, 400, { error: "Menu required" });
      const data = { menu: b.menu, deals: Array.isArray(b.deals) ? b.deals : null };
      await put("menu.json", JSON.stringify(data), { access: "private", contentType: "application/json", addRandomSuffix: false, allowOverwrite: true });
      return send(res, 200, { ok: true });
    }
    return send(res, 405, { error: "Method not allowed" });
  } catch (e) { return send(res, 500, { error: "Menu error" }); }
}
