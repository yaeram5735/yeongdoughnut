// 헤더
const siteHeader = document.querySelector(".site-header");
const menuToggle = siteHeader?.querySelector(".site-header__toggle");
const siteNavigation = siteHeader?.querySelector(".site-header__nav");

if (menuToggle && siteNavigation) {
  const mobileLayout = window.matchMedia("(max-width: 48em)");

  // 모바일 메뉴를 닫고 필요한 경우 토글 버튼으로 초점을 돌린다.
  function closeMobileMenu(restoreFocus = false) {
    menuToggle.setAttribute("aria-expanded", "false");

    if (restoreFocus) {
      menuToggle.focus({ preventScroll: true });
    }
  }

  // 햄버거 버튼을 누를 때 메뉴를 여닫는다.
  menuToggle.addEventListener("click", () => {
    const isOpen = menuToggle.getAttribute("aria-expanded") === "true";
    menuToggle.setAttribute("aria-expanded", String(!isOpen));
  });

  // 모바일에서 메뉴 링크를 선택하면 펼쳐진 목록을 닫는다.
  siteNavigation.addEventListener("click", (event) => {
    if (mobileLayout.matches && event.target.closest("a")) {
      closeMobileMenu(true);
    }
  });

  // Escape 키로 열린 메뉴를 닫는다.
  siteHeader.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && menuToggle.getAttribute("aria-expanded") === "true") {
      event.preventDefault();
      closeMobileMenu(true);
    }
  });

  // 헤더 밖을 누르면 메뉴를 닫는다.
  document.addEventListener("click", (event) => {
    if (!siteHeader.contains(event.target)) {
      closeMobileMenu();
    }
  });

  // 화면 크기가 모바일 기준을 넘나들면 메뉴 상태를 초기화한다.
  mobileLayout.addEventListener("change", () => closeMobileMenu());
}

// 서브 페이지 본문
