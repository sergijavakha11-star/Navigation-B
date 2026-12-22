/* Investments navigation prototype v2 — B variant (left item always Home): screen stack + two tab bars.
   v2: the separated first action of the Investments tab bar shows where you came from
   (Home / My Space / Hub). Tapping it expands the main tab bar; with no tap for 6 s
   it folds back into that one action and the Investments tab bar returns. */
(function () {
  var phone = document.querySelector(".phone");
  var stack = ["dashboard"];           // history for Back
  var lastInvestTab = "inv-portfolio";
  var ORIGIN = { dashboard: "home", products: "my-space", hub: "hub", payments: "payments" };
  var ORIGIN_LABEL = { home: "მთავარი", "my-space": "ჩემი სივრცე", hub: "ჰაბი", payments: "გადახდები" };
  var leftFromOpenBar = false;   // set when a main tab is tapped in the open bar: the bar is already there, no morph
  var COLLAPSE_AFTER = 6000;
  // v2: Investments pages left via the open main bar, kept per main tab (dashboard / products / hub)
  var saved = {}, lastSaved = null;
  var expanded = false, collapsing = false, collapseTimer = null, investAnims = [];

  function $(id) { return document.getElementById(id); }
  function current() { return stack[stack.length - 1]; }

  // Safari keeps drawing the old selection (icon + pill are ::before/::after) after aria-current moves
  // while the bar is hidden or animating: give each main-bar item a fresh class so it is restyled.
  var repaintFlip = false;
  function repaintTabbar() {
    repaintFlip = !repaintFlip;
    document.querySelectorAll("#tabbar-global .bog-tabbar__item").forEach(function (a) {
      a.classList.toggle("is-repaint-a", repaintFlip);
      a.classList.toggle("is-repaint-b", !repaintFlip);
    });
  }

  function syncTabbars(screen) {
    var mode = screen.dataset.mode, tab = screen.dataset.tab, prevMode = phone.dataset.mode;
    var foldIn = prevMode === "global" && mode === "invest" && !expanded && !$("tabbar-global").hidden;
    var foldOut = prevMode === "invest" && mode === "global" && !expanded && !leftFromOpenBar && !$("tabbar-invest").hidden;
    leftFromOpenBar = false;
    endFoldIn();
    // a page pushed from a main tab (e.g. the Investments page) keeps that tab selected
    if (mode === "global" && !ORIGIN[screen.id] && $(stack[0])) tab = $(stack[0]).dataset.tab;
    phone.dataset.mode = mode;
    if (expanded && mode !== "invest") resetExpanded();
    $("tabbar-global").hidden = mode !== "global" && !expanded;
    $("tabbar-invest").hidden = mode !== "invest";
    document.querySelectorAll(".bog-tabbar__item").forEach(function (a) {
      if (a.dataset.page === tab) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    repaintTabbar();
    if (mode === "invest") {
      lastInvestTab = screen.id;
      // B variant (A/B test): the separated first item is always Home, wherever Investments was opened from
      var origin = "home", ib = $("tabbar-invest");
      ib.dataset.origin = origin;
      if (expanded) markOrigin();
      if (foldIn) startFoldIn();
    }
    if (foldOut) startFoldOut();
  }

  /* ---- v2: entering / leaving Investments as one morph: the main pill narrows from the left onto the
     Investments pill (its icons cross-fade into the Investments tabs) while the separated circle grows
     out on the left. Leaving plays it backwards. Nothing blinks out: the Investments bar sits under the
     main bar the whole time and the main bar dissolves onto it. ---- */
  var foldAnims = [];
  var MORPH = "cubic-bezier(.32, .72, 0, 1)";
  function morph(out) {
    var gb = $("tabbar-global"), ib = $("tabbar-invest"), bar = gb.querySelector(".bog-tabbar__bar");
    var home = ib.querySelector(".invest-tabbar__home"), tabs = ib.querySelector(".invest-tabbar__tabs");
    gb.classList.add("is-instant", "is-expanded"); ib.classList.add("is-instant");
    gb.hidden = false; ib.hidden = false;
    if (!out) markOrigin();   // leaving: syncTabbars has already selected the tab you land on
    var c = clips(), D = 520, items = [].slice.call(gb.querySelectorAll(".bog-tabbar__item"));
    function a(el, k, o) { var x = el.animate(out ? k.slice().reverse() : k, Object.assign({ easing: MORPH, fill: "both" }, o)); foldAnims.push(x); return x; }
    var main = a(gb, [{ clipPath: c.open }, { clipPath: c.tabs }], { duration: D });
    a(bar, [{ opacity: 1 }, { opacity: 1, offset: .35 }, { opacity: 0 }], { duration: D, easing: "linear" });
    items.forEach(function (it, i) {
      // icons drift right with the narrowing pill and fade, the left ones first
      a(it, [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateX(" + (26 - i * 4) + "px) scale(.9)" }],
        { duration: D * .55, delay: out ? 0 : i * 18 });
    });
    a(tabs, [{ opacity: 0 }, { opacity: 0, offset: .3 }, { opacity: 1 }], { duration: D, easing: "linear" });
    a(home, [{ opacity: 0, transform: "translateX(24px) scale(.6)" }, { opacity: 1, transform: "none" }], { duration: D * .8, delay: out ? 0 : D * .2 });
    main.onfinish = function () {
      if (foldAnims.indexOf(main) < 0) return;
      var list = foldAnims; foldAnims = [];
      if (out) ib.hidden = true; else gb.hidden = true;
      list.forEach(function (x) { x.cancel(); });
      gb.classList.remove("is-expanded");
      requestAnimationFrame(function () { gb.classList.remove("is-instant"); ib.classList.remove("is-instant"); });
    };
  }
  function startFoldIn() { morph(false); }
  function startFoldOut() { morph(true); }
  function endFoldIn() {
    if (!foldAnims.length) return;
    var list = foldAnims; foldAnims = [];
    list.forEach(function (a) { a.cancel(); });
    if (phone.dataset.mode !== "invest") $("tabbar-invest").hidden = true;
    $("tabbar-global").classList.remove("is-instant", "is-expanded");
    $("tabbar-invest").classList.remove("is-instant");
  }

  // B: tab order, so switching tabs slides the way the tab bar reads (left → right)
  var TAB_ORDER = { global: ["home", "my-space", "payments", "offers", "hub"], invest: ["inv-portfolio", "inv-discover", "inv-trade"] };
  var SCREEN_ANIM = ["is-push-in", "is-push-under", "is-pop-out", "is-pop-under", "is-fade-in",
              "is-tab-in-r", "is-tab-in-l", "is-tab-out-l", "is-tab-out-r"];
  function tabIndex(el) {
    var mode = el.dataset.mode, list = TAB_ORDER[mode];
    if (!list) return null;
    // a page pushed under a main tab (the Investments page) counts as that tab
    var tab = mode === "global" && !ORIGIN[el.id] && $(stack[0]) ? $(stack[0]).dataset.tab : el.dataset.tab;
    var i = list.indexOf(tab);
    return i < 0 ? null : mode + i;
  }
  function tabDir(from, to) {
    var a = tabIndex(from), b = tabIndex(to);
    if (a === null || b === null || a[0] !== b[0] || a === b) return 0;
    return +b.slice(-1) > +a.slice(-1) ? 1 : -1;
  }

  function show(id, how, dir, keepScroll) {
    var from = $(current()), to = $(id);
    if (!to || from === to) return;
    to.hidden = false;
    // clear what earlier transitions left behind: a stale class (e.g. is-fade-in) would override the next slide
    to.classList.remove.apply(to.classList, SCREEN_ANIM);
    from.classList.remove.apply(from.classList, SCREEN_ANIM);
    if (how === "tab") {
      dir = dir || tabDir(from, to);
      if (dir) how = "slide";
    }
    if (how === "slide") {
      // switching tabs: both screens slide together, the new one from the side of the tab you tapped
      to.classList.add(dir > 0 ? "is-tab-in-r" : "is-tab-in-l");
      from.classList.add(dir > 0 ? "is-tab-out-l" : "is-tab-out-r");
      setTimeout(function () { to.classList.remove("is-tab-in-r", "is-tab-in-l"); from.classList.remove("is-tab-out-l", "is-tab-out-r"); from.hidden = true; }, 400);
    } else if (how === "push") {
      // native push: the current screen drifts left and dims under the incoming one
      to.classList.add("is-push-in");
      from.classList.add("is-push-under");
      setTimeout(function () { to.classList.remove("is-push-in"); from.classList.remove("is-push-under"); from.hidden = true; }, 400);
    } else if (how === "pop") {
      // native pop: the screen underneath slides in from the left as the top one leaves
      from.style.zIndex = 2;
      from.classList.add("is-pop-out");
      to.classList.add("is-pop-under");
      setTimeout(function () { from.classList.remove("is-pop-out"); from.style.zIndex = ""; from.hidden = true; to.classList.remove("is-pop-under"); }, 400);
    } else {
      to.classList.add("is-fade-in");
      setTimeout(function () { to.classList.remove("is-fade-in"); }, 200);
      from.hidden = true;
    }
    var body = to.querySelector(".screen__body");
    if (body && how !== "pop" && !keepScroll) body.scrollTop = 0;
    syncTabbars(to);
  }

  /* ---- v2: expand / collapse the main tab bar ---- */
  function markOrigin() {
    var origin = $("tabbar-invest").dataset.origin;
    $("tabbar-global").querySelectorAll(".bog-tabbar__item").forEach(function (a) {
      if (a.dataset.page === origin) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
    repaintTabbar();
  }
  // clip-path of the main bar: the separated circle (folded) or the whole pill (open)
  function clips() {
    var gb = $("tabbar-global"), g = gb.getBoundingClientRect(), k = g.width / gb.offsetWidth || 1;
    function inset(r) {
      return "inset(" + [(r.top - g.top) / k - 4, (g.right - r.right) / k - 4, (g.bottom - r.bottom) / k - 4, (r.left - g.left) / k - 4]
        .map(function (v) { return Math.round(v) + "px"; }).join(" ") + " round 29px)";
    }
    return { folded: inset($("tabbar-invest").querySelector(".invest-tabbar__home").getBoundingClientRect()),
             open: inset(gb.querySelector(".bog-tabbar__bar").getBoundingClientRect()),
             tabs: inset($("tabbar-invest").querySelector(".invest-tabbar__tabs").getBoundingClientRect()) };
  }
  var EASE = "cubic-bezier(.2, 0, 0, 1)";
  function restartTimer() { clearTimeout(collapseTimer); collapseTimer = setTimeout(collapse, COLLAPSE_AFTER); }
  // Animation style: "clip" (default) = circle-to-pill reveal; "?anim=scale" in the URL = scale down + fade in (tried, not chosen)
  var ANIM = /[?&]anim=scale\b/.test(location.search) ? "scale" : "clip";
  var SCALE_IN = [{ opacity: 0, transform: "scale(1.08)" }, { opacity: 1, transform: "none" }];
  var SCALE_OUT = [{ opacity: 1, transform: "none" }, { opacity: 0, transform: "scale(.96)" }];
  function expand() {
    if (expanded) return;
    expanded = true; collapsing = false;
    var gb = $("tabbar-global"), ib = $("tabbar-invest");
    gb.classList.add("is-instant", "is-expanded");
    gb.hidden = false;
    markOrigin();
    if (ANIM === "scale") {
      investAnims.forEach(function (a) { a.cancel(); });
      investAnims = [ib.animate(SCALE_OUT, { duration: 180, easing: EASE, fill: "forwards" })];
      gb.querySelector(".bog-tabbar__bar").animate(SCALE_IN, { duration: 320, delay: 60, easing: EASE, fill: "backwards" });
      restartTimer();
      return;
    }
    var c = clips();
    gb.animate([{ clipPath: c.folded }, { clipPath: c.open }], { duration: 460, easing: EASE });
    gb.querySelectorAll(".bog-tabbar__item").forEach(function (a, i) {
      a.animate([{ opacity: 0, transform: "translateX(-14px) scale(.86)" }, { opacity: 1, transform: "none" }],
        { duration: 320, delay: 90 + i * 45, easing: EASE, fill: "backwards" });
    });
    investAnims.forEach(function (a) { a.cancel(); });
    investAnims = [
      ib.querySelector(".invest-tabbar__tabs").animate([{ opacity: 1, transform: "none" }, { opacity: 0, transform: "translateX(28px) scale(.94)" }],
        { duration: 240, easing: EASE, fill: "forwards" }),
      ib.querySelector(".invest-tabbar__home").animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, delay: 120, fill: "forwards" })
    ];
    restartTimer();
  }
  function collapse() {
    if (!expanded || collapsing) return;
    collapsing = true; clearTimeout(collapseTimer);
    var gb = $("tabbar-global"), ib = $("tabbar-invest");
    if (ANIM === "scale") {
      gb.querySelector(".bog-tabbar__bar").animate(SCALE_OUT, { duration: 180, easing: EASE, fill: "forwards" }).onfinish = function () {
        if (!collapsing) return;
        resetExpanded();
        syncTabbars($(current()));
        ib.animate(SCALE_IN, { duration: 320, easing: EASE });
      };
      return;
    }
    var c = clips();
    var items = gb.querySelectorAll(".bog-tabbar__item");
    items.forEach(function (a) { a.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: "forwards" }); });
    ib.querySelector(".invest-tabbar__home").animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, delay: 220, fill: "both" });
    gb.animate([{ clipPath: c.open }, { clipPath: c.folded }], { duration: 380, easing: EASE, fill: "forwards" }).onfinish = function () {
      if (!collapsing) return;           // a tap navigated away meanwhile
      resetExpanded();
      syncTabbars($(current()));
      ib.querySelector(".invest-tabbar__tabs").animate([{ opacity: 0, transform: "translateX(-18px) scale(.94)" }, { opacity: 1, transform: "none" }],
        { duration: 320, easing: EASE });
    };
  }
  function resetExpanded() {
    expanded = false; collapsing = false; clearTimeout(collapseTimer);
    var gb = $("tabbar-global");
    gb.getAnimations({ subtree: true }).forEach(function (a) { a.cancel(); });
    gb.querySelectorAll(".bog-tabbar__item").forEach(function (a) { a.getAnimations().forEach(function (x) { x.cancel(); }); });
    investAnims.forEach(function (a) { a.cancel(); }); investAnims = [];
    $("tabbar-invest").querySelectorAll(".invest-tabbar__home").forEach(function (h) { h.getAnimations().forEach(function (x) { x.cancel(); }); });
    gb.classList.remove("is-expanded");
    requestAnimationFrame(function () { gb.classList.remove("is-instant"); });
  }

  /* ---- v2: Payments → mock transfer to the investment account → back to Investments ---- */
  var payAmount = $("pay-amount");
  function money(v) { return v.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  function amountValue() { return parseFloat((payAmount.value || "").replace(/,/g, ".").replace(/[^0-9.]/g, "")) || 0; }
  payAmount.addEventListener("input", function () { $("pay-send").disabled = amountValue() <= 0; });
  function paySend() {
    $("pay-done-amount").textContent = money(amountValue());
    push("pay-done");
    if (window.BOG && BOG.resultIn) BOG.resultIn($("pay-done").querySelector(".bog-result-page"));
    payAmount.value = ""; $("pay-send").disabled = true;
  }
  function returnToInvest() {
    var amount = $("pay-done-amount").textContent, s = lastSaved && saved[lastSaved];
    if (s) { delete saved[lastSaved]; lastSaved = null; }
    else s = ["dashboard", "investment", "inv-portfolio"];   // opened Payments without visiting Investments first
    show(s[s.length - 1], "tab"); stack = s; syncTabbars($(current()));
    if (window.BOG && BOG.toast) BOG.toast({ status: "success", title: amount + " $ ჩაირიცხა საინვესტიციო ანგარიშზე" });
  }

  function push(id) { delete saved[stack[0]]; show(id, "push"); stack.push(id); }
  function back() {
    if (stack.length < 2) return;
    var id = stack[stack.length - 2];
    // Invest tabs share one stack level: Back from any of them returns to the Investments page
    show(id, "pop"); stack.pop();
  }
  function switchTab(id) {
    // Same level, instant swap. A page pushed inside Investments (e.g. Portfolios from Operations)
    // is dropped, so Back from any tab still returns to the Investments page.
    var fromId = current();
    while (stack.length > 1 && $(stack[stack.length - 2]).dataset.mode === "invest") stack.pop();
    stack[stack.length - 1] = fromId;
    show(id, "tab"); stack[stack.length - 1] = id;
  }
  // B: a tab remembers the inner page you left it on. Home itself always opens at its root.
  function rememberTab() {
    if (stack.length > 1 && stack[0] !== "dashboard") { saved[stack[0]] = stack.slice(); lastSaved = stack[0]; }
  }
  function restoreTab(root) {
    var s = saved[root], order = TAB_ORDER.global;
    delete saved[root];
    var dir = order.indexOf(ORIGIN[root]) > order.indexOf(ORIGIN[stack[0]]) ? 1 : -1;
    show(s[s.length - 1], "slide", dir, true); stack = s; syncTabbars($(current()));
  }
  function goHome() {
    rememberTab();
    // B: Home sits left of the Investments tabs, so it slides in from the left
    show("dashboard", "slide", -1); stack = ["dashboard"];
  }

  document.addEventListener("click", function (e) {
    // a tap anywhere outside the open main bar folds it back
    if (expanded && !collapsing && !e.target.closest("#tabbar-global")) collapse();
    var t = e.target.closest("[data-go],[data-back],[data-nav],[data-tab-go],[data-home],[data-toast],[data-expand],[data-return-invest],[data-pay-close],#pay-send");
    if (!t || t.disabled) return;
    e.preventDefault();
    if (t.hasAttribute("data-return-invest")) return returnToInvest();
    if (t.hasAttribute("data-pay-close")) { show("payments", "tab"); stack = ["payments"]; return; }
    if (t.id === "pay-send") return paySend();
    if (t.hasAttribute("data-expand")) return expanded ? collapse() : expand();
    if (t.hasAttribute("data-home")) return goHome();
    if (t.hasAttribute("data-back")) return back();
    if (t.dataset.go) return push(t.dataset.go);
    if (t.dataset.nav) {
      var target = $(t.dataset.nav);
      // Global tabs reset the stack to that tab
      if (target.dataset.mode === "global") {
        var root = t.dataset.nav;
        if (expanded) { resetExpanded(); leftFromOpenBar = true; }
        if (stack[0] !== root) {
          rememberTab();
          if (saved[root]) return restoreTab(root);
        }
        show(root, "tab"); stack = [root];
        return;
      }
      return switchTab(t.dataset.nav);
    }
    if (t.dataset.tabGo) return switchTab(t.dataset.tabGo);
    if (t.hasAttribute("data-toast") && window.BOG && BOG.toast) {
      BOG.toast({ status: "info", title: "ეს ნაბიჯი პროტოტიპში არ შედის" });
      if (expanded && t.closest("#tabbar-global")) restartTimer();
      setTimeout(function () { syncTabbars($(current())); }, 0);
    }
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && e.target.matches('[role="button"][data-go],[role="button"][data-toast]')) e.target.click();
  });

  // ?auto=off shows the Operations screen with no auto-tasks yet (Figma 02b)
  if (/[?&]auto=off\b/.test(location.search)) document.querySelectorAll("[data-auto]").forEach(function (el) { el.hidden = el.dataset.auto === "on"; });

  syncTabbars($("dashboard"));
})();
