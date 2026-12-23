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

function setupDrag() {
  const shot = document.querySelector("#drag");
  const hint = document.querySelector("#hint");
  const slot = shot.parentElement;
  const page = document.querySelector(".hero .wrap");
  const still = matchMedia("(prefers-reduced-motion: reduce)");

  // position: 0 = large and cut off by the window, 1 = whole app beside the text.
  let position = 0, velocity = 0, target = 0, frame = 0, last = 0;
  let shift = 0, scale = 1, travel = 1, enabled = false, drag = null;

  function measure() {
    const slotBox = slot.getBoundingClientRect();
    const right = page.getBoundingClientRect().right;
    const width = shot.offsetWidth;
    enabled = slotBox.left + width > right + 2;
    let left = slotBox.left;
    const stacked = slotBox.top >= document.querySelector(".intro").getBoundingClientRect().bottom;
    if (!stacked) {
      let textEnd = 0;
      for (const item of document.querySelectorAll("h1 em, .summary, #actions a, #actions button, .other p, #started, .file > *, #failure")) {
        const range = document.createRange();
        range.selectNodeContents(item);
        textEnd = Math.max(textEnd, range.getBoundingClientRect().right);
      }
      left = Math.min(left, textEnd + 48);
    }
    scale = (right - left) / width;
    shift = left - slotBox.left;
    travel = Math.max(160, slotBox.left + width - right);
    shot.classList.toggle("can-drag", enabled);
    shot.tabIndex = enabled ? 0 : -1;
    hint.hidden = !enabled;
    if (!enabled) { position = target = velocity = 0; }
    draw();
  }

  function draw() {
    shot.style.transform = enabled
      ? `translate3d(${shift * position}px,0,0) scale(${1 + (scale - 1) * position})` : "";
    // The caption stays attached to the lower left corner of the shot.
    hint.style.transform = enabled
      ? `translate3d(${shift * position}px,${shot.offsetHeight * (scale - 1) * position / 2}px,0)` : "";
  }

  function tick(now) {
    // Fixed small steps keep the spring stable when a frame is late.
    let time = Math.min(0.05, (now - last) / 1000);
    last = now;
    const stiffness = drag ? 900 : 150;
    const damping = 2 * Math.sqrt(stiffness);
    while (time > 0) {
      const step = Math.min(time, 1 / 240);
      velocity += ((target - position) * stiffness - velocity * damping) * step;
      position += velocity * step;
      time -= step;
    }
    const settled = Math.abs(target - position) < 0.0005 && Math.abs(velocity) < 0.005;
    if (settled) { position = target; velocity = 0; }
    draw();
    frame = settled ? 0 : requestAnimationFrame(tick);
  }

  function move(next) {
    target = next;
    if (still.matches) { position = next; velocity = 0; draw(); return; }
    if (!frame) { last = performance.now(); frame = requestAnimationFrame(tick); }
  }

  function settle(open) {
    shot.setAttribute("aria-pressed", String(open));
    hint.textContent = open ? "Büyütmek için sağa sürükle." : "Tamamını görmek için sola sürükle.";
    move(open ? 1 : 0);
  }

  const isOpen = () => shot.getAttribute("aria-pressed") === "true";
  // Past either end the shot gives a little, then springs back.
  const soften = value => value < 0 ? value * 0.15 : value > 1 ? 1 + (value - 1) * 0.15 : value;

  shot.addEventListener("pointerdown", event => {
    if (!enabled || event.button !== 0 || !event.isPrimary) return;
    drag = { x: event.clientX, from: position, value: position, moved: false };
    shot.setPointerCapture(event.pointerId);
    shot.classList.add("dragging");
  });
  shot.addEventListener("pointermove", event => {
    if (!drag) return;
    const distance = drag.x - event.clientX;
    if (Math.abs(distance) > 5) drag.moved = true;
    if (!drag.moved) return;
    drag.value = drag.from + distance / travel;
    move(soften(drag.value));
  });
  function release(event) {
    if (!drag) return;
    const { moved, value } = drag;
    drag = null;
    shot.classList.remove("dragging");
    if (event.type === "pointercancel") settle(isOpen());
    else if (!moved) settle(!isOpen());
    else settle(value + velocity * 0.15 > 0.5);
  }
  shot.addEventListener("pointerup", release);
  shot.addEventListener("pointercancel", release);

  shot.addEventListener("wheel", event => {
    if (!enabled || Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
    event.preventDefault();
    if (Math.abs(event.deltaX) > 4) settle(event.deltaX > 0);
  }, { passive: false });

  shot.addEventListener("keydown", event => {
    if (!enabled) return;
    if (event.key === "ArrowRight") settle(true);
    else if (event.key === "ArrowLeft") settle(false);
    else if (event.key === "Enter" || event.key === " ") settle(!isOpen());
    else return;
    event.preventDefault();
  });

  const observer = new ResizeObserver(measure);
  observer.observe(page);
  observer.observe(document.querySelector(".intro"));
  observer.observe(shot);
  document.fonts.ready.then(measure);
}

document.addEventListener("DOMContentLoaded", () => {
  setupDrag();
  if (!windows) setupCopy();
  loadRelease();
});
