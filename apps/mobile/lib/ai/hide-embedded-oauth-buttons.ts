/** Hostnames where we hide broken embedded OAuth buttons (never accounts.google.com). */
const AI_PROVIDER_SIGN_IN_SUFFIXES = ["claude.ai", "chatgpt.com", "auth.openai.com", "grok.com", "accounts.x.ai"] as const;

export function isAiProviderSignInHost(hostname: string): boolean {
  const host = hostname.replace(/^www\./i, "").toLowerCase();
  return AI_PROVIDER_SIGN_IN_SUFFIXES.some((suffix) => host === suffix || host.endsWith(`.${suffix}`));
}

export function shouldHideEmbeddedOAuthButtons(pageUrl: string): boolean {
  try {
    return isAiProviderSignInHost(new URL(pageUrl).hostname);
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
  var PROTECTED_LABEL = /\\b(?:email|e-mail|verification|verify|code|password|magic link)\\b/i;

  function compactText(value) {
    return (value || "").replace(/\\s+/g, " ").trim();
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

  function isControl(el) {
    if (!el || el.nodeType !== 1) return false;
    var tag = el.tagName;
    if (tag === "BUTTON" || tag === "A") return true;
    var role = el.getAttribute("role");
    return role === "button" || role === "link";
  }

  function shouldHideOAuth(el) {
    if (!isControl(el)) return false;
    var label = controlLabel(el);
    if (!label || label.length > 120) return false;
    if (PROTECTED_LABEL.test(label)) return false;
    return OAUTH_LABEL.test(label);
  }

  function hide(el, flag) {
    try {
      el.style.setProperty("display", "none", "important");
      el.setAttribute(flag, "1");
    } catch (e) {}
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

  function scan(root) {
    if (!root || !root.querySelectorAll) return;
    try {
      var hidden = 0;
      root.querySelectorAll("button, a, [role='button'], [role='link']").forEach(function (el) {
        if (el.getAttribute("data-viamx-oauth-hidden")) return;
        if (shouldHideOAuth(el)) {
          hide(el, "data-viamx-oauth-hidden");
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
    observer.observe(document.documentElement, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
  true;
})();
`;