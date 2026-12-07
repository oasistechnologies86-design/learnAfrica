import React from 'react';
import './reference-journey.css';

const DRAGON_SVG = `<svg
        class="dragon-header-art sticky-header-dragon pointer-events-none select-none absolute inset-0 w-full h-full"
        viewBox="0 0 720 76"
        preserveAspectRatio="xMidYMid slice"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <!-- Soft Silver-White Center Wash -->
          <radialGradient id="bwEngravingWash" cx="44%" cy="50%" r="58%">
            <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.95" />
            <stop offset="68%" stop-color="#F3F4F6" stop-opacity="0.7" />
            <stop offset="100%" stop-color="#E5E7EB" stop-opacity="0.35" />
          </radialGradient>
        </defs>

        <!-- Clean Light Monochrome Backdrop Wash -->
        <rect x="0" y="0" width="720" height="76" fill="url(#bwEngravingWash)" />

        <!-- =============================================================== -->
        <!-- DELICATE BANKNOTE-STYLE CHARCOAL FILIGREE FRAME & CORNERS       -->
        <!-- =============================================================== -->
        <g stroke="#6B7280" stroke-linecap="round" stroke-linejoin="round" opacity="0.65">
          <!-- Top & Bottom Fine Rules -->
          <path d="M34 5 H686 M34 71 H686 M8 22 V54 M712 22 V54" stroke-width="1.2" />
          <path d="M40 8 H680 M40 68 H680" stroke-width="0.55" stroke-opacity="0.55" />

          <!-- Top-Left Filigree Corner Scroll -->
          <path d="M8 22 C8 12, 14 5, 34 5" stroke-width="1.2" />
          <path d="M12 22 C12 15, 18 10, 28 10 C23 13, 21 17, 25 19 C28 21, 32 17, 29 14" stroke-width="0.95" />
          <path d="M16 13 C19 16, 17 20, 13 19" stroke-width="0.85" />
          <circle cx="15" cy="10" r="1.1" fill="#6B7280" />

          <!-- Top-Right Filigree Corner Scroll -->
          <path d="M712 22 C712 12, 706 5, 686 5" stroke-width="1.2" />
          <path d="M708 22 C708 15, 702 10, 692 10 C697 13, 699 17, 695 19 C692 21, 688 17, 691 14" stroke-width="0.95" />
          <path d="M704 13 C701 16, 703 20, 707 19" stroke-width="0.85" />
          <circle cx="705" cy="10" r="1.1" fill="#6B7280" />

          <!-- Bottom-Left Filigree Corner Scroll -->
          <path d="M8 54 C8 64, 14 71, 34 71" stroke-width="1.2" />
          <path d="M12 54 C12 61, 18 66, 28 66 C23 63, 21 59, 25 57 C28 55, 32 59, 29 62" stroke-width="0.95" />
          <path d="M16 63 C19 60, 17 56, 13 57" stroke-width="0.85" />
          <circle cx="15" cy="66" r="1.1" fill="#6B7280" />

          <!-- Bottom-Right Filigree Corner Scroll -->
          <path d="M712 54 C712 64, 706 71, 686 71" stroke-width="1.2" />
          <path d="M708 54 C708 61, 702 66, 692 66 C697 63, 699 59, 695 57 C692 55, 688 59, 691 62" stroke-width="0.95" />
          <path d="M704 63 C701 60, 703 56, 707 57" stroke-width="0.85" />
          <circle cx="705" cy="66" r="1.1" fill="#6B7280" />
        </g>

      </svg>`;
