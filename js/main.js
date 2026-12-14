// 헤더
const siteHeader = document.querySelector(".site-header");
const menuToggle = siteHeader?.querySelector(".site-header__toggle");
const siteNavigation = siteHeader?.querySelector(".site-header__nav");

if (menuToggle && siteNavigation) {
  const mobileLayout = window.matchMedia("(max-width: 48em)");

  // 모바일 메뉴를 열거나 닫고, 닫힌 메뉴는 키보드 탐색에서 제외한다.
  function setMobileMenu(isOpen, restoreFocus = false) {
    if (isOpen) siteHeader.dataset.mobileMenuMotion = "";
    menuToggle.setAttribute("aria-expanded", String(isOpen));

    if (restoreFocus) {
      menuToggle.focus({ preventScroll: true });
    }

    siteNavigation.inert = mobileLayout.matches && !isOpen;
  }

  // 햄버거 버튼을 누를 때 메뉴를 여닫는다.
  menuToggle.addEventListener("click", () => {
    const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
    setMobileMenu(!isOpen);
  });

  // 모바일에서 메뉴 링크를 선택하면 펼쳐진 목록을 닫는다.
  siteNavigation.addEventListener("click", (event) => {
    if (mobileLayout.matches && event.target.closest("a")) {
      setMobileMenu(false, true);
    }
  });

  // Escape 키로 열린 메뉴를 닫는다.
  siteHeader.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menuToggle.getAttribute("aria-expanded") === "true") {
      event.preventDefault();
      setMobileMenu(false, true);
    }
  });

  // 헤더 밖을 누르면 메뉴를 닫는다.
  document.addEventListener("click", (event) => {
    if (!siteHeader.contains(event.target)) {
      setMobileMenu(false);
    }
  });

  // 화면 크기가 모바일 기준을 넘나들면 메뉴를 애니메이션 없이 닫는다.
  mobileLayout.addEventListener("change", () => {
    delete siteHeader.dataset.mobileMenuMotion;
    setMobileMenu(false);
  });
  setMobileMenu(false);
}

// 현재 상품 메뉴로 돌아가기
const menuCategoryLinks = document.querySelector(".menu-categories:has(.menu-categories__item[href])");

if (menuCategoryLinks) {
  const menuMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  // 현재 메뉴를 다시 누르면 페이지 위로 이동한다.
  menuCategoryLinks.addEventListener("click", (event) => {
    const link = event.target.closest("a.menu-categories__item[href]");
    if (link?.href !== window.location.href.replace(/#(?:top|menu-categories)$/, "") || event.defaultPrevented || event.button !== 0 ||
        event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
      return;
    }

    event.preventDefault();
    window.scrollTo({ top: 0, behavior: menuMotion.matches ? "instant" : "smooth" });
  });
}

// 메인 비주얼
const mainVisual = document.querySelector(".main-visual");

if (mainVisual) {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let visualHeight = 0;
  let previousProgress = -1;
  let zoomFrame = 0;

  // 현재 스크롤 위치에 비례해 사진과 스티커 크기를 함께 조정한다.
  function syncMainVisualZoom() {
    zoomFrame = 0;
    if (!visualHeight) return;

    const zoomDistance = Math.max(1, Math.min(visualHeight * 0.72, window.innerHeight * 0.83));
    const progress = Math.min(1, Math.max(0, window.scrollY / zoomDistance));
    if (progress !== previousProgress) {
      mainVisual.style.setProperty("--main-visual-scroll-progress", progress);
      previousProgress = progress;
    }
  }

  // 화면 크기와 스크롤이 연속으로 바뀌어도 화면 갱신마다 한 번만 반영한다.
  function queueMainVisualZoom() {
    if (!zoomFrame) {
      zoomFrame = requestAnimationFrame(syncMainVisualZoom);
    }
  }

  // 브라우저가 계산한 메인 비주얼 높이를 받아 별도의 레이아웃 계산을 피한다.
  const mainVisualResize = new ResizeObserver(([entry]) => {
    visualHeight = entry.borderBoxSize[0].blockSize;
    queueMainVisualZoom();
  });

  // 동작 줄이기 설정에 따라 스크롤 확대를 켜거나 끈다.
  function updateMainVisualMotion() {
    if (reducedMotion.matches) {
      delete mainVisual.dataset.scrollZoom;
      window.removeEventListener("scroll", queueMainVisualZoom);
      window.removeEventListener("resize", queueMainVisualZoom);
      mainVisualResize.disconnect();
      cancelAnimationFrame(zoomFrame);
      zoomFrame = 0;
      previousProgress = -1;
      mainVisual.style.removeProperty("--main-visual-scroll-progress");
      return;
    }

    mainVisual.dataset.scrollZoom = "";
    mainVisualResize.observe(mainVisual, { box: "border-box" });
    window.addEventListener("scroll", queueMainVisualZoom, { passive: true });
    window.addEventListener("resize", queueMainVisualZoom);
  }

  updateMainVisualMotion();
  reducedMotion.addEventListener("change", updateMainVisualMotion);
}

// 슬라이드 드래그
// 마우스나 터치의 가로 드래그를 추적하고 놓을 때 이동 방향을 전달한다.
function bindCarouselDrag(viewport, { canStart, onMove, onEnd }) {
  let gesture;

  // 이미지의 기본 끌기 동작을 막아 카드 이동으로 처리한다.
  viewport.addEventListener("dragstart", (event) => event.preventDefault());

  // 주 포인터가 누른 위치를 기록한다.
  viewport.addEventListener("pointerdown", (event) => {
    if (gesture || !event.isPrimary || event.button !== 0 || canStart?.() === false) {
      return;
    }

    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, dragging: false };
    viewport.setPointerCapture(event.pointerId);
  });

  // 가로 움직임을 확인한 뒤 슬라이드가 포인터를 따라오게 한다.
  viewport.addEventListener("pointermove", (event) => {
    if (gesture?.id !== event.pointerId) {
      return;
    }

    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    if (gesture.dragging || Math.abs(dx) > Math.max(7, Math.abs(dy) * 1.2)) {
      gesture.dragging = true;
      viewport.dataset.dragging = "";
      onMove(dx);
    }
  });

  // 충분히 가로로 끌었으면 한 장 넘기고 짧거나 취소된 드래그는 원위치로 돌린다.
  function finishDrag(event) {
    if (gesture?.id !== event.pointerId) {
      return;
    }

    const { x, y, dragging } = gesture;
    gesture = null;
    if (dragging) {
      delete viewport.dataset.dragging;
      const dx = event.clientX - x;
      const dy = event.clientY - y;
      const moved = event.type === "pointerup" && Math.abs(dx) > Math.max(32, Math.abs(dy) * 1.4);
      onEnd(moved ? Math.sign(-dx) : 0);
    }
  }

  viewport.addEventListener("pointerup", finishDrag);
  viewport.addEventListener("pointercancel", finishDrag);
  viewport.addEventListener("lostpointercapture", finishDrag);
}

// 브랜드 스토리
const brandStory = document.querySelector(".brand-story");

