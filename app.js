// My Shekinah app helpers: service worker + "add to home screen" prompt.
(() => {
  if ("serviceWorker" in navigator && isSecureContext) {
    addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
  }
  const standalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const KEY = "snl-install-dismissed";
  const dismissed = () => { try { return Date.now() - (+localStorage.getItem(KEY) || 0) < 21 * 864e5; } catch { return false; } };
  let deferred = null, boxes = [];

  addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); deferred = e; boxes.forEach(draw); });
  addEventListener("appinstalled", () => { deferred = null; boxes.forEach((b) => (b.innerHTML = "")); });

  const ICON_SHARE = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-label="Share" style="vertical-align:-3px"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 12v8h14v-8"/></svg>';
  function draw(box) {
    if (standalone() || dismissed() || (!deferred && !ios)) { box.innerHTML = ""; return; }
    box.innerHTML = `<div class="install-card" role="region" aria-label="Get the My Shekinah app">
      <img src="icons/apple-touch-icon.png" alt="" width="52" height="52">
      <div class="grow"><b>Get the My Shekinah app</b>
        <span>${deferred ? "Keep your pass on your home screen. It works even without signal." :
          `Keep your pass on your home screen. In Safari tap ${ICON_SHARE} <b>Share</b>, then <b>Add to Home Screen</b>.`}</span>
        ${deferred ? '<button type="button" class="btn btn-dark btn-sm install-go">Install app</button>' : ""}
      </div>
      <button type="button" class="install-x" aria-label="Not now">×</button></div>`;
    const go = box.querySelector(".install-go");
    if (go) go.onclick = async () => { const d = deferred; deferred = null; d.prompt(); await d.userChoice.catch(() => {}); boxes.forEach(draw); };
    box.querySelector(".install-x").onclick = () => { try { localStorage.setItem(KEY, Date.now()); } catch {} boxes.forEach(draw); };
  }
  window.SNLApp = { standalone, mountInstall(box) { if (box && !boxes.includes(box)) { boxes.push(box); draw(box); } } };
})();
