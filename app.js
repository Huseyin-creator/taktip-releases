// Choose the layout before the first paint, even when the release request is slow.
const platform = navigator.userAgentData?.platform;
const windows = platform ? platform === "Windows" : /Windows/i.test(navigator.userAgent);
if (!windows) document.documentElement.classList.add("other-platform");

const endpoint = "https://api.github.com/repos/Huseyin-creator/taktip-releases/releases/latest";
const allowedPrefix = "https://github.com/Huseyin-creator/";

async function loadRelease() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const response = await fetch(endpoint, { signal: controller.signal, credentials: "omit" });
    if (!response.ok) throw new Error("Release unavailable");

    const { assets, tag_name: version } = await response.json();
    const asset = assets.find(item => typeof item.name === "string" &&
      item.name.endsWith("_x64-setup.exe"));
    const url = asset?.browser_download_url;
    if (typeof url !== "string" || !url.startsWith(allowedPrefix) ||
        !new URL(url).href.startsWith(allowedPrefix) ||
        !Number.isFinite(asset.size) || asset.size < 0 ||
        typeof version !== "string" || !version.trim()) {
      throw new Error("Invalid installer");
    }

    const mb = (asset.size / 1_000_000).toLocaleString("tr-TR", {
      minimumFractionDigits: 1, maximumFractionDigits: 1
    });
    document.querySelector("#filename").textContent = asset.name;
    document.querySelector("#size").textContent = mb + " MB";
    document.querySelector("#version").textContent = version;

    const retry = document.querySelector("#retry");
    retry.href = url;
    const download = document.querySelector(windows ? "#download" : "#anyway");
    download.href = url;
    download.addEventListener("click", event => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      document.querySelector("#actions").hidden = true;
      document.querySelector("#started").hidden = false;
      if (event.detail === 0) retry.focus({ preventScroll: true });
    });
  } catch {
    document.querySelector(".file").hidden = true;
    document.querySelector("#failure").hidden = false;
  } finally {
    clearTimeout(timeout);
  }
}

function setupCopy() {
  const button = document.querySelector("#copy");
  const label = button.querySelector("span");
  const input = document.querySelector("#manual");
  let reset;
  button.addEventListener("click", async () => {
    const link = location.origin + location.pathname;
    clearTimeout(reset);
    try {
      await navigator.clipboard.writeText(link);
      input.hidden = true;
      label.textContent = "Kopyalandı";
      reset = setTimeout(() => { label.textContent = "Linki kopyala"; }, 2500);
    } catch {
      input.value = link;
      input.hidden = false;
      input.focus();
      input.select();
    }
  });
}

function setupGrow() {
  const root = document.documentElement;
  const hero = document.querySelector(".hero");
  const stage = document.querySelector(".stage");
  const intro = document.querySelector(".intro");
  const slot = document.querySelector(".preview");
  const shot = document.querySelector("#drag");
  const hint = document.querySelector("#hint");
  const wide = matchMedia("(min-width: 768px) and (prefers-reduced-motion: no-preference)");

  // position follows the page scroll: 0 = beside the text, 1 = fills the window.
  let position = 0, velocity = 0, frame = 0, last = 0;
  let enabled = false, length = 1, x = 0, y = 0, scale = 1, drag = null;

  const target = () => Math.min(1, Math.max(0, (scrollY - hero.offsetTop) / length));

  function draw() {
    const zoom = 1 + (scale - 1) * position;
    shot.style.transform = enabled && position ? `translate(${x * position}px,${y * position}px) scale(${zoom})` : "";
    intro.style.opacity = enabled ? Math.max(0, 1 - position * 2.5) : "";
    hint.style.opacity = enabled ? Math.max(0, 1 - position * 5) : "";
  }

  function measure() {
    enabled = wide.matches && intro.offsetHeight + 160 < innerHeight;
    root.classList.toggle("grow", enabled);
    hint.hidden = !enabled;
    shot.tabIndex = enabled ? 0 : -1;
    if (enabled) {
      const box = slot.getBoundingClientRect();
      const view = stage.getBoundingClientRect();
      const width = shot.offsetWidth, height = shot.offsetHeight, margin = 24;
      scale = Math.max(1, Math.min((view.width - 2 * margin) / width, (view.height - 2 * margin) / height));
      x = view.left + view.width / 2 - (box.left + width / 2);
      y = view.top + view.height / 2 - (box.top + height / 2);
      length = innerHeight * 0.7;
    }
    position = enabled ? target() : 0;
    velocity = 0;
    draw();
  }

  function tick(now) {
    // Fixed small steps keep the spring stable when a frame is late.
    let time = Math.min(0.05, (now - last) / 1000);
    last = now;
    const goal = target(), stiffness = 260, damping = 2 * Math.sqrt(stiffness);
    while (time > 0) {
      const step = Math.min(time, 1 / 240);
      velocity += ((goal - position) * stiffness - velocity * damping) * step;
      position += velocity * step;
      time -= step;
    }
    const settled = Math.abs(goal - position) < 0.0005 && Math.abs(velocity) < 0.005;
    if (settled) { position = goal; velocity = 0; }
    draw();
    frame = settled ? 0 : requestAnimationFrame(tick);
  }

  addEventListener("scroll", () => {
    if (!enabled || frame) return;
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }, { passive: true });

  function settle(open) {
    scrollTo({ top: open ? hero.offsetTop + length : 0, behavior: "smooth" });
  }

  shot.addEventListener("pointerdown", event => {
    if (!enabled || event.button !== 0 || !event.isPrimary) return;
    drag = { x: event.clientX, from: target(), moved: false };
    shot.setPointerCapture(event.pointerId);
    shot.classList.add("dragging");
  });
  shot.addEventListener("pointermove", event => {
    if (!drag) return;
    const distance = drag.x - event.clientX;
    if (Math.abs(distance) > 5) drag.moved = true;
    if (!drag.moved) return;
    const next = Math.min(1, Math.max(0, drag.from + distance / 320));
    scrollTo({ top: hero.offsetTop + next * length, behavior: "instant" });
  });
  function release(event) {
    if (!drag) return;
    const { moved, from } = drag;
    drag = null;
    shot.classList.remove("dragging");
    if (event.type === "pointercancel") return;
    // A drag past a fifth of the way counts; a plain click toggles.
    settle(moved ? (from < 0.5 ? target() > 0.2 : target() > 0.8) : from < 0.5);
  }
  shot.addEventListener("pointerup", release);
  shot.addEventListener("pointercancel", release);

  shot.addEventListener("keydown", event => {
    if (!enabled || (event.key !== "Enter" && event.key !== " ")) return;
    event.preventDefault();
    settle(target() < 0.5);
  });
  intro.addEventListener("focusin", () => { if (enabled && target() > 0.2) settle(false); });

  const observer = new ResizeObserver(measure);
  observer.observe(intro);
  addEventListener("resize", measure);
  document.fonts.ready.then(measure);
}

document.addEventListener("DOMContentLoaded", () => {
  setupGrow();
  if (!windows) setupCopy();
  loadRelease();
});
