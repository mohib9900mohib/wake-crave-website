import { put, list, get } from "@vercel/blob";

const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "wake2026";

function send(res, code, data) {
  res.status(code).setHeader("Content-Type", "application/json");
  res.end(JSON.stringify(data));
}
function isAdmin(req) {
  return req.headers["x-admin-password"] === ADMIN_PASSWORD;
}
async function readOrder(pathname) {
  const result = await get(pathname, { access: "private" });
  if (!result || !result.stream) return null;
  const text = await new Response(result.stream).text();
  return JSON.parse(text);
}

export default async function handler(req, res) {
  try {
    if (req.method === "POST") {
      const b = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
      const name = String(b.name || "").trim();
      const phone = String(b.phone || "").trim();
      const address = String(b.address || "").trim();
      const item = String(b.item || "").trim();
      if (!name || phone.replace(/\D/g, "").length < 10 || address.length < 10 || !item) {
        return send(res, 400, { error: "Name, proper phone, full address and item are required." });
      }
      const order = {
        id: "WC-" + Date.now().toString().slice(-6),
        item,
        total: Number(b.total) || 0,
        name,
        phone,
        address,
        location: String(b.location || "").trim(),
        note: String(b.note || "").trim(),
        status: "New",
        time: new Date().toISOString()
      };
      await put("orders/" + order.id + ".json", JSON.stringify(order), {
        access: "private",
        contentType: "application/json",
        addRandomSuffix: false,
        allowOverwrite: true
      });
      return send(res, 201, { order });
    }

    if (req.method === "GET" && req.query && req.query.id) {
      const id = String(req.query.id);
      if (!/^WC-\d+$/.test(id)) return send(res, 400, { error: "Invalid order id." });
      const order = await readOrder("orders/" + id + ".json");
      if (!order) return send(res, 404, { error: "Order not found." });
      return send(res, 200, { order: { id: order.id, item: order.item, total: order.total, status: order.status, time: order.time, cancelReason: order.cancelReason || "" } });
    }
    if (!isAdmin(req)) return send(res, 401, { error: "Unauthorized" });

    if (req.method === "GET") {
      const { blobs } = await list({ prefix: "orders/", limit: 200 });
      const orders = [];
      for (const blob of blobs) {
        try {
          const order = await readOrder(blob.pathname);
          if (order) orders.push(order);
        } catch {}
      }
      orders.sort((a, b) => String(b.time).localeCompare(String(a.time)));
      return send(res, 200, { orders });
    }

    if (req.method === "PATCH") {
      const b = typeof req.body === "string" ? JSON.parse(req.body) : (req.body || {});
      const id = String(b.id || "");
      const status = String(b.status || "");
      if (!/^WC-\d+$/.test(id) || !["New","Preparing","On the way","Delivered","Cancelled"].includes(status)) {
        return send(res, 400, { error: "Invalid order or status." });
      }
      const order = await readOrder("orders/" + id + ".json");
      if (!order) return send(res, 404, { error: "Order not found." });
      order.status = status;
      if (status === "Cancelled") order.cancelReason = String(b.reason || "").trim().slice(0, 300);
      await put("orders/" + id + ".json", JSON.stringify(order), {
        access: "private",
        contentType: "application/json",
        addRandomSuffix: false,
        allowOverwrite: true
      });
      return send(res, 200, { order });
    }

    return send(res, 405, { error: "Method not allowed" });
  } catch (error) {
    return send(res, 500, { error: "Orders service error", detail: String(error && error.message || error) });
  }
}
