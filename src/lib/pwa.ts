export function refuseOfflineWorker(production: boolean, hostname: string, framed: boolean, search: string, delegatedHostname = "") {
  const host = hostname.toLowerCase();
  return !production || framed || new URLSearchParams(search).get("sw") === "off" ||
    (!!delegatedHostname && host === delegatedHostname.toLowerCase()) ||
    /(^|\.)lovableproject(-dev)?\.com$/.test(host) || /(^|\.)beta\.lovable\.dev$/.test(host) ||
    (/\.(lovable\.app|gpt-eng\.com|gptengineer\.run)$/.test(host) &&
      (/^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/.test(host.split(".")[0] ?? "") || /^project--.+-dev$/.test(host.split(".")[0] ?? "")));
}
export async function initializeOfflineWorker() {
  if (!("serviceWorker" in navigator)) return;
  if (refuseOfflineWorker(import.meta.env.PROD, window.location.hostname, window.self !== window.top, window.location.search)) {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(registrations.filter((r) => [r.active, r.waiting, r.installing].some((w) => w && new URL(w.scriptURL).pathname === "/sw.js")).map((r) => r.unregister()));
    return;
  }
  const registration = await navigator.serviceWorker.register("/sw.js");
  void registration.update();
}