const JOURNEY_SVG = `<svg
        id="journey-svg"
        class="bender-header-art pointer-events-none select-none relative flex-1 min-w-0 max-w-[274px] h-[52px] mr-1"
        viewBox="152 0 400 76"
        preserveAspectRatio="xMaxYMax slice"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="bdGround" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stop-color="#9AA19C" stop-opacity="0" />
            <stop offset="8%" stop-color="#9AA19C" stop-opacity="0.9" />
            <stop offset="100%" stop-color="#6B726D" />
          </linearGradient>
          <clipPath id="trail-clip"><rect id="trail-clip-rect" x="380" y="60" width="0" height="14" /></clipPath>
        </defs>

        <!-- Night sky that fades as the reading progresses -->
        <g id="journey-sky" fill="#6B736E">
          <path transform="translate(-14 0)" d="M372 10 C366 12 364 20 369 25 C374 29 381 27 384 23 C378 25 372 21 372 15 C372 13 372 11.5 372 10 Z" fill="#B4BBB5" stroke="#1E2421" stroke-width="0.8" />
          <path class="star-tw" style="animation-delay:0.0s" transform="translate(334.2 26.4)" d="M0 -2.8 L0.7 -0.7 L2.8 0 L0.7 0.7 L0 2.8 L-0.7 0.7 L-2.8 0 L-0.7 -0.7 Z" fill="#6B736E" /><circle cx="334.0" cy="38.2" r="0.7" /><circle cx="231.1" cy="24.5" r="1.2" /><circle cx="396.4" cy="11.4" r="0.9" /><circle class="star-tw" style="animation-delay:1.5s" cx="276.8" cy="7.6" r="1.2" /><circle cx="404.3" cy="27.8" r="0.9" /><circle cx="531.4" cy="30.2" r="1.0" /><circle cx="480.2" cy="6.5" r="0.6" /><circle class="star-tw" style="animation-delay:3.0s" cx="233.2" cy="13.7" r="0.6" /><path transform="translate(459.6 17.1)" d="M0 -2.8 L0.7 -0.7 L2.8 0 L0.7 0.7 L0 2.8 L-0.7 0.7 L-2.8 0 L-0.7 -0.7 Z" fill="#6B736E" /><circle cx="484.3" cy="24.8" r="1.2" /><circle cx="192.7" cy="30.2" r="0.9" /><circle class="star-tw" style="animation-delay:1.2s" cx="544.1" cy="43.8" r="0.6" /><circle cx="432.5" cy="16.6" r="0.7" /><circle cx="376.8" cy="8.3" r="0.6" /><circle cx="160.2" cy="12.4" r="0.6" /><circle class="star-tw" style="animation-delay:2.7s" cx="313.0" cy="6.9" r="1.2" /><circle cx="289.7" cy="16.4" r="0.6" /><path transform="translate(205.4 13.9)" d="M0 -2.8 L0.7 -0.7 L2.8 0 L0.7 0.7 L0 2.8 L-0.7 0.7 L-2.8 0 L-0.7 -0.7 Z" fill="#6B736E" /><circle cx="164.2" cy="22.6" r="0.9" /><circle class="star-tw" style="animation-delay:1.0s" cx="332.3" cy="11.6" r="1.2" /><circle cx="307.7" cy="19.8" r="0.7" /><circle cx="160.2" cy="38.6" r="1.0" /><circle cx="277.1" cy="39.4" r="0.7" /><circle class="star-tw" style="animation-delay:2.5s" cx="232.1" cy="43.8" r="1.0" /><circle cx="407.1" cy="8.0" r="0.7" /><circle cx="253.6" cy="28.1" r="0.8" /><path transform="translate(386.1 37.3)" d="M0 -2.8 L0.7 -0.7 L2.8 0 L0.7 0.7 L0 2.8 L-0.7 0.7 L-2.8 0 L-0.7 -0.7 Z" fill="#6B736E" /><circle class="star-tw" style="animation-delay:0.8s" cx="493.6" cy="11.3" r="0.7" /><circle cx="221.0" cy="29.2" r="1.0" /><circle cx="499.6" cy="28.1" r="0.9" /><circle cx="178.2" cy="8.4" r="1.0" /><circle class="star-tw" style="animation-delay:2.2s" cx="530.6" cy="13.5" r="1.2" /><circle cx="360.2" cy="41.2" r="0.6" /><circle cx="188.5" cy="12.5" r="0.7" /><circle cx="448.4" cy="6.8" r="0.9" /><path class="star-tw" style="animation-delay:0.5s" transform="translate(299.4 39.6)" d="M0 -2.8 L0.7 -0.7 L2.8 0 L0.7 0.7 L0 2.8 L-0.7 0.7 L-2.8 0 L-0.7 -0.7 Z" fill="#6B736E" /><circle cx="510.4" cy="32.0" r="0.6" />
        </g>

        <!-- Road -->
        <path d="M150 70 L720 70 L720 73 L150 73 Z" fill="url(#bdGround)" />
        <path d="M150 70 L720 70" stroke="#232925" stroke-opacity="0.7" stroke-width="0.9" />


        <!-- Footprints from earlier on the road, fading into the distance -->
        <g fill="#6B736E"><ellipse cx="178" cy="69.2" rx="4" ry="1.4" fill-opacity="0.30" /><ellipse cx="190" cy="70.4" rx="4" ry="1.4" fill-opacity="0.34" /><ellipse cx="202" cy="69.2" rx="4" ry="1.4" fill-opacity="0.38" /><ellipse cx="214" cy="70.4" rx="4" ry="1.4" fill-opacity="0.41" /><ellipse cx="226" cy="69.2" rx="4" ry="1.4" fill-opacity="0.45" /><ellipse cx="238" cy="70.4" rx="4" ry="1.4" fill-opacity="0.49" /><ellipse cx="250" cy="69.2" rx="4" ry="1.4" fill-opacity="0.53" /><ellipse cx="262" cy="70.4" rx="4" ry="1.4" fill-opacity="0.56" /><ellipse cx="274" cy="69.2" rx="4" ry="1.4" fill-opacity="0.60" /><ellipse cx="286" cy="70.4" rx="4" ry="1.4" fill-opacity="0.64" /><ellipse cx="298" cy="69.2" rx="4" ry="1.4" fill-opacity="0.68" /><ellipse cx="310" cy="70.4" rx="4" ry="1.4" fill-opacity="0.71" /><ellipse cx="322" cy="69.2" rx="4" ry="1.4" fill-opacity="0.75" /><ellipse cx="334" cy="70.4" rx="4" ry="1.4" fill-opacity="0.79" /><ellipse cx="346" cy="69.2" rx="4" ry="1.4" fill-opacity="0.82" /><ellipse cx="358" cy="70.4" rx="4" ry="1.4" fill-opacity="0.86" /><ellipse cx="370" cy="69.2" rx="4" ry="1.4" fill-opacity="0.90" /><ellipse cx="382" cy="70.4" rx="4" ry="1.4" fill-opacity="0.94" /></g>
        <!-- Footprints left behind (revealed as he walks) -->
        <g clip-path="url(#trail-clip)" fill="#6B736E" fill-opacity="0.75"><ellipse cx="386" cy="69.2" rx="3.4" ry="1.2" /><ellipse cx="398" cy="70.4" rx="3.4" ry="1.2" /><ellipse cx="410" cy="69.2" rx="3.4" ry="1.2" /><ellipse cx="422" cy="70.4" rx="3.4" ry="1.2" /><ellipse cx="434" cy="69.2" rx="3.4" ry="1.2" /><ellipse cx="446" cy="70.4" rx="3.4" ry="1.2" /><ellipse cx="458" cy="69.2" rx="3.4" ry="1.2" /><ellipse cx="470" cy="70.4" rx="3.4" ry="1.2" /><ellipse cx="482" cy="69.2" rx="3.4" ry="1.2" /><ellipse cx="494" cy="70.4" rx="3.4" ry="1.2" /><ellipse cx="506" cy="69.2" rx="3.4" ry="1.2" /></g>

        <!-- Flag at the destination, beside the progress card -->
        <g id="journey-flag" transform="translate(529 70) scale(0.92) translate(-529 -70)" stroke-linecap="round" stroke-linejoin="round">
          <path d="M529 70 L529 24" stroke="#1E2421" stroke-width="3" />
          <path d="M529 70 L529 24" stroke="#B4BBB5" stroke-width="1.3" />
          <circle cx="529" cy="23" r="2" fill="#D4DAD5" stroke="#1E2421" stroke-width="0.9" />
          <g id="flag-cloth">
            <path d="M530 27 C537 24 542 30 549 27 L549 38 C542 41 537 35 530 38 Z" fill="var(--pri)" stroke="var(--fg)" stroke-width="1" />
            <path d="M538 29.5 L541 33 L538 36.5" stroke="#D6EBE0" stroke-width="1.1" />
          </g>
        </g>

        <!-- Traveler (moved by script along the road) -->
        <g id="journey-traveler" transform="translate(392 0)" stroke-linecap="round" stroke-linejoin="round">
          <g transform="translate(0 70) scale(0.78) translate(0 -70)">
          <!-- Back leg -->
          <g class="leg leg-a">
            <path d="M-1 48 L-2 63" stroke="#1E2421" stroke-width="9.6" />
            <path d="M-1 48 L-2 63" stroke="#4F5E55" stroke-width="7.4" />
            <path d="M-6 69.2 C-6 66 -2 65 3 66 L4 69.2 Z" fill="#3A423D" stroke="#1E2421" stroke-width="1" />
          </g>
          <!-- Front leg -->
          <g class="leg leg-b">
            <path d="M2 48 L3 63" stroke="#1E2421" stroke-width="9.6" />
            <path d="M2 48 L3 63" stroke="#5C6C62" stroke-width="7.4" />
            <path d="M-1 69.2 C-1 66 4 65 9 66 L10 69.2 Z" fill="#3A423D" stroke="#1E2421" stroke-width="1" />
          </g>

          <!-- Torso, tilted slightly forward -->
          <path d="M-8 27 C-3 23 4 24 6 30 C7 37 7 43 6 49 L-7 50 C-8 42 -9 34 -8 27 Z" fill="var(--pri)" stroke="#1E2421" stroke-width="1.2" />
          <path d="M-2 30 C-1 36 0 41 0 47" stroke="color-mix(in oklab,var(--pri) 72%,var(--fg))" stroke-width="0.8" />
          <path d="M-7 46.5 L6 45.5 L6.2 50 L-6.8 51 Z" fill="#D4DAD5" stroke="#1E2421" stroke-width="1" />

          <!-- Walking pose: staff with lantern -->
          <g class="pose-walk">
            <path d="M14 13 L17 69.3" stroke="#1E2421" stroke-width="3.4" />
            <path d="M14 13 L17 69.3" stroke="#B4BBB5" stroke-width="1.4" />
            <path d="M14 14 C19 13 22 15 22 19" stroke="#1E2421" stroke-width="1.2" />
            <!-- Larger, traditional hand-held lantern with a visible handle,
                 metal cap/base, framed glass panels and a warm inner flame. -->
            <circle class="lamp-light-glow" cx="22.5" cy="24.5" r="12" fill="#F6C968" fill-opacity="0.34" stroke="none" />
            <g id="journey-lantern" stroke-linecap="round" stroke-linejoin="round">
              <path d="M19 19 C19 13.8 26 13.8 26 19" fill="none" stroke="#26332B" stroke-width="1.25" />
              <path d="M18 19.5 L27 19.5 L28.2 22 L27 30.2 L18 30.2 L16.8 22 Z"
                    fill="#D7D8C7" fill-opacity=".28" stroke="#26332B" stroke-width="1.25" />
              <path d="M19.1 21.7 L25.9 21.7 L26.5 28.2 L18.5 28.2 Z"
                    fill="#FFD66F" fill-opacity=".92" stroke="#9A7130" stroke-width=".65" />
              <path d="M22.5 27.5 C20.2 25.4 22.1 23.7 23 22.1 C25.1 24.1 25.3 26.1 22.5 27.5 Z"
                    fill="#FFF6CB" stroke="none" />
              <path d="M18 19.5 L27 19.5 M17.2 22 L27.8 22 M18 29.2 L27 29.2"
                    fill="none" stroke="#26332B" stroke-width="1.1" />
              <path d="M18 30.2 L27 30.2 L26 31.6 L19 31.6 Z"
                    fill="#A7A99B" stroke="#26332B" stroke-width=".9" />
              <path d="M21 19.8 L20.1 29.1 M24 19.8 L25 29.1"
                    fill="none" stroke="#F4E7BD" stroke-opacity=".8" stroke-width=".65" />
            </g>
            <path d="M-3 30 C1 31 6 33 9 35.5" stroke="#1E2421" stroke-width="6.4" />
            <path d="M-3 30 C1 31 6 33 9 35.5" stroke="var(--pri)" stroke-width="4.4" />
            <circle cx="15.4" cy="36" r="2.7" fill="#E9ECE9" stroke="#1E2421" stroke-width="1" />
            <path d="M9 35.5 L13 36" stroke="var(--pri)" stroke-width="4.4" />
            <!-- Back arm swinging -->
            <path d="M-6 31 C-9 36 -10 40 -9 43.5" stroke="#1E2421" stroke-width="6" />
            <path d="M-6 31 C-9 36 -10 40 -9 43.5" stroke="color-mix(in oklab,var(--pri) 82%,var(--fg))" stroke-width="4" />
            <circle cx="-8.8" cy="45" r="2.5" fill="#E9ECE9" stroke="#1E2421" stroke-width="1" />
          </g>

          <!-- Victory pose: both arms raised, shown at 100% -->
          <g class="pose-win">
            <path d="M-5 29 C-9 22 -10 15 -9 8" stroke="#1E2421" stroke-width="6.4" />
            <path d="M-5 29 C-9 22 -10 15 -9 8" stroke="color-mix(in oklab,var(--pri) 82%,var(--fg))" stroke-width="4.4" />
            <circle cx="-9" cy="6.5" r="2.7" fill="#E9ECE9" stroke="#1E2421" stroke-width="1" />
            <path d="M4 29 C9 22 11 15 11 8" stroke="#1E2421" stroke-width="6.4" />
            <path d="M4 29 C9 22 11 15 11 8" stroke="var(--pri)" stroke-width="4.4" />
            <circle cx="11" cy="6.5" r="2.7" fill="#E9ECE9" stroke="#1E2421" stroke-width="1" />
            <path d="M16 12 L18 8 M21 16 L25 14 M13 5 L15 1" stroke="color-mix(in oklab,var(--pri) 72%,var(--fg))" stroke-width="1.1" />
          </g>

          <!-- Neck and head, looking toward the flag -->
          <path d="M-2 25 L-1 21" stroke="#E9ECE9" stroke-width="4" />
          <g transform="translate(0 -1.5) scale(-1 1) translate(-507 0)">
            <circle cx="507" cy="19" r="6.2" fill="#E9ECE9" stroke="#1E2421" stroke-width="1.2" />
            <path d="M500.2 16.2 C500.6 10.4 507.6 8.2 512.6 11.8 L513.6 15.2 C509 13 504.6 13.6 500.2 16.2 Z" fill="color-mix(in oklab,var(--pri) 72%,var(--fg))" stroke="#1E2421" stroke-width="1" />
            <path d="M501.4 15.8 L496.8 17.2 L500.6 18" fill="color-mix(in oklab,var(--pri) 72%,var(--fg))" stroke="#1E2421" stroke-width="0.9" />
            <circle cx="503.8" cy="19" r="0.95" fill="#1E2421" stroke="none" />
            <path d="M502.4 17 L505.6 16.4" stroke="#1E2421" stroke-width="0.9" />
            <path d="M501.2 19.4 L500.2 21.6 L502 21.6" stroke="#1E2421" stroke-width="0.8" />
            <path d="M502.6 23.2 L505 23" stroke="#1E2421" stroke-width="0.8" />
            <ellipse cx="509.6" cy="19.8" rx="1.2" ry="1.8" fill="#D2D8D3" stroke="#1E2421" stroke-width="0.7" />
          </g>
          </g>
        </g>
      </svg>`;

