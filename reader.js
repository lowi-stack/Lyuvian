(function () {
  "use strict";
  var KEYS = { owner: "lyuvian-owner-photo", binder: "lyuvian-binder-v1", cache: "lyuvian-wiki-cache-v1" };
  var state = { mode: "idle", active: null, stream: null, busy: false, transition: 0 };
  var $ = function (s, root) { return (root || document).querySelector(s); };
  var make = function (tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  function read(key, fallback) { try { var v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (_) { return fallback; } }
  function write(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (_) { return false; } }
  function binder() { return read(KEYS.binder, []); }
  function cache() { return read(KEYS.cache, {}); }
  function persistPhoto(data) { try { localStorage.setItem(KEYS.owner, data); return true; } catch (_) { return false; } }
  function stopCamera() { if (state.stream) state.stream.getTracks().forEach(function (t) { t.stop(); }); state.stream = null; var v = $("#luv-camera"); if (v) v.srcObject = null; }
  function status(message, bad) {
    var n = $("#luv-wiki-status");
    if (n) { n.textContent = message; n.className = "luv-wiki-status" + (bad ? " is-error" : ""); }
  }
  function renderOwner() {
    var img = $("#luv-owner-image"), empty = $("#luv-owner-empty"), src = localStorage.getItem(KEYS.owner);
    if (img) { img.src = src || ""; img.hidden = !src; }
    if (empty) empty.hidden = !!src;
    if (state.mode === "idle") { var screen = $("#luv-screen-label"); if (screen) screen.textContent = src ? "OWNER / FIELD OPERATOR" : "LYUVIAN / STANDBY"; }
  }
  function setMode(mode, bird) {
    state.mode = mode;
    state.active = bird || state.active;
    if (mode === "scanning" || mode === "inserting") status("SEARCHING WIKIPEDIA…");
    else if (mode === "loaded" && bird) status("SPECIMEN FOUND / " + bird.title.toUpperCase());
    else if (mode === "idle") status("READY / SEARCH A SPECIMEN");
  }
  function showBird(bird, animate) {
    stopCamera();
    var token = ++state.transition;
    if (animate) {
      setMode("inserting");
      setTimeout(function () { if (token === state.transition) setMode("scanning"); }, 320);
      setTimeout(function () { if (token === state.transition) { setMode("loaded", bird); renderBirdDetails(bird); } }, 880);
    } else { setMode("loaded", bird); renderBirdDetails(bird); }
  }
  function renderBirdDetails(bird) {
    var box = $("#luv-wiki-details"); box.replaceChildren();
    var card = make("article", "luv-wiki-specimen-card");
    var frame = make("div", "luv-wiki-card-frame");
    var head = make("div", "luv-wiki-card-head");
    head.append(make("span", "luv-wiki-card-index", "LYV / 01"), make("strong", "luv-wiki-card-name", bird.title), make("span", "luv-wiki-card-emblem", "✦"));
    var meta = make("div", "luv-wiki-card-meta", "WIKIPEDIA SPECIMEN  /  AVIAN ARCHIVE");
    var art = make("div", "luv-wiki-card-art");
    if (bird.thumbnail && bird.thumbnail.source) {
      var cardImage = make("img", "luv-wiki-card-image");
      cardImage.src = bird.thumbnail.source; cardImage.alt = "Wikipedia photograph of " + bird.title;
      cardImage.loading = "eager"; art.append(cardImage);
    } else {
      art.append(make("div", "luv-wiki-card-art-fallback", "AVIAN SPECIMEN"));
    }
    var notes = make("div", "luv-wiki-card-notes");
    notes.append(make("small", "", "FIELD RECORD / REFERENCE SUMMARY"));
    notes.append(make("p", "", bird.description || bird.extract || "Wikipedia reference entry."));
    var stats = make("div", "luv-wiki-card-stats");
    stats.append(make("span", "", "LENGTH  —"), make("span", "", "WINGSPAN  —"));
    var phases = make("div", "luv-wiki-card-phases");
    ["D","I","O","S","M"].forEach(function (v, i) { phases.append(make("span", i === 1 ? "is-complete" : "", v)); });
    frame.append(head, meta, art, notes, stats, phases);
    card.append(frame);
    box.append(card);
    var title = make("h3", "", bird.title); box.append(title);
    if (bird.description) box.append(make("p", "luv-description", bird.description));
    box.append(make("p", "", bird.extract || "No summary is available."));
    if (bird.thumbnail && bird.thumbnail.source) { var im = make("img", "luv-wiki-thumb"); im.src = bird.thumbnail.source; im.alt = bird.title; box.append(im); }
    var a = make("a", "luv-article-link", "OPEN WIKIPEDIA ARTICLE ↗"); a.href = bird.content_urls && bird.content_urls.desktop ? bird.content_urls.desktop.page : "https://en.wikipedia.org/wiki/" + encodeURIComponent(bird.title.replace(/ /g, "_")); a.target = "_blank"; a.rel = "noopener"; box.append(a);
    var addToCollection=make("button","luv-hw-btn luv-add-to-collection","ADD TO COLLECTION");
    addToCollection.id="luv-add-to-collection";addToCollection.type="button";
    addToCollection.addEventListener("click",function(){
      status("ADDING SPECIMEN TO COLLECTION…");
      document.dispatchEvent(new CustomEvent("lyuvian:add-to-collection",{detail:{
        title:bird.title,description:bird.description||"",extract:bird.extract||"",
        imageUrl:bird.thumbnail&&bird.thumbnail.source||"",
        sourceUrl:bird.content_urls&&bird.content_urls.desktop?bird.content_urls.desktop.page:""
      }}));
    });
    box.append(addToCollection);
    $("#luv-wiki-details").hidden = false;
    var history = binder(); var slug = bird.title.toLowerCase();
    var item = history.find(function (x) { return x.title.toLowerCase() === slug; });
    if (!item) { history.unshift({ title: bird.title, description: bird.description || "", extract: bird.extract || "", thumbnail: bird.thumbnail || null, content_urls: bird.content_urls || null, scannedAt: new Date().toISOString() }); }
    else { item.scannedAt = new Date().toISOString(); item.description = bird.description || item.description; item.extract = bird.extract || item.extract; item.thumbnail = bird.thumbnail || item.thumbnail; }
    write(KEYS.binder, history.slice(0, 250)); renderTray();
  }
  function normalizeTitle(raw) {
    var s = (raw || "").trim();
    if (!s) return "";
    try { var u = new URL(s); var m = u.pathname.match(/\/wiki\/([^/?#]+)/); if (m) s = decodeURIComponent(m[1].replace(/_/g, " ")); } catch (_) {}
    s = s.replace(/^https?:\/\/en\.wikipedia\.org\/wiki\//i, "").replace(/_/g, " ").replace(/^\s+|\s+$/g, "");
    return s;
  }
  var jsonpCounter = 0;
  function wikiPageToBird(page) {
    if (!page || page.missing !== undefined) throw new Error("No matching Wikipedia page. Check the spelling.");
    return {
      title: page.title,
      extract: page.extract || "",
      description: "",
      thumbnail: page.thumbnail ? { source: page.thumbnail.source, width: page.thumbnail.width, height: page.thumbnail.height } : null,
      content_urls: { desktop: { page: page.fullurl || ("https://en.wikipedia.org/wiki/" + encodeURIComponent(page.title.replace(/ /g, "_"))) } }
    };
  }
  function pageFromPayload(payload) {
    var pages = payload && payload.query && payload.query.pages;
    return pages ? pages[Object.keys(pages)[0]] : null;
  }
  function fetchJson(url, timeoutMs) {
    return new Promise(function (resolve, reject) {
      var timer = setTimeout(function () { reject(new Error("Wikipedia request timed out.")); }, timeoutMs || 10000);
      fetch(url, { headers: { "Accept": "application/json" }, cache: "no-store" }).then(function (response) {
        if (!response.ok) throw new Error("Wikipedia returned " + response.status + ".");
        return response.json();
      }).then(function (data) { clearTimeout(timer); resolve(data); }, function (error) { clearTimeout(timer); reject(error); });
    });
  }
  function wikiJsonp(title) {
    return new Promise(function (resolve, reject) {
      var callbackName = "__lyuvianWikiCallback" + (++jsonpCounter);
      var script = document.createElement("script");
      var timer = setTimeout(function () { cleanup(); reject(new Error("Wikipedia did not respond. Check Safari's content blockers or network connection.")); }, 12000);
      function cleanup() {
        clearTimeout(timer);
        try { delete window[callbackName]; } catch (_) { window[callbackName] = undefined; }
        if (script.parentNode) script.parentNode.removeChild(script);
      }
      window[callbackName] = function (payload) { cleanup(); resolve(payload); };
      script.onerror = function () { cleanup(); reject(new Error("Safari could not load Wikipedia. Check your connection and content-blocker settings.")); };
      script.src = "https://en.wikipedia.org/w/api.php?action=query&format=json&redirects=1&prop=extracts%7Cpageimages%7Cinfo&exintro=1&explaintext=1&piprop=thumbnail&pithumbsize=900&inprop=url&titles=" + encodeURIComponent(title) + "&callback=" + encodeURIComponent(callbackName);
      script.async = true;
      document.head.appendChild(script);
    });
  }
  async function lookup(raw, animate) {
    var title = normalizeTitle(raw);
    if (!title) { status("ENTER A BIRD NAME OR WIKIPEDIA TITLE.", true); return; }
    if (state.busy) return;
    state.busy = true; status("CONNECTING TO WIKIPEDIA…"); setMode("scanning");
    try {
      var c = cache(), key = title.toLowerCase(), bird = c[key];
      if (bird && (!bird.title || bird.type === "disambiguation")) bird = null;
      if (!bird) {
        var summaryUrl = "https://en.wikipedia.org/api/rest_v1/page/summary/" + encodeURIComponent(title.replace(/ /g, "_"));
        var summaryError = null;
        try {
          bird = await fetchJson(summaryUrl, 10000);
          if (!bird || !bird.title) throw new Error("Wikipedia returned an incomplete summary.");
        } catch (error) {
          summaryError = error;
          var apiUrl = "https://en.wikipedia.org/w/api.php?action=query&format=json&origin=*&redirects=1&prop=extracts%7Cpageimages%7Cinfo&exintro=1&explaintext=1&piprop=thumbnail&pithumbsize=900&inprop=url&titles=" + encodeURIComponent(title);
          try {
            bird = wikiPageToBird(pageFromPayload(await fetchJson(apiUrl, 10000)));
          } catch (apiError) {
            try { bird = wikiPageToBird(pageFromPayload(await wikiJsonp(title))); }
            catch (jsonpError) {
              throw new Error("Wikipedia lookup failed in this browser. " + (jsonpError.message || apiError.message || summaryError.message || "Please check your connection and try again."));
            }
          }
        }
        if (bird.type === "disambiguation") throw new Error("That title has multiple meanings. Try the full bird name.");
        c[key] = bird; write(KEYS.cache, c);
      }
      status("SPECIMEN DATA ACQUIRED / " + bird.title.toUpperCase());
      showBird(bird, animate !== false);
    } catch (error) {
      setMode("idle");
      status(error && error.message ? error.message : "Lookup failed. Try again when online.", true);
    } finally { state.busy = false; }
  }
  function renderTray() {
    var tray = $("#luv-wiki-history"); if (!tray) return;
    tray.replaceChildren();
    var list = binder();
    if (!list.length) { tray.append(make("p", "luv-wiki-empty", "No Wikipedia lookups saved yet.")); return; }
    list.forEach(function (b) {
      var btn = make("button", "luv-wiki-history-item"); btn.type = "button";
      if (b.thumbnail && b.thumbnail.source) { var im = make("img"); im.src = b.thumbnail.source; im.alt = ""; btn.append(im); }
      var copy = make("span", ""); copy.append(make("strong", "", b.title), make("small", "", b.description || "Wikipedia reference"));
      btn.append(copy); btn.addEventListener("click", function () { $("#luv-wiki-search").value = b.title; lookup(b.title, false); });
      tray.append(btn);
    });
  }
  function addPhoto(input) {
    var file = input.files && input.files[0]; if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) { status("USE A PNG, JPG OR WEBP IMAGE.", true); return; }
    var reader = new FileReader(); reader.onload = function () {
      var img = new Image(); img.onload = function () {
        var canvas = document.createElement("canvas"), max = 700, scale = Math.min(1, max / Math.max(img.width, img.height));
        canvas.width = Math.round(img.width * scale); canvas.height = Math.round(img.height * scale);
        canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
        var data = canvas.toDataURL("image/jpeg", .82);
        if (!persistPhoto(data)) status("PHOTO TOO LARGE FOR THIS DEVICE'S STORAGE.", true);
        else { renderOwner(); status("OWNER PHOTO STORED ON THIS DEVICE."); }
      }; img.src = reader.result;
    }; reader.readAsDataURL(file);
  }
  async function scanImage(file) {
    if (!file) return;
    if (!("BarcodeDetector" in window)) { status("QR IMAGE SCANNING IS NOT SUPPORTED IN THIS BROWSER. USE MANUAL SEARCH.", true); return; }
    try {
      var detector = new BarcodeDetector({ formats: ["qr_code"] }), bitmap = await createImageBitmap(file), codes = await detector.detect(bitmap); bitmap.close();
      if (!codes.length) throw new Error("NO QR CODE FOUND IN THAT IMAGE.");
      await lookup(codes[0].rawValue, true);
    } catch (e) { status(e.message || "COULD NOT READ THAT QR IMAGE.", true); }
  }
  async function startCamera() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !("BarcodeDetector" in window)) { status("LIVE QR SCANNING IS NOT AVAILABLE HERE. USE UPLOAD OR MANUAL SEARCH.", true); return; }
    try {
      var detector = new BarcodeDetector({ formats: ["qr_code"] });
      state.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      var video = $("#luv-camera"); video.srcObject = state.stream; await video.play(); $("#luv-camera-wrap").hidden = false; status("CAMERA ACTIVE / HOLD QR IN FRAME.");
      var tick = async function () {
        if (!state.stream || state.mode === "loaded") return;
        try { var codes = await detector.detect(video); if (codes.length) { stopCamera(); $("#luv-camera-wrap").hidden = true; lookup(codes[0].rawValue, true); return; } } catch (_) {}
        if (state.stream) requestAnimationFrame(tick);
      }; requestAnimationFrame(tick);
    } catch (e) { stopCamera(); status("CAMERA PERMISSION WAS NOT GRANTED OR CAMERA IS UNAVAILABLE.", true); }
  }
  function render() {
    var app = $("#app"); if (!app || $("#luv-wikipedia")) return;
    var root = make("section", "luv-wikipedia"); root.id = "luv-wikipedia";
    root.innerHTML =
      '<header class="luv-wiki-header"><div><p>LYUVIAN / REFERENCE ARCHIVE</p><h2>Wikipedia specimen search</h2></div><span>FIELD RESEARCH</span></header>' +
      '<div class="luv-wiki-search-row"><label class="luv-wiki-search-label" for="luv-wiki-search">SPECIES OR WIKIPEDIA TITLE</label><div><input id="luv-wiki-search" type="search" placeholder="e.g. Golden eagle" autocomplete="off"><button id="luv-wiki-search-go" type="button">SEARCH</button></div></div>' +
      '<p class="luv-wiki-status" id="luv-wiki-status" role="status">READY / SEARCH A SPECIMEN</p>' +
      '<section class="luv-details" id="luv-wiki-details" hidden></section>' +
      '<details class="luv-wiki-history-wrap"><summary>RECENT WIKIPEDIA LOOKUPS</summary><div id="luv-wiki-history" class="luv-wiki-history"></div></details>';
    var unit = $(".unit", app), deck = $(".collection-deck", app);
    if (unit) unit.after(root); else if (deck) deck.before(root); else app.append(root);
    $("#luv-wiki-search-go").addEventListener("click", function () { lookup($("#luv-wiki-search").value, false); });
    $("#luv-wiki-search").addEventListener("keydown", function (e) { if (e.key === "Enter") lookup(e.target.value, false); });
    renderTray();
    window.addEventListener("pagehide", stopCamera);
    document.addEventListener("lyuvian:collection-result", function(event) {
      var result = event.detail || {};
      if (!state.active || !result.title || state.active.title.toLowerCase() !== result.title.toLowerCase()) return;
      status(result.message || "COLLECTION UPDATED.", !!result.error);
      var button = $("#luv-add-to-collection");
      if (button && (result.added || result.duplicate)) {
        button.textContent = result.added ? "ADDED TO COLLECTION" : "ALREADY IN COLLECTION";
        button.disabled = true;
      }
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", render); else render();
})();