/* ===== ЛИСА-ТАЛИСМАН ANNA.DEV =====
   Подключение: <script src="fox.js" defer></script> перед </body>.
   Всё внутри файла: стили, SVG и логика.

   Как лиса не мешает:
   - живёт в координатах СТРАНИЦЫ и прокручивается вместе с ней;
   - ходит только по свободным местам: строки текста, карточки, форма,
     фото и кнопки считаются препятствиями, путь заранее проверяется;
   - pointer-events: none: клики и выделение текста проходят сквозь неё;
   - z-index ниже шапки: меню и навигация всегда поверх;
   - кликабельна только сама фигурка, пустые углы рамки пропускают клики;
   - по клику на лису она садится и представляется (повторный клик закрывает реплику);
   - фокус в поле формы: лиса прячется;
   - кнопка слева внизу выключает лису (выбор запоминается);
   - на узких экранах (до 768px) места нет, лиса не показывается;
   - prefers-reduced-motion: лиса сидит на месте, реплика появляется по клику. */
(function () {
  "use strict";
  if (window.__annaFox) return;
  window.__annaFox = true;

  /* ---------- НАСТРОЙКИ ---------- */
  const INTRO_TEXT = "Привет! Я Фоксик, талисман этого сайта ✦";
  const TYPE_SPEED = 0.038;   // секунд на один символ реплики
  const INTRO_HOLD = 4.6;     // сколько секунд реплика висит после печати
  const STORE_KEY = "annaFoxOff";

  // что считается «основным» на странице: лиса обходит это стороной
  const TEXT_SEL = [
    ".hero h1", ".hero-description", ".section-title", ".section-text",
    ".feedback-lead", ".footer-text", ".footer-title", ".footer-links a",
    ".footer-bottom p", ".footer-top"
  ].join(",");
  const BOX_SEL = [
    ".hero-buttons .btn", ".photo-frame", ".flip-card", ".skill-card",
    ".tech-marquee", ".works-viewport", ".works-controls", ".feedback-form", ".footer-contact", ".footer-brand .nav-logo"
  ].join(",");

  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const narrow = window.matchMedia("(max-width: 768px)");

  /* ---------- 1. СТИЛИ ---------- */
  const css = `
.fox {
  --fox-w: 112px;
  --step: 0.66s;                 /* длительность одного цикла шага */
  position: absolute;            /* координаты страницы: лиса едет вместе со скроллом */
  left: 0;
  top: 0;
  z-index: 900;                  /* ниже шапки (1000), выше секций (1) */
  width: var(--fox-w);
  pointer-events: none;
  user-select: none;
  -webkit-user-select: none;
  opacity: 0;
  transition: opacity 0.6s ease;
  will-change: transform;
}
.fox.is-running { --step: 0.34s; }
.fox.is-on   { opacity: 1; }
.fox.is-away { opacity: 0; }
.fox.is-hop  { opacity: 0; }

/* кликабельна только фигурка (а не вся рамка): остальное пропускает клики */
.fox svg * { pointer-events: auto; cursor: pointer; }
.fox svg .shadow, .fox svg .tail-flash { pointer-events: none; }

.fox-flip {
  transform: scaleX(1);
  transform-origin: 50% 50%;
  transition: transform 0.25s ease;
}
.fox svg {
  display: block;
  width: 100%;
  height: auto;
  overflow: visible;
  filter: drop-shadow(0 0 5px rgba(137, 105, 240, 0.7))
          drop-shadow(0 0 14px rgba(91, 63, 208, 0.45));
}

/* две позы: стоя и сидя */
.fox .pose-sit { display: none; }
.fox.is-sitting .pose-stand { display: none; }
.fox.is-sitting .pose-sit {
  display: inline;
  transform-origin: 96px 140px;
  animation: fox-settle 0.4s ease-out;
}
@keyframes fox-settle { from { transform: translateY(5px) scaleY(0.9); } to { transform: none; } }

/* хвост виляет, по нему бегут «строки кода» */
.fox .tail      { transform-origin: 60px 86px; animation: fox-wag 2.6s ease-in-out infinite; }
.fox .tail-line { stroke-dasharray: 6 5; animation: fox-code 1.4s linear infinite; }
.fox .tail-flash{ opacity: 0; transform-origin: 30px 9px; animation: fox-flash 9s ease-in-out infinite; }
@keyframes fox-wag   { 0%, 100% { transform: rotate(-5deg); } 50% { transform: rotate(7deg); } }
@keyframes fox-code  { to { stroke-dashoffset: -22; } }
@keyframes fox-flash { 0%, 90%, 100% { opacity: 0; transform: scale(0.6); }
                       94% { opacity: 1; transform: scale(1.9); } }

/* голова чуть наклоняется, ухо подрагивает, глаз моргает */
.fox .head  { transform-origin: 140px 62px; animation: fox-tilt 7s ease-in-out infinite; }
.fox .ear-f { transform-origin: 159px 36px; animation: fox-ear 6s ease-in-out infinite; }
.fox .eye   { transform-origin: 161px 45px; animation: fox-blink 5s infinite; }
@keyframes fox-tilt  { 0%, 100% { transform: rotate(-3deg); } 50% { transform: rotate(2deg); } }
@keyframes fox-ear   { 0%, 88%, 100% { transform: rotate(0); } 91% { transform: rotate(-9deg); }
                       94% { transform: rotate(3deg); } 97% { transform: rotate(-4deg); } }
@keyframes fox-blink { 0%, 95%, 100% { transform: scaleY(1); } 97% { transform: scaleY(0.1); } }

.fox .gem  { animation: fox-glow 3s ease-in-out infinite; }
.fox .code { animation: fox-glow 3.6s ease-in-out infinite 0.8s; }
@keyframes fox-glow { 0%, 100% { opacity: 0.55; } 50% { opacity: 1; } }

/* ШАГ: каждая лапа идёт по очереди. У лап разные фазы (--ph), порядок как у
   настоящей лисы: задняя дальняя, передняя дальняя, задняя ближняя, передняя ближняя.
   Опорная фаза (лапа на земле, уходит назад) длится дольше, чем перенос (лапа поднята). */
.fox.is-walking .leg {
  animation: fox-step var(--step) linear infinite;
  animation-delay: calc(var(--step) * var(--ph) * -1);
}
.fox.is-walking .bob { animation: fox-bob calc(var(--step) / 2) ease-in-out infinite; }
@keyframes fox-step {
  0%   { transform: translateY(5px)  rotate(-30deg); }  /* лапа впереди, касается земли */
  29%  { transform: translateY(0)    rotate(-1deg);  }  /* лапа под корпусом */
  58%  { transform: translateY(5px)  rotate(28deg);  }  /* лапа ушла назад, отрывается */
  78%  { transform: translateY(-4px) rotate(0deg);   }  /* лапа поднята и несётся вперёд */
  100% { transform: translateY(5px)  rotate(-30deg); }
}
@keyframes fox-bob { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-1.5px); } }

/* галочка или «!» над головой, когда лиса «нашла ошибку» */
.fox-spark {
  position: absolute;
  top: -4%;
  font: 700 20px/1 'Inter', Arial, sans-serif;
  color: #22D3EE;
  text-shadow: 0 0 8px rgba(34, 211, 238, 0.9), 0 0 16px rgba(185, 168, 255, 0.7);
  opacity: 0;
}

/* реплика-представление */
.fox-bubble {
  position: absolute;
  bottom: 100%;
  left: 0;
  width: 230px;
  margin-bottom: 6px;
  padding: 11px 14px;
  border-radius: 14px;
  color: #EAE6FF;
  background: rgba(10, 7, 32, 0.93);
  border: 1px solid rgba(185, 168, 255, 0.55);
  box-shadow: 0 8px 28px rgba(5, 3, 15, 0.45), 0 0 18px rgba(124, 107, 214, 0.4);
  font: 500 13px/1.5 'Inter', Arial, sans-serif;
  opacity: 0;
  transform: translateY(6px) scale(0.96);
  transform-origin: var(--arrow, 50%) 100%;
  transition: opacity 0.3s ease, transform 0.3s ease;
}
.fox-bubble.is-open { opacity: 1; transform: none; }
.fox-bubble.is-below {                                  /* реплика под лисой, если сверху нет места */
  bottom: auto;
  top: 100%;
  margin: 6px 0 0;
  transform-origin: var(--arrow, 50%) 0;
}
.fox-bubble .ghost { visibility: hidden; }              /* занимает место под весь текст */
.fox-bubble .typed { position: absolute; left: 14px; right: 14px; top: 11px; }
.fox-bubble::after {                                    /* хвостик к голове */
  content: "";
  position: absolute;
  top: 100%;
  left: var(--arrow, 50%);
  width: 10px;
  height: 10px;
  margin: -5px 0 0 -5px;
  transform: rotate(45deg);
  background: rgba(10, 7, 32, 0.93);
  border-right: 1px solid rgba(185, 168, 255, 0.55);
  border-bottom: 1px solid rgba(185, 168, 255, 0.55);
}
.fox-bubble.is-below::after {
  top: auto;
  bottom: 100%;
  margin: 0 0 -5px -5px;
  border: 0;
  border-left: 1px solid rgba(185, 168, 255, 0.55);
  border-top: 1px solid rgba(185, 168, 255, 0.55);
}

/* кнопка-выключатель */
.fox-toggle {
  position: fixed;
  left: 14px;
  bottom: 14px;
  z-index: 901;
  width: 38px;
  height: 38px;
  padding: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 12px;
  border: 1px solid rgba(185, 168, 255, 0.5);
  background: rgba(10, 7, 32, 0.82);
  color: #B9A8FF;
  cursor: pointer;
  opacity: 0.7;
  transition: opacity 0.25s ease, color 0.25s ease, border-color 0.25s ease, box-shadow 0.25s ease;
}
.fox-toggle:hover,
.fox-toggle:focus-visible {
  opacity: 1;
  color: #ffffff;
  border-color: rgba(214, 204, 255, 0.9);
  box-shadow: 0 0 16px rgba(167, 120, 255, 0.7);
}
.fox-toggle svg { width: 20px; height: 20px; }
.fox-toggle .slash { display: none; }
.fox-toggle.is-off svg > *:not(.slash) { opacity: 0.45; }
.fox-toggle.is-off .slash { display: block; }

@media (max-width: 768px) {
  .fox, .fox-toggle { display: none !important; }       /* на телефонах места нет */
}
@media (prefers-reduced-motion: reduce) {
  .fox *, .fox-flip { animation: none !important; transition: none !important; }
}
@media print {
  .fox, .fox-toggle { display: none !important; }
}
`;

  const style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);

  /* ---------- 2. ЛИСА (SVG, смотрит вправо) ---------- */
  const rim = 'stroke="#8F7FE8" stroke-opacity="0.8" stroke-width="1" stroke-linejoin="round"';

  const TAIL = `
    <g class="tail">
      <path d="M58 98 C28 104 2 84 6 52 C8 34 16 18 30 8 C28 26 26 44 36 54 C44 62 54 68 62 76 Z"
            fill="url(#foxTail)" ${rim}/>
      <path class="tail-line" d="M60 87 C34 90 14 74 20 50 C23 36 26 22 30 10"
            fill="none" stroke="#22D3EE" stroke-width="1.5" stroke-linecap="round"/>
      <path class="tail-line" d="M58 94 C28 98 8 78 11 54 C12 40 18 26 28 14"
            fill="none" stroke="#22D3EE" stroke-width="1.2" stroke-linecap="round" opacity="0.7"/>
      <circle class="tail-flash" cx="30" cy="9" r="7" fill="url(#foxFlash)"/>
    </g>`;

  const HEAD = `
    <g class="head">
      <path d="M138 40 L135 15 L152 33 Z" fill="url(#foxEar)" ${rim}/>
      <path d="M139 36 L138 23 L147 32 Z" fill="#EAE6FF" opacity="0.85"/>
      <path d="M132 50 C132 38 142 32 154 34 C164 35 172 42 182 50 C186 53 186 57 182 59 C174 64 166 66 158 66 C146 68 134 62 132 50 Z"
            fill="url(#foxHead)" ${rim}/>
      <path d="M158 50 C166 45 177 48 183 53 C187 56 186 59 182 60 C174 65 166 67 158 66 C155 60 155 54 158 50 Z" fill="#EAE6FF"/>
      <circle cx="184" cy="54.5" r="3" fill="#0A0720"/>
      <path d="M181 59 C177 62 172 62 168 60" fill="none" stroke="#5B3FD0" stroke-width="0.9" stroke-linecap="round"/>
      <g class="ear-f">
        <path d="M150 34 L157 9 L168 37 Z" fill="url(#foxEar)" ${rim}/>
        <path d="M153 33 L157 19 L163 34 Z" fill="#EAE6FF" opacity="0.85"/>
      </g>
      <circle cx="161" cy="45" r="6" fill="#22D3EE" opacity="0.18"/>
      <g class="eye">
        <ellipse cx="161" cy="45" rx="3.6" ry="3.2" fill="url(#foxEye)"/>
        <ellipse cx="161.8" cy="45" rx="1" ry="2.6" fill="#0A0720"/>
        <circle cx="160.2" cy="43.8" r="0.9" fill="#ffffff"/>
      </g>
    </g>`;

  // ph: фаза лапы в цикле шага (0, .25, .5, .75: четыре такта)
  const leg = (cls, hipX, ph, extra) =>
    `<g class="leg ${cls}" style="transform-origin:${hipX}px 98px;--ph:${ph}" ${extra || ""}>
       <rect x="${hipX - 4.5}" y="94" width="9" height="46" rx="4.5" fill="url(#foxPaw)" ${rim}/>
     </g>`;

  const FOX_SVG = `
<svg viewBox="0 0 196 150" xmlns="http://www.w3.org/2000/svg" focusable="false">
  <defs>
    <linearGradient id="foxBody" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#32246E"/><stop offset="1" stop-color="#150D38"/>
    </linearGradient>
    <linearGradient id="foxHead" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#2E2166"/><stop offset="1" stop-color="#1A1142"/>
    </linearGradient>
    <linearGradient id="foxTail" gradientUnits="userSpaceOnUse" x1="60" y1="92" x2="28" y2="8">
      <stop offset="0" stop-color="#1E1550"/><stop offset="0.5" stop-color="#4B33B0"/><stop offset="1" stop-color="#CBBEFF"/>
    </linearGradient>
    <linearGradient id="foxEar" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#B9A8FF"/><stop offset="0.38" stop-color="#8969F0"/><stop offset="0.65" stop-color="#2A1E5C"/><stop offset="1" stop-color="#1C1444"/>
    </linearGradient>
    <linearGradient id="foxPaw" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#1C1444"/><stop offset="0.6" stop-color="#2A1E5C"/><stop offset="0.9" stop-color="#8F7BF0"/><stop offset="1" stop-color="#C9BBFF"/>
    </linearGradient>
    <linearGradient id="foxPawH" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#2A1E5C"/><stop offset="0.7" stop-color="#8F7BF0"/><stop offset="1" stop-color="#C9BBFF"/>
    </linearGradient>
    <radialGradient id="foxFlash">
      <stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#ffffff" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="foxEye" cx="0.4" cy="0.4" r="0.7">
      <stop offset="0" stop-color="#A5F3FF"/><stop offset="1" stop-color="#22D3EE"/>
    </radialGradient>
  </defs>

  <!-- тень на земле -->
  <ellipse class="shadow" cx="96" cy="142" rx="62" ry="5" fill="#05030F" opacity="0.3"/>

  <!-- ПОЗА: СТОИТ / ИДЁТ -->
  <g class="pose-stand">
   <g class="bob">
    ${leg("leg-far-back",  80, 0,    'opacity="0.72"')}
    ${leg("leg-far-front", 122, 0.25, 'opacity="0.72"')}

    ${TAIL}

    <path d="M52 90 C50 72 70 62 94 62 C110 62 122 62 134 58 L150 80 C150 96 140 106 124 106 L80 108 C62 108 53 100 52 90 Z"
          fill="url(#foxBody)" ${rim}/>
    <path d="M140 66 C152 66 156 78 150 92 C146 102 136 106 126 105 C132 96 134 82 140 66 Z" fill="#EAE6FF"/>
    <path class="code" d="M76 70 H88 V76 H98 V70 H110 V75 H120" fill="none" stroke="#22D3EE" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>
    <path class="code" d="M70 83 H80 V89 H94 V83 H104" fill="none" stroke="#22D3EE" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round" opacity="0.8"/>

    ${leg("leg-near-back",  66, 0.5)}
    ${leg("leg-near-front", 132, 0.75)}

    ${HEAD}

    <path d="M138 63 C144 73 154 72 158 65" fill="none" stroke="#D6D2F2" stroke-width="2.4" stroke-linecap="round"/>
    <path class="gem" d="M149 71 L153 76 L149 83 L145 76 Z" fill="#8969F0" stroke="#EAE6FF" stroke-width="0.8" stroke-linejoin="round"/>
   </g>
  </g>

  <!-- ПОЗА: СИДИТ -->
  <g class="pose-sit">
    <g transform="translate(-6,36)">${TAIL}</g>

    <rect x="141" y="100" width="9" height="40" rx="4.5" fill="url(#foxPaw)" ${rim} opacity="0.72"/>

    <path d="M50 138 C46 108 62 84 90 70 C104 62 116 56 126 48 L146 66 C148 92 140 122 124 138 Z"
          fill="url(#foxBody)" ${rim}/>
    <path d="M130 52 C144 54 152 70 148 92 C146 108 138 122 126 130 C130 110 130 76 130 52 Z" fill="#EAE6FF"/>
    <path class="code" d="M62 120 H74 V114 H86 V106 H98 V100" fill="none" stroke="#22D3EE" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/>

    <ellipse cx="82" cy="116" rx="30" ry="22" fill="url(#foxBody)" ${rim}/>
    <rect x="88" y="131" width="30" height="9" rx="4.5" fill="url(#foxPawH)" ${rim}/>

    <rect x="130" y="100" width="9" height="40" rx="4.5" fill="url(#foxPaw)" ${rim}/>

    <g transform="translate(-6,-8)">${HEAD}</g>

    <path d="M128 54 C134 66 144 66 148 58" fill="none" stroke="#D6D2F2" stroke-width="2.4" stroke-linecap="round"/>
    <path class="gem" d="M139 64 L143 69 L139 76 L135 69 Z" fill="#8969F0" stroke="#EAE6FF" stroke-width="0.8" stroke-linejoin="round"/>
  </g>
</svg>`;

  const root = document.createElement("div");
  root.className = "fox";
  root.setAttribute("aria-hidden", "true");
  root.title = "Нажми, чтобы познакомиться";
  root.innerHTML =
    '<div class="fox-flip">' + FOX_SVG + "</div>" +
    '<div class="fox-bubble"><span class="ghost"></span><span class="typed"></span></div>';
  const flip = root.firstChild;
  const bubble = root.querySelector(".fox-bubble");
  const bubbleGhost = bubble.querySelector(".ghost");
  const bubbleTyped = bubble.querySelector(".typed");
  bubbleGhost.textContent = INTRO_TEXT;
  document.body.appendChild(root);

  /* ---------- 3. КНОПКА-ВЫКЛЮЧАТЕЛЬ ---------- */
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "fox-toggle";
  toggle.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M4 4 L9 8 H15 L20 4 V13 C20 18 16 21 12 21 C8 21 4 18 4 13 Z"/>' +
    '<path d="M9 14 H9.01 M15 14 H15.01"/>' +
    '<line class="slash" x1="3" y1="3" x2="21" y2="21"/></svg>';
  document.body.appendChild(toggle);

  let userOff = false;
  try { userOff = localStorage.getItem(STORE_KEY) === "1"; } catch (e) {}

  function syncToggle() {
    toggle.classList.toggle("is-off", userOff);
    toggle.setAttribute("aria-pressed", String(!userOff));
    toggle.setAttribute("aria-label", userOff ? "Показать лису" : "Скрыть лису");
    toggle.title = userOff ? "Показать лису" : "Скрыть лису";
  }
  syncToggle();

  /* ---------- 4. КАРТА СВОБОДНЫХ МЕСТ ---------- */
  // Препятствия хранятся в координатах страницы: {l, t, r, b}
  const NAV = 72;          // шапка
  const PAD = 10;
  const BW = 230, BH = 92; // размер реплики
  const rand = (a, b) => Math.random() * (b - a) + a;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const vw = () => document.documentElement.clientWidth;

  let obs = [];
  let docH = 0;
  let fw = 112, fh = 86;   // размер лисы

  function measure() {
    fw = root.offsetWidth || fw;
    fh = root.offsetHeight || fh;
  }

  function rebuild() {
    const ox = window.pageXOffset, oy = window.pageYOffset;
    const list = [];
    const add = function (r, pad) {
      if (r.width < 2 || r.height < 2) return;
      list.push({ l: r.left + ox - pad, t: r.top + oy - pad, r: r.right + ox + pad, b: r.bottom + oy + pad });
    };

    // контейнеры: прямоугольник элемента целиком
    document.querySelectorAll(BOX_SEL).forEach(function (el) {
      add(el.getBoundingClientRect(), el.classList.contains("photo-frame") ? 22 : 10);
    });

    // текст: только реальные строки (а не весь блок), чтобы не терять свободное место сбоку
    const range = document.createRange();
    document.querySelectorAll(TEXT_SEL).forEach(function (el) {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let node;
      while ((node = walker.nextNode())) {
        if (!node.nodeValue.trim()) continue;
        range.selectNodeContents(node);
        const rects = range.getClientRects();
        for (let i = 0; i < rects.length; i++) add(rects[i], 10);
      }
    });

    obs = list;
    docH = document.documentElement.scrollHeight;
    measure();
  }

  // зона, где лису видно: экран без шапки
  function viewRegion() {
    const top = window.pageYOffset + NAV + 4;
    return { top: top, bottom: window.pageYOffset + window.innerHeight };
  }

  // «ноги и корпус» лисы: без ушей сверху и пушистых краёв
  function hitBox(px, py) {
    return { l: px + fw * 0.14, r: px + fw * 0.86, t: py + fh * 0.2, b: py + fh };
  }

  function areaOf(a) {
    let s = 0;
    for (let i = 0; i < obs.length; i++) {
      const o = obs[i];
      const w = Math.min(a.r, o.r) - Math.max(a.l, o.l);
      if (w <= 0) continue;
      const h = Math.min(a.b, o.b) - Math.max(a.t, o.t);
      if (h > 0) s += w * h;
    }
    return s;
  }

  const overlap = (px, py) => areaOf(hitBox(px, py));
  const blocked = (px, py) => overlap(px, py) > 0;

  function blockedPath(x0, y0, x1, y1) {
    const dist = Math.hypot(x1 - x0, y1 - y0);
    const n = Math.max(1, Math.ceil(dist / 8));
    for (let i = 1; i <= n; i++) {
      const t = i / n;
      if (blocked(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t)) return true;
    }
    return false;
  }

  function limits() {
    return {
      minX: PAD, maxX: Math.max(PAD, vw() - fw - PAD),
      minY: NAV + PAD, maxY: Math.max(NAV + PAD, docH - fh - PAD)
    };
  }

  // область, в которой лиса целиком видна на экране
  function visibleBox() {
    const L = limits(), r = viewRegion();
    return {
      minX: L.minX, maxX: L.maxX,
      minY: Math.max(L.minY, r.top), maxY: Math.min(L.maxY, r.bottom - fh - 4)
    };
  }

  function anyFree() {
    const v = visibleBox();
    if (v.maxY < v.minY) return null;
    for (let i = 0; i < 120; i++) {
      const px = rand(v.minX, v.maxX), py = rand(v.minY, v.maxY);
      if (!blocked(px, py)) return { x: px, y: py };
    }
    return null;
  }

  function nearestFree(x, y) {
    const L = limits();
    for (let r = 16; r <= 420; r += 16) {
      for (let k = 0; k < 18; k++) {
        const a = (k / 18) * Math.PI * 2;
        const px = clamp(x + Math.cos(a) * r, L.minX, L.maxX);
        const py = clamp(y + Math.sin(a) * r, L.minY, L.maxY);
        if (!blocked(px, py)) return { x: px, y: py };
      }
    }
    return null;
  }

  // реплика над лисой (или под ней, если сверху мало места); центр можно сдвигать вбок
  function bubbleRect(px, py, off, below) {
    const cx = clamp(px + fw / 2 + (off || 0), PAD + BW / 2, vw() - PAD - BW / 2);
    if (below) {
      const t = py + fh + 6;
      return { l: cx - BW / 2, r: cx + BW / 2, t: t, b: t + BH };
    }
    const b = py - 4;
    return { l: cx - BW / 2, r: cx + BW / 2, t: b - BH, b: b };
  }

  // где реплика меньше всего закроет страницу (и не уйдёт под шапку или за край экрана)
  function bestBubble(px, py) {
    const r = viewRegion();
    let best = null;
    [false, true].forEach(function (below) {
      const rc = bubbleRect(px, py, 0, below);
      if (rc.t < r.top || rc.b > r.bottom) return;
      [0, -70, 70, -120, 120, -170, 170, -215, 215].forEach(function (off) {
        const sc = areaOf(bubbleRect(px, py, off, below));
        if (!best || sc < best.score) best = { off: off, below: below, score: sc };
      });
    });
    return best || { off: 0, below: false, score: 0 };
  }

  /* ---------- 5. СОСТОЯНИЕ И ДВИЖЕНИЕ ---------- */
  let placed = false;        // лиса уже появилась на странице
  let booted = false;
  let away = false;          // человек печатает в форме
  let teleporting = false;
  let x = 0, y = 0, tx = 0, ty = 0;
  let dir = 1, speed = 0;
  let mode = "idle";         // idle | walk | sit | intro
  let idleUntil = 0, last = 0, rafId = null;
  let placeT = 0, checkT = 0, offT = 0, sitT = 0, sitDur = 0, introT = 0;
  let introduced = false;    // знакомство уже было хотя бы раз
  let typedN = -1, introOff = 0, introBelow = false;

  function place() {
    root.style.transform = "translate3d(" + x.toFixed(1) + "px," + y.toFixed(1) + "px,0)";
  }

  function setFacing(dx) {
    if (Math.abs(dx) < 4) return;
    dir = dx > 0 ? 1 : -1;
    flip.style.transform = dir < 0 ? "scaleX(-1)" : "scaleX(1)";
  }

  function spark() {
    const el = document.createElement("span");
    const warn = Math.random() < 0.3;
    el.className = "fox-spark";
    el.textContent = warn ? "!" : "✓";
    if (warn) el.style.color = "#FF7AC8";
    el.style.left = (dir > 0 ? 72 : 14) + "%";
    root.appendChild(el);
    const done = function () { el.remove(); };
    if (el.animate) {
      el.animate(
        [
          { transform: "translateY(0)", opacity: 0 },
          { opacity: 1, offset: 0.25 },
          { transform: "translateY(-26px)", opacity: 0 }
        ],
        { duration: 1700, easing: "ease-out" }
      ).finished.then(done, done);
    } else {
      done();
    }
  }

  /* --- реплика --- */
  function openBubble(fullText) {
    const cx = clamp(x + fw / 2 + introOff, PAD + BW / 2, vw() - PAD - BW / 2);
    const left = cx - BW / 2 - x;
    const headX = (dir > 0 ? 0.76 : 0.24) * fw;
    bubble.style.left = left + "px";
    bubble.style.setProperty("--arrow", clamp(headX - left, 20, BW - 20) + "px");
    bubble.classList.toggle("is-below", introBelow);
    bubbleTyped.textContent = fullText ? INTRO_TEXT : "";
    typedN = fullText ? INTRO_TEXT.length : 0;
    bubble.classList.add("is-open");
  }
  function closeBubble() { bubble.classList.remove("is-open"); }

  /* --- переходы между состояниями --- */
  function interruptIntro() {
    if (mode === "intro") closeBubble();
  }

  function go(px, py, spd, run) {
    interruptIntro();
    root.classList.remove("is-sitting");
    tx = px; ty = py;
    speed = spd * (fw / 112);
    mode = "walk";
    setFacing(px - x);
    root.classList.add("is-walking");
    root.classList.toggle("is-running", !!run);
  }

  function standUp(now) {
    root.classList.remove("is-sitting");
    mode = "idle";
    idleUntil = now + rand(700, 1600);
  }

  function startIntro() {
    mode = "intro";
    introT = 0;
    introduced = true;
    root.classList.add("is-sitting");
    openBubble(false);
  }

  function rest(now) {
    root.classList.remove("is-walking", "is-running");
    if (Math.random() < 0.38) {                    // иногда просто присаживается передохнуть
      mode = "sit";
      sitT = 0;
      sitDur = rand(4, 8);
      root.classList.add("is-sitting");
      return;
    }
    mode = "idle";
    idleUntil = now + rand(2200, 5500);
    if (!introduced || Math.random() < 0.5) spark();   // пока не познакомились, мигает чаще: «нажми на меня»
  }

  // плавно исчезнуть, появиться в другом месте
  function teleport(px, py, cb) {
    interruptIntro();
    teleporting = true;
    root.classList.remove("is-walking", "is-running");
    root.classList.add("is-hop");
    setTimeout(function () {
      x = px; y = py;
      place();
      root.classList.remove("is-hop", "is-sitting");
      mode = "idle";
      teleporting = false;
      if (cb) cb(); else rest(performance.now());
    }, 650);
  }

  function wander(now) {
    const v = visibleBox();
    if (v.maxY >= v.minY) {
      for (let i = 0; i < 60; i++) {
        const a = rand(0, Math.PI * 2), d = rand(100, 380);
        const px = clamp(x + Math.cos(a) * d, v.minX, v.maxX);
        const py = clamp(y + Math.sin(a) * d * 0.7, v.minY, v.maxY);
        if (Math.hypot(px - x, py - y) < 80) continue;
        if (blocked(px, py) || blockedPath(x, y, px, py)) continue;
        go(px, py, rand(36, 48), false);
        return;
      }
    }
    // свободного пути нет: постоит или присядет на месте
    idleUntil = now + rand(2500, 4500);
    if (Math.random() < 0.5) { mode = "sit"; sitT = 0; sitDur = rand(3, 5); root.classList.add("is-sitting"); }
  }

  // раз в 0.3 с: не оказалась ли лиса под контентом или за пределами экрана
  function housekeeping(now) {
    const r = viewRegion();
    const off = y + fh < r.top || y > r.bottom;
    offT = off ? offT + 0.3 : 0;
    if (offT >= 2.4) {
      offT = 0;
      const s = anyFree();
      if (s) { teleport(s.x, s.y); return; }
    }
    if (mode !== "intro" && !off && overlap(x, y) > 0) {
      const s = nearestFree(x, y);
      if (s) go(s.x, s.y, 80, false);
    }
  }

  function tryPlace(now) {
    const s = anyFree();
    if (!s) return;
    x = s.x; y = s.y;
    place();
    placed = true;
    root.classList.add("is-on");
    idleUntil = now + 1500;
  }

  function frame(now) {
    rafId = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    if (!placed) {
      placeT += dt;
      if (placeT >= 0.8) { placeT = 0; tryPlace(now); }
      return;
    }
    if (teleporting) return;

    checkT += dt;
    if (checkT >= 0.3) { checkT = 0; housekeeping(now); }

    if (mode === "walk") {
      const dx = tx - x, dy = ty - y, dist = Math.hypot(dx, dy), step = speed * dt;
      if (dist <= step) { x = tx; y = ty; rest(now); }
      else { x += dx / dist * step; y += dy / dist * step; }
      place();
    } else if (mode === "sit") {
      sitT += dt;
      if (sitT >= sitDur) standUp(now);
    } else if (mode === "intro") {
      introT += dt;
      const n = Math.min(INTRO_TEXT.length, Math.floor(introT / TYPE_SPEED));
      if (n !== typedN) { typedN = n; bubbleTyped.textContent = INTRO_TEXT.slice(0, n); }
      if (introT >= INTRO_TEXT.length * TYPE_SPEED + INTRO_HOLD) {
        closeBubble();
        standUp(now);
      }
    } else if (now >= idleUntil) {
      wander(now);
    }

  }

  function startLoop() {
    if (reduce || rafId !== null || !booted) return;
    last = performance.now();
    rafId = requestAnimationFrame(frame);
  }

  function stopLoop() {
    if (rafId !== null) cancelAnimationFrame(rafId);
    rafId = null;
  }

  /* ---------- 6. ЧТОБЫ НЕ МЕШАТЬ ---------- */
  function refresh() {
    const hidden = userOff || away || narrow.matches;
    root.classList.toggle("is-away", hidden);
    if (!booted) return;
    if (hidden) stopLoop(); else startLoop();
  }

  toggle.addEventListener("click", function () {
    userOff = !userOff;
    try { localStorage.setItem(STORE_KEY, userOff ? "1" : "0"); } catch (e) {}
    syncToggle();
    refresh();
  });

  const isField = function (el) {
    return el && el.matches && el.matches("input, textarea, select, [contenteditable='true']");
  };
  document.addEventListener("focusin", function (e) {
    if (isField(e.target)) { away = true; refresh(); }
  });
  document.addEventListener("focusout", function (e) {
    if (isField(e.target)) { away = false; refresh(); }
  });

  // нажатие на лису: останавливается, садится и представляется
  let staticTimer = null;
  function applyBubblePlace() {
    const b = bestBubble(x, y);
    introOff = b.off;
    introBelow = b.below;
  }
  root.addEventListener("click", function () {
    if (!placed || teleporting || userOff || away) return;
    const now = performance.now();
    if (reduce) {                                   // без анимации: реплика целиком, по клику
      if (bubble.classList.contains("is-open")) { closeBubble(); return; }
      applyBubblePlace();
      openBubble(true);
      clearTimeout(staticTimer);
      staticTimer = setTimeout(closeBubble, 9000);
      return;
    }
    if (mode === "intro") { closeBubble(); standUp(now); return; }   // повторный клик закрывает
    root.classList.remove("is-walking", "is-running");
    applyBubblePlace();
    startIntro();
  });

  document.addEventListener("visibilitychange", function () {
    if (document.hidden) stopLoop(); else if (!userOff && !away && !narrow.matches) startLoop();
  });

  // карта препятствий обновляется: при изменении размера, после загрузки шрифтов и по таймеру
  let resizeTimer = null;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () {
      rebuild();
      if (placed) {
        const L = limits();
        x = clamp(x, L.minX, L.maxX);
        y = clamp(y, L.minY, L.maxY);
        place();
      }
      refresh();
    }, 150);
  });
  window.addEventListener("load", rebuild);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(rebuild);
  setInterval(function () { if (booted && !document.hidden) rebuild(); }, 2500);

  if (narrow.addEventListener) narrow.addEventListener("change", refresh);

  /* ---------- 7. ЗАПУСК: ПОСЛЕ ПРЕЛОАДЕРА ---------- */
  function boot() {
    rebuild();
    booted = true;
    if (reduce) { bootStatic(); return; }
    refresh();
    if (!userOff && !away && !narrow.matches) startLoop();
  }

  // без анимации: лиса просто сидит на свободном месте, реплика по клику
  function bootStatic() {
    const sp = anyFree();
    if (!sp || userOff || narrow.matches) return;
    x = sp.x; y = sp.y;
    place();
    placed = true;
    root.classList.add("is-on", "is-sitting");
  }

  if (document.body.classList.contains("is-loading")) {
    const obsv = new MutationObserver(function () {
      if (!document.body.classList.contains("is-loading")) {
        obsv.disconnect();
        setTimeout(boot, 1800);       // даём странице проявиться из «звёздного тумана»
      }
    });
    obsv.observe(document.body, { attributes: true, attributeFilter: ["class"] });
  } else {
    setTimeout(boot, 800);
  }
})();