// 공통 페이지 전환
const siteTopDestinationKey = "yeongdo-top-destination";

// 새로고침하거나 방문 기록을 이동할 때 브라우저가 스크롤 위치를 복원하게 한다.
if ("scrollRestoration" in window.history) {
  window.history.scrollRestoration = "auto";
}

// 떠나는 시점의 스크롤 좌표를 방문 기록 항목별로 저장한다.
function saveSiteScrollPosition(event) {
  const entry = event.activation?.from ?? window.navigation?.currentEntry;
  if (!entry?.key) return;

  try {
    sessionStorage.setItem(`yeongdo-scroll-${entry.key}`, JSON.stringify([window.scrollX, window.scrollY]));
  } catch {
    // 저장소에 접근할 수 없으면 브라우저의 자동 복원을 사용한다.
  }
}

// 상단 링크로 들어오면 맨 위에서 시작하고 방문 기록 이동에서는 이전 위치를 복원한다.
function restoreSiteScrollPosition() {
  const navigation = window.navigation;
  const navigationType = navigation?.activation?.navigationType;
  if (isSiteReload && navigationType !== "traverse" && window.innerWidth !== reloadWidth) return;

  const restoresPreviousPosition = navigationType === "traverse" || navigationType === "reload" ||
    siteNavigationType === "back_forward" || siteNavigationType === "reload";

  // 메뉴 탭을 열면 스냅샷을 찍기 전에 탭 시작 위치로 이동한다.
  if (!restoresPreviousPosition && location.hash === "#menu-categories") {
    document.getElementById("menu-categories")?.scrollIntoView({ block: "start", behavior: "instant" });
    return;
  }

  try {
    if (!restoresPreviousPosition) {
      const topDestination = sessionStorage.getItem(siteTopDestinationKey);
      sessionStorage.removeItem(siteTopDestinationKey);
      if (topDestination === location.href && (window.scrollX || window.scrollY)) {
        window.scrollTo({ left: 0, top: 0, behavior: "instant" });
      }
      return;
    }

    const entry = navigation?.currentEntry;
    if (!entry?.key) return;
    const stored = sessionStorage.getItem(`yeongdo-scroll-${entry.key}`);
    if (stored === null) return;

    const [left, top] = JSON.parse(stored);
    if (!Number.isFinite(left) || !Number.isFinite(top)) return;

    if (left !== window.scrollX || top !== window.scrollY) {
      window.scrollTo({ left, top, behavior: "instant" });
    }
    return true;
  } catch {
    // 저장된 좌표를 읽을 수 없으면 브라우저의 자동 복원을 사용한다.
  }
}

window.addEventListener("pagehide", saveSiteScrollPosition);
window.addEventListener("pageswap", saveSiteScrollPosition);
window.addEventListener("pagereveal", restoreSiteScrollPosition);

const siteNavigationType = performance.getEntriesByType("navigation")[0]?.type;
const isSiteReload = siteNavigationType === "reload";
let reloadWidth = isSiteReload ? window.innerWidth : null;
const hasSavedSiteScroll = restoreSiteScrollPosition();

if (isSiteReload && hasSavedSiteScroll) {
  const reloadScroll = new AbortController();
  const { signal } = reloadScroll;
  if ("scrollRestoration" in window.history) window.history.scrollRestoration = "manual";

  // 새로고침 직후의 보정을 끝내고 브라우저에 스크롤 제어를 돌려준다.
  function finishReloadScroll() {
    reloadScroll.abort();
    if ("scrollRestoration" in window.history) window.history.scrollRestoration = "auto";
  }

  // 새 레이아웃에서는 이전 너비의 스크롤 좌표를 다시 적용하지 않는다.
  function invalidateReloadScrollOnResize() {
    if (window.innerWidth !== reloadWidth) reloadWidth = null;
  }

  window.addEventListener("resize", invalidateReloadScrollOnResize, { signal });
  window.addEventListener("scroll", restoreSiteScrollPosition, { passive: true, signal });
  for (const input of ["pointerdown", "wheel", "keydown", "pagehide"]) {
    window.addEventListener(input, finishReloadScroll, { once: true, signal });
  }

  // 로드 직후 브라우저가 메뉴 앵커를 늦게 적용하는 동안 저장한 위치를 유지한다.
  window.addEventListener("pageshow", () => {
    restoreSiteScrollPosition();
    window.setTimeout(finishReloadScroll, 200);
  }, { once: true, signal });
}

const sitePageContent = document.querySelector("main");
const sitePageRoot = new URL("../", document.currentScript.src);
const sitePageMotion = window.matchMedia("(prefers-reduced-motion: no-preference)");