if (brandStory) {
  const viewport = brandStory.querySelector(".brand-story__viewport");
  const track = brandStory.querySelector(".brand-story__track");
  const cards = Array.from(track.children);
  const pickItCard = track.querySelector(".brand-story__card--pick-it");
  const pages = brandStory.querySelector(".brand-story__pages");
  const dots = Array.from(pages.querySelectorAll("button"));
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let activeIndex = Math.max(0, dots.findIndex((dot) => dot.getAttribute("aria-current") === "true"));
  let transition;
  let queuedStep = 0;

  // 활성 카드를 가운데에 두고 PICK IT 애니메이션 상태를 갱신한다.
  function centerStoryCard() {
    track.style.setProperty("--story-track-index", activeIndex);
    brandStory.toggleAttribute("data-pick-it-active", cards[activeIndex] === pickItCard);
  }

  centerStoryCard();
  pages.hidden = false;

  if ("IntersectionObserver" in window) {
    // 카드 영역이 화면에 보이는 동안 도넛 애니메이션을 실행한다.
    const pickItObserver = new IntersectionObserver((entries) => {
      pickItCard.toggleAttribute("data-pick-it-visible", entries.at(-1).isIntersecting);
    });
    pickItObserver.observe(viewport);
  } else {
    pickItCard.setAttribute("data-pick-it-visible", "");
  }

  // 첫 카드와 마지막 카드 사이에서 가로로 이동한다.
  async function moveStoryCard(step) {
    const nextIndex = Math.max(0, Math.min(cards.length - 1, activeIndex + step));
    const cardChanged = nextIndex !== activeIndex;
    if (!cardChanged && !track.style.getPropertyValue("--story-drag-offset")) {
      return;
    }
    if (transition) {
      queuedStep = step;
      return;
    }

    const from = getComputedStyle(track).transform;
    track.style.removeProperty("--story-drag-offset");
    if (cardChanged) {
      cards[activeIndex].removeAttribute("data-story-entered");
      dots[activeIndex].removeAttribute("aria-current");
      activeIndex = nextIndex;
      cards[activeIndex].setAttribute("data-story-entering", "");
      dots[activeIndex].setAttribute("aria-current", "true");
      centerStoryCard();
    }

    if (!reducedMotion.matches) {
      transition = track.animate(
        [{ transform: from }, { transform: getComputedStyle(track).transform }],
        { duration: 440, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
      );
      await transition.finished.catch(() => {});
      transition = null;
    }

    if (cardChanged) {
      cards[activeIndex].removeAttribute("data-story-entering");
      cards[activeIndex].setAttribute("data-story-entered", "");
    }

    if (queuedStep) {
      const stepToRun = queuedStep;
      queuedStep = 0;
      moveStoryCard(stepToRun);
    }
  }

  // 페이지 점으로 선택한 이야기까지 이동한다.
  pages.addEventListener("click", (event) => {
    const index = dots.indexOf(event.target.closest("button"));
    if (index >= 0) {
      moveStoryCard(index - activeIndex);
    }
  });

  // 컨트롤에 초점이 있으면 키보드 방향키로 이야기를 넘긴다.
  brandStory.addEventListener("keydown", (event) => {
    if (event.target.matches("button") && (event.key === "ArrowLeft" || event.key === "ArrowRight")) {
      event.preventDefault();
      moveStoryCard(event.key === "ArrowLeft" ? -1 : 1);
    }
  });

  bindCarouselDrag(viewport, {
    // 카드가 이동 중이면 새 드래그를 기다린다.
    canStart: () => !transition,
    // 첫 카드와 마지막 카드를 지나치지 않게 가로 위치를 제한한다.
    onMove(dx) {
      const limit = cards[activeIndex].offsetWidth;
      const minOffset = activeIndex === cards.length - 1 ? 0 : -limit;
      const maxOffset = activeIndex === 0 ? 0 : limit;
      const offset = Math.max(minOffset, Math.min(maxOffset, dx));
      track.style.setProperty("--story-drag-offset", `${offset}px`);
    },
    onEnd: moveStoryCard
  });

  // 동작 줄이기가 켜지면 진행 중인 이동을 즉시 마무리한다.
  reducedMotion.addEventListener("change", () => {
    if (reducedMotion.matches) {
      transition?.cancel();
    }
  });
}

// 브랜드 슬로건
const brandSlogan = document.querySelector(".brand-slogan");

if (brandSlogan && "IntersectionObserver" in window) {
  brandSlogan.dataset.floatObserved = "";

  // 슬로건이 보이는 동안 제품과 금빛 불꽃을 움직인다.
  const sloganObserver = new IntersectionObserver((entries) => {
    const entry = entries.at(-1);
    brandSlogan.toggleAttribute("data-floating", entry.isIntersecting);
  });

  sloganObserver.observe(brandSlogan);
}

// 추천 조합
const yourPick = document.querySelector(".your-pick");

if (yourPick) {
  const options = yourPick.querySelector(".your-pick__options");
  const buttons = [...options.querySelectorAll("button")];
  const flavors = buttons.map((button) => button.dataset.flavor);
  const photo = yourPick.querySelector(".your-pick__photo");
  const dipContent = yourPick.querySelector(".your-pick__dips-inner");
  const dipSlots = [...yourPick.querySelectorAll(".your-pick__dips > li")];
  const picks = {
    coffee: { alt: "커피 도넛과 커피 원두", dips: ["coffee", "yuja", "milksalt"] },
    yuja: { alt: "유자 도넛과 유자", dips: ["yuja", "milksalt", "black"] },
    black: { alt: "흑임자 도넛과 흑임자", dips: ["black", "milksalt", "yuja"] },
    milksalt: { alt: "소금 우유 도넛과 우유", dips: ["milksalt", "coffee", "black"] },
  };
  const dips = {
    coffee: { label: "COFFEE\nCHOCO", src: "images/pc_yourpicks_coffeechocodip.png" },
    yuja: { label: "YUJA", src: "images/pc_yourpicks_yuja%20(1).png" },
    milksalt: { label: "SALT\nMILK", src: "images/pc_yourpicks_milksaltdip.png" },
    black: { label: "BLACK\nSESAME", src: "images/pc_yourpicks_coffeechocodip.png" },
  };
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let artwork = photo.firstElementChild;
  const artworkTemplate = artwork.cloneNode(true);
  let activeFlavor = "coffee";
  let requestedFlavor = activeFlavor;
  let selection = 0;
  let photoMotion;
  let dipMotion;

  // 선택한 맛에 맞게 추천 소스 이미지와 이름을 갱신한다.
  function updatePickDips(keys) {
    dipSlots.forEach((slot, index) => {
      const key = keys[index];
      const image = slot.querySelector("img");
      const dip = dips[key];
      slot.dataset.dip = key;
      image.src = dip.src;
      slot.querySelector(".your-pick__dip-label").textContent = dip.label;
    });
  }

  // 선택한 이미지가 준비되면 메뉴 사진을 밀어 넣고 관련 추천 소스를 보여 준다.
  async function selectPick(flavor) {
    if (flavor === requestedFlavor) {
      return;
    }

    requestedFlavor = flavor;
    const request = ++selection;
    if (flavor === activeFlavor) {
      return;
    }

    const next = artworkTemplate.cloneNode(true);
    const mobileFlavor = flavor === "milksalt" ? "milk" : flavor;
    next.querySelector("source").srcset = `images/mobile_yourpicks_${mobileFlavor}.png`;
    const image = next.querySelector("img");
    image.alt = picks[flavor].alt;
    image.loading = "eager";
    image.src = `images/pc_yourpicks_${flavor}.png`;
    try {
      await image.decode();
      await photoMotion?.finished;
    } catch {
      if (request === selection) {
        requestedFlavor = activeFlavor;
      }
      return;
    }

    if (request !== selection) {
      return;
    }

    dipMotion?.cancel();
    const direction = flavors.indexOf(flavor) > flavors.indexOf(activeFlavor) ? 1 : -1;
    const previous = artwork;
    artwork = next;
    activeFlavor = flavor;
    for (const button of buttons) {
      button.setAttribute("aria-pressed", String(button.dataset.flavor === flavor));
    }
    updatePickDips(picks[flavor].dips);

    if (reducedMotion.matches) {
      photo.replaceChildren(next);
      return;
    }

    previous.setAttribute("aria-hidden", "true");
    photo.replaceChildren(previous, next);
    const slideTiming = { duration: 590, easing: "cubic-bezier(0.22, 1, 0.36, 1)" };
    previous.animate(
      [{ transform: "translateX(0)" }, { transform: `translateX(${-direction * 100}%)` }],
      { ...slideTiming, fill: "forwards" }
    );
    photoMotion = next.animate(
      [{ transform: `translateX(${direction * 100}%)` }, { transform: "translateX(0)" }],
      slideTiming
    );
    // 사진이 제자리에 도착하면 뒤에 남은 이전 이미지를 지운다.
    photoMotion.finished.then(() => previous.remove(), () => {});
    dipMotion = dipContent.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: 420, easing: "ease-out" });
  }

  // 버튼을 누르면 선택한 맛으로 전환한다.
  options.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-flavor]");
    if (button) {
      selectPick(button.dataset.flavor);
    }
  });
}

