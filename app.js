window.onerror = function (msg, src, line) {
  alert("Error: " + msg + " (line " + line + ")");
};
window.onunhandledrejection = function (e) {
  alert("Error: " + (e.reason && e.reason.message ? e.reason.message : e.reason));
};
const db = supabase.createClient(
  "https://kdyarmjzcmzxjqwvrbzg.supabase.co",
  "sb_publishable_mo90XY1ynQK3VGNcFCH4AA_yI_rv1Nr"
);

const $ = (id) => document.getElementById(id);

let me = null, posts = [], profs = {}, following = [], mode = "all", view = "home", pUid = null, st;
let chatUid = null, msgs = [], chan = null;

const esc = (t) =>
  String(t == null ? "" : t).replace(/[&<>"']/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const nameOf = (u) => (u.user_metadata && u.user_metadata.username) || u.email.split("@")[0];
const myName = () => (profs[me.id] && profs[me.id].username) || nameOf(me);
const uname = (uid, fb) => (profs[uid] && profs[uid].username) || fb || "user";

function av(uid, name, big) {
  const c = "avatar" + (big ? " big" : ""), u = profs[uid] && profs[uid].avatar_url;
  return u
    ? `<img class="${c}" src="${esc(u)}">`
    : `<div class="${c}">${esc((name || "u")[0].toUpperCase())}</div>`;
}

function screen(id) {
  ["loading", "loginView", "signupView", "appView"].forEach((v) => $(v).classList.add("hidden"));
  $(id).classList.remove("hidden");
}

/* ---------- USERNAME CHECK ---------- */
async function nameTaken(n, except) {
  let q = db.from("profiles").select("id").ilike("username", n.replace(/[\\_%]/g, "\\$&")).limit(1);
  if (except) q = q.neq("id", except);
  const r = await q;
  return !!(r.data && r.data.length);
}

/* ---------- AUTH ---------- */
async function signUp() {
  const username = $("sName").value.trim();
  const email = $("sEmail").value.trim();
  const password = $("sPass").value;

  if (!/^[a-zA-Z0-9_]{3,20}$/.test(username))
    return ($("signupMsg").innerText = "Username 3-20: letters, numbers, _");
  if (!email || password.length < 6)
    return ($("signupMsg").innerText = "Email daalo, password 6+ akshar ka");
  if (await nameTaken(username))
    return ($("signupMsg").innerText = "Ye username le liya gaya hai, doosra chuno");

  $("signupMsg").innerText = "Account ban raha hai...";
  const { data, error } = await db.auth.signUp({ email, password, options: { data: { username } } });

  if (error)
    return ($("signupMsg").innerText = /database/i.test(error.message)
      ? "Ye username le liya gaya hai"
      : error.message);

  if (data.session) checkUser();
  else {
    screen("loginView");
    $("loginMsg").innerText = "Account ban gaya! Ab login karo.";
  }
}

async function logIn() {
  const email = $("lEmail").value.trim(), password = $("lPass").value;
  if (!email || !password) return ($("loginMsg").innerText = "Email aur password daalo");

  $("loginMsg").innerText = "Login ho raha hai...";
  const { error } = await db.auth.signInWithPassword({ email, password });
  if (error) return ($("loginMsg").innerText = error.message);

  $("loginMsg").innerText = "";
  checkUser();
}

async function logOut() {
  await db.auth.signOut();
  if (chan) { db.removeChannel(chan); chan = null; }
  profs = {};
  me = null;
  checkUser();
}

async function checkUser() {
  const { data } = await db.auth.getSession();
  me = data.session ? data.session.user : null;
  if (!me) return screen("loginView");

  const ex = await db.from("profiles").select("id").eq("id", me.id).maybeSingle();
  if (!ex.data) {
    let n = nameOf(me).replace(/[^a-zA-Z0-9_]/g, "").slice(0, 20) || "user";
    if (await nameTaken(n)) n = n.slice(0, 16) + Math.floor(100 + Math.random() * 900);
    await db.from("profiles").insert({ id: me.id, username: n });
  }

  screen("appView");
  listen();
  updateBadge();
  updateNBadge();
  go("home");
}

/* ---------- PAGES ---------- */
async function go(v, uid) {
  view = v;
  pUid = uid || me.id;

  ["home", "search", "newv", "profile", "settings", "inbox", "chat", "notifs"].forEach((s) =>
    $(s).classList.toggle("hidden", s !== v));
  document.querySelectorAll("footer .ib").forEach((b) =>
    b.classList.toggle("on", b.dataset.v === v));

  if (v !== "home") $("feed").innerHTML = "";
  if (v !== "profile") { $("pfeed").innerHTML = ""; $("pbox").innerHTML = ""; }

  if (v === "settings") fillSettings();
  if (v === "inbox") loadInbox();
  if (v === "chat") openChat(pUid);
  if (v === "notifs
