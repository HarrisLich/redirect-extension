/* global browser */

let settings = {
  redirectFromDomains: [],
  redirectToUrl: "https://www.google.com/",
};

function normalizeDomain(domain) {
  return String(domain).trim().toLowerCase().replace(/^\./, "");
}

function hostMatchesDomain(hostname, domain) {
  const host = String(hostname).trim().toLowerCase();
  const root = normalizeDomain(domain);
  if (!host || !root) {
    return false;
  }
  return host === root || host.endsWith("." + root);
}

function shouldRedirect(hostname) {
  const domains = settings.redirectFromDomains || [];
  return domains.some((domain) => hostMatchesDomain(hostname, domain));
}

async function loadSettings() {
  const response = await fetch(browser.runtime.getURL("settings.json"));
  if (!response.ok) {
    throw new Error(`Failed to load settings.json (${response.status})`);
  }

  const data = await response.json();
  const redirectToUrl = String(data.redirectToUrl || "").trim();
  if (!redirectToUrl) {
    throw new Error("settings.json must include a non-empty redirectToUrl");
  }

  new URL(redirectToUrl);

  settings = {
    redirectFromDomains: (data.redirectFromDomains || [])
      .map(normalizeDomain)
      .filter(Boolean),
    redirectToUrl,
  };
}

function onBeforeRequest(details) {
  if (details.type !== "main_frame") {
    return {};
  }

  try {
    const { hostname } = new URL(details.url);
    if (shouldRedirect(hostname)) {
      return { redirectUrl: settings.redirectToUrl };
    }
  } catch {
    return {};
  }

  return {};
}

browser.webRequest.onBeforeRequest.addListener(
  onBeforeRequest,
  { urls: ["<all_urls>"], types: ["main_frame"] },
  ["blocking"]
);

browser.runtime.onInstalled.addListener(() => {
  loadSettings().catch(console.error);
});

browser.runtime.onStartup.addListener(() => {
  loadSettings().catch(console.error);
});

loadSettings().catch(console.error);
