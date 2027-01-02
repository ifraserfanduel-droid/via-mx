import type { PreferredAi } from "@via-mx/shared/domain/types";

/** Name typed into the provider's "add connector" form. */
export const CONNECTOR_NAME = "Via-MX";

/** Page where each provider lists connectors. */
export const SETUP_URL: Record<PreferredAi, string> = {
  claude: "https://claude.ai/settings/connectors",
  chatgpt: "https://chatgpt.com/plugins",
  grok: "https://grok.com/connectors",
  gemini: "https://gemini.google.com/app",
};

/** Only the provider's own chat site may receive prompt text. */
const CHAT_HOSTS: Record<PreferredAi, readonly string[]> = {
  claude: ["claude.ai"],
  chatgpt: ["chatgpt.com"],
  grok: ["grok.com"],
  gemini: ["gemini.google.com"],
};

/** Separate sign-in sites where the log-in highlight may show. */
const LOGIN_HOSTS: Record<PreferredAi, readonly string[]> = {
  claude: [],
  chatgpt: ["auth.openai.com"],
  grok: ["accounts.x.ai"],
  gemini: ["accounts.google.com"],
};

function guideHosts(provider: PreferredAi, mcpUrl: string): string[] {
  return [...CHAT_HOSTS[provider], ...LOGIN_HOSTS[provider], new URL(mcpUrl).hostname];
}

function isSecureHost(pageUrl: string, hosts: readonly string[]): boolean {
  try {
    const { protocol, hostname } = new URL(pageUrl);
    return protocol === "https:" && hosts.includes(hostname.replace(/^www\./, ""));
  } catch {
    return false;
  }
}

export function canFillPage(provider: PreferredAi, pageUrl: string): boolean {
  return isSecureHost(pageUrl, CHAT_HOSTS[provider]);
}

export function canGuidePage(provider: PreferredAi, pageUrl: string, mcpUrl: string): boolean {
  return isSecureHost(pageUrl, guideHosts(provider, mcpUrl));
}

/** Where the user is in connecting Via-MX, as seen from the provider's page. */
export type SetupStep = "blocked" | "login" | "email" | "go" | "add" | "form" | "check" | "finish";

export type PageMessage =
  | { type: "viamx-fill"; id: string; ok: boolean }
  | { type: "viamx-step"; step: SetupStep };

const SETUP_STEPS: readonly SetupStep[] = ["blocked", "login", "email", "go", "add", "form", "check", "finish"];

/** Pages can post anything, so accept only the two shapes we send. */
export function parsePageMessage(raw: string): PageMessage | null {
  try {
    const data = JSON.parse(raw) as Record<string, unknown> | null;
    if (!data || typeof data !== "object") return null;
    if (data.type === "viamx-fill" && typeof data.id === "string" && typeof data.ok === "boolean") {
      return { type: "viamx-fill", id: data.id, ok: data.ok };
    }
    if (data.type === "viamx-step" && SETUP_STEPS.includes(data.step as SetupStep)) {
      return { type: "viamx-step", step: data.step as SetupStep };
    }
  } catch {
    return null;
  }
  return null;
}

export type LaunchRoute = "fill-open-thread" | "reload-thread" | "new-chat";

/** Where a search should go. A saved thread is always reused, even from the provider's home page. */
export function launchRoute(input: { onThread: boolean; hasThread: boolean }): LaunchRoute {
  if (input.onThread) return "fill-open-thread";
  return input.hasThread ? "reload-thread" : "new-chat";
}

/**
 * Runs inside provider pages. Fills text and draws a highlight. Once the user starts the setup it
 * also taps menus that lead to the custom connector form. It never sends a message, ticks a box,
 * submits the form or approves access: those stay with the user. DOM is built without innerHTML because Gemini enforces Trusted Types.
 */
