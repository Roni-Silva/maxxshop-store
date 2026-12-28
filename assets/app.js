/* =====================================================================
   MAXXSHOP — motor da loja (v2, orientado a dados)
   O catálogo vive em data/catalog.js (window.CATALOG): produtos com
   categoria-mãe (cat), subcategoria (sub), número oficial (num) e foto
   (img = URL externa ou arquivo img-data/<slug>.b64 com a foto em
   base64, buscado sob demanda). REGRA DE PUBLICAÇÃO (a mesma de
   sempre): só aparece quem tem link de afiliado E foto.
   Renderização em lotes + imagens preguiçosas: a página aguenta
   centenas de produtos sem pesar no celular.
   ===================================================================== */
(function () {
  "use strict";
  var C = window.CATALOG;
  var PRODUCTS = C.products || [];
  var PUBLISHED = PRODUCTS.filter(function (p) { return p.links && p.links.length > 0 && p.img && p.tags && String(p.tags).trim(); });
  var BATCH = 12;        // produtos por lote na busca/filtro
  var SECTION_CAP = 8;   // produtos por seção de categoria na home

  var byId = function (id) { return PUBLISHED.find(function (p) { return p.id === id; }); };
  var byNum = function (n) { return PUBLISHED.find(function (p) { return p.num === n; }); };
  var catById = function (id) { return C.categories.find(function (c) { return c.id === id; }); };
  var catName = function (p) { var c = catById(p.cat); return c ? c.name : ""; };
  var esc = function (s) { return String(s == null ? "" : s).replace(/"/g, "&quot;"); };

  /* ---------- Fotos sob demanda (img-data/*.b64) ---------- */
  var b64Cache = {};
  function fetchB64(ref) {
    if (!b64Cache[ref]) {
      b64Cache[ref] = Promise.resolve().then(function () { return fetch(ref); }).then(function (r) { return r.text(); })
        .then(function (t) { return "data:image/jpeg;base64," + t.replace(/\s+/g, ""); })
        .catch(function () { return null; });
    }
    return b64Cache[ref];
  }
  var imgIO = ("IntersectionObserver" in window) ? new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (en.isIntersecting) { loadB64(en.target); imgIO.unobserve(en.target); }
    });
  }, { rootMargin: "600px" }) : null;

  function loadB64(img) {
    var ref = img.getAttribute("data-b64");
    if (!ref) return;
    fetchB64(ref).then(function (uri) {
      if (uri) { img.src = uri; } else { img.classList.add("ld"); }
    });
  }
  function watchImgs(root) {
    root.querySelectorAll("img[data-b64]").forEach(function (img) {
      if (imgIO) imgIO.observe(img); else loadB64(img);
    });
  }
  function imgHTML(p) {
    if (!p.img) {
      return '<div class="noimg"><span class="emoji">' + (p.emoji || "🛍️") + '</span><span class="soon">Foto oficial em breve</span></div>';
    }
    if (/^https?:/.test(p.img)) {
      return '<img loading="lazy" decoding="async" src="' + p.img + '" alt="' + esc(p.name) + '" onload="this.classList.add(\'ld\')" onerror="this.classList.add(\'ld\')">';
    }
    return '<img loading="lazy" decoding="async" data-b64="' + p.img + '" alt="' + esc(p.name) + '" onload="this.classList.add(\'ld\')" onerror="this.classList.add(\'ld\')">';
  }
  function tileImgHTML(c) {
    if (!c.tile) return '<span class="rtile">' + c.emoji + '</span>';
    if (/^https?:/.test(c.tile)) return '<img loading="lazy" decoding="async" src="' + c.tile + '" alt="Achadinhos de ' + c.name + '" onload="this.classList.add(\'ld\')">';
    return '<img loading="lazy" decoding="async" data-b64="' + c.tile + '" alt="Achadinhos de ' + c.name + '" onload="this.classList.add(\'ld\')">';
  }

  /* ---------- Card ---------- */
  function badgeHTML(p) {
    if (!p.badge) return "";
    return '<span class="badge' + (p.badge === "Em alta" ? " hot" : "") + '">' + (p.badge === "Em alta" ? "🔥 " : "") + p.badge + '</span>';
  }
  function btnHTML(l) {
    var cls = l.plat === "Mercado Livre" ? "btn-meli" : "btn-shopee";
    return '<a class="btn ' + cls + '" href="' + l.url + '" target="_blank" rel="nofollow sponsored noopener">Ver na ' + l.plat + '</a>';
  }
  function numHTML(p) {
    return p.num ? '<span class="num-badge">Nº ' + p.num + '</span>' : "";
  }
  function cardHTML(p, anchor) {
    var proof = p.proof ? '<div class="proof">' + p.proof + '</div>' : "";
    var price = p.price ? '<div class="price">' + p.price + ' <small>conferido no anúncio</small></div>' : "";
    var btns = p.links.map(btnHTML).join("");
    return '<article class="card"' + (anchor && p.num ? ' id="produto-' + p.num + '"' : "") + '><div class="imgwrap">' + imgHTML(p) + badgeHTML(p) + numHTML(p) + '</div>' +
      '<div class="body"><div class="brand">' + p.brand + '</div><h3>' + p.title + '</h3><p class="benefit">' + p.benefit + '</p>' + proof + price + btns + '</div></article>';
  }

  /* ---------- Logo ---------- */
  ["logoImg", "flogoImg"].forEach(function (id) {
    var el = document.getElementById(id);
    if (el && C.logo) { el.setAttribute("data-b64", C.logo); }
  });
  watchImgs(document);

  /* ---------- Seções editoriais da home ---------- */
  function fillGrid(sel, list) {
    var el = document.querySelector(sel);
    el.innerHTML = list.filter(Boolean).map(function (p) { return cardHTML(p); }).join("");
    watchImgs(el);
  }
  fillGrid('[data-grid="trending"]', (C.trending || []).map(byId));
  fillGrid('[data-grid="favorites"]', (C.favorites || []).map(byId));

  /* Tiles de categoria com contagem (as 10 categorias-mãe) */
  var tiles = document.getElementById("roomTiles");
  tiles.innerHTML = C.categories.map(function (c) {
    var n = PUBLISHED.filter(function (p) { return p.cat === c.id; }).length;
    if (c.future || n === 0) {
      return '<button class="room future" type="button" data-room="' + c.id + '"><span class="rtile">' + c.emoji + '</span>' +
        '<span class="rbody" style="display:block"><span class="rname">' + c.name + '</span><br><span class="rcount">Em breve — novidades a caminho →</span></span></button>';
    }
    return '<button class="room" type="button" data-room="' + c.id + '">' + tileImgHTML(c) +
      '<span class="rbody" style="display:block"><span class="rname">' + c.name + '</span><br><span class="rcount">' + n + (n === 1 ? ' achadinho' : ' achadinhos') + ' no ar →</span></span></button>';
  }).join("");
  watchImgs(tiles);

  /* Seções por categoria na home (primeiros produtos + botão "ver todos") */
  var roomWrap = document.getElementById("roomSections");
  C.categories.forEach(function (c) {
    var items = PUBLISHED.filter(function (p) { return p.cat === c.id; });
    if (!items.length) return;
    var sec = document.createElement("section");
    sec.id = "cat-" + c.id;
    sec.innerHTML = "<h2>" + c.name + " — " + items.length + (items.length === 1 ? " achadinho" : " achadinhos") + "</h2><p class='cat-sub'>" + c.sub + "</p>" +
      '<div class="grid">' + items.slice(0, SECTION_CAP).map(function (p) { return cardHTML(p, true); }).join("") + "</div>" +
      (items.length > SECTION_CAP ? '<button class="loadmore" type="button" data-seeall="' + c.id + '">Ver todos os ' + items.length + ' de ' + c.name + ' →</button>' : "");
    roomWrap.appendChild(sec);
  });
  watchImgs(roomWrap);
  roomWrap.addEventListener("click", function (e) {
    var b = e.target.closest("[data-seeall]");
    if (b) openCategory(b.getAttribute("data-seeall"), null);
  });

  /* ---------- Vistos nos vídeos desta semana ---------- */
  var semanaRow = document.getElementById("semanaRow");
  semanaRow.innerHTML = (C.week || []).map(byId).filter(Boolean).map(function (p) {
    var img = /^https?:/.test(p.img)
      ? '<img loading="lazy" decoding="async" src="' + p.img + '" alt="' + esc(p.name) + '" onload="this.classList.add(\'ld\')">'
      : '<img loading="lazy" decoding="async" data-b64="' + p.img + '" alt="' + esc(p.name) + '" onload="this.classList.add(\'ld\')">';
    return '<a class="semana-item" href="#produto-' + p.num + '" data-goto="' + p.num + '">' + img +
      '<span class="s-title">' + p.title + '</span>' +
      '<span class="s-meta">🎬 Produto nº ' + p.num + ' da loja</span>' +
      '<span class="s-price">' + p.price + '</span></a>';
  }).join("");
  watchImgs(semanaRow);
  semanaRow.addEventListener("click", function (e) {
    var a = e.target.closest("[data-goto]");
    if (!a) return;
    e.preventDefault();
    openProduct(parseInt(a.getAttribute("data-goto"), 10));
  });

  /* ---------- Modo editorial × modo resultados ---------- */
  var editorial = ["semana", "em-alta", "favoritos", "categorias", "como", "faq"].map(function (id) { return document.getElementById(id); });
  var roomSectionsEl = document.getElementById("roomSections");
  var resultsSec = document.getElementById("results");
  var resultsGrid = document.getElementById("resultsGrid");
  var resultsTitle = document.getElementById("resultsTitle");
  var resultsCount = document.getElementById("resultsCount");
  var resultsMore = document.getElementById("resultsMore");
  var subchipsEl = document.getElementById("subchips");
  var currentResults = [], shownResults = 0;

  function showEditorial() {
    editorial.forEach(function (el) { el.classList.remove("hidden"); });
    roomSectionsEl.classList.remove("hidden");
    resultsSec.classList.add("hidden");
    subchipsEl.classList.add("hidden");
  }
  function addResultBatch() {
    var next = currentResults.slice(shownResults, shownResults + BATCH);
    if (!next.length) { resultsMore.classList.add("hidden"); return; }
    var html = next.map(function (p) { return cardHTML(p); }).join("");
    resultsGrid.insertAdjacentHTML("beforeend", html);
    shownResults += next.length;
    watchImgs(resultsGrid);
    resultsMore.classList.toggle("hidden", shownResults >= currentResults.length);
  }
  function showResults(title, list) {
    editorial.forEach(function (el) { el.classList.add("hidden"); });
    roomSectionsEl.classList.add("hidden");
    resultsSec.classList.remove("hidden");
    resultsTitle.textContent = title;
    currentResults = list; shownResults = 0;
    resultsGrid.innerHTML = list.length ? "" : '<p class="cat-sub">Nenhum achadinho nessa categoria ainda — estamos adicionando toda semana. 👀</p>';
    addResultBatch();
    resultsCount.textContent = list.length + (list.length === 1 ? " achadinho" : " achadinhos");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  resultsMore.addEventListener("click", addResultBatch);
  if ("IntersectionObserver" in window) {
    var sentinel = document.getElementById("resultsSentinel");
    new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting && !resultsSec.classList.contains("hidden")) addResultBatch();
      });
    }, { rootMargin: "800px" }).observe(sentinel);
  }

  /* ---------- Subcategorias ---------- */
  function renderSubchips(catId, activeSub) {
    var subsPresent = [];
    (catById(catId).subs || []).forEach(function (s) {
      if (PUBLISHED.some(function (p) { return p.cat === catId && p.sub === s; })) subsPresent.push(s);
    });
    if (subsPresent.length < 2) { subchipsEl.classList.add("hidden"); subchipsEl.innerHTML = ""; return; }
    subchipsEl.innerHTML = ['<button type="button" data-sub=""' + (!activeSub ? ' class="active"' : "") + '>Todas</button>']
      .concat(subsPresent.map(function (s) {
        return '<button type="button" data-sub="' + esc(s) + '"' + (s === activeSub ? ' class="active"' : "") + '>' + s + '</button>';
      })).join("");
    subchipsEl.classList.remove("hidden");
  }
  subchipsEl.addEventListener("click", function (e) {
    if (e.target.tagName !== "BUTTON") return;
    var catId = subchipsEl.getAttribute("data-cat");
    openCategory(catId, e.target.getAttribute("data-sub") || null, true);
  });

  /* ---------- Navegação: categoria, produto, busca ---------- */
  function filterProducts(catId, sub) {
    return PUBLISHED.filter(function (p) {
      return p.cat === catId && (!sub || p.sub === sub);
    });
  }
  function openCategory(catId, sub, keepScroll) {
    var c = catById(catId);
    if (!c) return;
    setActiveChip(chipIndexForCat(catId));
    document.getElementById("search").value = "";
    subchipsEl.setAttribute("data-cat", catId);
    renderSubchips(catId, sub);
    showResults(sub ? c.name + " · " + sub : c.name, filterProducts(catId, sub));
    if (keepScroll) window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function openProduct(num) {
    var p = byNum(num);
    chipsEl.querySelectorAll("button").forEach(function (b) { b.classList.remove("active"); });
    subchipsEl.classList.add("hidden");
    showResults("Produto nº " + num + " da loja", p ? [p] : []);
    if (p) {
      var card = resultsGrid.querySelector(".card");
      if (card) {
        card.id = "produto-" + num;
        setTimeout(function () { card.classList.add("flash"); }, 60);
        setTimeout(function () { card.classList.remove("flash"); }, 3000);
      }
      try { history.replaceState(null, "", "#produto-" + num); } catch (e) {}
    }
  }
  function searchProducts(q) {
    q = String(q || "").trim().toLowerCase();
    if (!q) return null;
    var numMatch = q.match(/^(?:n[º°o]?\.?\s*|#\s*)?(\d{1,3})$/);
    if (numMatch) {
      var found = byNum(parseInt(numMatch[1], 10));
      return { type: "num", num: parseInt(numMatch[1], 10), list: found ? [found] : [] };
    }
    var words = q.split(/\s+/);
    var hits = PUBLISHED.filter(function (p) {
      var hay = (p.name + " " + p.title + " " + p.brand + " " + catName(p) + " " + (p.sub || "") + " " + (p.tags || "") + " nº " + p.num).toLowerCase();
      return words.every(function (w) { return hay.indexOf(w) >= 0; });
    });
    return { type: "words", list: hits };
  }

  /* ---------- Chips ---------- */
  var chipsEl = document.getElementById("chips");
  var chipDefs = [{ label: "Todos", mode: "all" }, { label: "🔥 Em Alta", mode: "anchor", target: "em-alta" }, { label: "⭐ Favoritos", mode: "anchor", target: "favoritos" }]
    .concat(C.categories.map(function (c) { return { label: c.name, mode: "category", target: c.id }; }));
  chipsEl.innerHTML = chipDefs.map(function (d, i) {
    return '<button type="button" data-i="' + i + '"' + (i === 0 ? ' class="active"' : "") + ">" + d.label + "</button>";
  }).join("");
  function chipIndexForCat(catId) {
    return chipDefs.findIndex(function (d) { return d.mode === "category" && d.target === catId; });
  }
  function setActiveChip(i) {
    chipsEl.querySelectorAll("button").forEach(function (b, j) { b.classList.toggle("active", i === j); });
  }
  chipsEl.addEventListener("click", function (e) {
    if (e.target.tagName !== "BUTTON") return;
    var d = chipDefs[+e.target.getAttribute("data-i")];
    document.getElementById("search").value = "";
    if (d.mode === "all") { setActiveChip(0); showEditorial(); window.scrollTo({ top: 0, behavior: "smooth" }); }
    else if (d.mode === "anchor") { setActiveChip(+e.target.getAttribute("data-i")); showEditorial(); document.getElementById(d.target).scrollIntoView({ behavior: "smooth" }); }
    else openCategory(d.target, null);
  });
  tiles.addEventListener("click", function (e) {
    var b = e.target.closest("[data-room]");
    if (!b) return;
    openCategory(b.getAttribute("data-room"), null);
  });

  /* ---------- Busca ---------- */
  var searchInput = document.getElementById("search");
  searchInput.addEventListener("input", function () {
    var raw = searchInput.value;
    if (!raw.trim()) { setActiveChip(0); showEditorial(); return; }
    chipsEl.querySelectorAll("button").forEach(function (b) { b.classList.remove("active"); });
    var res = searchProducts(raw);
    if (res.type === "num") {
      subchipsEl.classList.add("hidden");
      showResults("Produto nº " + res.num + " da loja", res.list);
    } else {
      subchipsEl.classList.add("hidden");
      showResults('Resultados para "' + raw.trim() + '"', res.list);
    }
  });

  /* ---------- Deep link #produto-N ---------- */
  function applyHash() {
    var m = (location.hash || "").match(/^#produto-(\d{1,3})$/);
    if (m) openProduct(parseInt(m[1], 10));
  }
  window.addEventListener("hashchange", applyHash);
  applyHash();

  /* ---------- Zoom da foto (lightbox) ---------- */
  var lightbox = document.getElementById("lightbox");
  var lbImg = document.getElementById("lbImg");
  function openLightbox(img) {
    lbImg.src = img.currentSrc || img.src;
    lbImg.alt = img.alt || "";
    lightbox.classList.add("open");
    document.body.style.overflow = "hidden";
  }
  function closeLightbox() {
    lightbox.classList.remove("open");
    lbImg.src = "";
    document.body.style.overflow = "";
  }
  document.getElementById("lbClose").addEventListener("click", closeLightbox);
  lightbox.addEventListener("click", function (e) { if (e.target === lightbox) closeLightbox(); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeLightbox(); });
  document.addEventListener("click", function (e) {
    var wrap = e.target.closest(".card .imgwrap");
    if (!wrap) return;
    var img = wrap.querySelector("img");
    if (img && img.src) openLightbox(img);
  });

  /* API mínima pra testes automatizados */
  window.__store = { PUBLISHED: PUBLISHED, byNum: byNum, searchProducts: searchProducts, filterProducts: filterProducts };
})();
