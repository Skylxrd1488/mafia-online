const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET,POST,OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type,Authorization"
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") return new Response(null, { headers: CORS });
    try {
      if (url.pathname === "/health") return json({ ok: true, service: "mafia-online-api" });
      if (url.pathname === "/api/rooms" && request.method === "POST") {
        const user = await telegramUser(request, env);
        const body = await request.json();
        const name = cleanName(body.name);
        const code = await uniqueCode(env);
        const [room] = await db(env, "rooms", {
          method: "POST",
          body: { code, created_by: user.id, status: "lobby", max_players: 16 }
        });
        await db(env, "players", {
          method: "POST",
          body: { room_id: room.id, telegram_id: user.id, display_name: name, is_alive: true }
        });
        return json(await roomView(env, room));
      }
      if (url.pathname === "/api/rooms/join" && request.method === "POST") {
        const user = await telegramUser(request, env);
        const body = await request.json();
        const code = String(body.code || "").trim().toUpperCase();
        const name = cleanName(body.name);
        if (!/^[A-Z0-9]{6}$/.test(code)) throw new HttpError(400, "Неверный код комнаты.");
        const rooms = await db(env, `rooms?code=eq.${encodeURIComponent(code)}&status=eq.lobby&select=*`);
        const room = rooms[0];
        if (!room) throw new HttpError(404, "Комната не найдена или партия уже началась.");
        const existing = await db(env, `players?room_id=eq.${room.id}&telegram_id=eq.${user.id}&select=id`);
        if (!existing.length) {
          const players = await db(env, `players?room_id=eq.${room.id}&select=id`);
          if (players.length >= room.max_players) throw new HttpError(409, "В комнате нет свободных мест.");
          await db(env, "players", {
            method: "POST",
            headers: { Prefer: "resolution=merge-duplicates" },
            body: { room_id: room.id, telegram_id: user.id, display_name: name, is_alive: true }
          });
        } else {
          await db(env, `players?id=eq.${existing[0].id}`, {
            method: "PATCH", body: { display_name: name, is_connected: true }
          });
        }
        return json(await roomView(env, room));
      }
      return json({ error: "Маршрут не найден." }, 404);
    } catch (error) {
      const status = error instanceof HttpError ? error.status : 500;
      return json({ error: status === 500 ? "Внутренняя ошибка сервера." : error.message }, status);
    }
  }
};

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status, headers: { ...CORS, "Content-Type": "application/json; charset=utf-8" }
  });
}
function cleanName(value) {
  const name = String(value || "").trim().slice(0, 24);
  if (!name) throw new HttpError(400, "Укажи имя игрока.");
  return name;
}
async function db(env, path, options = {}) {
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) {
    throw new HttpError(503, "Сервер базы данных ещё не настроен.");
  }
  const url = `${env.SUPABASE_URL}/rest/v1/${path}`;
  const response = await fetch(url, {
    method: options.method || "GET",
    headers: {
      apikey: env.SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
      Prefer: options.headers?.Prefer || (options.method === "POST" ? "return=representation" : "return=representation")
    },
    body: options.body ? JSON.stringify(options.body) : undefined
  });
  const data = await response.json().catch(() => []);
  if (!response.ok) throw new HttpError(502, "Ошибка обращения к базе данных.");
  return data;
}
async function roomView(env, room) {
  const players = await db(env, `players?room_id=eq.${room.id}&select=display_name,is_connected,created_at&order=created_at.asc`);
  return { id: room.id, code: room.code, status: room.status, players };
}
async function uniqueCode(env) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  for (let attempt = 0; attempt < 8; attempt++) {
    const bytes = crypto.getRandomValues(new Uint8Array(6));
    const code = [...bytes].map(b => alphabet[b % alphabet.length]).join("");
    const found = await db(env, `rooms?code=eq.${code}&select=id`);
    if (!found.length) return code;
  }
  throw new HttpError(503, "Не удалось подобрать код комнаты. Попробуй ещё раз.");
}
async function telegramUser(request, env) {
  if (!env.BOT_TOKEN) throw new HttpError(503, "Добавь BOT_TOKEN в секреты Cloudflare Worker.");
  const header = request.headers.get("Authorization") || "";
  const initData = header.startsWith("tma ") ? header.slice(4) : "";
  if (!initData) throw new HttpError(401, "Открой Mini App через Telegram, а не обычную ссылку.");
  const params = new URLSearchParams(initData);
  const hash = params.get("hash");
  const authDate = Number(params.get("auth_date"));
  if (!hash || !authDate || Math.abs(Date.now() / 1000 - authDate) > 86400) {
    throw new HttpError(401, "Данные Telegram устарели или повреждены. Открой Mini App заново.");
  }
  const pairs = [...params.entries()].filter(([key]) => key !== "hash").sort(([a], [b]) => a.localeCompare(b));
  const checkString = pairs.map(([key, value]) => `${key}=${value}`).join("\n");
  const secret = await hmac("WebAppData", env.BOT_TOKEN);
  const expected = await hmacBytes(secret, checkString);
  if (!constantTimeEqual(toHex(expected), hash.toLowerCase())) throw new HttpError(401, "Не удалось подтвердить аккаунт Telegram.");
  let user;
  try { user = JSON.parse(params.get("user") || "null"); } catch { user = null; }
  if (!user || !Number.isSafeInteger(user.id)) throw new HttpError(401, "В Telegram не найден пользователь.");
  return user;
}
async function hmac(key, value) {
  const cryptoKey = await crypto.subtle.importKey("raw", new TextEncoder().encode(key), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return crypto.subtle.sign("HMAC", cryptoKey, new TextEncoder().encode(value));
}
async function hmacBytes(key, value) {
  const cryptoKey = await crypto.subtle.importKey("raw", key, { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return new Uint8Array(await crypto.subtle.sign("HMAC", cryptoKey, new TextEncoder().encode(value)));
}
function toHex(bytes) { return [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, "0")).join(""); }
function constantTimeEqual(a, b) {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}