// 메뉴
const menuShowcase = document.querySelector(".menu-showcase");

if (menuShowcase) {
  if ("IntersectionObserver" in window) {
    menuShowcase.dataset.menuReveal = "pending";

    // MENU가 화면에 들어오면 제목과 제품을 한 번만 순서대로 표시한다.
    const menuRevealObserver = new IntersectionObserver(([entry], observer) => {
      if (entry.isIntersecting) {
        menuShowcase.dataset.menuReveal = "visible";
        observer.disconnect();
      }
    }, { rootMargin: "0px 0px -40px 0px" });
    menuRevealObserver.observe(menuShowcase);
  }

  // 터치나 펜으로 상품을 누르고 있는 동안 선택 효과를 보여준다.
  menuShowcase.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "mouse") {
      event.target.closest(".menu-showcase__trigger")?.setAttribute("data-menu-touch", "");
    }
  });

  // 손을 떼거나 스크롤로 전환하면 상품의 선택 효과를 초기화한다.
  function clearMenuTouch(event) {
    event.target.closest(".menu-showcase__trigger")?.removeAttribute("data-menu-touch");
  }

  menuShowcase.addEventListener("pointerup", clearMenuTouch);
  menuShowcase.addEventListener("pointercancel", clearMenuTouch);

  const transition = menuShowcase.closest(".menu-flavor-transition");
  const flavorPanel = transition?.querySelector(".monthly-flavor");

  if (flavorPanel && "ResizeObserver" in window) {
    // 메뉴의 실제 높이를 재서 짧은 화면에서도 마지막 카드까지 스크롤할 수 있게 한다.
    const menuHeightObserver = new ResizeObserver(([entry]) => {
      transition.style.setProperty("--menu-panel-height", `${entry.borderBoxSize[0].blockSize}px`);
      transition.dataset.scrollOverlap = "";
    });
    menuHeightObserver.observe(menuShowcase);

    // 키보드로 가려진 메뉴 카드에 초점을 두면 카드가 보이는 위치로 돌아간다.
    menuShowcase.addEventListener("focusin", (event) => {
      if (!event.target.matches(":focus-visible") || getComputedStyle(menuShowcase).position !== "sticky") {
        return;
      }

      const card = event.target.getBoundingClientRect();
      const panel = flavorPanel.getBoundingClientRect();
      if (card.bottom > panel.top && card.top < panel.bottom) {
        const sectionStart = window.scrollY + transition.getBoundingClientRect().top;
        const cardBottom = card.bottom - menuShowcase.getBoundingClientRect().top;
        window.scrollTo({ top: sectionStart + Math.max(0, cardBottom - window.innerHeight + 16), behavior: "instant" });
      }
    });
  }
}

// 이달의 맛
const monthlyFlavor = document.querySelector(".monthly-flavor");

