/* ===== КАРУСЕЛЬ «МОИ ВЫПОЛНЕННЫЕ РАБОТЫ» + КОМПОНЕНТЫ BOOTSTRAP =====
   Bootstrap (bootstrap-custom.min.css + bootstrap.bundle.min.js) даёт здесь:
   Modal («Подробнее»), Tabs, Accordion, Toast и Tooltip. Если Bootstrap не загрузился,
   карусель продолжает работать, а кнопки «Подробнее» просто скрываются. */
(function () {
  const root = document.getElementById("worksCarousel");
  if (!root) return;

  const hasBS = typeof window.bootstrap !== "undefined";
  const viewport = root.querySelector(".works-viewport");
  const track = root.querySelector(".works-track");
  const slides = Array.from(track.children);
  const prevBtn = root.querySelector(".works-prev");
  const nextBtn = root.querySelector(".works-next");
  const dotsBox = root.querySelector(".works-dots");
  const counter = root.querySelector(".works-count");
  let index = 0;

  /* ---------- Tooltip: подсказки у точек, стрелок и значка DevTools ---------- */
  function addTip(el, text) {
    if (!hasBS) return;
    el.setAttribute("data-bs-title", text);
    const tip = new bootstrap.Tooltip(el, { container: "body", trigger: "hover focus", placement: "top" });
    el.addEventListener("click", function () { tip.hide(); });
  }

  /* ---------- Карусель ---------- */
  const dots = slides.map(function (slide, i) {
    const dot = document.createElement("button");
    dot.type = "button";
    dot.className = "works-dot";
    dot.setAttribute("aria-label", "Работа " + (i + 1) + " из " + slides.length);
    dot.addEventListener("click", function () { go(i); });
    dotsBox.appendChild(dot);
    addTip(dot, slide.getAttribute("aria-label").replace(":", " ·"));
    return dot;
  });
  addTip(prevBtn, "Предыдущая работа");
  addTip(nextBtn, "Следующая работа");
  document.querySelectorAll(".work-badge[data-bs-toggle='tooltip']").forEach(function (el) {
    if (hasBS) new bootstrap.Tooltip(el, { container: "body", trigger: "hover focus" });
  });

  function go(n) {
    index = (n + slides.length) % slides.length;     // по кругу
    track.style.transform = "translateX(" + (-index * 100) + "%)";

    slides.forEach(function (slide, i) {
      const active = i === index;
      slide.setAttribute("aria-hidden", active ? "false" : "true");
      if ("inert" in slide) slide.inert = !active;   // ссылки скрытых слайдов не берут фокус
    });
    dots.forEach(function (dot, i) {
      dot.classList.toggle("is-active", i === index);
      if (i === index) dot.setAttribute("aria-current", "true");
      else dot.removeAttribute("aria-current");
    });
    counter.textContent = (index + 1) + " / " + slides.length;
  }

  prevBtn.addEventListener("click", function () { go(index - 1); });
  nextBtn.addEventListener("click", function () { go(index + 1); });

  // стрелки клавиатуры, когда фокус на карусели
  root.addEventListener("keydown", function (e) {
    if (e.target !== root) return;
    if (e.key === "ArrowLeft") { e.preventDefault(); go(index - 1); }
    if (e.key === "ArrowRight") { e.preventDefault(); go(index + 1); }
  });

  // свайп на телефоне
  let sx = 0, sy = 0;
  viewport.addEventListener("touchstart", function (e) {
    sx = e.touches[0].clientX;
    sy = e.touches[0].clientY;
  }, { passive: true });
  viewport.addEventListener("touchend", function (e) {
    const dx = e.changedTouches[0].clientX - sx;
    const dy = e.changedTouches[0].clientY - sy;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) go(index + (dx < 0 ? 1 : -1));
  }, { passive: true });

  go(0);

  /* ---------- Modal + Tabs + Accordion + Toast ---------- */
  const modalEl = document.getElementById("workModal");
  if (!hasBS || !modalEl) {
    document.querySelectorAll(".work-more").forEach(function (b) { b.style.display = "none"; });
    return;
  }

  let tasks = [];
  try { tasks = JSON.parse(document.getElementById("worksTasks").textContent); } catch (e) {}

  const $ = function (id) { return document.getElementById(id); };
  const toastEl = $("workToast");

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function showToast(text) {
    $("workToastText").textContent = text;
    bootstrap.Toast.getOrCreateInstance(toastEl).show();
  }

  // копирование ссылки: Clipboard API, а если он недоступен, запасной способ
  function copyText(text) {
    function fallback() {
      const ta = el("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.cssText = "position:fixed;left:-9999px;top:0;";
      document.body.appendChild(ta);
      ta.select();
      let ok = false;
      try { ok = document.execCommand("copy"); } catch (e) {}
      ta.remove();
      showToast(ok ? "Ссылка скопирована" : "Не удалось скопировать, выделите ссылку вручную");
    }
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(
        function () { showToast("Ссылка скопирована"); },
        fallback
      );
    } else {
      fallback();
    }
  }

  function accordionItem(parent, key, title, items, open) {
    const item = el("div", "accordion-item");
    const head = el("h3", "accordion-header");
    const btn = el("button", "accordion-button" + (open ? "" : " collapsed"), title);
    btn.type = "button";
    btn.setAttribute("data-bs-toggle", "collapse");
    btn.setAttribute("data-bs-target", "#" + key);
    btn.setAttribute("aria-expanded", open ? "true" : "false");
    btn.setAttribute("aria-controls", key);
    head.appendChild(btn);

    const collapse = el("div", "accordion-collapse collapse" + (open ? " show" : ""));
    collapse.id = key;
    collapse.setAttribute("data-bs-parent", "#" + parent.id);
    const body = el("div", "accordion-body");
    const list = el("ul", "work-tasklist");
    items.forEach(function (t) { list.appendChild(el("li", "", t)); });
    body.appendChild(list);
    collapse.appendChild(body);

    item.appendChild(head);
    item.appendChild(collapse);
    parent.appendChild(item);
  }

  function fill(slide) {
    const n = Number(slide.getAttribute("data-work"));
    const data = tasks[n] || { main: [], extra: null };

    $("workModalLab").textContent = slide.querySelector(".work-body h3").textContent.split(" · ")[0];
    $("workModalTitle").textContent = slide.querySelector(".work-body h3").textContent.split(" · ").slice(1).join(" · ");

    // Accordion: задание
    const acc = $("workAccordion");
    acc.replaceChildren();
    accordionItem(acc, "workAcc1", "Основное задание", data.main, true);
    if (data.extra) accordionItem(acc, "workAcc2", "Дополнительное задание", data.extra, false);

    // Результат: описание и теги
    $("workResultText").textContent = slide.querySelector(".work-body > p").textContent;
    const tags = $("workResultTags");
    tags.replaceChildren();
    slide.querySelectorAll(".work-tags li").forEach(function (li) { tags.appendChild(el("li", "", li.textContent)); });

    // Ссылки: только внешние, с кнопкой «копировать»
    const links = $("workLinks");
    links.replaceChildren();
    const ext = Array.from(slide.querySelectorAll(".work-actions a[target='_blank']"));
    if (!ext.length) {
      links.appendChild(el("li", "work-empty", "Работа выполнена в DevTools (в консоли браузера), публичной страницы у неё нет."));
    }
    ext.forEach(function (a) {
      const row = el("li", "work-link-row");
      const text = el("div", "work-link-text");
      text.appendChild(el("strong", "", a.textContent.replace(/\s*↗\s*$/, "")));
      const url = el("a", "", a.href);
      url.href = a.href;
      url.target = "_blank";
      url.rel = "noopener";
      text.appendChild(url);

      const copy = el("button", "work-copy");
      copy.type = "button";
      copy.setAttribute("aria-label", "Копировать ссылку");
      copy.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
      copy.addEventListener("click", function () { copyText(a.href); });

      row.appendChild(text);
      row.appendChild(copy);
      links.appendChild(row);
    });
  }

  // кнопка «Подробнее» передаёт окну свой слайд через relatedTarget
  modalEl.addEventListener("show.bs.modal", function (e) {
    const slide = e.relatedTarget && e.relatedTarget.closest(".work-slide");
    if (slide) fill(slide);
    bootstrap.Tab.getOrCreateInstance($("workTabTask")).show();   // всегда начинаем с первой вкладки
  });
})();