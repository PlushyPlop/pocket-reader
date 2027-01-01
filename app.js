(function () {
  "use strict";
  var main = document.getElementById("main"), label = document.getElementById("dateLabel");
  var prevB = document.getElementById("prev"), nextB = document.getElementById("next"), jump = document.getElementById("jump");
  var KEY = null, editions = [], pos = 0, blobs = [];

  function nothing() {
    var t = document.getElementById("top"); if (t) t.remove();
    main.innerHTML = '<p class="msg">Nothing here.</p>';
  }
  function b64u(s) {
    s = s.replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "=";
    var bin = atob(s), a = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
    return a;
  }
  function keyText() {
    var m = /[#&]k=([A-Za-z0-9_-]{40,})/.exec(location.hash);
    if (m) return m[1];
    try { return localStorage.getItem("rk"); } catch (e) { return null; }
  }
  function getBin(path) {
    return fetch(path + "?t=" + Date.now(), { cache: "no-store" }).then(function (r) {
      if (!r.ok) throw new Error("http " + r.status); return r.arrayBuffer();
    });
  }
  function decrypt(buf) {
    var u = new Uint8Array(buf);
    return crypto.subtle.decrypt({ name: "AES-GCM", iv: u.slice(0, 12) }, KEY, u.slice(12));
  }
  function getJson(path) {
    return getBin(path).then(decrypt).then(function (p) { return JSON.parse(new TextDecoder().decode(p)); });
  }
  function el(tag, cls, text) {
    var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e;
  }
  function safeUrl(u) { return /^https:\/\//i.test(u || "") ? u : null; }
  function setImg(img, id) {
    getBin("d/i/" + id + ".bin").then(decrypt).then(function (p) {
      var u = URL.createObjectURL(new Blob([p], { type: "image/jpeg" })); blobs.push(u); img.src = u;
    }).catch(function () { img.remove(); });
  }
  function ytId(u) {
    var m = /(?:youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/.exec(u || "");
    return m ? m[1] : null;
  }
  function video(it) {
    var id = ytId(it.video);
    if (!id) return null;
    var b = el("button", "vid"); b.setAttribute("aria-label", "Play video");
    if (it.vthumb) { var im = el("img"); im.alt = ""; setImg(im, it.vthumb); b.appendChild(im); }
    b.appendChild(el("span", "play"));
    b.onclick = function () {
      var f = document.createElement("iframe");
      f.src = "https://www.youtube-nocookie.com/embed/" + id + "?autoplay=1&playsinline=1&rel=0";
      f.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen"; f.allowFullscreen = true;
      f.referrerPolicy = "strict-origin-when-cross-origin";
      b.replaceWith(f); f.className = "vid";
    };
    return b;
  }
  function todo(sec, date, box) {
    var list = el("div", "todo");
    (sec.items || []).forEach(function (it, i) {
      var k = "tk:" + date + ":" + i + ":" + (it.text || "").slice(0, 30);
      var lab = el("label"), cb = el("input"); cb.type = "checkbox";
      try { cb.checked = localStorage.getItem(k) === "1"; } catch (e) {}
      lab.classList.toggle("done", cb.checked);
      cb.onchange = function () {
        try { cb.checked ? localStorage.setItem(k, "1") : localStorage.removeItem(k); } catch (e) {}
        lab.classList.toggle("done", cb.checked); count();
      };
      lab.appendChild(cb); lab.appendChild(el("span", null, it.text)); list.appendChild(lab);
    });
    var c = el("span", "count");
    function count() {
      var all = list.querySelectorAll("input").length, done = list.querySelectorAll("input:checked").length;
      c.textContent = done + " of " + all + " done";
    }
    count(); box.querySelector("h2").appendChild(c); box.appendChild(list);
  }
  function item(it) {
    var card = el("article", "item");
    var v = video(it);
    if (v) card.appendChild(v);
    else if (it.img) { var im = el("img", "pic"); im.alt = ""; im.loading = "lazy"; setImg(im, it.img); card.appendChild(im); }
    var body = el("div", "body");
    if (it.title) body.appendChild(el("h3", null, it.title));
    if (it.summary) body.appendChild(el("p", null, it.summary));
    var meta = el("div", "meta"), u = safeUrl(it.url);
    if (it.source) meta.appendChild(el("span", null, it.source));
    if (it.date) meta.appendChild(el("span", null, it.date));
    if (u) { var a = el("a", null, "Open ›"); a.href = u; a.target = "_blank"; a.rel = "noopener noreferrer"; meta.appendChild(a); }
    if (v && safeUrl(it.video)) { var y = el("a", null, "YouTube ›"); y.href = it.video; y.target = "_blank"; y.rel = "noopener noreferrer"; meta.appendChild(y); }
    if (meta.childNodes.length) body.appendChild(meta);
    card.appendChild(body);
    return card;
  }
  function render(ed) {
    blobs.forEach(function (u) { URL.revokeObjectURL(u); }); blobs = [];
    main.innerHTML = ""; jump.innerHTML = "";
    (ed.sections || []).forEach(function (sec) {
      var box = el("section"); box.id = "s-" + sec.id;
      box.appendChild(el("h2", null, sec.title));
      var j = el("a", null, sec.title); j.href = "#"; j.onclick = function (e) { e.preventDefault(); box.scrollIntoView({ behavior: "smooth" }); };
      jump.appendChild(j);
      if (sec.status === "unavailable") box.appendChild(el("p", "note warn", sec.note || "Couldn't be fetched today."));
      else if (sec.note) box.appendChild(el("p", "note", sec.note));
      if (sec.id === "todo") todo(sec, ed.date, box);
      else {
        if (sec.stats && sec.stats.length) {
          var g = el("div", "stats");
          sec.stats.forEach(function (s) {
            var d = el("div", "stat"); d.appendChild(el("div", "v", s.value)); d.appendChild(el("div", "l", s.label));
            if (s.change) d.appendChild(el("div", "c", s.change)); g.appendChild(d);
          });
          box.appendChild(g);
        }
        (sec.items || []).forEach(function (it) { box.appendChild(item(it)); });
      }
      main.appendChild(box);
    });
    main.appendChild(el("footer", null, ed.made ? "Updated " + ed.made : ""));
  }
  function nice(d) {
    var t = new Date(d + "T12:00:00");
    return t.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
  }
  function show(i) {
    pos = i; var e = editions[i];
    label.textContent = nice(e.date);
    prevB.disabled = i >= editions.length - 1; nextB.disabled = i <= 0;
    main.innerHTML = '<p class="msg">Loading…</p>';
    getJson("d/" + e.file + ".bin").then(render).catch(function () {
      main.innerHTML = '<p class="msg">This day couldn’t be opened.</p>';
    });
    window.scrollTo(0, 0);
  }
  prevB.onclick = function () { if (pos < editions.length - 1) show(pos + 1); };
  nextB.onclick = function () { if (pos > 0) show(pos - 1); };

  var kt = keyText();
  if (!kt || !window.crypto || !crypto.subtle) return nothing();
  var raw;
  try { raw = b64u(kt); } catch (e) { return nothing(); }
  if (raw.length !== 32) return nothing();
  crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["decrypt"]).then(function (k) {
    KEY = k; return getJson("d/index.bin");
  }).then(function (ix) {
    editions = ix.editions || [];
    if (!editions.length) return nothing();
    try { localStorage.setItem("rk", kt); } catch (e) {}
    show(0);
  }).catch(function () {
    try { if (!/[#&]k=/.test(location.hash)) localStorage.removeItem("rk"); } catch (e) {}
    nothing();
  });
})();