if (monthlyFlavor) {
  const title = monthlyFlavor.querySelector(".monthly-flavor__title");
  const orbit = monthlyFlavor.querySelector(".monthly-flavor__orbit");
  const cards = [...orbit.querySelectorAll("button")];
  const status = monthlyFlavor.querySelector(".monthly-flavor__status");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const positions = ["front", "right", "back-right", "back-left", "left"];
  let activeIndex = cards.findIndex((card) => card.dataset.position === "front");
  let dragStart;
  let ignoreClickUntil = 0;

  // 가운데 한 곳에서 색종이와 별을 섹션 가장자리까지 퍼뜨린다.
  function playMonthlyFlavorConfetti(burst) {
    const horizontalReach = monthlyFlavor.clientWidth * 0.51;
    const verticalReach = monthlyFlavor.clientHeight * 0.49;
    const particleCount = 84;
    const particles = Array.from({ length: particleCount }, (_, index) => {
      const particle = document.createElement("span");
      const angle = index * 2 * Math.PI / particleCount;
      const spread = 0.44 + ((index * 7) % 19) * 0.031;
      const x = Math.cos(angle) * horizontalReach * spread;
      const y = Math.sin(angle) * verticalReach * spread;
      return { particle, x, y, index };
    });
    burst.append(...particles.map(({ particle }) => particle));

    const animations = particles.map(({ particle, x, y, index }) => particle.animate([
      { opacity: 0, transform: "translate(0, 0) scale(0.35)" },
      { opacity: 1, offset: 0.12 },
      { opacity: 0.9, transform: `translate(${x * 0.86}px, ${y * 0.88}px) rotate(125deg)`, offset: 0.54 },
      { opacity: 0, transform: `translate(${x}px, ${y + 26}px) rotate(${index % 2 ? 240 : 170}deg) scale(0.7)` }
    ], { duration: 1400 + (index % 4) * 95, easing: "ease-out" }));

    Promise.allSettled(animations.map((animation) => animation.finished)).then(() => {
      particles.forEach(({ particle }) => particle.remove());
    });
  }

  // 가운데 캐릭터와 두 원이 함께 한 번 튀도록 한다.
  function playMonthlyFlavorBounce(card) {
    if (!reducedMotion.matches && !card.hasAttribute("data-flavor-bounce")) {
      card.setAttribute("data-flavor-bounce", "");
    }
  }

  if ("IntersectionObserver" in window) {
    const confettiBurst = monthlyFlavor.querySelector(".monthly-flavor__burst");
    let hasPlayedConfetti = false;

    // 섹션 중앙이 보이면 한 번 터뜨리고 섹션을 벗어나야 다시 재생한다.
    const confettiObserver = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.target === monthlyFlavor && !entry.isIntersecting)) {
        hasPlayedConfetti = false;
        confettiBurst.replaceChildren();
        return;
      }

      if (!hasPlayedConfetti && !reducedMotion.matches
        && entries.some((entry) => entry.target === confettiBurst && entry.isIntersecting)) {
        hasPlayedConfetti = true;
        playMonthlyFlavorConfetti(confettiBurst);
      }
    }, { rootMargin: "-24px 0px" });
    confettiObserver.observe(monthlyFlavor);
    confettiObserver.observe(confettiBurst);

    monthlyFlavor.dataset.titleReveal = "pending";
    let firstReveal = true;

    // 제목이 화면 밖으로 나가면 다시 들어올 때 글씨 효과를 재생할 준비를 한다.
    const flavorTitleObserver = new IntersectionObserver((entries) => {
      const entry = entries.at(-1);
      if (!entry.isIntersecting) {
        monthlyFlavor.dataset.titleReveal = "pending";
        return;
      }

      if (entry.intersectionRatio < 0.65 || monthlyFlavor.dataset.titleReveal !== "pending") {
        return;
      }

      if (reducedMotion.matches) {
        delete monthlyFlavor.dataset.titleReveal;
      } else {
        monthlyFlavor.dataset.titleReveal = "writing";
        if (firstReveal) {
          playMonthlyFlavorBounce(cards[activeIndex]);
        }
      }
      firstReveal = false;
    }, { threshold: [0, 0.65] });

    flavorTitleObserver.observe(title);
  }

  // 글씨가 다 나타나면 가림 효과를 제거해 제목을 계속 보이게 한다.
  title.addEventListener("animationend", (event) => {
    if (event.animationName === "monthly-flavor-title-write" && monthlyFlavor.dataset.titleReveal === "writing") {
      delete monthlyFlavor.dataset.titleReveal;
    }
  });

  cards.forEach((card) => {
    // 마우스가 가운데 카드에 들어올 때만 애니메이션을 시작한다.
    card.addEventListener("pointerenter", (event) => {
      if (event.pointerType === "mouse" && card === cards[activeIndex] && !dragStart) {
        playMonthlyFlavorBounce(card);
      }
    });
  });

  // 작은 원이 안착하면 다음 호버에서 다시 재생할 수 있게 한다.
  orbit.addEventListener("animationend", (event) => {
    if (event.animationName === "monthly-flavor-badge-bounce") {
      event.target.closest(".monthly-flavor__card").removeAttribute("data-flavor-bounce");
    }
  });

  // 동작 줄이기를 켰을 때 진행 중인 효과를 초기화한다.
  reducedMotion.addEventListener("change", () => {
    if (reducedMotion.matches) {
      cards[activeIndex].removeAttribute("data-flavor-bounce");
      if (monthlyFlavor.dataset.titleReveal === "writing") {
        delete monthlyFlavor.dataset.titleReveal;
      }
    }
  });

  // 선택한 캐릭터를 가운데에 두고 나머지 캐릭터를 둘레에 배치한다.
  function showMonthlyFlavor(index) {
    const nextIndex = (index + cards.length) % cards.length;
    if (nextIndex === activeIndex) {
      playMonthlyFlavorBounce(cards[activeIndex]);
      return;
    }

    const moveFocus = document.activeElement === cards[activeIndex];
    cards[activeIndex].removeAttribute("data-flavor-bounce");
    activeIndex = nextIndex;
    cards.forEach((card, cardIndex) => {
      const offset = (cardIndex - activeIndex + cards.length) % cards.length;
      card.dataset.position = positions[offset];
      card.setAttribute("aria-pressed", String(offset === 0));
      card.tabIndex = offset === 0 ? 0 : -1;
    });
    playMonthlyFlavorBounce(cards[activeIndex]);

    if (moveFocus) {
      cards[activeIndex].focus({ preventScroll: true });
    }
    status.textContent = cards[activeIndex].getAttribute("aria-label");
  }

  // 누른 캐릭터를 가운데로 회전시킨다.
  orbit.addEventListener("click", (event) => {
    const index = cards.indexOf(event.target.closest(".monthly-flavor__card"));
    if (index >= 0 && (!event.detail || performance.now() >= ignoreClickUntil)) {
      showMonthlyFlavor(index);
    }
  });

  // 키보드 방향키로 이전 또는 다음 캐릭터를 선택한다.
  monthlyFlavor.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      showMonthlyFlavor(activeIndex + (event.key === "ArrowLeft" ? -1 : 1));
    }
  });

  // 마우스 왼쪽 버튼이나 손가락이 닿은 위치를 저장한다.
  orbit.addEventListener("pointerdown", (event) => {
    if (event.isPrimary && event.button === 0) {
      dragStart = { id: event.pointerId, x: event.clientX, y: event.clientY };
    }
  });

  // 가로로 끌기 시작하면 포인터를 붙잡고 캐릭터가 끄는 방향을 살짝 따라가게 한다.
  orbit.addEventListener("pointermove", (event) => {
    if (dragStart?.id !== event.pointerId || !(event.buttons & 1)) {
      return;
    }

    const dx = event.clientX - dragStart.x;
    const dy = event.clientY - dragStart.y;
    if (!orbit.hasAttribute("data-dragging")) {
      if (Math.abs(dx) <= Math.max(7, Math.abs(dy) * 1.4)) {
        return;
      }
      orbit.setPointerCapture(event.pointerId);
      orbit.dataset.dragging = "";
    }

    const shift = Math.max(-72, Math.min(72, dx * 0.38));
    orbit.style.setProperty("--flavor-drag-shift", `${shift}px`);
  });

  // 충분히 가로로 끌었으면 한 칸 회전하고 취소되면 원래 위치로 돌린다.
  function finishMonthlyFlavorDrag(event) {
    if (dragStart?.id !== event.pointerId) {
      return;
    }

    const dx = event.clientX - dragStart.x;
    const dy = event.clientY - dragStart.y;
    dragStart = null;
    delete orbit.dataset.dragging;
    orbit.style.removeProperty("--flavor-drag-shift");
    if (event.type === "pointerup" && Math.abs(dx) > Math.max(32, Math.abs(dy) * 1.4)) {
      ignoreClickUntil = performance.now() + 150;
      showMonthlyFlavor(activeIndex + (dx < 0 ? 1 : -1));
    }
  }

  orbit.addEventListener("pointerup", finishMonthlyFlavorDrag);
  orbit.addEventListener("pointercancel", finishMonthlyFlavorDrag);
}

// 지역 탐색
const localSearch = document.querySelector(".local-search");

if (localSearch) {
  const form = localSearch.querySelector(".local-search__form");
  const input = localSearch.querySelector(".local-search__input");
  const clear = localSearch.querySelector(".local-search__clear");
  const status = localSearch.querySelector(".local-search__status");
  const flavorCards = [...document.querySelectorAll(".monthly-flavor__card")];
  const regionSites = [
    { names: ["보성", "보성군"], url: "https://www.boseong.go.kr/www" },
    { names: ["이천", "이천시"], url: "https://www.icheon.go.kr/portal/index.do" },
    { names: ["강원", "강원도", "강원특별자치도"], url: "https://state.gwd.go.kr/portal/" },
    { names: ["부안", "부안군"], url: "https://www.buan.go.kr/index.buan?contentsSid=1" }
  ];

  // 입력이 바뀌면 지우기 버튼 상태를 갱신하고 지난 검색 결과를 지운다.
  input.addEventListener("input", () => {
    clear.disabled = input.value === "";
    status.textContent = "";
  });

  // 추천 키워드를 검색창에 넣고 바로 검색할 수 있도록 초점을 옮긴다.
  localSearch.querySelectorAll(".local-search__keywords button").forEach((button) => {
    button.addEventListener("click", () => {
      input.value = button.textContent.trim();
      clear.disabled = false;
      status.textContent = "";
      input.focus();
    });
  });

  // 검색어를 지우고 검색창으로 초점을 돌린다.
  form.addEventListener("reset", () => {
    clear.disabled = true;
    status.textContent = "";
    input.focus();
  });

  // 연결된 지역은 공식 홈페이지를 열고 그 외에는 이달의 맛에서 검색한다.
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const query = input.value.normalize("NFC").replace(/\s+/g, "");
    const region = regionSites.find(({ names }) => names.includes(query));

    if (region) {
      status.textContent = "";
      window.open(region.url, "_blank", "noopener,noreferrer");
      return;
    }

    const match = query && flavorCards.find((card) => {
      return card.getAttribute("aria-label").replace(/\s+/g, "").includes(query);
    });

    if (!match) {
      status.textContent = query ? "아직 소개한 맛 중에는 검색 결과가 없어요." : "지역이나 특산물을 입력해 주세요.";
      return;
    }

    status.textContent = "";
    match.click();
    match.focus({ preventScroll: true });
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    match.closest(".monthly-flavor").scrollIntoView({ behavior: reducedMotion ? "instant" : "smooth" });
  });

  if ("IntersectionObserver" in window) {
    // 검색창이 보일 때만 캐릭터가 움직이도록 한다.
    const observer = new IntersectionObserver(([entry]) => {
      localSearch.toggleAttribute("data-in-view", entry.isIntersecting);
    });
    observer.observe(form);
  } else {
    localSearch.setAttribute("data-in-view", "");
  }
}

