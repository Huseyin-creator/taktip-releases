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

document.addEventListener("DOMContentLoaded", () => {
  if (!windows) setupCopy();
  loadRelease();
});
