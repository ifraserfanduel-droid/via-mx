import {
  isPersistableConversationUrl,
  isPrefilledLaunchUrl,
  isProviderEntryUrl,
  providerFromUrl,
} from "@via-mx/shared/ai/conversation-url";

/** Hostnames where we hide broken embedded OAuth buttons (never accounts.google.com). */
const AI_PROVIDER_SIGN_IN_SUFFIXES = ["claude.ai", "chatgpt.com", "auth.openai.com", "grok.com", "accounts.x.ai"] as const;

export function isAiProviderSignInHost(hostname: string): boolean {
  const host = hostname.replace(/^www\./i, "").toLowerCase();
  return AI_PROVIDER_SIGN_IN_SUFFIXES.some((suffix) => host === suffix || host.endsWith(`.${suffix}`));
}

export function shouldHideEmbeddedOAuthButtons(pageUrl: string): boolean {
  try {
    const parsed = new URL(pageUrl);
    if (!isAiProviderSignInHost(parsed.hostname)) return false;
    if (isPersistableConversationUrl(pageUrl) || isPrefilledLaunchUrl(pageUrl)) return false;
    const provider = providerFromUrl(pageUrl);
    if (provider && isProviderEntryUrl(pageUrl, provider)) return true;
    const path = parsed.pathname.toLowerCase();
    if (/\/(?:login|log-in|sign-in|sign-up|signup|register|oauth|authorize)(?:\/|$)/i.test(path)) return true;
    return false;
  } catch {
    return false;
  }
}

/**
 * Injected into the in-app AI WebView on provider sign-in pages only.
 * Hides Google/Apple OAuth buttons (they fail in embedded WebViews); leaves email flows intact.
 */