// 뉴스 & 이벤트
const newsEvent = document.querySelector(".news-event");
const newsEventDialog = newsEvent?.querySelector(".news-event__dialog");

if (newsEventDialog?.showModal) {
  const posterFrame = newsEventDialog.querySelector(".news-event__poster");

  // 선택한 이벤트의 포스터 한 장만 팝업에 넣는다.
  newsEvent.addEventListener("click", (event) => {
    const row = event.target.closest(".news-event__row");
    if (!row || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) {
      return;
    }

    event.preventDefault();
    const poster = row.querySelector(".news-event__preview").cloneNode();
    poster.removeAttribute("class");
    poster.loading = "eager";
    poster.alt = row.querySelector(".news-event__name").textContent.trim();
    posterFrame.replaceChildren(poster);
    newsEventDialog.showModal();
  });

  // 팝업 바깥을 누르면 포스터를 닫는다.
  newsEventDialog.addEventListener("click", (event) => {
    if (event.target === newsEventDialog) {
      newsEventDialog.close();
    }
  });
}

// 영도 플래그십 매장 배너
const storeBanner = document.querySelector(".store-banner");

if (storeBanner) {
  const storeInfo = storeBanner.querySelector(".store-banner__dialog");

  // 오시는 길과 영업시간 안내를 연다.
  storeBanner.querySelector(".store-banner__button").addEventListener("click", () => {
    storeInfo.showModal();
  });
}

// 인스타그램
const storeInstagramTransition = document.querySelector(".store-instagram-transition");

if (storeBanner && storeInstagramTransition && "ResizeObserver" in window) {
  const instagramFeed = storeInstagramTransition.querySelector(".instagram-feed");
  const storeButton = storeBanner.querySelector(".store-banner__button");

  // 매장 배너의 높이를 기준으로 짧은 화면에서도 배너와 사진이 자연스럽게 겹치게 한다.
  const storeBannerHeightObserver = new ResizeObserver(([entry]) => {
    storeInstagramTransition.style.setProperty("--store-banner-height", `${entry.borderBoxSize[0].blockSize}px`);
    storeInstagramTransition.dataset.scrollOverlap = "";
  });
  storeBannerHeightObserver.observe(storeBanner);

  // 인스타그램에 가려진 매장 버튼에 키보드 초점이 가면 버튼이 보이는 위치로 돌아간다.
  storeButton.addEventListener("focus", () => {
    if (storeButton.matches(":focus-visible") && getComputedStyle(storeBanner).position === "sticky"
      && storeButton.getBoundingClientRect().bottom > instagramFeed.getBoundingClientRect().top) {
      storeInstagramTransition.scrollIntoView({ behavior: "instant" });
    }
  });
}

// 브랜드스토리 비주얼
const brandVisualCards = document.querySelector(".brand-visual__cards");

if (brandVisualCards && "IntersectionObserver" in window) {
  // 카드가 화면에 들어오는 순서대로 한 번씩 올라오는 효과를 적용한다.
  const brandVisualObserver = new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      }
    }
  });

  brandVisualCards.dataset.reveal = "";
  for (const card of brandVisualCards.querySelectorAll(".brand-visual__card")) {
    brandVisualObserver.observe(card);
  }
}

// 브랜드스토리 제조과정
const brandProcessRail = document.querySelector(".brand-process__rail");
const firstProcessCard = brandProcessRail?.querySelector(".brand-process__card");

if (brandProcessRail && firstProcessCard) {
  const compactProcessLayout = window.matchMedia("(max-width: 64em)");
  let processDrag = null;

  // 화면 크기에 맞춰 첫 카드의 시작 위치를 시안의 여백에 맞춘다.
  function alignProcessCards() {
    const inset = parseFloat(getComputedStyle(brandProcessRail).scrollPaddingInlineStart);
    const cardLeft = firstProcessCard.getBoundingClientRect().left;
    const railLeft = brandProcessRail.getBoundingClientRect().left;
    brandProcessRail.scrollLeft += cardLeft - railLeft - inset;
  }

  // 마우스를 놓거나 포인터가 취소되면 드래그 상태를 해제한다.
  function stopProcessDrag(event) {
    if (processDrag?.pointerId === event.pointerId) {
      processDrag = null;
      delete brandProcessRail.dataset.dragging;
    }
  }

  brandProcessRail.dataset.dragReady = "";
  alignProcessCards();
  compactProcessLayout.addEventListener("change", alignProcessCards);

  // 왼쪽 마우스 버튼을 누른 위치와 카드 줄의 스크롤 위치를 기록한다.
  brandProcessRail.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "mouse" || event.button !== 0
      || brandProcessRail.scrollWidth <= brandProcessRail.clientWidth) {
      return;
    }

    event.preventDefault();
    processDrag = { pointerId: event.pointerId, x: event.clientX, scrollLeft: brandProcessRail.scrollLeft };
    brandProcessRail.dataset.dragging = "";
    brandProcessRail.setPointerCapture(event.pointerId);
  });

  // 마우스가 움직인 거리만큼 카드 줄을 가로로 이동한다.
  brandProcessRail.addEventListener("pointermove", (event) => {
    if (processDrag?.pointerId === event.pointerId) {
      brandProcessRail.scrollLeft = processDrag.scrollLeft + processDrag.x - event.clientX;
    }
  });

  brandProcessRail.addEventListener("pointerup", stopProcessDrag);
  brandProcessRail.addEventListener("pointercancel", stopProcessDrag);
  brandProcessRail.addEventListener("lostpointercapture", stopProcessDrag);
}

// 브랜드스토리 도넛 특징
const doughnutFeatures = document.querySelector(".doughnut-features");

if (doughnutFeatures && "IntersectionObserver" in window) {
  const doughnutFeaturesThreshold = 0.2;

  // 도넛 특징이 화면에 들어오면 도넛과 설명의 등장 효과를 한 번만 시작한다.
  const doughnutFeaturesObserver = new IntersectionObserver(([entry], observer) => {
    if (entry.intersectionRatio >= doughnutFeaturesThreshold) {
      doughnutFeatures.dataset.reveal = "visible";
      observer.disconnect();
    }
  }, { threshold: doughnutFeaturesThreshold });

  doughnutFeatures.dataset.reveal = "pending";
  doughnutFeaturesObserver.observe(doughnutFeatures);
}

// 브랜드스토리 매장 위치
const brandLocationAddress = document.querySelector(".brand-location__address-text");
const brandLocationFrame = document.querySelector(".brand-location__frame");
const brandLocationPhoto = document.querySelector(".brand-location__photo");

