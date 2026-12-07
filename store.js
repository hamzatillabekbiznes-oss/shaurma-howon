// Общий слой данных для index.html (клиент) и admin.html (HOWON).
// Два режима: Firebase (реальный, для всех) или демо (localStorage, только этот браузер).
(function () {
  const cfg = window.FIREBASE_CONFIG || {};
  const useFB = !!(cfg.apiKey && cfg.projectId && window.firebase);
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

  const DEFAULT = {
    settings: { name: "Шаурма №1", phone: "+7 700 123 45 67", address: "ул. Абая 42, Кызылорда", hours: "Ежедневно 10:00 — 02:00", slogan: "Сочная шаурма за 10 минут" },
    products: [
      { id: "p1", name: "Классическая", desc: "Курица, лаваш, свежие овощи, фирменный соус", price: 1500, available: true, photo: "", tag: "Хит", order: 1 },
      { id: "p2", name: "Огненная", desc: "Говядина, халапеньо, острый соус, сыр", price: 1900, available: true, photo: "", tag: "Острая", order: 2 },
      { id: "p3", name: "Сырная бомба", desc: "Курица, тройной сыр, грибы, сливочный соус", price: 1800, available: true, photo: "", tag: "", order: 3 },
      { id: "p4", name: "Мясная XXL", desc: "Говядина + курица, двойная порция", price: 2400, available: false, photo: "", tag: "XXL", order: 4 }
    ],
    tabs: [
      { id: "t1", title: "Где мы", text: "Мы находимся по адресу ул. Абая 42, Кызылорда. Вход со стороны парка.", photo: "", order: 1 }
    ]
  };

  // ---------- ДЕМО-РЕЖИМ ----------
  function Local() {
    const K = "shaurma_demo_v1";
    const subs = [];
    const load = () => {
      try {
        const d = JSON.parse(localStorage.getItem(K));
        if (d) return d;
      } catch (e) {}
      return { ...JSON.parse(JSON.stringify(DEFAULT)), orders: [], chats: {} };
    };
    let db = load();
    const save = () => { try { localStorage.setItem(K, JSON.stringify(db)); } catch (e) { alert("Не хватает места (слишком большие фото)."); } fire(); };
    const fire = () => subs.forEach(f => f());
    window.addEventListener("storage", e => { if (e.key === K) { db = load(); fire(); } });
    const sub = f => { subs.push(f); f(); return () => subs.splice(subs.indexOf(f), 1); };
    const sorted = a => [...a].sort((x, y) => (x.order || 0) - (y.order || 0));
    const myId = () => { let id = localStorage.getItem("shaurma_chat_id"); if (!id) { id = "c" + uid(); localStorage.setItem("shaurma_chat_id", id); } return id; };
    let authed = sessionStorage.getItem("howon_auth") === "1";
    const authSubs = [];
    return {
      mode: "demo",
      ready: Promise.resolve(),
      onSettings: cb => sub(() => cb(db.settings)),
      onProducts: cb => sub(() => cb(sorted(db.products))),
      onTabs: cb => sub(() => cb(sorted(db.tabs))),
      saveSettings: async s => { db.settings = s; save(); },
      saveProduct: async p => { if (!p.id) { p.id = uid(); p.order = Date.now(); } const i = db.products.findIndex(x => x.id === p.id); i < 0 ? db.products.push(p) : (db.products[i] = p); save(); },
      deleteProduct: async id => { db.products = db.products.filter(x => x.id !== id); save(); },
      saveTab: async t => { if (!t.id) { t.id = uid(); t.order = Date.now(); } const i = db.tabs.findIndex(x => x.id === t.id); i < 0 ? db.tabs.push(t) : (db.tabs[i] = t); save(); },
      deleteTab: async id => { db.tabs = db.tabs.filter(x => x.id !== id); save(); },
      placeOrder: async o => { o.id = uid(); o.createdAt = Date.now(); o.status = "Новый"; db.orders.unshift(o); save(); return o.id; },
      onOrders: cb => sub(() => cb(db.orders)),
      setOrderStatus: async (id, st) => { const o = db.orders.find(x => x.id === id); if (o) { o.status = st; save(); } },
      deleteOrder: async id => { db.orders = db.orders.filter(x => x.id !== id); save(); },
      myChatId: async () => myId(),
      sendCustomerMsg: async (text, name) => {
        const id = myId();
        const c = db.chats[id] || (db.chats[id] = { id, name: name || "Гость", messages: [] });
        if (name) c.name = name;
        c.messages.push({ from: "client", text, at: Date.now() }); c.updatedAt = Date.now(); c.unread = true; save();
      },
      onMyMessages: cb => sub(() => { const c = db.chats[myId()]; cb(c ? c.messages : []); }),
      onChats: cb => sub(() => cb(Object.values(db.chats).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0)))),
      onChatMessages: (id, cb) => sub(() => cb(db.chats[id] ? db.chats[id].messages : [])),
      sendAdminMsg: async (id, text) => { const c = db.chats[id]; if (!c) return; c.messages.push({ from: "admin", text, at: Date.now() }); c.updatedAt = Date.now(); c.unread = false; save(); },
      markRead: async id => { const c = db.chats[id]; if (c && c.unread) { c.unread = false; save(); } },
      // Демо-вход: пароль по умолчанию howon2026 (НЕ защищено — только для просмотра)
      login: async (email, pass) => { if (pass !== (localStorage.getItem("howon_demo_pass") || "howon2026")) throw new Error("Неверный пароль"); authed = true; sessionStorage.setItem("howon_auth", "1"); authSubs.forEach(f => f(true)); },
      logout: async () => { authed = false; sessionStorage.removeItem("howon_auth"); authSubs.forEach(f => f(false)); },
      onAuth: cb => { authSubs.push(cb); cb(authed); }
    };
  }

  // ---------- FIREBASE ----------
  function FB() {
    firebase.initializeApp(cfg);
    const fs = firebase.firestore();
    const auth = firebase.auth();
    const list = snap => snap.docs.map(d => ({ id: d.id, ...d.data() }));
    const isAdminPage = /admin/.test(location.pathname);
    // Клиент входит анонимно — так у каждого свой приватный чат.
    const ready = new Promise(res => {
      const off = auth.onAuthStateChanged(u => {
        if (u) { off(); res(u); }
        else if (!isAdminPage) auth.signInAnonymously().catch(e => console.error(e));
        else { off(); res(null); }
      });
    });
    const now = () => firebase.firestore.FieldValue.serverTimestamp();
    const ts = v => (v && v.toMillis ? v.toMillis() : v || Date.now());
    return {
      mode: "firebase",
      ready,
      onSettings: cb => fs.doc("site/settings").onSnapshot(d => cb(d.exists ? d.data() : DEFAULT.settings), e => console.error(e)),
      onProducts: cb => fs.collection("products").orderBy("order").onSnapshot(s => cb(list(s)), e => console.error(e)),
      onTabs: cb => fs.collection("tabs").orderBy("order").onSnapshot(s => cb(list(s)), e => console.error(e)),
      saveSettings: s => fs.doc("site/settings").set(s),
      saveProduct: p => { const { id, ...d } = p; if (!d.order) d.order = Date.now(); return id ? fs.doc("products/" + id).set(d) : fs.collection("products").add(d); },
      deleteProduct: id => fs.doc("products/" + id).delete(),
      saveTab: t => { const { id, ...d } = t; if (!d.order) d.order = Date.now(); return id ? fs.doc("tabs/" + id).set(d) : fs.collection("tabs").add(d); },
      deleteTab: id => fs.doc("tabs/" + id).delete(),
      placeOrder: async o => { await ready; const r = await fs.collection("orders").add({ ...o, status: "Новый", createdAt: now(), uid: auth.currentUser.uid }); return r.id; },
      onOrders: cb => fs.collection("orders").orderBy("createdAt", "desc").limit(200).onSnapshot(s => cb(list(s).map(o => ({ ...o, createdAt: ts(o.createdAt) }))), e => console.error(e)),
      setOrderStatus: (id, st) => fs.doc("orders/" + id).update({ status: st }),
      deleteOrder: id => fs.doc("orders/" + id).delete(),
      myChatId: async () => (await ready).uid,
      sendCustomerMsg: async (text, name) => {
        const u = await ready;
        const c = fs.doc("chats/" + u.uid);
        const upd = { updatedAt: now(), unread: true };
        if (name) upd.name = name;
        await c.set(upd, { merge: true });
        await c.collection("messages").add({ from: "client", text, at: now() });
      },
      onMyMessages: cb => { let off = () => {}; ready.then(u => { off = fs.collection("chats/" + u.uid + "/messages").orderBy("at").onSnapshot(s => cb(list(s).map(m => ({ ...m, at: ts(m.at) }))), e => console.error(e)); }); return () => off(); },
      onChats: cb => fs.collection("chats").orderBy("updatedAt", "desc").limit(100).onSnapshot(s => cb(list(s).map(c => ({ ...c, name: c.name || "Гость", updatedAt: ts(c.updatedAt) }))), e => console.error(e)),
      onChatMessages: (id, cb) => fs.collection("chats/" + id + "/messages").orderBy("at").onSnapshot(s => cb(list(s).map(m => ({ ...m, at: ts(m.at) }))), e => console.error(e)),
      sendAdminMsg: async (id, text) => { await fs.collection("chats/" + id + "/messages").add({ from: "admin", text, at: now() }); await fs.doc("chats/" + id).set({ updatedAt: now(), unread: false }, { merge: true }); },
      markRead: id => fs.doc("chats/" + id).set({ unread: false }, { merge: true }),
      login: (email, pass) => auth.signInWithEmailAndPassword(email, pass),
      logout: () => auth.signOut(),
      onAuth: cb => auth.onAuthStateChanged(u => cb(!!(u && !u.isAnonymous)))
    };
  }

  window.Store = useFB ? FB() : Local();

  // ---------- Общие помощники ----------
  window.esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  window.safeImg = u => (typeof u === "string" && (u.startsWith("data:image/") || u.startsWith("https://")) ? u : "");
  window.money = n => (Number(n) || 0).toLocaleString("ru-RU") + " ₸";
  // Сжимает фото до 800px JPEG, чтобы влезло в базу
  window.compressImage = file => new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 800, k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        res(c.toDataURL("image/jpeg", 0.72));
      };
      img.onerror = rej; img.src = r.result;
    };
    r.onerror = rej; r.readAsDataURL(file);
  });
})();
