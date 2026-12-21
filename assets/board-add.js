/* "Add to my board" links (README "Personal board"): every element with data-board-add="<tool>" gets a small link to
   /board?add=<tool>&…, for members only (MLMAccount: approved or admin); the board asks which board and adds the card
   with its own rules. The link goes at the end of the element, or of its child data-board-slot="<selector>", and is
   put back when the page draws that part again.
   The tool's settings are read when the link is pressed, from data-board-<key>="value" or
   data-board-<key>-from="<selector>[|attribute]" (the element's value, or that attribute; "url|<name>" reads the
   page address). Keys: asset, tf, market, panel. Inside a frame the link opens the board in the whole window. */
(function () {
  "use strict";
  var W = { en: "Add to my board", tr: "Panoma ekle" }, KEYS = ["asset", "tf", "market", "panel"];
  var CSS = ".bd-addlink{display:inline-flex;align-items:center;gap:4px;margin-left:8px;padding:3px 9px;border:1px solid var(--line);border-radius:999px;" +
    "color:var(--muted);font:600 11.5px Inter,system-ui,sans-serif;text-decoration:none;white-space:nowrap;vertical-align:middle;letter-spacing:0;text-transform:none}" +
    ".bd-addlink:hover{border-color:var(--accent);color:var(--accent)}.bd-addlink b{font-size:13px;line-height:1}";
  function text() { return W[document.documentElement.lang === "tr" ? "tr" : "en"]; }
  function read(host, k) {
    var v = host.getAttribute("data-board-" + k); if (v) return v;
    var from = host.getAttribute("data-board-" + k + "-from"); if (!from) return "";
    var p = from.split("|");
    if (p[0] === "url") return new URLSearchParams(location.search).get(p[1] || k) || "";
    var el = document.querySelector(p[0]); if (!el) return "";
    return (p[1] ? el.getAttribute(p[1]) : el.value) || "";
  }
  function href(host) {
    var q = new URLSearchParams(); q.set("add", host.getAttribute("data-board-add"));
    KEYS.forEach(function (k) { var v = read(host, k); if (v) q.set(k, v); });
    return "/board?" + q.toString();
  }
  function place(host) {
    var slot = host.getAttribute("data-board-slot"), into = slot ? host.querySelector(slot) : host;
    if (!into || into.querySelector(":scope > .bd-addlink")) return;
    var a = document.createElement("a");
    a.className = "bd-addlink"; a.href = "/board"; a.target = window.top !== window ? "_top" : "_self";
    a.innerHTML = "<b>+</b><span></span>"; a.lastChild.textContent = text(); a.title = text();
    a.addEventListener("click", function () { a.href = href(host); });
    a.addEventListener("mouseenter", function () { a.href = href(host); });
    into.appendChild(a);
  }
  function watch(host) {
    place(host);
    new MutationObserver(function () { place(host); }).observe(host, { childList: true, subtree: true });
  }
  function start() {
    var hosts = document.querySelectorAll("[data-board-add]"); if (!hosts.length || !window.MLMAccount) return;
    MLMAccount.ready.then(function (u) {
      if (!u || !(u.status === "approved" || u.isAdmin)) return;
      var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);
      hosts.forEach(watch);
      new MutationObserver(function () { document.querySelectorAll(".bd-addlink span").forEach(function (s) { s.textContent = text(); s.parentNode.title = text(); }); })
        .observe(document.documentElement, { attributes: true, attributeFilter: ["lang"] });
    });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start); else start();
})();