if (brandLocationPhoto) {
  // 사진을 불러오지 못하면 현재 이미지 후보를 빼고 다음 사진을 사용한다.
  function retryBrandLocationPhoto() {
    const sources = brandLocationPhoto.parentElement.querySelectorAll("source");

    for (const source of sources) {
      if (new URL(source.srcset, document.baseURI).href === brandLocationPhoto.currentSrc) {
        source.remove();
        break;
      }
    }
  }

  brandLocationPhoto.addEventListener("error", retryBrandLocationPhoto);

  if (brandLocationPhoto.complete && !brandLocationPhoto.naturalWidth) {
    retryBrandLocationPhoto();
  }
}

if (brandLocationAddress && brandLocationFrame) {
  // 화면에 표시한 매장 주소를 내장 지도의 검색어로 사용한다.
  const destination = brandLocationAddress.textContent.trim();

  if (destination) {
    const mapUrl = new URL("https://www.google.com/maps");
    mapUrl.search = new URLSearchParams({ hl: "ko", q: destination, z: "17", output: "embed" });
    brandLocationFrame.src = mapUrl.href;
    brandLocationFrame.hidden = false;
  }
}

// 브랜드스토리 매장 위치 전환
const brandLocationTransition = document.querySelector(".brand-location-transition");

if (brandLocationTransition && doughnutFeatures && "ResizeObserver" in window) {
  // 도넛 특징의 높이를 기준으로 앞 섹션이 고정될 위치를 맞춘다.
  const doughnutFeaturesHeightObserver = new ResizeObserver(([entry]) => {
    const height = entry.borderBoxSize[0].blockSize;
    brandLocationTransition.style.setProperty("--doughnut-features-height", `${height}px`);
    brandLocationTransition.dataset.scrollOverlap = "";
  });

  doughnutFeaturesHeightObserver.observe(doughnutFeatures, { box: "border-box" });
}


// 이벤트 뉴스
const eventNewsPosterDialog = document.querySelector(".event-news__dialog");
const eventNewsPoster = eventNewsPosterDialog?.querySelector("img");

// 포스터 바깥의 배경을 누르면 팝업을 닫는다.
eventNewsPosterDialog?.addEventListener("click", (event) => {
  if (event.target === eventNewsPosterDialog) {
    eventNewsPosterDialog.close();
  }
});

document.querySelectorAll(".event-news__card").forEach((card) => {
  const posterButton = card.querySelector(".event-news__media");

  // 선택한 포스터를 팝업에 크게 표시한다.
  posterButton?.addEventListener("click", () => {
    eventNewsPoster.src = posterButton.querySelector("img").src;
    eventNewsPoster.alt = card.querySelector("h3").textContent;
    eventNewsPosterDialog.showModal();
  });

  // 마우스나 펜이 카드에 들어오면 호버 효과를 켠다.
  card.addEventListener("pointerenter", (event) => {
    if (event.pointerType !== "touch") {
      card.setAttribute("data-hover", "");
    }
  });

  // 포인터가 카드를 벗어나면 기본 상태로 돌린다.
  card.addEventListener("pointerleave", () => {
    card.removeAttribute("data-hover");
  });
});

// 이벤트 시즌 패키지
document.querySelectorAll(".event-packages__media").forEach((media) => {
  const motionAllowed = window.matchMedia("(prefers-reduced-motion: no-preference)");

  // 이미지 영역 안의 포인터 위치에 따라 상자를 양쪽 축으로 기울인다.
  media.addEventListener("pointermove", (event) => {
    if (event.pointerType === "touch" || !motionAllowed.matches) {
      return;
    }

    const bounds = media.getBoundingClientRect();
    const horizontal = (event.clientX - bounds.left) / bounds.width - 0.5;
    const vertical = (event.clientY - bounds.top) / bounds.height - 0.5;
    media.style.setProperty("--event-package-rotate-x", `${vertical * -24}deg`);
    media.style.setProperty("--event-package-rotate-y", `${horizontal * 28}deg`);
  });

  // 포인터가 영역을 벗어나거나 동작 설정이 바뀌면 기울기를 초기화한다.
  function resetPackageTilt() {
    media.style.removeProperty("--event-package-rotate-x");
    media.style.removeProperty("--event-package-rotate-y");
  }

  media.addEventListener("pointerleave", resetPackageTilt);
  media.addEventListener("pointercancel", resetPackageTilt);
  motionAllowed.addEventListener("change", resetPackageTilt);
});

// 상품 카드
const menuProductList = document.querySelector("[data-menu-products]");

if (menuProductList) {
  const grid = menuProductList.querySelector(".product-list__grid");
  const cardTemplate = menuProductList.querySelector(".product-list__card-template");
  const productType = menuProductList.dataset.menuProducts;
  const productTypes = {
    doughnut: { ko: "도넛", en: "Doughnut", lastPhotoSuffix: " (1)" },
    icecream: { ko: "아이스크림", en: "Ice Cream", lastPhotoSuffix: "" },
    dip: {
      ko: "딥", en: "Dip",
      flavors: [
        { ko: "제주 한라봉", en: "Jeju Hallabong", photo: "01 (3)", badge: "SEASON" },
        { ko: "봉래커피초코", en: "Bongrae Coffee Choco", photo: "02 (2)" },
        { ko: "영도소금우유", en: "Yeongdo Salt Milk", photo: "03 (2)" },
        { ko: "태종대유자", en: "Taejongdae Yuja", photo: "04 (2)" },
        { ko: "깡깡이흑임자", en: "Kangkang-i Black Sesame", photo: "05 (2)" },
      ],
    },
  };
  const product = productTypes[productType];
  const flavors = product.flavors ?? [
    { ko: "제주 한라봉", en: "Jeju Hallabong", photo: "01", badge: "SEASON" },
    { ko: "봉래 커피", en: "Bongrae Coffee", photo: "02", badge: "BEST" },
    { ko: "영도 소금 우유", en: "Yeongdo Salt Milk", photo: "03" },
    { ko: "태종대 유자", en: "Taejongdae Yuja", photo: "04" },
    { ko: "깡깡이 흑임자", en: "Kangkang-i Black Sesame", photo: `05${product.lastPhotoSuffix}` },
  ];

  // 상품명과 사진, 배지를 카드에 채워 목록에 표시한다.
  const cards = flavors.map(({ ko, en, photo, badge }) => {
    const card = cardTemplate.content.cloneNode(true);
    card.querySelector(".product-list__photo img").src = `images/pc_menu_${productType}${encodeURIComponent(photo)}.png`;
    card.querySelector(".product-list__name-ko").textContent = `${ko} ${product.ko}`;
    card.querySelector(".product-list__name-en").textContent = `${en} ${product.en}`;

    if (badge) {
      const badgeLabel = document.createElement("span");
      badgeLabel.className = "product-list__badge";
      badgeLabel.lang = "en";
      badgeLabel.textContent = badge;
      badgeLabel.dataset.badge = badge.toLowerCase();
      card.querySelector(".product-list__photo").after(badgeLabel);
    }

    return card;
  });

  grid.replaceChildren(...cards);

  // 한 번에 카드 한 장만 선택하고 같은 카드를 다시 누르면 선택을 푼다.
  grid.addEventListener("click", (event) => {
    const card = event.target.closest(".product-list__card");
    if (!card) {
      return;
    }

    const wasSelected = card.getAttribute("aria-pressed") === "true";
    grid.querySelector('[aria-pressed="true"]')?.setAttribute("aria-pressed", "false");
    card.setAttribute("aria-pressed", String(!wasSelected));
  });
}