export const HIDE_EMBEDDED_OAUTH_BUTTONS_SCRIPT = `
(function () {
  var ALLOWED_SUFFIXES = ${JSON.stringify(AI_PROVIDER_SIGN_IN_SUFFIXES)};
  var host = (location.hostname || "").replace(/^www\\./i, "").toLowerCase();
  var allowed = ALLOWED_SUFFIXES.some(function (suffix) {
    return host === suffix || host.endsWith("." + suffix);
  });
  if (!allowed) return true;

  var OAUTH_LABEL = /(?:continue|sign in|sign up|log in)\\s+with\\s+(?:google|apple)\\b/i;
  var OAUTH_HINT = /\\b(?:google|apple)\\b|oauth|sso|social/i;
  var PROTECTED_LABEL = /\\b(?:email|e-mail|verification|verify|code|password|magic link|phone)\\b/i;
  var MAX_WRAPPER_LIFT = 10;

  function compactText(value) {
    return (value || "").replace(/\\s+/g, " ").trim();
  }

  function isHiddenFlag(el) {
    return (
      el.getAttribute("data-viamx-oauth-hidden") ||
      el.getAttribute("data-viamx-oauth-wrapper-hidden") ||
      el.getAttribute("data-viamx-oauth-skeleton-hidden")
    );
  }

  function isControl(el) {
    if (!el || el.nodeType !== 1) return false;
    var tag = el.tagName;
    if (tag === "BUTTON" || tag === "A") return true;
    var role = el.getAttribute("role");
    return role === "button" || role === "link";
  }

  function oauthHints(el) {
    return compactText(
      [
        el.getAttribute("aria-label"),
        el.getAttribute("title"),
        el.getAttribute("data-provider"),
        el.getAttribute("data-testid"),
        el.getAttribute("id"),
        el.getAttribute("name"),
        typeof el.className === "string" ? el.className : "",
      ]
        .filter(Boolean)
        .join(" "),
    );
  }

  function controlLabel(el) {
    var parts = [
      el.innerText,
      el.textContent,
      el.getAttribute("aria-label"),
      el.getAttribute("title"),
    ];
    return compactText(parts.filter(Boolean).join(" "));
  }

  function shouldHideOAuth(el) {
    if (!el || el.nodeType !== 1 || isHiddenFlag(el)) return false;
    var tag = el.tagName;
    var role = el.getAttribute("role");
    var isBtnLike = tag === "BUTTON" || tag === "A" || role === "button" || role === "link";
    if (!isBtnLike) return false;
    var label = controlLabel(el);
    if (label && PROTECTED_LABEL.test(label)) return false;
    if (label && OAUTH_LABEL.test(label)) return true;
    var hints = oauthHints(el);
    if (hints && PROTECTED_LABEL.test(hints)) return false;
    if (OAUTH_LABEL.test(hints)) return true;
    if (OAUTH_HINT.test(hints) && (!label || label.length < 4)) return true;
    return false;
  }

  function hide(el, flag) {
    try {
      el.style.setProperty("display", "none", "important");
      el.style.setProperty("visibility", "hidden", "important");
      el.style.setProperty("min-height", "0", "important");
      el.style.setProperty("height", "0", "important");
      el.style.setProperty("margin", "0", "important");
      el.style.setProperty("padding", "0", "important");
      el.style.setProperty("overflow", "hidden", "important");
      el.setAttribute(flag, "1");
      el.setAttribute("aria-hidden", "true");
    } catch (e) {}
  }

  function isVisibleElement(el) {
    if (!el || el.nodeType !== 1 || isHiddenFlag(el)) return false;
    try {
      var style = window.getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0") return false;
      var rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    } catch (e) {
      return false;
    }
  }

  function containsProtectedContent(el) {
    if (!el || !el.querySelector) return false;
    if (
      el.querySelector(
        'input[type="email"], input[type="password"], input[inputmode="numeric"], input[autocomplete="one-time-code"]',
      )
    ) {
      return true;
    }
    var inputs = el.querySelectorAll("input, textarea");
    for (var ii = 0; ii < inputs.length; ii++) {
      var inp = inputs[ii];
      var name = (inp.getAttribute("name") || "") + (inp.getAttribute("autocomplete") || "") + (inp.getAttribute("id") || "");
      if (/email/i.test(name)) return true;
    }
    var controls = el.querySelectorAll("button, a, [role='button'], [role='link'], label");
    for (var i = 0; i < controls.length; i++) {
      var c = controls[i];
      if (isHiddenFlag(c)) continue;
      var lab = controlLabel(c);
      if (lab && PROTECTED_LABEL.test(lab)) return true;
      if (shouldHideOAuth(c)) continue;
      if (isControl(c) && lab && isVisibleElement(c)) return true;
    }
    var text = compactText(el.innerText || el.textContent);
    if (text && PROTECTED_LABEL.test(text)) return true;
    return false;
  }

  function onlyOAuthOrEmptyNodes(container, oauthRoot) {
    var meaningful = false;
    var children = container.children;
    for (var i = 0; i < children.length; i++) {
      var child = children[i];
      if (oauthRoot.contains(child)) continue;
      if (isHiddenFlag(child)) continue;
      if (shouldHideOAuth(child)) continue;
      if (!isVisibleElement(child)) continue;
      if (isControl(child) || child.querySelector("input, textarea, select")) {
        meaningful = true;
        break;
      }
      var text = compactText(child.innerText || child.textContent);
      if (text.length > 0) {
        meaningful = true;
        break;
      }
    }
    return !meaningful;
  }

  function liftHideOAuthWrapper(oauthEl) {
    var node = oauthEl;
    var parent = node.parentElement;
    var depth = 0;
    while (parent && parent !== document.documentElement && depth < MAX_WRAPPER_LIFT) {
      if (containsProtectedContent(parent)) break;
      if (!onlyOAuthOrEmptyNodes(parent, node)) break;
      hide(parent, "data-viamx-oauth-wrapper-hidden");
      node = parent;
      parent = parent.parentElement;
      depth++;
    }
  }

  function hideOAuthControl(el) {
    hide(el, "data-viamx-oauth-hidden");
    liftHideOAuthWrapper(el);
  }

  function isOrOnlyDivider(el) {
    if (!el || el.nodeType !== 1) return false;
    if (el.getAttribute("data-viamx-or-hidden")) return false;
    var text = compactText(el.innerText || el.textContent);
    if (!/^or$/i.test(text)) return false;
    if (el.querySelector("button, a, input, textarea, select")) return false;
    if (el.children && el.children.length > 3) return false;
    return true;
  }

  function isOAuthSkeletonShell(el) {
    if (!el || el.nodeType !== 1 || isHiddenFlag(el)) return false;
    if (!isVisibleElement(el)) return false;
    var tag = el.tagName;
    if (tag !== "DIV" && tag !== "BUTTON" && tag !== "A") return false;
    var role = el.getAttribute("role");
    if (tag === "DIV" && role !== "button" && !el.querySelector("button, a, [role='button']")) {
      var hints = oauthHints(el);
      if (!OAUTH_HINT.test(hints)) return false;
    }
    if (containsProtectedContent(el)) return false;
    var label = controlLabel(el);
    if (label && PROTECTED_LABEL.test(label)) return false;
    var skelHints = oauthHints(el);
    var oauthish = OAUTH_LABEL.test(label) || OAUTH_LABEL.test(skelHints) || OAUTH_HINT.test(skelHints);
    if (!oauthish) return false;
    var innerOAuth = el.querySelector("button, a, [role='button'], [role='link']");
    if (innerOAuth && shouldHideOAuth(innerOAuth)) return true;
    if ((!label || label.length < 4) && OAUTH_HINT.test(skelHints)) return true;
    return false;
  }

  function scan(root) {
    if (!root || !root.querySelectorAll) return;
    try {
      var hidden = 0;
      root.querySelectorAll("button, a, [role='button'], [role='link']").forEach(function (el) {
        if (isHiddenFlag(el)) return;
        if (shouldHideOAuth(el)) {
          hideOAuthControl(el);
          hidden++;
        }
      });
      root.querySelectorAll("div, button, a, [role='button']").forEach(function (el) {
        if (isHiddenFlag(el)) return;
        if (isOAuthSkeletonShell(el)) {
          hide(el, "data-viamx-oauth-skeleton-hidden");
          liftHideOAuthWrapper(el);
          hidden++;
        }
      });
      root.querySelectorAll("div, button, a, [role='button']").forEach(function (el) {
        if (isHiddenFlag(el)) return;
        if (isEmptyOAuthChrome(el)) {
          hide(el, "data-viamx-oauth-skeleton-hidden");
          liftHideOAuthWrapper(el);
          hidden++;
        }
      });
      if (hidden > 0) {
        root.querySelectorAll("span, div, p, hr, [role='separator']").forEach(function (el) {
          if (isOrOnlyDivider(el)) hide(el, "data-viamx-or-hidden");
        });
      }
    } catch (e) {}
  }

  function isEmptyOAuthChrome(el) {
    if (!el || el.nodeType !== 1 || isHiddenFlag(el)) return false;
    if (containsProtectedContent(el)) return false;
    if (!isVisibleElement(el)) return false;
    var text = compactText(el.innerText || el.textContent);
    if (text && PROTECTED_LABEL.test(text)) return false;
    if (text.length >= 4) return false;
    try {
      var rect = el.getBoundingClientRect();
      if (rect.height < 32 || rect.height > 100 || rect.width < 180) return false;
    } catch (e) {
      return false;
    }
    var visibleInside = el.querySelectorAll("button, a, input, textarea, select");
    for (var i = 0; i < visibleInside.length; i++) {
      var inner = visibleInside[i];
      if (isHiddenFlag(inner)) continue;
      if (isVisibleElement(inner)) return false;
    }
    if (el.querySelector("[data-viamx-oauth-hidden]")) return true;
    var hints = oauthHints(el);
    if (OAUTH_HINT.test(hints)) return true;
    var sib = el.previousElementSibling;
    while (sib) {
      if (isHiddenFlag(sib) || sib.querySelector("[data-viamx-oauth-hidden]")) return true;
      sib = sib.previousElementSibling;
    }
    sib = el.nextElementSibling;
    while (sib) {
      if (isHiddenFlag(sib) || sib.querySelector("[data-viamx-oauth-hidden]")) return true;
      sib = sib.nextElementSibling;
    }
    return false;
  }

  function boot() {
    scan(document.documentElement || document);
    if (!window.MutationObserver || !document.documentElement) return;
    var pending = false;
    var observer = new MutationObserver(function (mutations) {
      if (pending) return;
      pending = true;
      requestAnimationFrame(function () {
        pending = false;
        mutations.forEach(function (m) {
          m.addedNodes.forEach(function (node) {
            if (node && node.nodeType === 1) scan(node);
          });
        });
        scan(document.documentElement);
      });
    });
    observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true, characterData: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
  true;
})();
`;