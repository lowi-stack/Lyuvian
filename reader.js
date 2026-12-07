(function () {
  "use strict";
  var KEYS = { owner: "lyuvian-test-owner-photo", binder: "lyuvian-test-binder-v1", cache: "lyuvian-test-wiki-cache-v1" };
  var state = { mode: "idle", active: null, stream: null, busy: false, transition: 0 };
  var $ = function (s, root) { return (root || document).querySelector(s); };
  var make = function (tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
  function read(key, fallback) { try { var v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (_) { return fallback; } }
  function write(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch (_) { return false; } }
  function binder() { return read(KEYS.binder, []); }
  function cache() { return read(KEYS.cache, {}); }
  function persistPhoto(data) { try { localStorage.setItem(KEYS.owner, data); return true; } catch (_) { return false; } }
  function stopCamera() { if (state.stream) state.stream.getTracks().forEach(function (t) { t.stop(); }); state.stream = null; var v = $("#luv-camera"); if (v) v.srcObject = null; }
  function status(message, bad) { var n = $("#luv-status"); if (n) { n.textContent = message; n.className = "luv-status" + (bad ? " is-error" : ""); } }
  function renderOwner() {
    var img = $("#luv-owner-image"), empty = $("#luv-owner-empty"), src = localStorage.getItem(KEYS.owner);
    if (img) { img.src = src || ""; img.hidden = !src; }
    if (empty) empty.hidden = !!src;
    if (state.mode === "idle") { var screen = $("#luv-screen-label"); if (screen) screen.textContent = src ? "OWNER / FIELD OPERATOR" : "LYUVIAN / STANDBY"; }
  }
  function setMode(mode, bird) {
    state.mode = mode; state.active = bird || null;
    var shell = $("#luv-reader"); if (shell) shell.dataset.state = mode;
    var screen = $("#luv-screen-content"), owner = $("#luv-owner-view"), preview = $("#luv-bird-preview");
    var seated = $("#luv-seated-card"), seatedTitle = $("#luv-slot-title"), seatedImage = $("#luv-slot-art"), emptyLabel = $("#luv-slot-empty-label");
    if (seated) { seated.hidden = !(mode === "loaded" && bird); if (emptyLabel) emptyLabel.hidden = mode === "loaded" && !!bird; if (bird && mode === "loaded") { seatedTitle.textContent = bird.title; $("#luv-slot-number").textContent = "LYV / " + String((bird.title.length % 999) + 1).padStart(3,"0"); var artSrc = bird.thumbnail && bird.thumbnail.source; seatedImage.src = artSrc || ""; seatedImage.hidden = !artSrc; } }
    if (!screen) return;
    if (mode === "idle") {
      owner.hidden = false; preview.hidden = true;
      $("#luv-screen-label").textContent = localStorage.getItem(KEYS.owner) ? "OWNER / FIELD OPERATOR" : "LYUVIAN / STANDBY";
    } else if (mode === "scanning" || mode === "inserting") {
      owner.hidden = true; preview.hidden = true; screen.classList.add("is-scanning");
      $("#luv-screen-label").textContent = mode === "inserting" ? "CARD DETECTED" : "OPTICAL READ / PROCESSING";
    } else if (mode === "ejecting") {
      owner.hidden = true; preview.hidden = true; screen.classList.add("is-scanning");
      $("#luv-screen-label").textContent = "CARD EJECTING / POWER DOWN";
    } else if (mode === "loaded" && bird) {
      screen.classList.remove("is-scanning"); owner.hidden = true; preview.hidden = false;
      $("#luv-screen-label").textContent = "SPECIMEN / " + bird.title.toUpperCase();
      $("#luv-bird-image").src = (bird.thumbnail && bird.thumbnail.source) || "";
      $("#luv-bird-image").hidden = !(bird.thumbnail && bird.thumbnail.source);
      $("#luv-bird-pixel-name").textContent = bird.title;
      $("#luv-bird-pixel-desc").textContent = bird.description || "AVIAN DATA";
    }
    if (mode !== "scanning" && mode !== "inserting") screen.classList.remove("is-scanning");
    var ejectControl = $("#luv-eject"); if (ejectControl) ejectControl.disabled = mode === "idle";
    var insertControl = $("#luv-insert"); if (insertControl) insertControl.disabled = mode !== "idle";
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
    var tray = $("#luv-tray"); if (!tray) return; tray.replaceChildren();
    var list = binder();
    $("#luv-tray-count").textContent = String(list.length).padStart(3, "0") + " ARCHIVED";
    if (!list.length) { tray.append(make("p", "luv-empty", "NO SPECIMENS ARCHIVED. SCAN A CARD OR SEARCH A SPECIES.")); return; }
    list.forEach(function (b) {
      var btn = make("button", "luv-tray-item"); btn.type = "button";
      if (b.thumbnail && b.thumbnail.source) { var im = make("img"); im.src = b.thumbnail.source; im.alt = ""; btn.append(im); }
      var copy = make("span", "luv-tray-copy"); copy.append(make("strong", "", b.title), make("small", "", b.description || "AVIAN SPECIMEN"));
      btn.append(copy); btn.addEventListener("click", function () { lookup(b.title, true); }); tray.append(btn);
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
    var app = $("#app"); if (!app || $("#luv-reader")) return;
    var root = make("section", "luv-reader"); root.id = "luv-reader"; root.dataset.state = "idle";
    root.innerHTML = '<div class="luv-device-top"><span>LYUVIAN / OPTICAL FIELD READER</span><span class="luv-model">LUV—01 / REV 03</span><button class="luv-hw-btn luv-return" id="luv-back-collection" type="button">COLLECTION / DECK</button></div>' +
      '<div class="luv-device-body"><aside class="luv-hardware"><div class="luv-owner-module"><div class="luv-module-title">MINI-LED / OWNER DISPLAY</div><div class="luv-screen" id="luv-screen-content"><div id="luv-owner-view"><img id="luv-owner-image" alt="Owner photo" hidden><div id="luv-owner-empty">LYUVIAN<br>FIELD<br>ARCHIVE</div></div><div id="luv-bird-preview" hidden><img id="luv-bird-image" alt="" hidden><strong id="luv-bird-pixel-name"></strong><small id="luv-bird-pixel-desc"></small></div><span class="luv-scanlines"></span></div><div class="luv-screen-label" id="luv-screen-label">LYUVIAN / STANDBY</div><div class="luv-photo-controls"><label class="luv-hw-btn">UPLOAD OWNER PHOTO<input id="luv-owner-file" type="file" accept="image/png,image/jpeg,image/webp" hidden></label><button class="luv-hw-btn" id="luv-photo-reset" type="button">RESET</button></div></div>' +
      '<div class="luv-slot-module"><div class="luv-module-title">CARD INTERFACE / SLOT 01</div><div class="luv-card-slot"><div class="luv-slot-inner"><div class="luv-sensor-mesh" id="luv-sensor-mesh"></div><div class="luv-contact-pins"><i></i><i></i><i></i><i></i><i></i><i></i></div><span id="luv-slot-empty-label">OPTICAL / NFC SENSOR ARRAY</span><article class="luv-seated-card" id="luv-seated-card" hidden><div class="luv-seated-card-top"><b id="luv-slot-number">LYV / 001</b><span>✦</span></div><img id="luv-slot-art" alt="" hidden><strong id="luv-slot-title">SPECIMEN</strong><small>LYUVIAN / AVIAN FIELD CARD</small></article></div></div><div class="luv-led-row"><i class="luv-led luv-green"></i><i class="luv-led luv-red"></i><span>LINK / READ / ERROR</span></div></div>' +
      '<div class="luv-dial-module"><span>MODE SELECT / ROTARY</span><button class="luv-rotary" id="luv-mode-dial" type="button" aria-label="Rotate reader mode"><i></i></button><span id="luv-dial-mode">SCAN • BINDER • SEARCH</span></div><div class="luv-bottom-buttons"><button class="luv-hw-btn luv-primary" id="luv-camera-start" type="button">SCAN QR</button><button class="luv-hw-btn" id="luv-eject" type="button" disabled>EJECT</button></div><div class="luv-wires"><i></i><i></i><i></i></div></aside>' +
      '<main class="luv-console"><div class="luv-console-head"><span>SPECIMEN READER</span><span class="luv-status" id="luv-status">SYSTEM READY / AWAITING CARD</span></div><div class="luv-reader-actions"><button class="luv-hw-btn" id="luv-binder-control" type="button">DEX / BINDER</button><button class="luv-hw-btn" id="luv-search-control" type="button">SEARCH</button><label class="luv-hw-btn luv-qr-upload">LOAD QR IMAGE<input id="luv-qr-file" type="file" accept="image/*" hidden></label></div>' +
      '<div class="luv-manual"><label for="luv-search">MANUAL SPECIMEN LOOKUP</label><div><input id="luv-search" type="search" placeholder="Golden eagle / Wikipedia title"><button class="luv-hw-btn" id="luv-search-go" type="button">READ</button></div></div><div id="luv-camera-wrap" class="luv-camera-wrap" hidden><video id="luv-camera" playsinline muted></video><button class="luv-hw-btn" id="luv-camera-stop" type="button">STOP CAMERA</button></div>' +
      '<section class="luv-details" id="luv-wiki-details" hidden></section><div class="luv-archive-head"><span>SCANNED DEX / BINDER</span><span id="luv-tray-count">000 ARCHIVED</span></div><div class="luv-tray" id="luv-tray"></div><div class="luv-virtual-head"><span>VIRTUAL CARD TRAY / TEST LOADS</span><small>LOAD A SPECIMEN INTO THE READER</small></div><div class="luv-virtual-tray"><button class="luv-tray-item" type="button" data-virtual-bird="Golden eagle"><span class="luv-virtual-art">✦</span><span class="luv-tray-copy"><strong>Golden eagle</strong><small>VIRTUAL SPECIMEN / 001</small></span></button><button class="luv-tray-item" type="button" data-virtual-bird="Barn owl"><span class="luv-virtual-art">✧</span><span class="luv-tray-copy"><strong>Barn owl</strong><small>VIRTUAL SPECIMEN / 002</small></span></button><button class="luv-tray-item" type="button" data-virtual-bird="Northern cardinal"><span class="luv-virtual-art">✦</span><span class="luv-tray-copy"><strong>Northern cardinal</strong><small>VIRTUAL SPECIMEN / 003</small></span></button></div>' +
      '<details class="luv-qr-tool"><summary>QR PRINT UTILITY</summary><div class="luv-qr-form"><label for="luv-qr-title">WIKIPEDIA TITLE</label><input id="luv-qr-title" placeholder="e.g. Golden eagle"><button class="luv-hw-btn" id="luv-qr-generate" type="button">GENERATE QR</button><div id="luv-qr-output"></div></div></details></main></div><div class="luv-device-foot"><span>LYUVIAN ENGINEERED</span><span>DISCOVER / DOCUMENT / COLLECT</span><span>POWER ● 98%</span></div>';
    var collectionDeck = $(".unit", app);
    if (collectionDeck) collectionDeck.after(root); else app.append(root);
    $("#luv-owner-file").addEventListener("change", function (e) { addPhoto(e.target); });
    $("#luv-photo-reset").addEventListener("click", function () { localStorage.removeItem(KEYS.owner); renderOwner(); status("OWNER DISPLAY RESET."); });
    $("#luv-eject").addEventListener("click", function () {
      stopCamera();
      var token = ++state.transition;
      setMode("ejecting");
      status("CARD EJECTED / POWERING DOWN.");
      setTimeout(function () {
        if (token !== state.transition) return;
        setMode("idle");
        $("#luv-wiki-details").hidden = true;
        status("READER STANDBY / OWNER DISPLAY RESTORED.");
      }, 360);
    });
    $("#luv-search-go").addEventListener("click", function () { lookup($("#luv-search").value, true); });
    $("#luv-search").addEventListener("keydown", function (e) { if (e.key === "Enter") lookup(e.target.value, true); });
    $("#luv-camera-start").addEventListener("click", startCamera);
    $("#luv-binder-control").addEventListener("click", function () { $("#luv-tray").scrollIntoView({ behavior: "smooth", block: "center" }); status("DEX / BINDER SELECTED."); });
    $("#luv-search-control").addEventListener("click", function () { $("#luv-search").focus(); status("SEARCH MODE / ENTER A SPECIMEN NAME."); });
    var dialIndex = 0, dialModes = ["SCAN","BINDER","SEARCH"];
    $("#luv-mode-dial").addEventListener("click", function () { dialIndex = (dialIndex + 1) % dialModes.length; this.style.setProperty("--dial-turn", (dialIndex * 120) + "deg"); $("#luv-dial-mode").textContent = dialModes[dialIndex] + " MODE"; if (dialModes[dialIndex] === "BINDER") $("#luv-binder-control").click(); else if (dialModes[dialIndex] === "SEARCH") $("#luv-search-control").click(); else { status("SCAN MODE / CAMERA READY."); startCamera(); } });
    Array.prototype.forEach.call(document.querySelectorAll("[data-virtual-bird]"), function (button) { button.addEventListener("click", function () { lookup(button.getAttribute("data-virtual-bird"), true); }); });
    $("#luv-camera-stop").addEventListener("click", function () { stopCamera(); $("#luv-camera-wrap").hidden = true; status("CAMERA STOPPED."); });
    $("#luv-qr-file").addEventListener("change", function (e) { scanImage(e.target.files[0]); e.target.value = ""; });
    $("#luv-qr-generate").addEventListener("click", function () {
      var title = normalizeTitle($("#luv-qr-title").value); if (!title) { status("ENTER A WIKIPEDIA TITLE FOR THE QR CODE.", true); return; }
      var payload = "https://en.wikipedia.org/wiki/" + encodeURIComponent(title.replace(/ /g, "_"));
      var img = make("img", "luv-qr-image"); img.alt = "QR code for " + title; img.src = "https://api.qrserver.com/v1/create-qr-code/?size=280x280&format=png&data=" + encodeURIComponent(payload);
      var out = $("#luv-qr-output"); out.replaceChildren(img);
      var a = make("a", "luv-article-link", "DOWNLOAD QR PNG"); a.href = img.src; a.download = "lyuvian-" + title.toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-qr.png"; a.target = "_blank"; a.rel = "noopener"; out.append(a);
    });
    renderOwner(); renderTray(); setMode("idle");
    document.addEventListener("lyuvian:collection-result",function(event){
      var result=event.detail||{};
      if(state.active&&result.title&&state.active.title.toLowerCase()===result.title.toLowerCase()){
        status(result.message||"COLLECTION UPDATED.",!!result.error);
        var button=$("#luv-add-to-collection");
        if(button&&(result.added||result.duplicate)){button.textContent=result.added?"ADDED TO COLLECTION":"VIEWED IN COLLECTION";button.disabled=true;}
      }
    });
    $("#luv-back-collection").addEventListener("click",function(){var deck=$(".unit");if(deck)deck.scrollIntoView({behavior:"smooth",block:"start"});});
    window.addEventListener("pagehide", stopCamera);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", render); else render();
})();