// 굿즈 카테고리 필터
const shopProducts = document.querySelector(".sub4 .shop-products");
const shopFilters = document.querySelector(".sub4 .shop-products__filters");

if (shopProducts && shopFilters) {
  const buttons = shopFilters.querySelectorAll("[data-filter]");
  const products = shopProducts.querySelectorAll("[data-category]");
  const status = shopProducts.querySelector(".shop-products__status");

  // 선택한 카테고리와 일치하는 상품만 표시하고 결과 개수를 알린다.
  function selectShopCategory(event) {
    const selected = event.currentTarget;
    const category = selected.dataset.filter;
    let count = 0;

    for (const button of buttons) {
      button.setAttribute("aria-pressed", String(button === selected));
    }

    for (const product of products) {
      const matches = category === "all" || product.dataset.category === category;
      product.hidden = !matches;
      count += Number(matches);
    }

    status.textContent = `${count}개의 상품을 표시합니다.`;
  }

  for (const button of buttons) {
    button.addEventListener("click", selectShopCategory);
  }
  shopFilters.hidden = false;
}

// 굿즈 목록 화면 회전
if (shopProducts && window.matchMedia("(any-pointer: coarse)").matches) {
  const grid = shopProducts.querySelector(".shop-products__grid");
  const cards = grid.querySelectorAll(".shop-products__item");
  const portrait = window.matchMedia("(orientation: portrait)");
  const phoneLayout = window.matchMedia("(max-width: 48em) and (orientation: portrait), (max-width: 64em) and (orientation: landscape)");
  let previousPortrait = portrait.matches;
  let shopAnchor = null;
  let rotationScrollY = null;
  let anchorFrame = 0;

  // 현재 화면에서 보던 카드와 그 카드 안에서 보고 있던 위치를 기록한다.
  function rememberShopCard() {
    shopAnchor = null;
    if (window.scrollY <= 0) return;

    const viewportHeight = window.innerHeight;
    const readingLine = Math.min(96, viewportHeight * 0.4);
    const gridBounds = grid.getBoundingClientRect();
    if (gridBounds.top >= viewportHeight || gridBounds.bottom <= readingLine) return;

    for (const card of cards) {
      if (card.hidden) continue;
      const { top, bottom, height } = card.getBoundingClientRect();
      if (height <= 0 || bottom <= readingLine || top >= viewportHeight) continue;

      const screenOffset = Math.max(readingLine, top);
      shopAnchor = { card, screenOffset, cardProgress: (screenOffset - top) / height };
      return;
    }
  }

  // 화면 방향이 바뀌면 같은 카드가 새 화면의 보이는 위치에 오도록 한 번 맞춘다.
  function syncShopRotationAnchor() {
    anchorFrame = 0;
    const isPortrait = portrait.matches;
    const orientationChanged = isPortrait !== previousPortrait;
    previousPortrait = isPortrait;
    if (!phoneLayout.matches) {
      shopAnchor = null;
      rotationScrollY = null;
      return;
    }

    if (!orientationChanged) {
      // 회전 보정으로 발생한 스크롤은 다음 회전의 기준으로 다시 기록하지 않는다.
      if (rotationScrollY !== null && Math.abs(window.scrollY - rotationScrollY) <= 1) return;
      rotationScrollY = null;
      rememberShopCard();
      return;
    }

    rotationScrollY = null;
    if (!shopAnchor || shopAnchor.card.hidden) {
      shopAnchor = null;
      return;
    }

    const { card, screenOffset, cardProgress } = shopAnchor;
    const { top, height } = card.getBoundingClientRect();
    const visibleOffset = Math.min(screenOffset, Math.max(0, window.innerHeight - 32));
    const delta = top + height * cardProgress - visibleOffset;
    if (height <= 0) return;

    if (Math.abs(delta) > 1) window.scrollTo({ top: Math.round(window.scrollY + delta), behavior: "instant" });
    rotationScrollY = window.scrollY;
  }

  // 스크롤과 회전 이벤트가 겹쳐도 한 프레임에서 한 번만 카드 위치를 계산한다.
  function queueShopRotationAnchor() {
    if (anchorFrame) return;
    anchorFrame = window.requestAnimationFrame(syncShopRotationAnchor);
  }

  window.addEventListener("scroll", queueShopRotationAnchor, { passive: true });
  window.addEventListener("resize", queueShopRotationAnchor);
  portrait.addEventListener("change", queueShopRotationAnchor);
  // 필터로 목록이 바뀌면 현재 보이는 상품을 새 기준으로 삼는다.
  shopFilters?.addEventListener("click", () => {
    rotationScrollY = null;
    queueShopRotationAnchor();
  });
  queueShopRotationAnchor();
}