const INSTALL_SCRIPT = `
(function () {
  if (window.__viamx) return;
  var LOGIN = /^(log ?in|sign ?in|continue with email|continue)$/i;
  var LOGGED_OUT = /^(log ?in|sign ?in|continue with email)$/i;
  var CLICKABLE = 'button,a,[role="button"],[role="menuitem"],[role="option"],[role="tab"]';
  var PINK = "#E54877";

  function post(message) {
    if (window.ReactNativeWebView) window.ReactNativeWebView.postMessage(JSON.stringify(message));
  }
  // Checked again in the page because the user can navigate between our check and this script running.
  function allowed(hosts) { return hosts.indexOf(location.hostname.replace(/^www\\./, "")) !== -1; }
  function compact(value) { return (value || "").replace(/\\s+/g, " ").trim(); }
  function visible(el) {
    var r = el.getBoundingClientRect();
    if (r.width < 8 || r.height < 8) return false;
    var s = getComputedStyle(el);
    return s.visibility !== "hidden" && s.display !== "none" && s.opacity !== "0";
  }
  function all(selector, scope) {
    return Array.prototype.slice.call((scope || document).querySelectorAll(selector)).filter(visible);
  }
  function label(el) { return compact(el.innerText) || compact(el.getAttribute("aria-label")); }
  function clickable(pattern, scope) {
    return all(CLICKABLE, scope).filter(function (el) {
      return pattern.test(label(el)) || pattern.test(compact(el.getAttribute("aria-label")));
    })[0] || null;
  }
  function loggedOut() {
    if (/\\/(login|log-in|sign-in|signup|sign-up)(\\/|$)/i.test(location.pathname)) return true;
    if (/^(auth\\.openai\\.com|accounts\\.x\\.ai|accounts\\.google\\.com)$/i.test(location.hostname)) return true;
    return !!clickable(LOGGED_OUT);
  }

  function composer() {
    var fields = all('textarea,[contenteditable="true"]').filter(function (el) {
      return el.getBoundingClientRect().width > 120 && !el.closest('[role="dialog"],dialog');
    });
    fields.sort(function (a, b) { return b.getBoundingClientRect().bottom - a.getBoundingClientRect().bottom; });
    return fields[0] || null;
  }
  function read(el) { return compact(el.tagName === "TEXTAREA" ? el.value : el.innerText); }
  function setValue(el, text) {
    var proto = el.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto, "value").set.call(el, text);
    el.dispatchEvent(new Event("input", { bubbles: true }));
    el.dispatchEvent(new Event("change", { bubbles: true }));
  }
  function write(el, text) {
    if (el.tagName === "TEXTAREA") { setValue(el, text); return; }
    el.focus();
    var range = document.createRange();
    range.selectNodeContents(el);
    var selection = getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    document.execCommand("insertText", false, text);
  }

  var currentFill = null;
  function fill(job) {
    if (currentFill === job.id || !allowed(job.hosts)) return;
    currentFill = job.id;
    var deadline = Date.now() + job.timeout;
    var readySince = 0;
    var writes = 0;
    var wanted = compact(job.text).slice(0, 40);
    function done(ok) { post({ type: "viamx-fill", id: job.id, ok: ok }); }
    (function attempt() {
      if (currentFill !== job.id) return;
      var el = loggedOut() ? null : composer();
      if (el) {
        if (read(el).indexOf(wanted) !== -1) { el.blur(); done(true); return; }
        if (!readySince) readySince = Date.now();
        // Give the page time to hydrate and restore its own draft before touching the box.
        if (Date.now() - readySince > 1200) {
          if (job.onlyIfEmpty && read(el)) { done(true); return; }
          if (writes >= 3) { done(false); return; }
          writes += 1;
          write(el, job.text);
        }
      } else {
        readySince = 0;
      }
      if (Date.now() > deadline) { currentFill = null; done(false); return; }
      setTimeout(attempt, 400);
    })();
  }

  var DISMISS = /^(close( dialog| modal)?|dismiss|not now|no,? thanks|maybe later|skip( for now)?|got it|(reject|decline)( all| optional| non-essential)?( cookies)?|x|\\u00D7|\\u2715)$/i;
  var DIALOGS = 'dialog[open],[role="dialog"],[role="alertdialog"],[aria-modal="true"]';
  var OURS = /connector|plugin|\\bmcp\\b|connected apps|via-?mx/i;
  /** The pop-up on top, if any. Later in the page means drawn later. */
  function topDialog() { return all(DIALOGS).pop() || null; }

  var root = null, ring = null, tip = null, tickMark = null, guide = null, lastStep = null, scrolledTo = null;
  function build() {
    root = document.createElement("div");
    root.setAttribute("data-viamx-guide", "");
    root.setAttribute("aria-hidden", "true");
    root.style.cssText = "position:fixed;inset:0;width:100vw;height:100vh;max-width:none;max-height:none;margin:0;padding:0;" +
      "border:0;background:transparent;overflow:visible;pointer-events:none;z-index:2147483647;display:none";
    ring = document.createElement("div");
    ring.style.cssText = "position:absolute;box-sizing:border-box;border:4px solid " + PINK +
      ";box-shadow:0 0 0 3px #fff,0 0 0 9999px rgba(0,0,0,.45)";
    tip = document.createElement("div");
    tip.style.cssText = "position:absolute;max-width:260px;padding:8px 10px;background:" + PINK +
      ";color:#fff;font:700 15px/1.3 monospace;border:2px solid #fff;box-shadow:3px 3px 0 #000;text-align:center";
    root.appendChild(ring);
    root.appendChild(tip);
    document.documentElement.appendChild(root);
    if (tip.animate && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
      tip.animate([{ transform: "translateY(0)" }, { transform: "translateY(6px)" }],
        { duration: 700, iterations: Infinity, direction: "alternate", easing: "steps(3)" });
    }
  }
  var stacked = null, raisedFor = null;
  /** Keeps the guide above pop-ups, including ones the browser draws over every z-index. */
  function raise(target) {
    var open = all(DIALOGS);
    var key = open.length ? open[open.length - 1] : document.body;
    var last = document.documentElement.lastElementChild === root;
    // A notice can be drawn over the page without being a dialog, so come forward for each new target too.
    if (stacked === key && raisedFor === target && last) return;
    stacked = key;
    raisedFor = target;
    document.documentElement.appendChild(root);
    if (!root.showPopover) return;
    root.setAttribute("popover", "manual");
    try { root.hidePopover(); } catch (e) {}
    try { root.showPopover(); } catch (e) {}
  }
  /** A tick on the label itself, so the link can be confirmed where the user is looking. */
  function addTick() {
    tickMark = document.createElement("div");
    tickMark.textContent = "\\u2713 Looks right";
    tickMark.style.cssText = "margin-top:8px;padding:10px 12px;background:#fff;color:#000;border:2px solid #000;pointer-events:auto";
    tip.appendChild(tickMark);
  }
  // Matched by position: a site's pop-up can block taps outside itself, or close when it sees one.
  function onTick(event) {
    if (!tickMark || !tickMark.isConnected || root.style.display === "none") return;
    var at = event.changedTouches ? event.changedTouches[0] : event;
    var r = tickMark.getBoundingClientRect();
    if (at.clientX < r.left || at.clientX > r.right || at.clientY < r.top || at.clientY > r.bottom) return;
    event.stopImmediatePropagation();
    if (event.type === "click") {
      event.preventDefault();
      confirmLink();
    }
  }
  ["pointerdown", "pointerup", "mousedown", "mouseup", "touchstart", "touchend", "click"].forEach(function (type) {
    addEventListener(type, onTick, { capture: true, passive: type.indexOf("touch") === 0 });
  });
  function confirmLink() {
    linkOk = true;
    lastStep = null;
    tick();
  }
  function point(el, text, confirmable) {
    if (!root) build();
    if (!el) { root.style.display = "none"; return; }
    var r = el.getBoundingClientRect();
    // Room above the target keeps the label off the button that usually sits below it.
    if (scrolledTo !== el && (r.top < 110 || r.bottom > innerHeight)) {
      scrolledTo = el;
      el.scrollIntoView({ block: "center" });
      r = el.getBoundingClientRect();
    }
    root.style.display = "block";
    raise(el);
    ring.style.left = Math.max(2, r.left - 6) + "px";
    ring.style.top = r.top - 6 + "px";
    ring.style.width = Math.min(innerWidth - 4, r.width + 12) + "px";
    ring.style.height = r.height + 12 + "px";
    var below = r.top < 80;
    tip.textContent = below ? "\\u25B2 " + text : text + " \\u25BC";
    if (confirmable) addTick();
    var width = tip.offsetWidth;
    tip.style.left = Math.min(Math.max(8, r.left + r.width / 2 - width / 2), innerWidth - width - 8) + "px";
    var top = below ? r.bottom + 18 : r.top - tip.offsetHeight - 24;
    tip.style.top = Math.min(Math.max(8, top), innerHeight - tip.offsetHeight - 8) + "px";
  }

  function describe(input) {
    var text = [input.placeholder, input.name, input.id, input.getAttribute("aria-label")].join(" ");
    if (input.labels) for (var i = 0; i < input.labels.length; i++) text += " " + input.labels[i].innerText;
    return text;
  }
  function onSetupPage() {
    return /connectors|plugins/i.test(location.pathname + location.hash);
  }
  var ADD = {
    claude: [/^add (a )?custom connector$/i, /^custom$/i, /^add( connector)?$/i],
    chatgpt: [/^add custom mcp server$/i, /custom mcp/i, /^(add|create)( plugin)?$/i],
    grok: [/^add (a )?custom connector$/i, /^custom( connector)?$/i, /^\\+? ?(new|add) connector$/i],
    gemini: []
  };
  // Only labels that open a menu or name a custom connector. A plain "Add" could install something else.
  var SAFE_TAP = /custom (connector|mcp)/i;
  var SUBMIT = /^(add|connect|create|save|continue|next|submit|done)( as)?( an?)?( (custom )?(connector|server|plugin|app|mcp( server)?))?$/i;
  // Held here, not on the field: sites redraw the field, and the confirmation must survive that.
  var linkOk = false;
  // Offered once per page, so clearing it to type another address works.
  var emailOffered = false;
  var SENT = /check your (e-?mail|inbox)|(sent|emailed) (you )?(a |an )?([a-z-]+ )?(link|code)|(link|code) (was )?sent to|verification code|enter (the |your )?code|click the link/i;
  /** After the email address is sent, the next step is in the user's inbox, not on a log-in button. */
  function waitingForEmail() {
    if (!loggedOut() && !/login|magic|verify|auth/i.test(location.pathname)) return null;
    if (all('input[type="email"],input[name="email"],input[autocomplete="email"]').some(function (el) { return !el.value; })) return null;
    if (!SENT.test(document.body.innerText)) return null;
    var code = all('input:not([type=hidden]):not([type=email]):not([type=checkbox]):not([type=radio])').filter(function (el) {
      return el.autocomplete === "one-time-code" || /code|otp/i.test(describe(el));
    })[0];
    return { name: "email", el: code || clickable(/enter .*code/i), text: code ? "Type the code here" : "Tap to enter the code" };
  }
  var OTHER_WAY = /^(try another (way|method)|use another (way|method)|choose another (way|method)|other (ways|options)( to (sign|log) ?in)?|(use|continue with|sign in with|log in with) (your |a |an )?(password|email( code)?|one-time code)( instead)?|email (me )?(a )?code)$/i;
  /** Screens in the middle of signing in: a passkey dead end, a password, or a two-step code. */
  function signInScreen() {
    if (!loggedOut() && !/login|log-in|auth|mfa|verify|challenge|passkey/i.test(location.pathname)) return null;
    var emailEmpty = all('input[type="email"],input[name="email"],input[autocomplete="email"]').some(function (el) { return !el.value; });
    var other = !emailEmpty && /passkey|security key/i.test(document.body.innerText) && clickable(OTHER_WAY);
    if (other) return { name: "login", el: other, text: "Use another way" };
    var password = all('input[type="password"]').filter(function (el) { return !el.value; })[0];
    if (password) return { name: "login", el: password, text: "Type your password" };
    var code = all('input[autocomplete="one-time-code"]').filter(function (el) { return !el.value; })[0];
    if (code) return { name: "login", el: code, text: "Type the code here" };
    return null;
  }
  /** The next trust box to tick. Sites often hide the real box and draw their own, so point at its label. */
  function unticked(scope) {
    var boxes = Array.prototype.slice.call(scope.querySelectorAll('input[type="checkbox"],[role="checkbox"]'));
    for (var i = 0; i < boxes.length; i++) {
      var el = boxes[i];
      if (el.checked || el.getAttribute("aria-checked") === "true") continue;
      var shown = [el, el.labels && el.labels[0], el.closest("label"), el.parentElement].filter(function (node) {
        return node && visible(node);
      })[0];
      if (shown) return shown;
    }
    return null;
  }
  var ENABLE = /^(connect|reconnect|enable|turn on|activate|authorize|install|continue to via-?mx)( via-?mx)?$/i;
  /** The control that connects or switches on Via-MX in this area, if there is exactly one. */
  function enabler(scope) {
    var hits = all('button,a,[role="button"]', scope).filter(function (el) { return ENABLE.test(label(el)); });
    if (!hits.length) hits = all('[role="switch"][aria-checked="false"]', scope);
    return hits.length === 1 ? hits[0] : null;
  }
  /** Finds Via-MX once it has been added, then what to tap next. Never strays into another connector's row. */
  function added(dialog) {
    var listed = all("p,span,div,h1,h2,h3,h4,button,a", dialog).filter(function (el) {
      if ((root && root.contains(el)) || el.closest("nav,aside")) return false;
      var r = el.getBoundingClientRect();
      return r.right > 0 && r.left < innerWidth && /^via-?mx$/i.test(compact(el.innerText));
    }).pop();
    if (!listed) return null;
    var ownPage = /^H1$/.test(listed.tagName) || parseFloat(getComputedStyle(listed).fontSize) >= 20;
    var hit = null;
    var line = listed.getBoundingClientRect();
    for (var row = listed; row && !hit; row = row.parentElement) {
      if (!ownPage && row !== listed && row.getBoundingClientRect().height > 140) break;
      hit = enabler(row);
      if (!hit || ownPage) continue;
      // In a list, only a control on the same line belongs to Via-MX.
      var at = hit.getBoundingClientRect();
      var middle = (at.top + at.bottom) / 2;
      if (middle < line.top - 12 || middle > line.bottom + 12) { hit = null; break; }
    }
    if (hit) return { name: "finish", el: hit, text: hit.getAttribute("role") === "switch" ? "Turn this on" : "Tap " + label(hit) };
    return { name: "finish", el: ownPage ? null : listed, text: "Tap to open Via-MX" };
  }
  function step() {
    // Access is confirmed, so the only thing that can be left is a switch that is still off.
    if (guide.connected) {
      var last = onSetupPage() ? added(topDialog()) : null;
      var off = last && last.el && last.el.getAttribute("role") === "switch";
      return off ? last : { name: "finish", el: null, text: "" };
    }
    // The provider hands over to Via-MX's own sign-in page to finish connecting.
    if (location.hostname === new URL(guide.url).hostname) return { name: "finish", el: null, text: "" };
    var waiting = waitingForEmail();
    if (waiting) return waiting;
    var screen = signInScreen();
    if (screen) return screen;
    if (loggedOut()) {
      var email = all('input[type="email"],input[name="email"],input[name="username"],input[autocomplete="email"]')[0];
      if (guide.active && guide.email && email && !email.value && !emailOffered) { emailOffered = true; setValue(email, guide.email); }
      var offered = !!email && !!guide.email && email.value === guide.email;
      return { name: "login", el: email || clickable(LOGIN), text: offered ? "Check your email, then continue" : email ? "Log in with your email" : "Log in here" };
    }
    if (!onSetupPage()) return { name: "go", el: null, text: "" };
    var dialog = topDialog();
    var inputs = all("input:not([type=checkbox]):not([type=radio]):not([type=search]),textarea", dialog);
    var url = inputs.filter(function (el) { return el.type === "url" || /\\burl\\b/i.test(describe(el)) || /^https?:/i.test(el.placeholder); })[0];
    if (url) {
      // The whole pop-up before the form: the trust box and button often sit outside the form.
      var box = url.closest('[role="dialog"],dialog,[aria-modal="true"]') || url.closest("form") || document.documentElement;
      var name = inputs.filter(function (el) { return el !== url && box.contains(el) && /\\bname\\b|my-mcp/i.test(describe(el)); })[0];
      if (guide.active && !url.value && !url.__viamx) { url.__viamx = true; setValue(url, guide.url); }
      if (guide.active && name && !name.value && !name.__viamx) { name.__viamx = true; setValue(name, guide.name); }
      if (url.value.trim() !== guide.url) return { name: "form", el: url, text: "Paste the Via-MX link here" };
      if (!linkOk) return { name: "check", el: url, text: "Check the link" };
      // Some forms put the trust box and button just outside the <form> element.
      if (box.tagName === "FORM" && !box.querySelector('input[type="checkbox"],[role="checkbox"]')) box = document.documentElement;
      var consent = unticked(box);
      if (consent) return { name: "form", el: consent, text: "Read this, then tick it" };
      var submit = all("button", box).filter(function (el) { return SUBMIT.test(label(el)); })[0] ||
        all('button[type="submit"],input[type="submit"]', box)[0];
      return { name: "form", el: submit || null, text: submit ? "Now tap " + (label(submit) || "this") : "" };
    }
    var found = added(dialog);
    if (found) return found;
    var targets = ADD[guide.provider];
    for (var t = 0; t < targets.length; t++) {
      var hit = clickable(targets[t], dialog);
      if (hit) return { name: "add", el: hit, text: "Tap here", tap: SAFE_TAP.test(label(hit)) };
    }
    var next = dialog ? all("button", dialog).filter(function (el) { return SUBMIT.test(label(el)); }) : [];
    if (next.length === 1 && OURS.test(dialog.innerText)) return { name: "form", el: next[0], text: "Now tap " + label(next[0]) };
    // A pop-up that has nothing to do with connectors is in the way: show how to close it.
    if (dialog && !OURS.test(dialog.innerText)) return blocked(dialog);
    return { name: "add", el: null, text: "" };
  }
  /** The way out of whatever is really on top of the target: a cookie notice can cover the log-in box itself. */
  function wayOut(target) {
    for (var node = onTopOf(target); node && node !== document.documentElement; node = node.parentElement) {
      var hit = all(CLICKABLE, node).filter(function (el) {
        var r = el.getBoundingClientRect();
        var shown = r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight;
        return shown && (DISMISS.test(label(el)) || DISMISS.test(compact(el.getAttribute("aria-label"))));
      })[0];
      if (hit) return hit;
    }
    return null;
  }
  /** Points at the way out of a pop-up. The user closes it: it may be asking for consent. */
  function blocked(scope, target) {
    var close = (target && wayOut(target)) || clickable(DISMISS, scope);
    return { name: "blocked", el: close, text: "Close this first" };
  }
  /** True when a pop-up such as a cookie notice sits on top of the target. */
  function onTopOf(el) {
    var r = el.getBoundingClientRect();
    return document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
  }
  function covered(el) {
    var top = onTopOf(el);
    return !!top && !(root && root.contains(top)) && !el.contains(top) && !top.contains(el) && !(el.labels && Array.prototype.some.call(el.labels, function (l) { return l.contains(top); }));
  }
  var taps = 0, ready = null, readyAt = 0;
  /** Presses a target once, after it has been highlighted for a moment so the user can follow. */
  function autoTap(el) {
    if (ready !== el) { ready = el; readyAt = Date.now(); return; }
    if (Date.now() - readyAt < 500) return;
    if (el.__viamxTapped || el.disabled || el.getAttribute("aria-disabled") === "true" || taps >= 8 || covered(el)) return;
    el.__viamxTapped = true;
    taps += 1;
    el.click();
  }
  function tick() {
    if (!guide || !allowed(guide.hosts)) return;
    var now = step();
    var signingIn = now.name === "login" || now.name === "email";
    if (now.el && (guide.active || signingIn) && covered(now.el)) now = blocked(topDialog(), now.el);
    if (now.name !== lastStep) { lastStep = now.name; post({ type: "viamx-step", step: now.name }); }
    point(guide.active || signingIn || now.name === "blocked" ? now.el : null, now.text, now.name === "check");
    if (guide.active && now.tap && now.el) autoTap(now.el);
  }
  setInterval(tick, 500);
  var queued = false;
  function follow() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () { queued = false; tick(); });
  }
  addEventListener("scroll", follow, { capture: true, passive: true });
  addEventListener("resize", follow);

  window.__viamx = {
    fill: fill,
    confirm: confirmLink,
    guide: function (next) {
      guide = next;
      lastStep = null;
      if (!next || !next.active) { taps = 0; ready = null; linkOk = false; }
      if (!next && root) root.style.display = "none";
      tick();
    }
  };
})();
`;