export default function ReferenceJourney({ showTraveler = false, sticky = true }) {
  const svgHost = React.useRef(null);
  const lastX = React.useRef(null);
  const walkTimer = React.useRef(null);
  const [readingProgress, setReadingProgress] = React.useState(0);
  React.useEffect(() => {
    document.body.classList.add('lesson-experience-active');
    document.documentElement.classList.add('lesson-experience-active');
    const timers = new WeakMap();
    let rootTimer;
    const onScroll = (event) => {
      document.documentElement.classList.add('is-scrolling');
      window.clearTimeout(rootTimer);
      rootTimer = window.setTimeout(() => document.documentElement.classList.remove('is-scrolling'), 700);
      const pane = event.target;
      if (pane && pane !== document && pane.classList) {
        pane.classList.add('is-scrolling');
        window.clearTimeout(timers.get(pane));
        timers.set(pane, window.setTimeout(() => pane.classList.remove('is-scrolling'), 700));
      }
    };
    document.addEventListener('scroll', onScroll, { capture: true, passive: true });
    return () => {
      document.removeEventListener('scroll', onScroll, true);
      window.clearTimeout(rootTimer);
      document.documentElement.classList.remove('is-scrolling');
      document.body.classList.remove('lesson-experience-active');
      document.documentElement.classList.remove('lesson-experience-active');
    };
  }, []);
  React.useEffect(() => {
    const main = document.getElementById('la-main');
    const column = document.querySelector('.custom-lesson-system') || main || document.body;
    if (!column) return undefined;
    const update = () => {
      const isMainScroller = Boolean(main && getComputedStyle(main).overflowY !== 'visible' && main.scrollHeight > main.clientHeight + 2);
      const scroller = isMainScroller ? main : document.scrollingElement || document.documentElement;
      const y = isMainScroller ? main.scrollTop : window.scrollY || 0;
      const height = isMainScroller ? main.clientHeight : window.innerHeight;
      const top = isMainScroller ? main.getBoundingClientRect().top : 0;
      const max = Math.max(1, scroller.scrollHeight - height);
      const rect = column.getBoundingClientRect();
      const target = document.querySelector('.custom-lesson-completion button') || document.querySelector('.custom-lesson-completion');
      let pct;
      if (!showTraveler || !document.querySelector('.custom-lesson-system')) pct = Math.max(0, Math.min(100, (y / max) * 100));
      else {
        const start = rect.top - top + y - height * .3;
        let end = max;
        if (target) { const targetRect = target.getBoundingClientRect(); end = Math.min(max, targetRect.top - top + y - height * .85); }
        pct = Math.max(0, Math.min(100, ((y - start) / Math.max(1, end - start)) * 100));
      }
      setReadingProgress(pct);
    };
    main?.addEventListener('scroll', update, { passive: true });
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
    return () => { main?.removeEventListener('scroll', update); window.removeEventListener('scroll', update); window.removeEventListener('resize', update); };
  }, []);
  React.useEffect(() => {
    const host = svgHost.current;
    const svg = host?.querySelector('#journey-svg');
    if (!svg) return undefined;
    const traveler = svg.querySelector('#journey-traveler');
    const sky = svg.querySelector('#journey-sky');
    const trail = svg.querySelector('#trail-clip-rect');
    const pct = Math.max(0, Math.min(100, Number(readingProgress) || 0));
    const p = pct / 100;
    const start = window.__jStart !== undefined ? window.__jStart : 392;
    const end = window.__jEnd !== undefined ? window.__jEnd : 512;
    const x = start + p * (end - start);
    const moving = lastX.current !== null && Math.abs(x - lastX.current) > 0.12;
    traveler?.setAttribute('transform', `translate(${x.toFixed(2)} 0)`);
    lastX.current = x;
    if (trail) trail.setAttribute('width', String(Math.max(0, x - (window.__jTrail !== undefined ? window.__jTrail : 380) + 4)));
    if (sky) sky.style.opacity = String(1 - p);
    svg.classList.toggle('is-done', pct >= 100);
    if (pct >= 100) {
      svg.classList.remove('is-walking');
      window.clearTimeout(walkTimer.current);
    } else if (moving) {
      svg.classList.add('is-walking');
      window.clearTimeout(walkTimer.current);
      walkTimer.current = window.setTimeout(() => svg.classList.remove('is-walking'), 720);
    }
    return undefined;
  }, [readingProgress]);
  React.useEffect(() => () => window.clearTimeout(walkTimer.current), []);
  return (
    <div className={`la-reference-header ${sticky ? '' : 'la-reference-header--static'}`} role="region" aria-label="Reading progress">
      <div className="la-reference-header__inner">
        <div className="la-reference-dragon" aria-hidden="true" dangerouslySetInnerHTML={{ __html: DRAGON_SVG }} />
        {showTraveler && <div className="la-reference-journey" ref={svgHost} aria-hidden="true" dangerouslySetInnerHTML={{ __html: JOURNEY_SVG }} />}
        <div className="la-reference-progress" aria-live="polite">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" strokeWidth="2.5" opacity=".2"/><circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="59.69" strokeDashoffset={59.69 - (readingProgress / 100) * 59.69}/></svg>
          <span>{Math.round(readingProgress)}% Read</span>
        </div>
      </div>
      <div className="la-reference-header__bar"><span style={{ width: `${readingProgress}%` }}/></div>
    </div>
  );
}