// 도넛 디핑 페어링
const dipPairing = document.querySelector(".dip-pairing");

if (dipPairing) {
  const viewport = dipPairing.querySelector(".dip-pairing__viewport");
  const track = dipPairing.querySelector(".dip-pairing__track");
  const sequence = dipPairing.querySelector(".dip-pairing__sequence");
  const list = dipPairing.querySelector(".dip-pairing__list");
  const template = dipPairing.querySelector(".dip-pairing__template");
  const sauces = [
    { name: "봉래 커피초코 딥", image: "pc_menu_doughnut10.png" },
    { name: "영도 소금 우유 딥", image: "pc_menu_doughnut09.png" },
    { name: "태종대 유자 딥", image: "pc_menu_doughnut08.png" },
    { name: "깡깡이 흑임자 딥", image: "pc_menu_doughnut07.png" },
  ];

  // 도넛 앞뒤에 같은 소스 사진을 배치해 잠기는 부분을 가린다.
  const pairings = sauces.map(({ name, image }) => {
    const pairing = template.content.cloneNode(true);
    pairing.querySelector("button").setAttribute("aria-label", `도넛을 ${name}에 찍기`);
    pairing.querySelectorAll(".dip-pairing__sauce").forEach((sauce) => {
      sauce.src = `images/${image}`;
    });
    return pairing;
  });
  list.replaceChildren(...pairings);

  // 반복용 카드는 화면에만 복제해 키보드 순서와 읽기 목록에서 제외한다.
  function copyDipPairingList() {
    const copy = list.cloneNode(true);
    copy.setAttribute("aria-hidden", "true");
    copy.setAttribute("data-pairing-copy", "");
    copy.querySelectorAll("button").forEach((button) => {
      const item = document.createElement("span");
      item.className = button.className;
      item.append(...button.childNodes);
      button.replaceWith(item);
    });
    return copy;
  }

  let repeatCount = 0;

  // 뷰포트를 채우는 길이로 두 묶음을 맞추고 한 묶음만큼 반복해 이동한다.
  function syncDipPairingLoop() {
    const listWidth = list.getBoundingClientRect().width;
    if (!listWidth || !viewport.clientWidth) {
      return;
    }

    const repeats = Math.ceil(viewport.clientWidth / listWidth);
    track.style.setProperty("--dip-pairing-duration", `${listWidth * repeats / 55}s`);
    if (repeats === repeatCount) {
      return;
    }

    repeatCount = repeats;
    track.querySelectorAll("[data-pairing-copy]").forEach((copy) => copy.remove());
    const nextSequence = document.createElement("div");
    nextSequence.className = sequence.className;
    nextSequence.setAttribute("aria-hidden", "true");
    nextSequence.setAttribute("data-pairing-copy", "");

    for (let index = 0; index < repeats; index += 1) {
      if (index > 0) {
        sequence.append(copyDipPairingList());
      }
      nextSequence.append(copyDipPairingList());
    }
    track.append(nextSequence);
    track.setAttribute("data-loop-ready", "");
  }

  // 탭이나 클릭으로 도넛을 소스에 찍고 같은 조합을 다시 누르면 꺼낸다.
  track.addEventListener("click", (event) => {
    const item = event.target.closest(".dip-pairing__item");
    if (!item) {
      return;
    }

    const previous = track.querySelector("[data-dipped]");
    previous?.removeAttribute("data-dipped");
    if (previous?.matches("button")) {
      previous.setAttribute("aria-pressed", "false");
    }
    if (item !== previous) {
      item.setAttribute("data-dipped", "");
      if (item.matches("button")) {
        item.setAttribute("aria-pressed", "true");
      }
    }
  });

  const dipPairingResize = new ResizeObserver(syncDipPairingLoop);
  dipPairingResize.observe(viewport);
  dipPairingResize.observe(list);
  syncDipPairingLoop();
}

// 아이스크림 디핑소스 배너
const icecreamPour = document.querySelector(".icecream-pour");

if (icecreamPour) {
  const stage = icecreamPour.querySelector(".icecream-pour__stage");
  const target = stage.querySelector(".icecream-pour__target");
  const sauces = [...stage.querySelectorAll(".icecream-pour__sauce")];
  const scoops = [...target.querySelectorAll(".icecream-pour__scoop")];
  const ghost = icecreamPour.querySelector(".icecream-pour__ghost");
  const status = icecreamPour.querySelector(".icecream-pour__status");
  let gesture = null;

  // 현재 선택한 소스가 뿌려진 아이스크림 사진과 안내를 표시한다.
  function applyIcecreamSauce(button) {
    sauces.forEach((sauce) => sauce.setAttribute("aria-pressed", String(sauce === button)));
    scoops.forEach((scoop) => scoop.toggleAttribute("data-visible", scoop.dataset.scoop === button.dataset.topping));
    status.textContent = `${button.querySelector("span").textContent}을 추가했습니다.`;
  }

  // 이미지의 투명한 가장자리를 제외한 아이스크림 영역 안인지 확인한다.
  function isOverIcecream(event) {
    const bounds = target.getBoundingClientRect();
    return event.clientX >= bounds.left + bounds.width * 0.14
      && event.clientX <= bounds.right - bounds.width * 0.14
      && event.clientY >= bounds.top
      && event.clientY <= bounds.bottom - bounds.height * 0.1;
  }

  // 포인터 좌표를 기준으로 소스 이미지를 옮긴다.
  function moveIcecreamSauce(event) {
    if (gesture?.id !== event.pointerId) {
      return;
    }

    if (!gesture.dragging) {
      if (Math.hypot(event.clientX - gesture.x, event.clientY - gesture.y) < 7) {
        return;
      }

      gesture.dragging = true;
      const image = gesture.button.querySelector("img");
      ghost.src = image.currentSrc || image.src;
      ghost.dataset.topping = gesture.button.dataset.topping;
      ghost.style.inlineSize = `${image.getBoundingClientRect().width}px`;
      ghost.hidden = false;
      gesture.button.setAttribute("data-dragging", "");
    }

    ghost.style.left = `${event.clientX}px`;
    ghost.style.top = `${event.clientY}px`;
  }

  // 드래그가 끝나거나 취소되면 소스 이동 표시를 정리한다.
  function finishIcecreamSauce(event) {
    if (gesture?.id !== event.pointerId) {
      return;
    }

    const { button, dragging } = gesture;
    gesture = null;
    ghost.hidden = true;
    button.removeAttribute("data-dragging");

    if (event.type === "pointerup" && dragging && isOverIcecream(event)) {
      applyIcecreamSauce(button);
    }
  }

  // 마우스나 터치로 누른 소스가 버튼 밖에서도 포인터를 따라갈 수 있게 한다.
  stage.addEventListener("pointerdown", (event) => {
    const button = event.target.closest(".icecream-pour__sauce");
    if (!button || gesture || event.button !== 0) {
      return;
    }

    gesture = { id: event.pointerId, button, x: event.clientX, y: event.clientY, dragging: false };
    button.setPointerCapture(event.pointerId);
  });

  stage.addEventListener("pointermove", moveIcecreamSauce);
  stage.addEventListener("pointerup", finishIcecreamSauce);
  stage.addEventListener("pointercancel", finishIcecreamSauce);
  stage.addEventListener("lostpointercapture", finishIcecreamSauce);

}

// 도넛칩 제품 슬라이드
const chipProducts = document.querySelector(".chip-products");

