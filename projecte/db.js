/* ============================================================
   db.js — Futbol Quiz  |  Sistema de Base de Dades (localStorage)
   ============================================================ */

const FQ = (() => {

  const USERS_KEY   = "fq_users_v2";
  const SESSION_KEY = "fq_session_v2";

  /* ── RANGS ─────────────────────────────────────────────── */
  const RANGS = [
    { min:     0, max:   499, nom: "Novell",       icon: "🌱", color: "#78909C" },
    { min:   500, max:  1499, nom: "Aficionat",    icon: "⚽", color: "#66BB6A" },
    { min:  1500, max:  3499, nom: "Jugador",      icon: "🎽", color: "#42A5F5" },
    { min:  3500, max:  7499, nom: "Professional", icon: "🌟", color: "#AB47BC" },
    { min:  7500, max: 14999, nom: "Expert",       icon: "🔥", color: "#FF7043" },
    { min: 15000, max: 29999, nom: "Campió",       icon: "🏆", color: "#FFA726" },
    { min: 30000, max: Infinity, nom: "Llegenda",  icon: "👑", color: "#FFD700" },
  ];

  function getRang(punts) {
    return RANGS.find(r => punts >= r.min && punts <= r.max) || RANGS[0];
  }

  /* ── STORAGE ────────────────────────────────────────────── */
  function getUsers() {
    try { return JSON.parse(localStorage.getItem(USERS_KEY) || "[]"); } catch { return []; }
  }
  function saveUsers(arr) {
    localStorage.setItem(USERS_KEY, JSON.stringify(arr));
  }
  function getSession() {
    try { return JSON.parse(localStorage.getItem(SESSION_KEY) || "null"); } catch { return null; }
  }
  function saveSession(u) {
    localStorage.setItem(SESSION_KEY, JSON.stringify(u));
  }

  /* migra sessions antigues fq_auth_v1 */
  function migrarSessioAntiga() {
    try {
      const old = JSON.parse(localStorage.getItem("fq_auth_v1") || "null");
      if (!old || getSession()) return;
      const users = getUsers();
      let u = users.find(x => x.email === old.email);
      if (!u) {
        u = crearUsuariObj(old.username || "Jugador", old.email || "migrat@local", "****");
        u.punts = old.points || 0;
        users.push(u);
        saveUsers(users);
      }
      saveSession(u);
    } catch {}
  }

  /* ── USUARI ─────────────────────────────────────────────── */
  function crearUsuariObj(username, email, password) {
    return {
      id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      username,
      email,
      password,
      punts: 0,
      temporadaXP: 0,
      partidesJugades: 0,
      respostesCorrectes: 0,
      respostesIncorrectes: 0,
      nivellMaxim: 0,
      ratxaActual: 0,
      ratxaMax: 0,
      medallas: [],
      historial: [],        // últimes 50 partides
      createdAt: new Date().toISOString(),
    };
  }

  function register(username, email, password) {
    const users = getUsers();
    if (users.find(u => u.email === email.toLowerCase()))
      return { ok: false, error: "Aquest email ja està registrat." };
    if (users.find(u => u.username.toLowerCase() === username.toLowerCase()))
      return { ok: false, error: "Aquest nom d'usuari ja existeix." };

    const u = crearUsuariObj(username.trim(), email.trim().toLowerCase(), password);
    users.push(u);
    saveUsers(users);
    saveSession(u);
    return { ok: true, user: u };
  }

  function login(email, password) {
    const users = getUsers();
    const u = users.find(x => x.email === email.trim().toLowerCase() && x.password === password);
    if (!u) return { ok: false, error: "Email o contrasenya incorrectes." };
    saveSession(u);
    return { ok: true, user: u };
  }

  function logout() {
    localStorage.removeItem(SESSION_KEY);
    localStorage.removeItem("fq_auth_v1");
  }

  function currentUser() {
    migrarSessioAntiga();
    return getSession();
  }

  /* sincronitza la sessió amb el array d'usuaris (punts, stats…) */
  function syncSession() {
    const s = getSession();
    if (!s) return null;
    const users = getUsers();
    const u = users.find(x => x.id === s.id);
    if (u) saveSession(u);
    return u || s;
  }

  /* ── GUARDAR RESULTAT D'UNA PARTIDA ─────────────────────── */
  function addGameResult({ nivell, puntsGuanyats, correctes, incorrectes, total }) {
    const s = getSession();
    if (!s) return null;
    const users = getUsers();
    const idx = users.findIndex(x => x.id === s.id);
    if (idx === -1) return null;

    const u = users[idx];
    u.punts             = (u.punts || 0) + puntsGuanyats;
    u.temporadaXP       = (u.temporadaXP || 0) + puntsGuanyats;
    u.partidesJugades   = (u.partidesJugades || 0) + 1;
    u.respostesCorrectes  = (u.respostesCorrectes || 0) + correctes;
    u.respostesIncorrectes = (u.respostesIncorrectes || 0) + incorrectes;
    u.nivellMaxim       = Math.max(u.nivellMaxim || 0, nivell);

    const pct = total > 0 ? Math.round((correctes / total) * 100) : 0;
    if (pct === 100) u.ratxaActual = (u.ratxaActual || 0) + 1;
    else u.ratxaActual = 0;
    u.ratxaMax = Math.max(u.ratxaMax || 0, u.ratxaActual);

    /* medallas automàtiques */
    const mSet = new Set(u.medallas || []);
    if (u.punts >= 500   && !mSet.has("aficionat"))   { mSet.add("aficionat");   }
    if (u.punts >= 3500  && !mSet.has("professional")){ mSet.add("professional"); }
    if (u.punts >= 15000 && !mSet.has("campió"))      { mSet.add("campió");       }
    if (pct === 100      && !mSet.has("perfecte"))    { mSet.add("perfecte");     }
    if (u.partidesJugades >= 10 && !mSet.has("10partides")) { mSet.add("10partides"); }
    u.medallas = [...mSet];

    u.historial = u.historial || [];
    u.historial.unshift({
      data: new Date().toISOString(),
      nivell, puntsGuanyats, correctes, incorrectes, total, pct
    });
    if (u.historial.length > 50) u.historial = u.historial.slice(0, 50);

    users[idx] = u;
    saveUsers(users);
    saveSession(u);
    return u;
  }

  /* ── CLASSIFICACIÓ ──────────────────────────────────────── */
  function getLeaderboard(limit = 20) {
    return getUsers()
      .sort((a, b) => (b.punts || 0) - (a.punts || 0))
      .slice(0, limit)
      .map((u, i) => ({ ...u, posicio: i + 1, rang: getRang(u.punts || 0) }));
  }

  function getMyRank() {
    const s = getSession();
    if (!s) return null;
    const sorted = getUsers().sort((a, b) => (b.punts || 0) - (a.punts || 0));
    const idx = sorted.findIndex(u => u.id === s.id);
    return idx === -1 ? null : idx + 1;
  }

  /* ── HELPERS ────────────────────────────────────────────── */
  function formatPts(n) {
    return (n || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  }

  function pctEncerts(u) {
    const total = (u.respostesCorrectes || 0) + (u.respostesIncorrectes || 0);
    return total > 0 ? Math.round((u.respostesCorrectes / total) * 100) : 0;
  }

  const MEDAL_INFO = {
    aficionat:    { icon: "⚽", nom: "Aficionat",    desc: "Arribar a 500 punts" },
    professional: { icon: "🌟", nom: "Professional", desc: "Arribar a 3.500 punts" },
    "campió":     { icon: "🏆", nom: "Campió",       desc: "Arribar a 15.000 punts" },
    perfecte:     { icon: "💎", nom: "Perfecte",     desc: "100% en una partida" },
    "10partides": { icon: "🎮", nom: "Veterà",       desc: "10 partides jugades" },
  };

  /* guàrd de login — redirigeix si no hi ha sessió */
  function requireAuth(nextPage) {
    const u = currentUser();
    if (!u) {
      location.replace("./auth.html?next=" + (nextPage || "index.html"));
      return null;
    }
    return u;
  }

  return {
    getRang, RANGS,
    register, login, logout,
    currentUser, syncSession,
    addGameResult,
    getLeaderboard, getMyRank,
    formatPts, pctEncerts,
    MEDAL_INFO,
    requireAuth,
  };
})();

/* exposem globalment */
window.FQ = FQ;