if (sitePageContent?.animate) {
  const foregroundSelector = "h1, h2, h3, p, img, svg[role='img'], button, a[href], model-viewer, .chip-dip-banner__arrow";
  const backdropSelector = ".main-visual__picture, .store-banner__media, .chip-dip-banner__picture, dialog";
  const canOverlapPages = "onpageswap" in window && "onpagereveal" in window &&
    CSS.supports("selector(::view-transition-new(.site-page-in))");
  let entranceAnimations = [];
  let exitAnimations = [];
  let overlappingPageReveal = false;
  let pendingMenuTransition = null;

  // 방문 기록의 이전 항목으로 이동하는지 확인한다.
  function isSiteBackNavigation(activation, restoresHistory = false) {
    if (!activation) return restoresHistory;
    if (activation.navigationType !== "traverse") return false;

    const from = activation.from?.index ?? -1;
    const to = activation.entry?.index ?? -1;
    return from < 0 || to < 0 || from > to;
  }

  // 헤더와 배경을 제외하고 화면에 보이는 본문 요소를 찾는다.
  function getVisibleSiteContent() {
    const elements = [...sitePageContent.querySelectorAll(foregroundSelector)].filter((element) => {
      if (element.closest(backdropSelector) ||
          (element.matches("a") && element.querySelector(backdropSelector))) {
        return false;
      }

      const bounds = element.getBoundingClientRect();
      return bounds.width > 0 && bounds.height > 0 &&
        bounds.bottom > 0 && bounds.top < window.innerHeight &&
        bounds.right > 0 && bounds.left < window.innerWidth;
    });
    const foreground = new Set(elements);
    return elements.filter((element) => {
      let parent = element.parentElement?.closest(foregroundSelector);
      while (parent) {
        if (foreground.has(parent)) return false;
        parent = parent.parentElement?.closest(foregroundSelector);
      }

      const style = getComputedStyle(element);
      return style.visibility === "visible" && Number(style.opacity) > 0;
    });
  }

  // 기본 화면 전환에서 본문 요소에만 페이드를 적용한다.
  function fadeSiteContent(from, to, { rise, fadeEasing, fadeSteps = { opacity: [from, to] }, ...options }) {
    return getVisibleSiteContent()
      .map((element) => ({ element, opacity: Number(getComputedStyle(element).opacity) }))
      .flatMap(({ element, opacity }) => {
        const fade = element.animate({
          ...fadeSteps,
          opacity: fadeSteps.opacity.map((value) => opacity * value),
        }, {
          ...options,
          easing: fadeEasing ?? options.easing,
        });
        if (!rise) return [fade];

        const lift = element.animate({ translate: [`0 ${rise}`, "0 0"] }, { ...options, composite: "add" });
        return [fade, lift];
      });
  }

  // 전환 시점에 보이는 본문만 캡처하고 스냅샷 이름을 정리한다.
  function captureSiteContent(transition, phase) {
    const elements = getVisibleSiteContent();
    elements.forEach((element, index) => {
      element.dataset.sitePageFrame = phase;
      element.style.setProperty("--site-page-frame-name", `site-page-${phase}-${index}`);
    });

    // 캡처 이후에는 기존 스타일로 되돌린다.
    function clearFrames() {
      elements.forEach((element) => {
        if (element.dataset.sitePageFrame !== phase) return;
        delete element.dataset.sitePageFrame;
        element.style.removeProperty("--site-page-frame-name");
      });
    }

    const captured = phase === "out" ? transition.finished : transition.ready;
    captured.then(clearFrames, clearFrames);
  }

  // 방문 기록에서 돌아올 때 이전에 재생된 본문 애니메이션을 지운다.
  function resetSiteContentAnimations() {
    entranceAnimations.forEach((animation) => animation.cancel());
    exitAnimations.forEach((animation) => animation.cancel());
    entranceAnimations = [];
    exitAnimations = [];
  }

  // 페이지가 열리면 현재 스크롤 위치에 보이는 콘텐츠를 부드럽게 표시한다.
  function revealSiteContent() {
    if (!sitePageMotion.matches || entranceAnimations.length || exitAnimations.length || overlappingPageReveal ||
        isSiteBackNavigation(window.navigation?.activation, siteNavigationType === "back_forward")) return;

    entranceAnimations = fadeSiteContent(0.55, 1, {
      duration: 700,
      easing: "ease-out",
      fadeEasing: "cubic-bezier(0.33, 0, 0.35, 1)",
      rise: "0.875rem",
    });
  }

  // 일반 내부 링크를 누르면 콘텐츠를 살짝 흐린 뒤 원래 목적지로 이동한다.
  async function transitionPageLink(event) {
    if (event.defaultPrevented || event.button !== 0 ||
        event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
      return;
    }

    const link = event.target.closest?.("a[href]");
    if (!(link instanceof HTMLAnchorElement) || link.hasAttribute("download") ||
        link.relList.contains("noreferrer") || (link.target && link.target.toLowerCase() !== "_self")) {
      return;
    }

    const destination = new URL(link.href);
    const samePage = destination.pathname === location.pathname && destination.search === location.search;
    if (!destination.href.startsWith(sitePageRoot.href) || samePage ||
        !/(?:\/|\.html?)$/i.test(destination.pathname)) {
      return;
    }

    if (exitAnimations.length || pendingMenuTransition) {
      event.preventDefault();
      return;
    }

    const startAtTop = link.matches(".site-header__logo, .site-header__nav a");

    // 상단 링크의 새 방문 기록에만 맨 위에서 시작하는 설정을 전달한다.
    function navigateToPage() {
      if (startAtTop) {
        try {
          sessionStorage.setItem(siteTopDestinationKey, destination.href);
        } catch {
          // 저장소가 차단되면 브라우저의 기본 시작 위치를 사용한다.
        }
      }
      location.assign(destination.href);
    }

    if (!sitePageMotion.matches) {
      if (startAtTop) {
        event.preventDefault();
        navigateToPage();
      }
      return;
    }

    // 모바일 메뉴가 거의 닫힐 때 현재 본문의 페이드를 시작한다.
    const menuClose = link.closest(".site-header__nav[inert]")?.getAnimations()
      .find((animation) => animation.transitionProperty === "visibility");
    if (menuClose) {
      event.preventDefault();
      pendingMenuTransition = menuClose;
      const remainingTime = menuClose.effect.getComputedTiming().endTime - (menuClose.currentTime ?? 0);
      let fadeTimer;
      await Promise.race([
        menuClose.finished.catch(() => {}),
        new Promise((resolve) => {
          fadeTimer = window.setTimeout(resolve, Math.max(0, remainingTime - 60));
        }),
      ]);
      window.clearTimeout(fadeTimer);
      if (pendingMenuTransition !== menuClose) return;
      pendingMenuTransition = null;
    }

    entranceAnimations.forEach((animation) => animation.cancel());
    exitAnimations = fadeSiteContent(1, 0.62, {
      duration: 320,
      easing: menuClose ? "linear" : "ease-in-out",
      fadeSteps: menuClose ? {
        opacity: [1, 0.8161, 0.62],
        offset: [0, 0.5, 1],
        easing: ["cubic-bezier(0.529, 0, 0.77, 0.495)", "cubic-bezier(0.24, 0.495, 0.34, 1)", "linear"],
      } : undefined,
      fill: "forwards",
    });
    if (!exitAnimations.length) {
      if (startAtTop) {
        event.preventDefault();
        navigateToPage();
      }
      return;
    }

    event.preventDefault();
    // 기존 본문의 페이드가 끝나면 링크의 목적지로 이동한다.
    exitAnimations[0].addEventListener("finish", navigateToPage, { once: true });
  }

  window.addEventListener("click", transitionPageLink);
  if (!isSiteReload && siteNavigationType !== "back_forward") window.requestAnimationFrame(revealSiteContent);

  if (canOverlapPages) {
    // 뒤로 갈 때는 현재 문서를 캡처하기 전에 전환을 건너뛴다.
    window.addEventListener("pageswap", (event) => {
      if (!event.viewTransition) return;
      const isHistoryTraversal = event.activation?.navigationType === "traverse";
      if (isSiteBackNavigation(event.activation) || (!exitAnimations.length && !isHistoryTraversal)) {
        event.viewTransition.skipTransition();
        return;
      }
      captureSiteContent(event.viewTransition, "out");
    });

    // 새 본문이 올라오기 시작할 때 이전 본문을 짧게 남긴다.
    window.addEventListener("pagereveal", (event) => {
      if (!event.viewTransition) return;

      resetSiteContentAnimations();
      if (isSiteBackNavigation(window.navigation?.activation, siteNavigationType === "back_forward")) {
        event.viewTransition.skipTransition();
        return;
      }

      overlappingPageReveal = true;
      captureSiteContent(event.viewTransition, "in");
      // 스냅샷을 사용할 수 없으면 기존 본문 등장 효과를 재생한다.
      event.viewTransition.ready.catch(() => {
        overlappingPageReveal = false;
        revealSiteContent();
      });
    });
  }

  // 문서를 떠날 때 다음 복원을 위해 전환 상태를 초기화한다.
  window.addEventListener("pagehide", () => {
    overlappingPageReveal = false;
    pendingMenuTransition = null;
  });

  // 방문 기록에서 복원되면 이전 위치로 돌아간 뒤 본문을 표시한다.
  window.addEventListener("pageshow", (event) => {
    if (!event.persisted && siteNavigationType !== "back_forward") return;

    restoreSiteScrollPosition();
    resetSiteContentAnimations();
    if (!isSiteBackNavigation(window.navigation?.activation, true)) window.requestAnimationFrame(revealSiteContent);
  });
}

