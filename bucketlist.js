(function () {
  var API = "https://api.github.com/repos/yelggy/texas27/contents/bucket";
  var content = document.getElementById("content");
  var chips = document.getElementById("chips");
  var dialog = document.getElementById("detail");
  var entries = [];
  var active = "Alle";

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function photosOf(e) {
    var p = [];
    if (Array.isArray(e.photos)) p = e.photos.slice();
    if (e.photo) p.unshift(e.photo);
    return p.filter(function (x) { return typeof x === "string" && x; });
  }
  function mapsOf(e) {
    if (e.maps) return e.maps;
    if (typeof e.lat === "number" && typeof e.lng === "number") {
      return "https://www.google.com/maps/search/?api=1&query=" + e.lat + "," + e.lng;
    }
    if (e.name) return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(e.name);
    return null;
  }
  function getJSON(url) {
    return fetch(url, { cache: "no-cache" }).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.json();
    });
  }
  function decodeContent(item) {
    var bin = atob(String(item.content || "").replace(/\s/g, ""));
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return JSON.parse(new TextDecoder("utf-8").decode(bytes));
  }
  function fromApi() {
    return getJSON(API).then(function (list) {
      if (!Array.isArray(list)) throw new Error("unexpected");
      var files = list.filter(function (f) {
        return f.type === "file" && /\.json$/i.test(f.name) && f.name !== "index.json";
      });
      return Promise.all(files.map(function (f) {
        if (f.content && f.encoding === "base64") return Promise.resolve(decodeContent(f));
        return getJSON(f.download_url);
      }));
    });
  }
  function fromIndex() {
    return getJSON("bucket/index.json").then(function (idx) {
      var files = Array.isArray(idx) ? idx : (idx.files || []);
      return Promise.all(files.filter(function (n) { return n !== "index.json"; }).map(function (n) {
        if (typeof n === "object" && n !== null) return n;
        return getJSON("bucket/" + n);
      }));
    });
  }
  function flatten(items) {
    var out = [];
    items.forEach(function (it) {
      if (Array.isArray(it)) out = out.concat(it);
      else if (it && Array.isArray(it.entries)) out = out.concat(it.entries);
      else if (it && it.name) out.push(it);
    });
    return out;
  }

  function renderChips() {
    chips.innerHTML = "";
    var cats = [];
    entries.forEach(function (e) {
      var c = e.category;
      if (c && cats.indexOf(c) === -1) cats.push(c);
    });
    cats.sort(function (a, b) { return a.localeCompare(b, "de"); });
    ["Alle"].concat(cats).forEach(function (c) {
      var b = el("button", "chip", c);
      b.type = "button";
      b.setAttribute("aria-pressed", c === active ? "true" : "false");
      b.addEventListener("click", function () { active = c; renderChips(); renderList(); });
      chips.appendChild(b);
    });
    chips.hidden = entries.length === 0;
  }

  function renderList() {
    content.innerHTML = "";
    if (!entries.length) {
      var empty = el("div", "empty");
      empty.appendChild(el("p", "", "Noch keine Einträge."));
      content.appendChild(empty);
      return;
    }
    var shown = entries.filter(function (e) { return active === "Alle" || e.category === active; });
    if (!shown.length) {
      content.appendChild(el("p", "status", "Keine Einträge in dieser Kategorie."));
      return;
    }
    var grid = el("div", "grid");
    shown.forEach(function (e) {
      var btn = el("button", "place");
      btn.type = "button";
      var pics = photosOf(e);
      if (pics.length) {
        var img = document.createElement("img");
        img.src = pics[0];
        img.alt = e.name;
        img.loading = "lazy";
        btn.appendChild(img);
      }
      var body = el("div", "body");
      if (e.category) body.appendChild(el("span", "cat", e.category));
      body.appendChild(el("h2", "", e.name));
      if (e.note) body.appendChild(el("p", "note", e.note));
      btn.appendChild(body);
      btn.addEventListener("click", function () { openDetail(e); });
      grid.appendChild(btn);
    });
    content.appendChild(grid);
  }

  function openDetail(e) {
    dialog.innerHTML = "";
    var card = el("div", "detail-card");
    var close = el("button", "close", "×");
    close.type = "button";
    close.setAttribute("aria-label", "Schliessen");
    close.addEventListener("click", function () { dialog.close(); });
    card.appendChild(close);
    var pics = photosOf(e);
    if (pics.length) {
      var hero = document.createElement("img");
      hero.className = "hero";
      hero.src = pics[0];
      hero.alt = e.name;
      card.appendChild(hero);
    }
    var body = el("div", "body");
    if (e.category) body.appendChild(el("span", "cat", e.category));
    var h = el("h2", "", e.name);
    h.id = "detail-title";
    body.appendChild(h);
    if (e.note) body.appendChild(el("p", "note", e.note));
    if (pics.length > 1) {
      var more = el("div", "photos");
      pics.slice(1).forEach(function (src) {
        var im = document.createElement("img");
        im.src = src;
        im.alt = e.name;
        im.loading = "lazy";
        more.appendChild(im);
      });
      body.appendChild(more);
    }
    var maps = mapsOf(e);
    if (maps) {
      var actions = el("div", "actions");
      var a = el("a", "btn", "In Google Maps öffnen");
      a.href = maps;
      a.target = "_blank";
      a.rel = "noopener";
      actions.appendChild(a);
      body.appendChild(actions);
    }
    card.appendChild(body);
    dialog.appendChild(card);
    dialog.showModal();
  }
  dialog.addEventListener("click", function (ev) { if (ev.target === dialog) dialog.close(); });

  // Eintrag hinzufügen (öffnet die vorausgefüllte GitHub-Seite für eine neue Datei)
  var REPO_NEW = "https://github.com/yelggy/texas27/new/main/bucket";
  var PASSWORD = "[REDACTED]";
  var BASE_CATS = ["Raumfahrt", "Natur & Wandern", "Stadt", "Strand", "Erlebnis"];
  var addDialog = document.getElementById("add-dialog");
  var pwForm = document.getElementById("pw-form");
  var entryForm = document.getElementById("entry-form");

  function unlocked() {
    try { return sessionStorage.getItem("texas27-add") === "1"; } catch (e) { return false; }
  }
  function fillCategories() {
    var sel = document.getElementById("f-cat");
    var prev = sel.value;
    sel.innerHTML = "";
    var cats = BASE_CATS.slice();
    entries.forEach(function (e) { if (e.category && cats.indexOf(e.category) === -1) cats.push(e.category); });
    cats.concat(["Andere"]).forEach(function (c) {
      var o = document.createElement("option");
      o.value = c;
      o.textContent = c;
      sel.appendChild(o);
    });
    if (prev) sel.value = prev;
  }
  function showStep() {
    var open = unlocked();
    pwForm.hidden = open;
    entryForm.hidden = !open;
    addDialog.setAttribute("aria-labelledby", open ? "entry-title" : "add-title");
    if (open) fillCategories();
  }
  document.getElementById("add-open").addEventListener("click", function () {
    showStep();
    addDialog.showModal();
    if (!unlocked()) document.getElementById("pw").focus();
  });
  document.getElementById("add-close").addEventListener("click", function () { addDialog.close(); });
  addDialog.addEventListener("click", function (ev) { if (ev.target === addDialog) addDialog.close(); });
  addDialog.querySelectorAll(".form-cancel").forEach(function (btn) {
    btn.addEventListener("click", function () { addDialog.close(); });
  });
  pwForm.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var pw = document.getElementById("pw");
    if (pw.value.trim() === PASSWORD) {
      try { sessionStorage.setItem("texas27-add", "1"); } catch (e) {}
      document.getElementById("pw-error").hidden = true;
      pw.value = "";
      showStep();
    } else {
      document.getElementById("pw-error").hidden = false;
    }
  });
  document.getElementById("f-cat").addEventListener("change", function () {
    document.getElementById("f-cat-other-wrap").hidden = this.value !== "Andere";
  });

  function slugify(s) {
    return String(s).toLowerCase()
      .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
      .normalize("NFD").replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "eintrag";
  }
  function parseCoord(v, max) {
    v = String(v || "").trim().replace(",", ".");
    if (!v) return null;
    var n = Number(v);
    if (!isFinite(n) || Math.abs(n) > max) return NaN;
    return Math.round(n * 1e6) / 1e6;
  }
  function buildEntry() {
    var name = document.getElementById("f-name").value.trim();
    if (!name) return { error: "Bitte einen Namen eingeben." };
    var cat = document.getElementById("f-cat").value;
    if (cat === "Andere") cat = document.getElementById("f-cat-other").value.trim() || "Andere";
    var address = document.getElementById("f-address").value.trim();
    var lat = parseCoord(document.getElementById("f-lat").value, 90);
    var lng = parseCoord(document.getElementById("f-lng").value, 180);
    if (lat !== null && lng !== null && (isNaN(lat) || isNaN(lng))) return { error: "Koordinaten bitte als Dezimalzahl eingeben." };
    if ((lat === null) !== (lng === null)) return { error: "Bitte beide Koordinaten angeben oder beide leer lassen." };
    var query = address ? name + ", " + address : name;
    var entry = { name: name, category: cat };
    var note = document.getElementById("f-note").value.trim();
    if (note) entry.note = note;
    entry.maps = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(query);
    if (lat !== null) { entry.lat = lat; entry.lng = lng; }
    var json = JSON.stringify(entry, null, 2) + "\n";
    var filename = slugify(name) + ".json";
    var url = REPO_NEW + "?filename=" + encodeURIComponent(filename) + "&value=" + encodeURIComponent(json);
    return { entry: entry, filename: filename, url: url };
  }
  window.texas27BuildEntry = buildEntry;
  entryForm.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var res = buildEntry();
    var err = document.getElementById("entry-error");
    if (res.error) { err.textContent = res.error; err.hidden = false; return; }
    err.hidden = true;
    var a = document.getElementById("entry-url");
    a.href = res.url;
    document.getElementById("entry-link").hidden = false;
    window.open(res.url, "_blank", "noopener");
  });

  fromApi()
    .catch(function () { return fromIndex(); })
    .then(function (items) {
      entries = flatten(items);
      renderChips();
      renderList();
    })
    .catch(function () {
      entries = [];
      renderChips();
      renderList();
    });
})();
