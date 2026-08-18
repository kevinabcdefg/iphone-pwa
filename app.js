const installButton = document.querySelector("#install-button");
const fullscreenButton = document.querySelector("#fullscreen-button");
const modeLabel = document.querySelector("#mode-label");
const modePill = document.querySelector(".mode-pill");
const connectionStatus = document.querySelector("#connection-status");
const clock = document.querySelector("#clock");
const installSheet = document.querySelector("#install-sheet");
const toast = document.querySelector("#toast");
const tabItems = [...document.querySelectorAll(".tab-item")];
const homeSection = document.querySelector("#home");
const guideSection = document.querySelector("#guide");
const standaloneMedia = window.matchMedia("(display-mode: standalone)");
const fullscreenMedia = window.matchMedia("(display-mode: fullscreen)");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

let deferredInstallPrompt = null;
let sheetOpener = null;
let tabSyncFrame = null;
let toastTimer;

const isIOS =
  /iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

function isStandalone() {
  return (
    standaloneMedia.matches ||
    fullscreenMedia.matches ||
    window.navigator.standalone === true
  );
}

function isDocumentFullscreen() {
  return Boolean(document.fullscreenElement || document.webkitFullscreenElement);
}

function showToast(message) {
  window.clearTimeout(toastTimer);
  toast.textContent = message;
  toast.classList.add("is-visible");
  toastTimer = window.setTimeout(() => {
    toast.classList.remove("is-visible");
  }, 2600);
}

function setActiveTab(name) {
  tabItems.forEach((item) => {
    const active = item.dataset.tab === name;
    item.classList.toggle("is-active", active);

    if (active) {
      item.setAttribute("aria-current", "page");
    } else {
      item.removeAttribute("aria-current");
    }
  });
}

function syncScrollTab() {
  if (!installSheet.hidden || isDocumentFullscreen()) {
    return;
  }

  const guideTop = guideSection.getBoundingClientRect().top;
  setActiveTab(guideTop <= window.innerHeight * 0.58 ? "guide" : "home");
}

function queueTabSync() {
  if (tabSyncFrame !== null) {
    return;
  }

  tabSyncFrame = window.requestAnimationFrame(() => {
    tabSyncFrame = null;
    syncScrollTab();
  });
}

function scrollToSection(section, tabName) {
  setActiveTab(tabName);
  section.scrollIntoView({
    behavior: reducedMotion.matches ? "auto" : "smooth",
    block: "start",
  });
}

function updateMode() {
  const standalone = isStandalone();
  const fullscreen = isDocumentFullscreen();
  const buttonLabel = fullscreenButton.querySelector("span");

  document.documentElement.classList.toggle("is-standalone", standalone || fullscreen);
  modePill.classList.toggle("is-standalone", standalone || fullscreen);
  modeLabel.textContent = standalone
    ? "主屏幕模式"
    : fullscreen
      ? "全屏模式"
      : "浏览器模式";

  buttonLabel.textContent = standalone
    ? "已全屏运行"
    : fullscreen
      ? "退出全屏"
      : "进入全屏";

  if (standalone || fullscreen) {
    setActiveTab("fullscreen");
  } else {
    queueTabSync();
  }
}

function updateConnection() {
  const online = navigator.onLine;
  connectionStatus.classList.toggle("is-offline", !online);
  connectionStatus.lastChild.textContent = online ? " 在线" : " 离线";
}

function updateClock() {
  clock.textContent = new Intl.DateTimeFormat("zh-CN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date());
}

function openInstallSheet() {
  sheetOpener = document.activeElement;
  setActiveTab("install");
  installSheet.hidden = false;
  document.body.classList.add("sheet-open");
  window.requestAnimationFrame(() => {
    installSheet.querySelector(".sheet-close").focus({ preventScroll: true });
  });
}

function closeInstallSheet() {
  installSheet.hidden = true;
  document.body.classList.remove("sheet-open");
  const focusTarget = sheetOpener?.isConnected ? sheetOpener : installButton;
  focusTarget.focus({ preventScroll: true });
  sheetOpener = null;
  queueTabSync();
}

async function handleInstall() {
  if (isStandalone()) {
    showToast("已经从主屏幕以独立模式运行");
    queueTabSync();
    return;
  }

  if (deferredInstallPrompt) {
    deferredInstallPrompt.prompt();
    const { outcome } = await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;

    if (outcome === "accepted") {
      showToast("正在添加到主屏幕");
    }
    queueTabSync();
    return;
  }

  openInstallSheet();
}

async function handleFullscreen() {
  if (isStandalone()) {
    showToast("当前已是主屏幕全屏模式");
    return;
  }

  if (isDocumentFullscreen()) {
    const exitFullscreen = document.exitFullscreen || document.webkitExitFullscreen;
    if (exitFullscreen) {
      await exitFullscreen.call(document);
    }
    return;
  }

  const root = document.documentElement;
  const requestFullscreen = root.requestFullscreen || root.webkitRequestFullscreen;

  if (requestFullscreen) {
    try {
      await requestFullscreen.call(root);
      return;
    } catch {
      showToast("浏览器未允许全屏，请从主屏幕启动");
      queueTabSync();
      return;
    }
  }

  if (isIOS) {
    openInstallSheet();
    showToast("iPhone 需从主屏幕启动以进入全屏");
  } else {
    showToast("当前浏览器不支持网页全屏");
    queueTabSync();
  }
}

installButton.addEventListener("click", handleInstall);
fullscreenButton.addEventListener("click", handleFullscreen);

tabItems.forEach((item) => {
  item.addEventListener("click", () => {
    switch (item.dataset.tab) {
      case "home":
        scrollToSection(homeSection, "home");
        break;
      case "guide":
        scrollToSection(guideSection, "guide");
        break;
      case "install":
        setActiveTab("install");
        handleInstall();
        break;
      case "fullscreen":
        setActiveTab("fullscreen");
        handleFullscreen();
        break;
    }
  });
});

document.querySelectorAll("[data-close-sheet]").forEach((button) => {
  button.addEventListener("click", closeInstallSheet);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !installSheet.hidden) {
    closeInstallSheet();
  }
});

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
});

window.addEventListener("appinstalled", () => {
  deferredInstallPrompt = null;
  showToast("已成功添加到主屏幕");
  updateMode();
});

window.addEventListener("online", updateConnection);
window.addEventListener("offline", updateConnection);
window.addEventListener("scroll", queueTabSync, { passive: true });
window.addEventListener("resize", queueTabSync);
document.addEventListener("fullscreenchange", updateMode);
document.addEventListener("webkitfullscreenchange", updateMode);
standaloneMedia.addEventListener?.("change", updateMode);
fullscreenMedia.addEventListener?.("change", updateMode);

updateMode();
updateConnection();
updateClock();
window.setInterval(updateClock, 30_000);

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("/sw.js").catch((error) => {
      console.warn("Service Worker 注册失败：", error);
    });
  });
}