// 도넛 마우스 커서
const doughnutCursorMedia = window.matchMedia("(hover: hover) and (pointer: fine)");

if (doughnutCursorMedia.matches && navigator.maxTouchPoints === 0) {
  const cursorRoot = document.documentElement;
  const cursorImages = ["cursor-default.png", "cursor-click.png"];
  const cursorAssetBase = new URL("../images/cursor/", document.currentScript.src);

  // 두 커서 이미지가 디코딩된 뒤에만 적용해 로딩 중 깜빡임을 막는다.
  Promise.all(cursorImages.map((name) => {
    const image = new Image();
    image.src = new URL(name, cursorAssetBase).href;
    return image.decode();
  })).then(() => {
    cursorRoot.dataset.doughnutCursor = "default";

    // 왼쪽 마우스 버튼이 눌리는 즉시 강조선이 붙은 커서로 바꾼다.
    window.addEventListener("mousedown", (event) => {
      if (event.button === 0) {
        cursorRoot.dataset.doughnutCursor = "pressed";
      }
    }, true);

    // 기본 커서 이미지로 되돌린다.
    function resetDoughnutCursor() {
      if (cursorRoot.dataset.doughnutCursor === "pressed") {
        cursorRoot.dataset.doughnutCursor = "default";
      }
    }

    // 왼쪽 마우스 버튼을 놓으면 기본 이미지로 복귀한다.
    window.addEventListener("mouseup", (event) => {
      if (event.button === 0) {
        resetDoughnutCursor();
      }
    }, true);

    // 창 밖에서 버튼을 놓은 경우에도 마우스가 돌아오면 상태를 복구한다.
    window.addEventListener("pointermove", (event) => {
      if (event.pointerType === "mouse" && !(event.buttons & 1)) {
        resetDoughnutCursor();
      }
    }, true);

    window.addEventListener("pointercancel", resetDoughnutCursor);
    window.addEventListener("blur", resetDoughnutCursor);
    window.addEventListener("pagehide", resetDoughnutCursor);
    doughnutCursorMedia.addEventListener("change", resetDoughnutCursor);
  }).catch(() => {
    // 이미지 로딩에 실패하면 사이트의 기존 시스템 커서를 사용한다.
    cursorRoot.removeAttribute("data-doughnut-cursor");
  });
}