if (chipProducts) {
  const list = chipProducts.querySelector(".chip-products__list");
  const caption = chipProducts.querySelector(".chip-products__caption");
  const [flavorLabel, typeLabel] = caption.querySelectorAll(".chip-products__name-en span");
  const koreanLabel = caption.querySelector(".chip-products__name-ko");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const mobileChipLayout = window.matchMedia("(max-width: 48em)");
  const products = [
    { en: "Hallabong", type: "Donut Chip", ko: "제주 한라봉 도넛칩", photo: "pc_menu_chip03 (2).png",
      size: [717, 645], bounds: [119, 24, 480, 590] },
    { en: "Taejongdae Yuja", type: "Donut Chip", ko: "태종대 유자 도넛칩", photo: "pc_menu_chip02 (1).png",
      size: [537, 684], bounds: [33, 41, 471, 606] },
    { en: "Bongrae Coffee", type: "Doughnut Chip", ko: "봉래커피 도넛칩", photo: "pc_menu_chip01 (2).png",
      size: [525, 759], bounds: [20, 64, 485, 611] },
    { en: "Yeongdo Salt Milk", type: "Donut Chip", ko: "영도 소금우유 도넛칩", photo: "pc_menu_chip04 (2).png",
      size: [525, 642], bounds: [23, 10, 478, 604] },
    { en: "Kangkang-i Black Sesame", type: "Donut Chip", ko: "깡깡이 흑임자 도넛칩", photo: "pc_menu_chip05 (1).png",
      size: [588, 711], bounds: [48, 42, 493, 607] },
  ];
  const middle = Math.floor(products.length / 2);
  let currentIndex = middle;
  let captionTimer;
  let manuallySelected = false;
  let swipeStart = null;

  // 상품마다 사진을 선택할 수 있는 버튼을 만든다.
  const slides = products.map(({ ko, photo, size, bounds }, index) => {
    const slide = document.createElement("li");
    const button = document.createElement("button");
    const image = document.createElement("img");
    slide.className = "chip-products__slide";
    button.className = "chip-products__button";
    button.type = "button";
    button.setAttribute("aria-label", ko);
    image.className = "chip-products__photo";
    image.src = `images/${encodeURIComponent(photo)}`;
    image.alt = "";
    image.decoding = "async";
    image.draggable = false;

    // 이미지의 투명 여백을 보정해 실제 포장 영역을 같은 크기로 배치한다.
    const [imageWidth, imageHeight] = size;
    const [left, top, width, height] = bounds;
    image.style.setProperty("--chip-photo-width-ratio", imageWidth / width);
    image.style.setProperty("--chip-photo-height-ratio", imageHeight / height);
    image.style.setProperty("--chip-photo-shift-x", `${-(left + width / 2) / imageWidth * 100}%`);
    image.style.setProperty("--chip-photo-shift-y", `${-(top + height / 2) / imageHeight * 100}%`);

    button.append(image);
    slide.append(button);

    // 클릭하거나 탭한 상품을 가운데에 놓고 자동 넘김을 멈춘다.
    button.addEventListener("click", () => {
      manuallySelected = true;
      showChipProduct(index);
    });

    return { slide, button };
  });
  list.replaceChildren(...slides.map(({ slide }) => slide));

  // 화면 중앙에 온 상품의 한글명과 영문명을 표시한다.
  function updateChipCaption() {
    const { en, type, ko } = products[currentIndex];
    flavorLabel.textContent = en;
    typeLabel.textContent = type;
    koreanLabel.textContent = ko;
    caption.removeAttribute("data-changing");
  }

  // 한 바퀴를 반복하는 상품 위치와 버튼 선택 상태를 갱신한다.
  function showChipProduct(index, animate = true) {
    if (animate && currentIndex === index) {
      return;
    }

    const previousIndex = currentIndex;
    currentIndex = index;
    slides.forEach(({ slide, button }, position) => {
      const slot = (position - currentIndex + middle + products.length) % products.length - middle;
      const previousSlot = (position - previousIndex + middle + products.length) % products.length - middle;
      slide.style.setProperty("--chip-slide-slot", slot);
      slide.toggleAttribute("data-current", slot === 0);
      slide.toggleAttribute("data-wrapping", animate && Math.abs(slot - previousSlot) > middle);
      button.setAttribute("aria-pressed", String(slot === 0));
      button.tabIndex = slot === 0 ? 0 : -1;
    });

    window.clearTimeout(captionTimer);
    if (animate && !reducedMotion.matches) {
      caption.setAttribute("data-changing", "");
      captionTimer = window.setTimeout(updateChipCaption, 560);
    } else {
      updateChipCaption();
    }
  }

  // 방향키로 선택한 제품을 가운데에 놓고 초점도 함께 옮긴다.
  list.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
      return;
    }

    event.preventDefault();
    manuallySelected = true;
    const direction = event.key === "ArrowLeft" ? -1 : 1;
    const index = (currentIndex + direction + products.length) % products.length;
    showChipProduct(index);
    slides[index].button.focus({ preventScroll: true });
  });

  // 모바일에서 마우스나 터치로 끌기 시작하면 슬라이드 밖에서도 포인터를 추적한다.
  list.addEventListener("pointerdown", (event) => {
    if (!mobileChipLayout.matches || swipeStart || !event.isPrimary || event.button !== 0) {
      return;
    }

    swipeStart = { id: event.pointerId, x: event.clientX, y: event.clientY };
    list.setPointerCapture(event.pointerId);
  });

  // 가로로 밀었을 때만 이전 또는 다음 칩으로 넘어간다.
  list.addEventListener("pointerup", (event) => {
    const start = swipeStart;
    if (start?.id !== event.pointerId) {
      return;
    }

    swipeStart = null;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dx) < 36 || Math.abs(dx) <= Math.abs(dy)) {
      return;
    }

    event.preventDefault();
    manuallySelected = true;
    const direction = dx < 0 ? 1 : -1;
    showChipProduct((currentIndex + direction + products.length) % products.length);
  });

  // 스크롤이나 포인터 캡처 해제로 드래그가 끝나면 시작 위치를 비운다.
  function cancelChipDrag(event) {
    if (swipeStart?.id === event.pointerId) {
      swipeStart = null;
    }
  }

  list.addEventListener("pointercancel", cancelChipDrag);
  list.addEventListener("lostpointercapture", cancelChipDrag);

  showChipProduct(middle, false);

  // 사용자가 조작 중이거나 모션 줄이기가 켜져 있으면 자동 넘김을 건너뛴다.
  window.setInterval(() => {
    if (manuallySelected || swipeStart || reducedMotion.matches || document.hidden ||
        list.matches(":hover") || list.contains(document.activeElement)) {
      return;
    }

    showChipProduct((currentIndex + 1) % products.length);
  }, 3600);
}

// 디핑소스 갤러리 제목
const dipGalleryTitle = document.querySelector(".dip-gallery__title");

if (dipGalleryTitle && "IntersectionObserver" in window &&
    window.matchMedia("(prefers-reduced-motion: no-preference)").matches) {
  dipGalleryTitle.dataset.reveal = "pending";

  // 제목이 화면에 들어오면 두 줄의 등장 효과를 한 번 재생한다.
  const galleryTitleObserver = new IntersectionObserver(([entry], observer) => {
    if (entry.intersectionRatio < 0.25) {
      return;
    }

    dipGalleryTitle.dataset.reveal = "visible";
    observer.disconnect();
  }, { threshold: 0.25 });

  galleryTitleObserver.observe(dipGalleryTitle);
}
