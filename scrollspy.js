/* ===== ПОДСВЕТКА АКТИВНОГО ПУНКТА МЕНЮ (SCROLLSPY) ===== */
$(function () {
  const $navLinks = $('.nav-links a');
  if (!$navLinks.length) return;

  function updateActiveNav() {
    const navHeight = $('.navbar').outerHeight() || 70;
    const scrollPos = $(window).scrollTop() + navHeight + 150;
    let $activeLink = null;

    $navLinks.each(function () {
      const href = $(this).attr('href');
      if (!href || !href.startsWith('#') || href.length <= 1) return;

      const $target = $(href);
      if (!$target.length) return;

      // Ищем родительскую секцию, даже если якорь стоит на заголовке внутри неё
      const $section = $target.closest('section, footer, .hero, .achievements, .skills, .feedback, .footer');
      const $block = $section.length ? $section : $target;

      if ($block.offset().top <= scrollPos) {
        $activeLink = $(this);
      }
    });

    // Если пользователь докрутил до самого низа страницы
    if ($(window).scrollTop() + $(window).height() >= $(document).height() - 15) {
      $activeLink = $navLinks.last();
    }

    $navLinks.removeClass('is-active');
    if ($activeLink) {
      $activeLink.addClass('is-active');
    }
  }

  $(window).on('scroll resize load', updateActiveNav);
  updateActiveNav();
});