// TOP 버튼
const topButton = document.createElement("button");
topButton.type = "button";
topButton.className = "yd-top-button";
topButton.setAttribute("aria-label", "페이지 맨 위로 이동");
topButton.innerHTML = `
  <span class="yd-top-button__label" lang="en" aria-hidden="true">TOP</span>
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
    <path d="M50 71V29M32 47l18-18 18 18" fill="none" stroke="#61380B" stroke-width="4.8"
      stroke-linecap="round" stroke-linejoin="round"/>
  </svg>
`;
document.body.append(topButton);

// 400px부터 버튼을 표시하고 숨겨진 동안에는 키보드 초점에서도 제외한다.
function updateTopButton() {
  const visible = window.scrollY >= 400;
  topButton.classList.toggle("is-visible", visible);
  topButton.inert = !visible;
}

window.addEventListener("scroll", updateTopButton, { passive: true });
window.addEventListener("pageshow", updateTopButton);
updateTopButton();

// 페이지 맨 위로 이동하고 키보드로 누른 경우 상단 링크에 초점을 둔다.
topButton.addEventListener("click", (event) => {
  if (event.detail === 0) {
    document.querySelector(".site-header__logo, .events-page__back")?.focus({ preventScroll: true });
  }
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: reducedMotion ? "instant" : "smooth" });
});

// 푸터
const footerTopLink = document.querySelector('.site-footer__logo[href="#top"]');

if (footerTopLink) {
  // 푸터 로고를 누르면 맨 위로 이동하고 헤더 로고에 초점을 둔다.
  footerTopLink.addEventListener("click", (event) => {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
      return;
    }

    event.preventDefault();
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.querySelector(".site-header__logo")?.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: reducedMotion ? "instant" : "smooth" });
  });
}