function callAssistant(call: string): string {
  return `${INSTALL_SCRIPT}\nwindow.__viamx.${call};\ntrue;`;
}

/**
 * Passkeys only work in an app for sites that app owns, so an AI provider's passkey prompt dead-ends here.
 * Reporting them as unavailable makes the site offer a password or an emailed code instead.
 */
export const NO_PASSKEYS_SCRIPT = `
(function () {
  try { Object.defineProperty(window, "PublicKeyCredential", { value: undefined, configurable: true }); } catch (e) {}
  var store = navigator.credentials;
  if (!store) return;
  ["get", "create"].forEach(function (name) {
    var original = store[name] && store[name].bind(store);
    if (!original) return;
    store[name] = function (options) {
      if (options && options.publicKey) return Promise.reject(new DOMException("Passkeys are not available here", "NotAllowedError"));
      return original(options);
    };
  });
})();
true;
`;

/** Once the page has resized, centres the field being typed in unless it and the button below it already show. */
export const REVEAL_FIELD_SCRIPT = `
(function () {
  function reveal() {
    var el = document.activeElement;
    if (!el || !(/^(INPUT|TEXTAREA)$/.test(el.tagName) || el.isContentEditable)) return;
    var r = el.getBoundingClientRect();
    if (r.top < 56 || r.bottom > innerHeight - 72) el.scrollIntoView({ block: "center" });
  }
  [150, 450].forEach(function (wait) { setTimeout(reveal, wait); });
})();
true;
`;

