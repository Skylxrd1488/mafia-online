(() => {
  const $ = (id) => document.getElementById(id);
  const api = (path) => `${window.MAFIA_CONFIG.API_BASE_URL.replace(/\/$/, "")}${path}`;
  const tg = window.Telegram && window.Telegram.WebApp;
  if (tg) { tg.ready(); tg.expand(); }

  const status = (message) => { $("status").textContent = message; };
  const initData = tg && tg.initData ? tg.initData : "";

  async function request(path, body) {
    const response = await fetch(api(path), {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": `tma ${initData}` },
      body: JSON.stringify(body)
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || `Ошибка сервера: ${response.status}`);
    return data;
  }

  function showRoom(room) {
    $("room").style.display = "block";
    $("roomCode").textContent = room.code;
    $("players").textContent = `Участников в комнате: ${room.players.length}`;
    $("code").value = room.code;
    status("Комната готова. Отправь код друзьям.");
  }

  $("create").addEventListener("click", async () => {
    const name = $("name").value.trim();
    if (!name) return status("Сначала введи имя.");
    $("create").disabled = true;
    try {
      const room = await request("/api/rooms", { name });
      showRoom(room);
    } catch (e) { status(e.message); }
    finally { $("create").disabled = false; }
  });

  $("join").addEventListener("click", async () => {
    const name = $("name").value.trim();
    const code = $("code").value.trim().toUpperCase();
    if (!name || !code) return status("Введи имя и код комнаты.");
    $("join").disabled = true;
    try {
      const room = await request("/api/rooms/join", { name, code });
      showRoom(room);
    } catch (e) { status(e.message); }
    finally { $("join").disabled = false; }
  });

  $("copy").addEventListener("click", async () => {
    const url = new URL(location.href);
    url.searchParams.set("room", $("roomCode").textContent);
    try {
      await navigator.clipboard.writeText(url.toString());
      status("Ссылка скопирована.");
    } catch { status(`Отправь друзьям код: ${$("roomCode").textContent}`); }
  });

  fetch(api("/health")).then(r => r.json()).then(() => status("Сервер доступен. Открой игру через Telegram, чтобы войти."))
    .catch(() => status("Сервер пока не настроен. Следуй инструкции в README."));
})();