export type FillJob = { id: string; text: string; onlyIfEmpty: boolean; timeout: number };

export function fillScript(provider: PreferredAi, job: FillJob): string {
  return callAssistant(`fill(${JSON.stringify({ ...job, hosts: CHAT_HOSTS[provider] })})`);
}

/** The user has checked the filled-in link, so point at what comes next. */
export function confirmScript(): string {
  return callAssistant("confirm()");
}

const APPLE_HIDDEN_EMAIL = /@privaterelay\.appleid\.com$/i;

/** The address to offer on an assistant's log-in page. Apple's hidden ones belong to Via-MX alone. */
export function loginEmail(email: string | null | undefined): string | null {
  return email && !APPLE_HIDDEN_EMAIL.test(email) ? email : null;
}

/**
 * `active` draws the full walkthrough; otherwise only the log-in highlight shows.
 * The email is handed over only during that walkthrough, and only once the page itself confirms it is an expected site.
 */
export function guideScript(guide: { provider: PreferredAi; url: string; active: boolean; connected?: boolean; email?: string | null } | null): string {
  if (!guide) return callAssistant("guide(null)");
  const { email, ...rest } = guide;
  const hosts = guideHosts(guide.provider, guide.url);
  const offered = guide.active && !guide.connected ? (email ?? null) : null;
  const call = callAssistant(`guide(${JSON.stringify({ ...rest, email: offered, name: CONNECTOR_NAME, hosts })})`);
  return `if (${JSON.stringify(hosts)}.indexOf(location.hostname.replace(/^www\\./, "")) !== -1) {\n${call}\n}\ntrue;`;
}
