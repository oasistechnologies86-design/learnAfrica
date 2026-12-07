import React from 'react';
import { createPortal } from 'react-dom';
import { BrandedSelect } from '@/components/common/BrandedSelect';
import { Play, Pause, Square, RotateCcw, Volume2 } from 'lucide-react';
import journeyOriginalSvg from './assets/journey-original.svg?raw';
import dragonHeaderOriginalSvg from './assets/dragon-header-original.svg?raw';
import './ZipWelcomeLesson.css';

const EXCLUDED_READING_NODES = 'button, script, style, textarea, input, select, option, svg, pre, code, [aria-hidden="true"], .custom-lesson-reader-controls, .custom-lesson-completion, .custom-lesson-content-end';

function collectReadingSentences(root) {
  if (!root || typeof document === 'undefined') return { sentences: [], nodes: [] };
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (!parent || parent.closest(EXCLUDED_READING_NODES)) return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    }
  });
  const nodes = [];
  let fullText = '';
  let current;
  let previousBlock = null;
  while ((current = walker.nextNode())) {
    const value = current.nodeValue || '';
    if (!value) continue;
    const block = current.parentElement.closest('h1, h2, h3, h4, h5, h6, p, li, blockquote') || current.parentElement;
    if (previousBlock && block !== previousBlock) fullText += '\n';
    previousBlock = block;
    // Preserve the source's exact inline spacing. Text nodes split by <strong>,
    // <em>, links, etc. are still one continuous sentence; synthetic spaces
    // here change both the spoken text and the highlighted range.

    const start = fullText.length;
    nodes.push({ node: current, start, end: start + value.length });
    fullText += value;
  }
  // When lesson content provides the same explicit sentence markers as the
  // supplied HTML reference, preserve their order and boundaries exactly.
  const markedSentences = Array.from(root.querySelectorAll('.lesson-sentence[data-s]'))
    .sort((a, b) => Number(a.dataset.s) - Number(b.dataset.s));
  if (markedSentences.length) {
    const sentences = markedSentences.map((element) => {
      const sentenceNodes = nodes.filter(item => element.contains(item.node));
      if (!sentenceNodes.length) return null;
      const text = (element.textContent || '').trim().replace(/\s+/g, ' ');
      if (!text) return null;
      const block = element.closest('h1, h2, h3, h4, h5, h6, p, li, blockquote');
      return {
        text,
        start: sentenceNodes[0].start,
        end: sentenceNodes[sentenceNodes.length - 1].end,
        kind: element.dataset.kind || (block?.matches('h1, h2, h3, h4, h5, h6') ? 'heading' : 'body'),
        speakPrefix: element.dataset.speakPrefix || '',
      };
    }).filter(Boolean);
    if (sentences.length) return { sentences, nodes };
  }

  const parts = [];
  const segmenter = typeof Intl !== 'undefined' && Intl.Segmenter ? new Intl.Segmenter(undefined, { granularity: 'sentence' }) : null;
  let blockOffset = 0;
  for (const blockText of fullText.split('\n')) {
    if (blockText.trim()) {
      if (segmenter) {
        for (const item of segmenter.segment(blockText)) {
          const text = item.segment.trim();
          if (text) {
            const leading = item.segment.indexOf(text);
            const start = blockOffset + item.index + leading;
            parts.push({ text, start, end: start + text.length });
          }
        }
      } else {
        const expression = /[^.!?]+[.!?]+|[^.!?]+$/g;
        let match;
        while ((match = expression.exec(blockText))) {
          const text = match[0].trim();
          if (text) {
            const leading = match[0].indexOf(text);
            parts.push({ text, start: blockOffset + match.index + leading, end: blockOffset + match.index + leading + text.length });
          }
        }
      }
    }
    blockOffset += blockText.length + 1;
  }
  const sentences = parts.map((part) => {
    const sourceNode = nodes.find(item => item.start <= part.start && item.end > part.start)?.node;
    const marked = sourceNode?.parentElement?.closest('[data-kind]');
    const notice = sourceNode?.parentElement?.closest('.la-zip-welcome-notice, .custom-lesson-notice, [data-kind="notice"]');
    const block = sourceNode?.parentElement?.closest('h1, h2, h3, h4, h5, h6, p, li, blockquote');
    const inferredKind = block?.matches('h1, h2, h3, h4, h5, h6') ? 'heading'
      : notice || block?.tagName === 'BLOCKQUOTE' ? 'notice'
      : 'body';
    const sentenceMarker = sourceNode?.parentElement?.closest('[data-speak-prefix]');
    return { ...part, kind: marked?.dataset?.kind || inferredKind, speakPrefix: sentenceMarker?.dataset?.speakPrefix || '' };
  });
  return { sentences, nodes };
}


const READER_PREFERENCES_KEY = 'learnafrica:custom-reading-preferences:v1';

function readReaderPreferences() {
  const defaults = { rate: 1 };
  if (typeof window === 'undefined') return defaults;
  try {
    const saved = JSON.parse(window.localStorage.getItem(READER_PREFERENCES_KEY) || '{}');
    return {
      rate: [0.8, 1, 1.2, 1.5].includes(Number(saved.rate)) ? Number(saved.rate) : defaults.rate,
    };
  } catch {
    return defaults;
  }
}

function makeSentenceRange(sentence, nodes) {
  if (!sentence || !nodes.length) return null;
  const first = nodes.find(item => item.end > sentence.start);
  const last = [...nodes].reverse().find(item => item.start < sentence.end);
  if (!first || !last) return null;
  const range = document.createRange();
  range.setStart(first.node, Math.max(0, sentence.start - first.start));
  range.setEnd(last.node, Math.min(last.node.nodeValue.length, sentence.end - last.start));
  return range;
}

export default function CustomLessonFrame({
  lesson, children, mode = 'student', studentId, onComplete,
  isCompleted = false, isSaving = false, navigationOpen = false, variant = 'default'
}) {
  const readingRef = React.useRef(null);
  const contentRef = React.useRef(null);
  const sentenceNodesRef = React.useRef([]);
  const sentencesRef = React.useRef([]);
  const sessionRef = React.useRef(0);
  const fallbackHighlightRef = React.useRef(null);
  const [readerPreferences] = React.useState(readReaderPreferences);
  const [rate, setRate] = React.useState(readerPreferences.rate);
  const rateRef = React.useRef(rate);
  const currentSentenceRef = React.useRef(0);
  const speechStartTimerRef = React.useRef(null);
  const speechPauseTimerRef = React.useRef(null);
  const speechFallbackTimerRef = React.useRef(null);
  const preferredVoiceRef = React.useRef(null);
  const sentenceDrawerRef = React.useRef(null);
  const readerToastTimerRef = React.useRef(null);
  const zipWelcomeMode = variant === 'zip-welcome';
  const editorialMode = variant === 'editorial';
  const hideLessonHero = editorialMode || zipWelcomeMode;
  const canComplete = mode === 'student' && typeof onComplete === 'function';
  const canRemember = mode === 'student' && Boolean(studentId) && Boolean(lesson?.id);
  const storageKey = canRemember ? `learnafrica:custom-reading:${studentId}:${lesson.id}` : null;
  const [sentences, setSentences] = React.useState([]);
  const [currentSentence, setCurrentSentence] = React.useState(0);
  const [isPlaying, setIsPlaying] = React.useState(false);
  const [isPaused, setIsPaused] = React.useState(false);
  const [speechSupported, setSpeechSupported] = React.useState(true);
  const [savedPosition, setSavedPosition] = React.useState(false);
  const [readerStatus, setReaderStatus] = React.useState('Ready to read.');
  const [readerExpanded, setReaderExpanded] = React.useState(false);
  const [readerToast, setReaderToast] = React.useState('');
  const [audioDockLeft, setAudioDockLeft] = React.useState(false);
  const [showSentenceList, setShowSentenceList] = React.useState(true);
  const [isDesktopLessonViewport, setIsDesktopLessonViewport] = React.useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches);

  React.useEffect(() => {
    const media = window.matchMedia('(min-width: 1024px)');
    const syncViewport = () => setIsDesktopLessonViewport(media.matches);
    media.addEventListener('change', syncViewport);
    return () => media.removeEventListener('change', syncViewport);
  }, []);

  const showReaderToast = React.useCallback((message) => {
    if (!zipWelcomeMode) return;
    setReaderToast(message);
    if (readerToastTimerRef.current) window.clearTimeout(readerToastTimerRef.current);
    readerToastTimerRef.current = window.setTimeout(() => {
      readerToastTimerRef.current = null;
      setReaderToast('');
    }, 2200);
  }, [zipWelcomeMode]);

  React.useEffect(() => () => {
    if (readerToastTimerRef.current) window.clearTimeout(readerToastTimerRef.current);
  }, []);

  const getScrollContainer = () => {
    const article = readingRef.current;
    if (!article || typeof document === 'undefined') return null;
    const page = article.closest('.custom-lesson-page');
    // The ZIP React reference scrolls the full lesson column on desktop.
    // Mobile/tablet use natural document scrolling.
    if (zipWelcomeMode) {
      const main = article.closest('#la-main');
      if (main && isDesktopLessonViewport && window.getComputedStyle(main).overflowY !== 'visible' && main.scrollHeight > main.clientHeight + 2) return main;
      if (!isDesktopLessonViewport) return document.scrollingElement || document.documentElement;
    }
    if (page && isDesktopLessonViewport && window.getComputedStyle(page).overflowY !== 'visible') return page;
    if (page && !isDesktopLessonViewport) return document.scrollingElement || document.documentElement;
    let ancestor = page?.parentElement;
    while (ancestor && ancestor !== document.body && ancestor !== document.documentElement) {
      const style = window.getComputedStyle(ancestor);
      if (/(auto|scroll)/.test(style.overflowY) && ancestor.scrollHeight > ancestor.clientHeight + 2) return ancestor;
      ancestor = ancestor.parentElement;
    }
    return document.scrollingElement || document.documentElement;
  };

  const scrollSentenceIntoView = (index) => {
    if (typeof window === 'undefined' || !readingRef.current) return;
    const sentence = sentencesRef.current[index];
    const range = makeSentenceRange(sentence, sentenceNodesRef.current);
    const rect = range?.getBoundingClientRect();
    if (!rect || !rect.height) return;

    const container = getScrollContainer();
    if (!container) return;
    const isDocumentScroll = container === document.scrollingElement || container === document.documentElement;
    const bounds = isDocumentScroll
      ? { top: 0, bottom: window.innerHeight }
      : container.getBoundingClientRect();
    const topPadding = 112;
    const bottomPadding = 104;
    let adjustment = 0;

    if (rect.top < bounds.top + topPadding) adjustment = rect.top - (bounds.top + topPadding);
    else if (rect.bottom > bounds.bottom - bottomPadding) adjustment = rect.bottom - (bounds.bottom - bottomPadding);

    if (Math.abs(adjustment) < 8) return;
    if (isDocumentScroll) window.scrollBy({ top: adjustment, behavior: 'smooth' });
    else container.scrollTo({ top: container.scrollTop + adjustment, behavior: 'smooth' });
  };



  React.useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return undefined;
    const resolvePreferredVoice = () => {
      try {
        const voices = window.speechSynthesis.getVoices() || [];
        preferredVoiceRef.current =
          voices.find(voice => /en[-_](GB|US)/i.test(voice.lang) && /(Natural|Neural|Google|Daniel|Samantha|Aria|Jenny|Libby)/i.test(voice.name))
          || voices.find(voice => /en[-_](GB|US)/i.test(voice.lang))
          || voices.find(voice => /^en/i.test(voice.lang))
          || voices[0]
          || null;
      } catch {
        preferredVoiceRef.current = null;
      }
    };
    resolvePreferredVoice();
    window.speechSynthesis.addEventListener?.('voiceschanged', resolvePreferredVoice);
    return () => window.speechSynthesis.removeEventListener?.('voiceschanged', resolvePreferredVoice);
  }, []);

  // The reference places a crimson reading requirement directly after the
  // lesson introduction. Add it only when the custom lesson has not supplied
  // its own equivalent, leaving the lesson's actual text/content untouched.
  React.useEffect(() => {
    if (!zipWelcomeMode || !contentRef.current) return undefined;
    const root = contentRef.current;
    if (root.querySelector('[data-reading-requirement], .la-zip-welcome-notice')
      || /Reading Completion Requirement/i.test(root.textContent || '')) return undefined;
    const heading = root.querySelector('h1');
    if (!heading) return undefined;
    const intro = heading.parentElement?.querySelector('p') || heading;
    const notice = document.createElement('div');
    notice.className = 'la-reader-completion-notice';
    notice.setAttribute('role', 'note');
    notice.setAttribute('data-reading-requirement', 'true');
    notice.innerHTML = '<div class="la-reader-completion-megaphone w-12 h-12 rounded-xl bg-red-600 dark:bg-red-500 text-white flex items-center justify-center shadow-sm shadow-red-600/25 shrink-0 mt-0.5" aria-hidden="true"><svg id="mega-icon" class="w-6 h-6 mega-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5v3a1.5 1.5 0 0 0 1.5 1.5H7l5.8 3.6A1 1 0 0 0 14.3 17.7V6.3a1 1 0 0 0-1.5-.9L7 9H4.5A1.5 1.5 0 0 0 3 10.5Z" fill="currentColor" fill-opacity=".18"/><path d="M6.8 15l1.3 4.2a1.2 1.2 0 0 0 2.3-.7L9.3 15"/><path class="mega-arc mega-arc-1" d="M17.5 9.2a4.2 4.2 0 0 1 0 5.6"/><path class="mega-arc mega-arc-2" d="M19.8 6.8a7.5 7.5 0 0 1 0 10.4"/></svg></div><div class="min-w-0"><p class="text-sm sm:text-[15px] leading-relaxed text-red-800 dark:text-red-200 font-medium"><strong>Reading Completion Requirement:</strong> Scroll to the very bottom of this lesson and click the <a href="#completion-module">“Mark as Complete”</a> button to record your progress.</p></div>';
    const link = notice.querySelector('a');
    const nudge = (event) => {
      event.preventDefault();
      document.getElementById('completion-module')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const button = document.getElementById('complete-toggle-btn');
      if (button) {
        button.classList.remove('nudge');
        window.setTimeout(() => {
          button.classList.remove('nudge');
          void button.offsetWidth;
          button.classList.add('nudge');
          window.setTimeout(() => button.classList.remove('nudge'), 1600);
        }, 650);
      }
    };
    link?.addEventListener('click', nudge);
    intro.insertAdjacentElement('afterend', notice);
    return () => {
      link?.removeEventListener('click', nudge);
      notice.remove();
    };
  }, [zipWelcomeMode, lesson?.id]);

  const wasCompletedRef = React.useRef(isCompleted);
  React.useEffect(() => {
    const justCompleted = !wasCompletedRef.current && isCompleted;
    wasCompletedRef.current = isCompleted;
    if (!zipWelcomeMode || !justCompleted) return undefined;
    const module = document.getElementById('completion-module');
    if (!module) return undefined;
    module.classList.remove('celebrate');
    void module.offsetWidth;
    module.classList.add('celebrate');
    const timer = window.setTimeout(() => module.classList.remove('celebrate'), 1400);
    return () => window.clearTimeout(timer);
  }, [zipWelcomeMode, isCompleted]);

  // The reference megaphone animates once when the completion requirement
  // first enters view, not continuously while the learner reads.
  React.useEffect(() => {
    if (!zipWelcomeMode || typeof IntersectionObserver === 'undefined') return undefined;
    const icon = contentRef.current?.querySelector('#mega-icon');
    if (!icon) return undefined;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some(entry => entry.isIntersecting)) {
        icon.classList.remove('ring');
        void icon.getBoundingClientRect();
        icon.classList.add('ring');
        window.setTimeout(() => icon.classList.remove('ring'), 1000);
        observer.disconnect();
      }
    }, { threshold: 0.6 });
    observer.observe(icon);
    return () => observer.disconnect();
  }, [zipWelcomeMode, lesson?.id]);

  React.useEffect(() => {
    if (!zipWelcomeMode) return undefined;
    const root = document.documentElement;
    let timer = null;
    const mute = () => {
      root.classList.add('is-resizing');
      window.clearTimeout(timer);
      timer = window.setTimeout(() => root.classList.remove('is-resizing'), 160);
    };
    window.addEventListener('resize', mute, { passive: true });
    window.addEventListener('orientationchange', mute);
    return () => {
      window.clearTimeout(timer);
      root.classList.remove('is-resizing');
      window.removeEventListener('resize', mute);
      window.removeEventListener('orientationchange', mute);
    };
  }, [zipWelcomeMode]);

  React.useEffect(() => {
    if (!readerExpanded || typeof document === 'undefined') return undefined;
    const previousOverflow = document.body.style.overflow;
    const onKeyDown = event => {
      if (event.key === 'Escape') setReaderExpanded(false);
    };
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [readerExpanded]);

  // Rebuild the journey SVG's road, footprints and sky for the actual
  // available width. This mirrors the uploaded HTML's desktop viewBox logic:
  // the traveler walks a longer road instead of stretching a tiny illustration.
  React.useEffect(() => {
    if (!zipWelcomeMode) return undefined;
    const svg = readingRef.current?.closest('.custom-lesson-page')?.querySelector('#journey-svg');
    if (!svg) return undefined;
    const namespace = 'http://www.w3.org/2000/svg';
    const originalViewBox = '152 0 400 76';
    const roads = Array.from(svg.querySelectorAll('path[d^="M150 70"]'));
    const originalRoads = roads.map(path => path.getAttribute('d'));
    const trailRect = svg.querySelector('#trail-clip-rect');
    const trailGroup = trailRect?.closest('clipPath') ? svg.querySelector('g[clip-path="url(#trail-clip)"]') : null;
    const originalTrail = trailGroup?.innerHTML || '';
    const sky = svg.querySelector('#journey-sky');
    const oldPrints = Array.from(svg.querySelectorAll('g[fill="#6B736E"]'))
      .find(group => group.id !== 'journey-sky' && !group.hasAttribute('clip-path'));
    const moon = sky?.querySelector('path:not(.star-tw)');
    const dragonHost = readingRef.current?.closest('.custom-lesson-page')?.querySelector('.la-original-dragon-art');
    const dragonSvg = dragonHost?.querySelector('svg.dragon-header-art');
    const dragonFrame = dragonSvg?.querySelector(':scope > g[stroke]');
    let framePieces = [];
    let extraSky = null;
    let busy = false;
    let lastKey = '';
    const buildFiligreeFrame = () => {
      if (!dragonHost || !dragonSvg || !dragonFrame) return;
      framePieces.forEach(piece => piece.remove());
      framePieces = [];
      const hostRect = dragonHost.getBoundingClientRect();
      const height = hostRect.height;
      const width = hostRect.width;
      if (!height || !width) return;
      dragonSvg.setAttribute('preserveAspectRatio', 'none');
      dragonFrame.style.display = 'none';
      const cap = 44 * height / 76;
      const makePiece = (viewBox, preserve, left, pieceWidth) => {
        const piece = document.createElementNS(namespace, 'svg');
        piece.setAttribute('viewBox', viewBox);
        piece.setAttribute('preserveAspectRatio', preserve);
        piece.setAttribute('fill', 'none');
        piece.setAttribute('class', 'dragon-header-art la-frame-piece');
        piece.style.position = 'absolute';
        piece.style.top = '0';
        piece.style.height = '100%';
        piece.style.left = `${left}px`;
        piece.style.width = `${pieceWidth}px`;
        const group = dragonFrame.cloneNode(true);
        group.style.display = '';
        piece.appendChild(group);
        dragonHost.insertBefore(piece, dragonSvg.nextSibling);
        framePieces.push(piece);
      };
      makePiece('0 0 44 76', 'xMinYMid meet', 0, cap);
      makePiece('676 0 44 76', 'xMaxYMid meet', width - cap, cap);
      makePiece('44 0 632 76', 'none', cap, Math.max(0, width - 2 * cap));
    };
    const random = seed => {
      const value = Math.sin(seed * 9301.7 + 49297.3) * 233280.7;
      return value - Math.floor(value);
    };
    const createSvg = (tag, attributes) => {
      const node = document.createElementNS(namespace, tag);
      Object.entries(attributes).forEach(([key, value]) => node.setAttribute(key, String(value)));
      return node;
    };
    const layout = () => {
      if (busy) return;
      const rect = svg.getBoundingClientRect();
      const width = rect.width;
      if (!width || !rect.height || window.innerWidth < 50) return;
      const key = [width.toFixed(1), rect.height.toFixed(1), window.innerWidth >= 1024].join('|');
      if (key === lastKey) return;
      lastKey = key;
      busy = true;
      try {
        const desktop = window.innerWidth >= 1024 && width > 300;
        if (extraSky) { extraSky.remove(); extraSky = null; }
        if (oldPrints) oldPrints.style.display = desktop ? 'none' : '';
        if (moon) {
          const moonTransform = desktop ? ' translate(378 19) scale(1.4) translate(-378 -19)' : '';
          moon.setAttribute('transform', 'translate(-14 0)' + moonTransform);
          moon.setAttribute('stroke-width', desktop ? '1.2' : '0.8');
        }
        if (!desktop) {
          svg.setAttribute('viewBox', originalViewBox);
          roads.forEach((path, index) => path.setAttribute('d', originalRoads[index]));
          if (trailGroup) trailGroup.innerHTML = originalTrail;
          if (trailRect) trailRect.setAttribute('x', '380');
          svg.dataset.journeyStart = '392';
          svg.dataset.journeyEnd = '512';
          svg.dataset.journeyTrailStart = '380';
        } else {
          const scale = Math.max(.55, rect.height / 76);
          const viewBoxWidth = width / scale;
          const x0 = 552 - viewBoxWidth;
          svg.setAttribute('viewBox', `${x0.toFixed(2)} 0 ${viewBoxWidth.toFixed(2)} 76`);
          roads.forEach((path, index) => path.setAttribute('d',
            originalRoads[index]
              .replace(/M150 /g, `M${(x0 - 10).toFixed(1)} `)
              .replace(/L150 /g, `L${(x0 - 10).toFixed(1)} `)
          ));
          const start = x0 + 34;
          const end = 512;
          svg.dataset.journeyStart = String(start);
          svg.dataset.journeyEnd = String(end);
          svg.dataset.journeyTrailStart = String(start - 8);
          if (trailRect) trailRect.setAttribute('x', String(start - 8));
          if (trailGroup) {
            let footprints = '';
            for (let x = start - 2, index = 0; x < end + 2; x += 12, index += 1) {
              footprints += `<ellipse cx="${x.toFixed(1)}" cy="${index % 2 ? '70.4' : '69.2'}" rx="3.4" ry="1.2" />`;
            }
            trailGroup.innerHTML = footprints;
          }
          if (sky) {
            extraSky = createSvg('g', { fill: '#6B736E' });
            const count = Math.floor((152 - x0) / 22);
            for (let index = 0; index < count; index += 1) {
              const cx = x0 + 6 + random(index + 1) * (152 - x0 - 12);
              const cy = 6 + random(index + 77) * 36;
              const radius = .6 + random(index + 191) * .7;
              const star = createSvg('circle', { cx: cx.toFixed(1), cy: cy.toFixed(1), r: radius.toFixed(2) });
              if (index % 4 === 0) {
                star.setAttribute('class', 'star-tw');
                star.style.animationDelay = `${(random(index + 5) * 3).toFixed(1)}s`;
              }
              extraSky.appendChild(star);
            }
            sky.appendChild(extraSky);
          }
        }
      } finally {
        busy = false;
      }
      buildFiligreeFrame();
      window.dispatchEvent(new Event('resize'));
    };
    const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(layout) : null;
    resizeObserver?.observe(svg);
    if (dragonHost) resizeObserver?.observe(dragonHost);
    window.addEventListener('resize', layout, { passive: true });
    window.addEventListener('orientationchange', layout);
    layout();
    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener('resize', layout);
      window.removeEventListener('orientationchange', layout);
      delete svg.dataset.journeyStart;
      delete svg.dataset.journeyEnd;
      delete svg.dataset.journeyTrailStart;
    };
  }, [zipWelcomeMode, lesson?.id]);

  React.useEffect(() => {
    const article = readingRef.current;
    if (!article) return undefined;
    let lastJourneyX = null;
    let walkTimer = null;
    let scrollbarIdleTimer = null;
    const updateSourceProgress = () => {
      const container = getScrollContainer();
      if (!container) return;
      const isDocumentScroll = container === document.scrollingElement || container === document.documentElement;
      const scrollY = isDocumentScroll ? window.scrollY : container.scrollTop;
      const viewportHeight = isDocumentScroll ? window.innerHeight : container.clientHeight;
      const containerTop = isDocumentScroll ? 0 : container.getBoundingClientRect().top;
      const maxScroll = Math.max(0, container.scrollHeight - viewportHeight);
      const bounds = article.getBoundingClientRect();
      const startY = bounds.top - containerTop + scrollY - viewportHeight * 0.3;
      const completionTarget = article.closest('.la-read-wrap')?.querySelector('.custom-lesson-completion button')
        || article.closest('.la-read-wrap')?.querySelector('.custom-lesson-completion')
        || article.querySelector('.custom-lesson-completion button')
        || article.querySelector('.custom-lesson-completion');
      let endY = maxScroll;
      if (completionTarget) {
        const target = completionTarget.getBoundingClientRect();
        endY = Math.min(maxScroll, target.top - containerTop + scrollY - viewportHeight * 0.85);
      } else if (zipWelcomeMode) {
        endY = Math.min(maxScroll, bounds.bottom - containerTop + scrollY - viewportHeight * 0.85);
      }
      const total = Math.max(1, endY - startY);
      const pct = Math.max(0, Math.min(100, ((scrollY - startY) / total) * 100));
      const rounded = Math.round(pct);
      const frame = article.closest('.custom-lesson-page');
      const svg = frame?.querySelector('#journey-svg');
      const traveler = svg?.querySelector('#journey-traveler');
      const sky = svg?.querySelector('#journey-sky');
      const trail = svg?.querySelector('#trail-clip-rect');
      let isMoving = false;
      if (traveler) {
        const start = Number(svg?.dataset.journeyStart || 392);
        const end = Number(svg?.dataset.journeyEnd || 512);
        const trailStart = Number(svg?.dataset.journeyTrailStart || 380);
        const x = start + (pct / 100) * (end - start);
        isMoving = lastJourneyX !== null && Math.abs(x - lastJourneyX) > 0.12;
        traveler.setAttribute('transform', `translate(${x.toFixed(2)} 0)`);
        lastJourneyX = x;
        if (trail) trail.setAttribute('width', String(Math.max(0, x - trailStart + 4).toFixed(2)));
      }
      if (sky) sky.style.opacity = String((1 - pct / 100).toFixed(3));
      if (svg) {
        svg.classList.toggle('is-done', pct >= 100);
        if (pct >= 100) {
          svg.classList.remove('is-walking');
          window.clearTimeout(walkTimer);
        } else if (isMoving) {
          svg.classList.add('is-walking');
          window.clearTimeout(walkTimer);
          walkTimer = window.setTimeout(() => svg.classList.remove('is-walking'), 720);
        }
      }
      const ring = frame?.querySelector(zipWelcomeMode ? '#header-ring-progress' : '#la-original-ring-progress');
      if (ring) ring.style.strokeDashoffset = String((59.69 - (rounded / 100) * 59.69).toFixed(2));
      const metric = frame?.querySelector(zipWelcomeMode ? '#read-progress-metric' : '#la-original-progress-metric');
      if (metric) metric.textContent = `${rounded}% Read`;
      const progressBar = frame?.querySelector(zipWelcomeMode ? '#global-read-bar' : '.la-original-global-read-track > span');
      if (progressBar) progressBar.style.width = `${pct.toFixed(2)}%`;
    };
    const container = getScrollContainer();
    const isDocumentScroll = container === document.scrollingElement || container === document.documentElement;
    const target = isDocumentScroll ? window : container;
    const handleScroll = () => {
      updateSourceProgress();
      if (!isDocumentScroll && container.classList) {
        container.classList.add('is-scrolling');
        window.clearTimeout(scrollbarIdleTimer);
        scrollbarIdleTimer = window.setTimeout(() => container.classList.remove('is-scrolling'), 650);
      }
    };
    target?.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', updateSourceProgress);
    const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateSourceProgress) : null;
    resizeObserver?.observe(article);
    if (contentRef.current) resizeObserver?.observe(contentRef.current);
    const frameId = window.requestAnimationFrame(updateSourceProgress);
    updateSourceProgress();
    return () => {
      window.cancelAnimationFrame(frameId);
      resizeObserver?.disconnect();
      window.clearTimeout(walkTimer);
      window.clearTimeout(scrollbarIdleTimer);
      if (!isDocumentScroll) container?.classList.remove('is-scrolling');
      target?.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', updateSourceProgress);
    };
  }, [lesson?.id, canComplete, isDesktopLessonViewport]);

  const clearSentenceHighlight = React.useCallback(() => {
    if (typeof window !== 'undefined' && window.CSS?.highlights) {
      window.CSS.highlights.delete('custom-lesson-current-sentence');
    }
    if (fallbackHighlightRef.current) {
      fallbackHighlightRef.current.classList.remove('custom-lesson-reading-active');
      fallbackHighlightRef.current = null;
    }
  }, []);

  const highlightSentence = React.useCallback((index) => {
    clearSentenceHighlight();
    const sentence = sentencesRef.current[index];
    if (!sentence || typeof document === 'undefined') return;
    const range = makeSentenceRange(sentence, sentenceNodesRef.current);
    if (!range) return;
    const element = range.startContainer.parentElement;
    const block = element?.closest('p, li, h1, h2, h3, h4, blockquote') || element;
    if (block) {
      block.classList.add('custom-lesson-reading-active');
      fallbackHighlightRef.current = block;
    }
    if (typeof window !== 'undefined' && window.CSS?.highlights && typeof window.Highlight === 'function') {
      try {
        window.CSS.highlights.set('custom-lesson-current-sentence', new window.Highlight(range));
      } catch {
        // The block-level tint remains as a fallback in older browsers.
      }
    }
  }, [clearSentenceHighlight]);

  const speakAt = React.useCallback((index, session) => {
    const sentence = sentencesRef.current[index];
    if (!sentence || typeof window === 'undefined') {
      setIsPlaying(false);
      setIsPaused(false);
      return;
    }
    setCurrentSentence(index);
    currentSentenceRef.current = index;
    highlightSentence(index);
    const spokenText = `${sentence.speakPrefix || ''}${sentence.text}`
      .replace(/[“”]/g, '"')
      .replace(/[‘’]/g, "'")
      .replace(/^Reading Completion Requirement:\s*/i, 'Reading Completion Requirement. ')
      .trim();
    const hasNativeSpeech = 'speechSynthesis' in window && typeof window.SpeechSynthesisUtterance === 'function';
    if (!hasNativeSpeech) {
      setReaderStatus('Following the lesson text. Speech audio is unavailable in this browser.');
      if (speechFallbackTimerRef.current) window.clearTimeout(speechFallbackTimerRef.current);
      const duration = Math.max(1500, (spokenText.length * 52) / Math.max(.75, rateRef.current));
      speechFallbackTimerRef.current = window.setTimeout(() => {
        speechFallbackTimerRef.current = null;
        if (session !== sessionRef.current) return;
        if (index + 1 < sentencesRef.current.length) {
          const pauseMs = Math.round((sentence.kind === 'heading' ? 680 : sentence.kind === 'notice' ? 750 : 380) / Math.max(.75, rateRef.current));
          speechPauseTimerRef.current = window.setTimeout(() => {
            speechPauseTimerRef.current = null;
            if (session === sessionRef.current) speakAt(index + 1, session);
          }, pauseMs);
        } else {
          setIsPlaying(false);
          setIsPaused(false);
          setReaderStatus('Finished following the lesson text.');
          showReaderToast('Finished reading the entire lesson');
        }
      }, duration);
      return;
    }
    const utterance = new window.SpeechSynthesisUtterance(/[.!?]$/.test(spokenText) ? spokenText : `${spokenText}.`);
    utterance.rate = rateRef.current;
    utterance.pitch = 1;
    if (preferredVoiceRef.current) utterance.voice = preferredVoiceRef.current;
    utterance.onstart = () => {
      if (session !== sessionRef.current) return;
      if (speechStartTimerRef.current) window.clearTimeout(speechStartTimerRef.current);
      speechStartTimerRef.current = null;
      setReaderStatus('Reading aloud now.');
      scrollSentenceIntoView(index);
    };
    utterance.onend = () => {
      if (session !== sessionRef.current) return;
      if (speechStartTimerRef.current) window.clearTimeout(speechStartTimerRef.current);
      speechStartTimerRef.current = null;
      if (index + 1 < sentencesRef.current.length) {
        const kind = sentence.kind || 'body';
        const pauseMs = Math.round((kind === 'heading' ? 680 : kind === 'notice' ? 750 : 380) / Math.max(0.75, rateRef.current));
        if (speechPauseTimerRef.current) window.clearTimeout(speechPauseTimerRef.current);
        speechPauseTimerRef.current = window.setTimeout(() => {
          speechPauseTimerRef.current = null;
          if (session === sessionRef.current) speakAt(index + 1, session);
        }, pauseMs);
      } else {
        setIsPlaying(false);
        setIsPaused(false);
        const lastSentence = Math.max(0, sentencesRef.current.length - 1);
        setCurrentSentence(lastSentence);
        currentSentenceRef.current = lastSentence;
        setReaderStatus('Finished reading. Press Restart to listen again.');
        showReaderToast('Finished reading the entire lesson');
      }
    };
    utterance.onerror = (event) => {
      if (session !== sessionRef.current || event.error === 'canceled' || event.error === 'interrupted') return;
      if (speechStartTimerRef.current) window.clearTimeout(speechStartTimerRef.current);
      speechStartTimerRef.current = null;
      if (speechFallbackTimerRef.current) window.clearTimeout(speechFallbackTimerRef.current);
      setReaderStatus('Following the lesson text. Speech audio was unavailable.');
      const duration = Math.max(1500, (spokenText.length * 52) / Math.max(.75, rateRef.current));
      speechFallbackTimerRef.current = window.setTimeout(() => {
        speechFallbackTimerRef.current = null;
        if (session === sessionRef.current) {
          if (index + 1 < sentencesRef.current.length) {
            const pauseMs = Math.round((sentence.kind === 'heading' ? 680 : sentence.kind === 'notice' ? 750 : 380) / Math.max(.75, rateRef.current));
            speechPauseTimerRef.current = window.setTimeout(() => {
              speechPauseTimerRef.current = null;
              if (session === sessionRef.current) speakAt(index + 1, session);
            }, pauseMs);
          } else {
            setIsPlaying(false);
            setIsPaused(false);
            setReaderStatus('Finished following the lesson text.');
            showReaderToast('Finished reading the entire lesson');
          }
        }
      }, duration);
    };
    try {
      // Resume and speak immediately inside the Play tap. Some mobile browsers
      // suspend speech until resume() is called after a previous cancel/pause.
      window.speechSynthesis.resume();
      window.speechSynthesis.speak(utterance);
      if (speechStartTimerRef.current) window.clearTimeout(speechStartTimerRef.current);
      speechStartTimerRef.current = window.setTimeout(() => {
        if (session !== sessionRef.current) return;
        // Some mobile speech engines accept the request but never start it.
        // Fall back to the reference's timed sentence progression instead of
        // leaving the learner with a dead Play control.
        const fallbackSession = sessionRef.current + 1;
        sessionRef.current = fallbackSession;
        window.speechSynthesis.cancel();
        setReaderStatus('Following the lesson text. Audio did not start on this device.');
        const duration = Math.max(1500, (spokenText.length * 52) / Math.max(.75, rateRef.current));
        speechFallbackTimerRef.current = window.setTimeout(() => {
          speechFallbackTimerRef.current = null;
          if (fallbackSession !== sessionRef.current) return;
          if (index + 1 < sentencesRef.current.length) {
            const pauseMs = Math.round((sentence.kind === 'heading' ? 680 : sentence.kind === 'notice' ? 750 : 380) / Math.max(.75, rateRef.current));
            speechPauseTimerRef.current = window.setTimeout(() => {
              speechPauseTimerRef.current = null;
              if (fallbackSession === sessionRef.current) speakAt(index + 1, fallbackSession);
            }, pauseMs);
          } else {
            setIsPlaying(false);
            setIsPaused(false);
            setReaderStatus('Finished following the lesson text.');
            showReaderToast('Finished reading the entire lesson');
          }
        }, duration);
      }, 7000);
    } catch {
      if (speechStartTimerRef.current) window.clearTimeout(speechStartTimerRef.current);
      speechStartTimerRef.current = null;
      setReaderStatus('Following the lesson text. Speech audio could not start.');
      const duration = Math.max(1500, (spokenText.length * 52) / Math.max(.75, rateRef.current));
      speechFallbackTimerRef.current = window.setTimeout(() => {
        speechFallbackTimerRef.current = null;
        if (session !== sessionRef.current) return;
        if (index + 1 < sentencesRef.current.length) {
          const pauseMs = Math.round((sentence.kind === 'heading' ? 680 : sentence.kind === 'notice' ? 750 : 380) / Math.max(.75, rateRef.current));
          speechPauseTimerRef.current = window.setTimeout(() => {
            speechPauseTimerRef.current = null;
            if (session === sessionRef.current) speakAt(index + 1, session);
          }, pauseMs);
        } else {
          setIsPlaying(false);
          setIsPaused(false);
          setReaderStatus('Finished following the lesson text.');
          showReaderToast('Finished reading the entire lesson');
        }
      }, duration);
    }
  }, [highlightSentence, showReaderToast]);

  const playFrom = React.useCallback((index) => {
    if (typeof window === 'undefined' || !sentencesRef.current.length) return;
    sessionRef.current += 1;
    const session = sessionRef.current;
    if (speechStartTimerRef.current) window.clearTimeout(speechStartTimerRef.current);
    if (speechPauseTimerRef.current) window.clearTimeout(speechPauseTimerRef.current);
    speechStartTimerRef.current = null;
    speechPauseTimerRef.current = null;
    window.speechSynthesis?.cancel();
    if (speechFallbackTimerRef.current) window.clearTimeout(speechFallbackTimerRef.current);
    speechFallbackTimerRef.current = null;
    setIsPaused(false);
    setIsPlaying(true);
    setReaderStatus('Starting audio...');
    // Do not defer this call: mobile browsers may require the speech request
    // to happen directly from the user's tap.
    speakAt(Math.max(0, Math.min(index, sentencesRef.current.length - 1)), session);
  }, [speakAt]);

  const stopReading = React.useCallback(() => {
    sessionRef.current += 1;
    if (speechStartTimerRef.current) window.clearTimeout(speechStartTimerRef.current);
    if (speechPauseTimerRef.current) window.clearTimeout(speechPauseTimerRef.current);
    speechStartTimerRef.current = null;
    speechPauseTimerRef.current = null;
    if (speechFallbackTimerRef.current) window.clearTimeout(speechFallbackTimerRef.current);
    speechFallbackTimerRef.current = null;
    if (typeof window !== 'undefined') window.speechSynthesis?.cancel();
    setIsPlaying(false);
    setIsPaused(false);
    setReaderStatus('Reading stopped.');
  }, []);

  React.useEffect(() => {
    if (typeof document === 'undefined' || !window.CSS?.highlights) return undefined;
    const style = document.createElement('style');
    style.setAttribute('data-custom-lesson-highlight', 'true');
    style.textContent = `::highlight(custom-lesson-current-sentence) {
      background: color-mix(in oklab, var(--primary) 24%, transparent);
      color: inherit;
      text-decoration: underline;
      text-decoration-color: var(--primary);
      text-decoration-thickness: 2px;
      text-underline-offset: 3px;
    }`;
    document.head.appendChild(style);
    return () => style.remove();
  }, []);

  React.useEffect(() => {
    const supported = typeof window !== 'undefined' && typeof document !== 'undefined';
    setSpeechSupported(supported);
    const result = collectReadingSentences(contentRef.current);
    sentencesRef.current = result.sentences;
    sentenceNodesRef.current = result.nodes;
    setSentences(result.sentences);
    let saved = 0;
    if (storageKey) {
      try {
        const stored = Number(window.localStorage.getItem(storageKey));
        if (Number.isInteger(stored) && stored > 0) saved = Math.min(stored, Math.max(0, result.sentences.length - 1));
      } catch {
        // Reading remains available when browser storage is disabled.
      }
    }
    setCurrentSentence(saved);
    currentSentenceRef.current = saved;
    setSavedPosition(saved > 0);
    if (saved > 0) highlightSentence(saved);
    return () => {
      sessionRef.current += 1;
      if (speechStartTimerRef.current) window.clearTimeout(speechStartTimerRef.current);
      if (speechPauseTimerRef.current) window.clearTimeout(speechPauseTimerRef.current);
      if (speechFallbackTimerRef.current) window.clearTimeout(speechFallbackTimerRef.current);
      speechStartTimerRef.current = null;
      speechPauseTimerRef.current = null;
      speechFallbackTimerRef.current = null;
      if (typeof window !== 'undefined') window.speechSynthesis?.cancel();
      clearSentenceHighlight();
    };
  }, [lesson?.id, storageKey, clearSentenceHighlight, highlightSentence]);

  // Make the reading text itself navigable, matching the reference's
  // click-to-select sentence behavior without wrapping or rewriting lesson HTML.
  React.useEffect(() => {
    const root = contentRef.current;
    if (!zipWelcomeMode || !root) return undefined;
    const handleContentClick = (event) => {
      if (event.target.closest('a, button, input, textarea, select, video, audio, [contenteditable="true"]')) return;
      let caret = null;
      if (document.caretRangeFromPoint) caret = document.caretRangeFromPoint(event.clientX, event.clientY);
      else if (document.caretPositionFromPoint) {
        const position = document.caretPositionFromPoint(event.clientX, event.clientY);
        if (position) {
          caret = document.createRange();
          caret.setStart(position.offsetNode, position.offset);
          caret.collapse(true);
        }
      }
      if (!caret || caret.startContainer.nodeType !== Node.TEXT_NODE) return;
      const nodeRecord = sentenceNodesRef.current.find(item => item.node === caret.startContainer);
      if (!nodeRecord) return;
      const absoluteOffset = nodeRecord.start + caret.startOffset;
      const index = sentencesRef.current.findIndex(sentence =>
        absoluteOffset >= sentence.start && absoluteOffset <= sentence.end
      );
      if (index < 0) return;
      currentSentenceRef.current = index;
      setCurrentSentence(index);
      setSavedPosition(false);
      if (isPlaying) playFrom(index);
      else {
        highlightSentence(index);
        showReaderToast(`Selected part ${index + 1} — press Play to listen`);
      }
    };
    root.addEventListener('click', handleContentClick);
    return () => root.removeEventListener('click', handleContentClick);
  }, [zipWelcomeMode, sentences, isPlaying, playFrom, highlightSentence, showReaderToast]);

  React.useEffect(() => {
    if (storageKey && sentences.length) {
      try {
        window.localStorage.setItem(storageKey, String(currentSentence));
      } catch {
        // Storage restrictions must not interrupt the lesson.
      }
    }
  }, [storageKey, sentences.length, currentSentence]);

  React.useEffect(() => {
    try {
      window.localStorage.setItem(READER_PREFERENCES_KEY, JSON.stringify({ rate }));
    } catch {
      // Reading speed remains usable when browser storage is disabled.
    }
  }, [rate]);

  React.useEffect(() => {
    highlightSentence(currentSentence);
  }, [currentSentence, sentences, highlightSentence]);

  React.useEffect(() => {
    if (!readerExpanded || !showSentenceList || !sentenceDrawerRef.current) return;
    const activeRow = sentenceDrawerRef.current.querySelector(`[data-drawer-idx="${currentSentence}"]`);
    activeRow?.scrollIntoView?.({ block: 'nearest' });
  }, [currentSentence, readerExpanded, showSentenceList]);

  const handlePlay = () => {
    if (!sentencesRef.current.length) {
      setReaderStatus('No lesson text was found to read aloud.');
      setReaderExpanded(true);
      return;
    }
    if (isPaused) {
      // Restart the current sentence instead of relying on native resume().
      // Several mobile speech engines lose their paused queue after a short wait.
      playFrom(currentSentenceRef.current);
      return;
    }
    playFrom(currentSentenceRef.current);
  };
  const handlePause = () => {
    if (!isPlaying) return;
    // Invalidate callbacks from the old utterance before cancelling it.
    // Resume will speak the current sentence again, so progress is not lost.
    sessionRef.current += 1;
    if (speechStartTimerRef.current) window.clearTimeout(speechStartTimerRef.current);
    if (speechPauseTimerRef.current) window.clearTimeout(speechPauseTimerRef.current);
    speechStartTimerRef.current = null;
    speechPauseTimerRef.current = null;
    if (speechFallbackTimerRef.current) window.clearTimeout(speechFallbackTimerRef.current);
    speechFallbackTimerRef.current = null;
    window.speechSynthesis?.cancel();
    setIsPlaying(false);
    setIsPaused(true);
    setReaderStatus('Paused. Press Resume to continue from this sentence.');
  };
  const handleRestart = () => {
    currentSentenceRef.current = 0;
    setCurrentSentence(0);
    setSavedPosition(false);
    scrollSentenceIntoView(0);
    if (isPlaying) playFrom(0);
    else {
      highlightSentence(0);
      if (isPaused) setReaderStatus('Paused at the beginning. Press Play to continue.');
    }
  };
  const handleSeek = (event) => {
    const next = Number(event.target.value);
    currentSentenceRef.current = next;
    setCurrentSentence(next);
    setSavedPosition(false);
    scrollSentenceIntoView(next);
    if (isPlaying) playFrom(next);
  };
  const handleRateChange = (event) => {
    const nextRate = Number(event.target.value);
    rateRef.current = nextRate;
    setRate(nextRate);
    if (isPlaying) playFrom(currentSentenceRef.current);
  };
  const heroTitle = lesson?.title || 'Explore, understand and apply what you learn.';
  const dragonHeaderArt = (
    <div className="la-original-dragon-art" aria-hidden="true" dangerouslySetInnerHTML={{ __html: dragonHeaderOriginalSvg }} />
  );
  const journeyArt = (
    <div className="la-original-journey-art" aria-hidden="true" dangerouslySetInnerHTML={{ __html: journeyOriginalSvg }} />
  );
  const journeyProgressCard = (
    <div className={`la-original-progress-card ${zipWelcomeMode ? 'la-pill' : ''}`} aria-live="polite">
      <svg className="la-original-progress-ring" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" strokeWidth="2.5" className="la-original-ring-track" />
        <circle id={zipWelcomeMode ? 'header-ring-progress' : 'la-original-ring-progress'} cx="12" cy="12" r="9.5" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="59.69" strokeDashoffset="59.69" className="la-original-ring-value" />
      </svg>
      <span id={zipWelcomeMode ? 'read-progress-metric' : 'la-original-progress-metric'}>0% Read</span>
    </div>
  );
  const journeyHeaderContent = zipWelcomeMode ? (
    <>
      {dragonHeaderArt}
      <div className="la-original-header-journey-row">
        {journeyArt}
        {journeyProgressCard}
      </div>
    </>
  ) : (
    <>
      {dragonHeaderArt}
      {journeyArt}
      {journeyProgressCard}
    </>
  );

  return (
    <div className={`custom-lesson-page ${editorialMode ? 'la-editorial-lesson' : ''} ${zipWelcomeMode ? 'la-zip-welcome' : ''}`} data-custom-lesson-mode={mode}>
      {zipWelcomeMode ? (
        <header className="la-original-journey-header sticky top-0 z-30" aria-label="Your lesson reading journey">
          <div className="la-head-inner">
            {journeyHeaderContent}
          </div>
          <div className="la-original-global-read-track" aria-hidden="true"><span id="global-read-bar" /></div>
        </header>
      ) : (
        <>
          <section className="la-original-journey-header" aria-label="Your lesson reading journey">
            {journeyHeaderContent}
          </section>
          <div className="la-original-global-read-track" aria-hidden="true"><span /></div>
        </>
      )}
      {!hideLessonHero && (
        <header className="la-custom-lesson-heading">
          <span>READ</span>
          <h1>{heroTitle}</h1>
          {lesson?.description && <p>{lesson.description}</p>}
        </header>
      )}
      {typeof document !== "undefined" && createPortal(
      <div id={zipWelcomeMode ? 'audio-dock-container' : undefined} className={`la-audio-dock ${navigationOpen ? "is-navigation-open" : ""} ${audioDockLeft ? "is-docked-left" : ""}`}>
  <div id={zipWelcomeMode ? 'audio-capsule' : undefined} className={zipWelcomeMode ? `inline-flex items-center gap-2.5 rounded-full bg-card/95 backdrop-blur-xl border-2 border-primary shadow-lg pl-2.5 pr-4 py-2 transition-all ${isPlaying ? "narrating" : ""}` : "la-audio-capsule"}>
    <button type="button" id={zipWelcomeMode ? 'capsule-quick-toggle' : undefined} className={zipWelcomeMode ? "w-8 h-8 rounded-full bg-primary hover:bg-primary/90 text-primary-foreground flex items-center justify-center shadow-sm transition shrink-0" : "la-audio-quick-play"} onClick={isPlaying ? handlePause : handlePlay} aria-label={isPlaying ? "Pause narration" : "Play narration"} title="Play or pause narration">{isPlaying ? <svg id="capsule-play-svg" className="w-3.5 h-3.5 fill-current" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="4" width="4" height="16" /><rect x="14" y="4" width="4" height="16" /></svg> : <svg id="capsule-play-svg" className="w-3.5 h-3.5 fill-current ml-0.5" viewBox="0 0 24 24" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4" /></svg>}</button>
    <button type="button" id={zipWelcomeMode ? 'capsule-menu-trigger' : undefined} className={zipWelcomeMode ? "flex items-center gap-2.5 text-left group" : "la-audio-capsule-trigger"} onClick={() => setReaderExpanded(value => !value)} aria-expanded={readerExpanded} aria-controls={zipWelcomeMode ? "audio-drawer" : "la-audio-reader-panel"}>
      {zipWelcomeMode ? (
        <span className="flex flex-col leading-tight">
          <span className="flex items-center gap-1.5">
            <span className="flex items-end gap-[2px] h-2.5 text-primary" aria-hidden="true">
              <span className="w-[2px] h-full bg-current rounded-full wave-bar-1 origin-bottom" />
              <span className="w-[2px] h-full bg-current rounded-full wave-bar-2 origin-bottom" />
              <span className="w-[2px] h-full bg-current rounded-full wave-bar-3 origin-bottom" />
            </span>
            <span className="text-xs font-semibold text-foreground group-hover:text-primary transition">Play Audio Narration</span>
            <span id="capsule-sentence-tag" className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-primary/10 text-primary">{sentences.length ? `${Math.min(currentSentence + 1, sentences.length)}/${sentences.length}` : '0/0'}</span>
          </span>
          <span id="capsule-hint-text" className="text-[10.5px] text-muted-foreground group-hover:text-primary transition mt-0.5">{isPlaying ? 'Narration is playing' : 'Click to open audio controls'}</span>
        </span>
      ) : (
        <>
          <span className="la-audio-wave" aria-hidden="true"><i /><i /><i /></span>
          <span className="la-audio-capsule-copy"><strong>{isPlaying ? "Reading lesson aloud" : "Play Audio Narration"}</strong><small>{sentences.length ? "Part " + Math.min(currentSentence + 1, sentences.length) + " of " + sentences.length : "Open audio controls"}</small></span>
          <span className={`la-audio-chevron ${readerExpanded ? "is-open" : ""}`} aria-hidden="true">⌃</span>
        </>
      )}
      {zipWelcomeMode && <svg id="capsule-chevron-svg" className={`w-3.5 h-3.5 text-muted-foreground group-hover:text-primary transition-transform duration-200 shrink-0 ${readerExpanded ? 'rotate-180' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="18 15 12 9 6 15" /></svg>}
    </button>
  </div>
  {readerExpanded && typeof document !== 'undefined' && createPortal(
      <div id={zipWelcomeMode ? 'audio-modal-backdrop' : undefined} className="la-audio-modal-backdrop" role="presentation" onMouseDown={event => { if (event.target === event.currentTarget) setReaderExpanded(false); }}>
      <section id={zipWelcomeMode ? 'audio-drawer' : 'la-audio-reader-panel'} className={zipWelcomeMode ? "custom-lesson-reader-controls w-full max-w-[320px] rounded-xl bg-card border border-border shadow-xl p-3 space-y-2.5 text-foreground" : "custom-lesson-reader-controls la-audio-reader-panel la-audio-modal"} role="dialog" aria-modal="true" aria-labelledby={zipWelcomeMode ? "audio-modal-title" : "la-audio-modal-title"} aria-label="Read lesson aloud">
        {zipWelcomeMode ? (
          speechSupported ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-baseline gap-2 min-w-0">
                  <span id="audio-modal-title" className="text-[12.5px] font-semibold tracking-tight truncate">Audio narration</span>
                  <span id="narration-badge" className="text-[10.5px] text-muted-foreground truncate">{isPlaying ? 'Reading aloud...' : isPaused ? 'Paused' : 'Ready'}</span>
                </div>
                <button type="button" onClick={() => setReaderExpanded(false)} title="Close audio panel" aria-label="Close audio panel" className="p-1 -mr-1 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition shrink-0"><svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg></button>
              </div>

              <div className="grid grid-cols-4 gap-1.5 custom-lesson-reader-actions">
                <button id="audio-btn-play" type="button" onClick={handlePlay} disabled={!sentences.length || isPlaying} title="Play narration" aria-label="Play narration"><svg className="w-3 h-3 fill-current" viewBox="0 0 24 24" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4" /></svg><span>Play</span></button>
                <button id="audio-btn-pause" type="button" onClick={handlePause} disabled={!isPlaying} title="Pause narration" aria-label="Pause narration"><svg className="w-3 h-3 fill-current" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="4" width="4" height="16" /><rect x="14" y="4" width="4" height="16" /></svg><span>Pause</span></button>
                <button id="audio-btn-stop" type="button" onClick={stopReading} disabled={!isPlaying && !isPaused} title="Stop narration" aria-label="Stop narration"><svg className="w-3 h-3 fill-current" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="5" width="14" height="14" /></svg><span>Stop</span></button>
                <button id="audio-btn-restart" type="button" onClick={handleRestart} disabled={!sentences.length} title="Restart from beginning" aria-label="Restart from beginning"><svg className="w-3 h-3" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="1 4 1 10 7 10" /><path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10" /></svg><span>Restart</span></button>
              </div>

              <div className="flex items-center justify-between gap-2">
                <label htmlFor="audio-rate" className="text-[11px] font-medium text-muted-foreground">Reading speed</label>
                <BrandedSelect id="audio-rate" value={rate} onChange={handleRateChange} aria-label="Reading speed">
                  <option value="0.8">Slow (0.8x)</option>
                  <option value="1">Normal (1.0x)</option>
                  <option value="1.2">Fast (1.2x)</option>
                  <option value="1.5">Faster (1.5x)</option>
                </BrandedSelect>
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-medium text-muted-foreground">Reading position</span>
                  <span className="text-muted-foreground"><span id="audio-sentence-label">Part {sentences.length ? Math.min(currentSentence + 1, sentences.length) : 0} of {sentences.length}</span> <span className="opacity-50">·</span> <span id="audio-pct-label">{sentences.length ? Math.round((Math.min(currentSentence + 1, sentences.length) / sentences.length) * 100) : 0}%</span></span>
                </div>
                <input id="audio-scrubber" type="range" min="0" max={Math.max(0, sentences.length - 1)} step="1"
                  value={Math.min(currentSentence, Math.max(0, sentences.length - 1))}
                  onChange={handleSeek} disabled={!sentences.length}
                  aria-label="Lesson reading position" className="reader-slider w-full" />
                <div className="flex items-center justify-between gap-2 text-[10.5px] text-muted-foreground">
                  <span>Drag to jump to another part of the lesson.</span>
                  <button id="sentence-list-toggle-btn" type="button" onClick={() => setShowSentenceList(value => !value)} aria-expanded={showSentenceList} className="shrink-0 text-primary hover:underline underline-offset-2 font-medium">
                    <span id="sentence-list-toggle-label">{showSentenceList ? 'Hide list' : 'Show list'}</span>
                  </button>
                </div>
              </div>

              <div ref={sentenceDrawerRef} id="sentence-jump-drawer" className={`sentence-drawer max-h-36 overflow-y-auto rounded-lg border border-border divide-y divide-border ${showSentenceList ? "" : "hidden"}`} aria-label="Jump to lesson section or sentence">
                {showSentenceList && <div className="la-audio-sentence-list">{sentences.map((sentence, index) => {
                  const kind = sentence.kind || 'body';
                  return (
                    <button type="button" key={index} data-drawer-idx={index} className={index === currentSentence ? "is-current" : ""} onClick={() => { currentSentenceRef.current = index; setCurrentSentence(index); setSavedPosition(false); playFrom(index); }}>
                      <span className={`drawer-num tabular-nums text-[10px] w-4 shrink-0 mt-px ${index === currentSentence ? 'font-semibold text-primary' : 'text-muted-foreground'}`}>{String(index + 1).padStart(2, '0')}</span>
                      {kind === 'heading' && <span className="drawer-kind text-[8.5px] font-semibold uppercase tracking-wide px-1 py-px rounded bg-primary/10 text-primary shrink-0 mt-0.5">Title</span>}
                      {kind === 'notice' && <span className="drawer-kind notice text-[8.5px] font-semibold uppercase tracking-wide px-1 py-px rounded bg-red-600/10 text-red-700 dark:text-red-300 shrink-0 mt-0.5">Notice</span>}
                      <span className={`drawer-text line-clamp-2 leading-snug ${index === currentSentence ? 'font-semibold text-primary' : kind === 'heading' ? 'font-medium text-foreground' : 'text-muted-foreground'}`}>{sentence.text}</span>
                    </button>
                  );
                })}</div>}
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-border text-[10.5px] text-muted-foreground">
                <span>Floating button position: <span id="dock-position-status" className="font-medium text-foreground">{audioDockLeft ? 'Bottom Left' : 'Bottom Right'}</span></span>
                <button id="dock-corner-btn" type="button" onClick={() => { setAudioDockLeft(value => !value); showReaderToast(audioDockLeft ? 'Audio button moved to bottom-right corner' : 'Audio button moved to bottom-left corner'); }} title="Move floating audio button between bottom-left and bottom-right corners" aria-label="Move floating audio button between bottom-left and bottom-right corners" className="inline-flex items-center gap-1 text-primary hover:underline underline-offset-2 font-medium">
                  <span id="dock-corner-label">{audioDockLeft ? 'Move to Right' : 'Move to Left'}</span>
                </button>
              </div>
            </>
          ) : (
            <p className="custom-lesson-reader-note">Audio reading is not supported by this browser. You can still read the lesson normally.</p>
          )
        ) : (
          <>
            <div className="custom-lesson-reader-heading">
              <span id="la-audio-modal-title"><Volume2 aria-hidden="true" /> Listen to this lesson</span>
              <button type="button" className="la-audio-modal-close" onClick={() => setReaderExpanded(false)} aria-label="Close audio controls">×</button>
              {savedPosition && mode === 'student' && <small>Your last reading position is saved on this device.</small>}
            </div>
            {speechSupported ? (
              <>
                <div className={`custom-lesson-reader-status ${isPlaying ? 'is-active' : ''} ${readerStatus === 'Starting audio...' ? 'is-starting' : ''}`} role="status" aria-live="polite">
                  <span className="custom-lesson-reader-indicator" aria-hidden="true"><i /><i /><i /><i /></span>
                  <span>{readerStatus}</span>
                </div>
                <div className="custom-lesson-reader-actions">
                  <button type="button" onClick={handlePlay} disabled={!sentences.length || isPlaying} aria-label={isPlaying ? 'Reading aloud' : isPaused ? 'Resume reading' : 'Play reading'}><Play aria-hidden="true" /> {isPlaying ? 'Playing...' : isPaused ? 'Resume' : 'Play'}</button>
                  <button type="button" onClick={handlePause} disabled={!isPlaying} aria-label="Pause reading"><Pause aria-hidden="true" /> Pause</button>
                  <button type="button" onClick={stopReading} disabled={!isPlaying && !isPaused} aria-label="Stop reading"><Square aria-hidden="true" /> Stop</button>
                  <button type="button" onClick={handleRestart} disabled={!sentences.length} aria-label="Restart reading from the beginning"><RotateCcw aria-hidden="true" /> Restart</button>
                </div>
                <label className="custom-lesson-reader-speed">
                  <span>Reading speed</span>
                  <BrandedSelect value={rate} onChange={handleRateChange} aria-label="Reading speed">
                    <option value="0.8">Slow (0.8x)</option>
                    <option value="1">Normal (1.0x)</option>
                    <option value="1.2">Fast (1.2x)</option>
                    <option value="1.5">Faster (1.5x)</option>
                  </BrandedSelect>
                </label>
                <div className="la-audio-sentence-nav">
                  <button type="button" onClick={() => { const next = Math.max(0, currentSentenceRef.current - 1); currentSentenceRef.current = next; setCurrentSentence(next); if (isPlaying) playFrom(next); }} disabled={!sentences.length || currentSentence <= 0}>← Previous sentence</button>
                  <button type="button" onClick={() => { const next = Math.min(sentences.length - 1, currentSentenceRef.current + 1); currentSentenceRef.current = next; setCurrentSentence(next); if (isPlaying) playFrom(next); }} disabled={!sentences.length || currentSentence >= sentences.length - 1}>Next sentence →</button>
                </div>
                <div className="custom-lesson-reader-timeline">
                  <span>Reading progress</span>
                  <input type="range" min="0" max={Math.max(0, sentences.length - 1)} step="1" value={Math.min(currentSentence, Math.max(0, sentences.length - 1))} onChange={handleSeek} disabled={!sentences.length} aria-label="Move to a sentence in the lesson" />
                  <small>{sentences.length ? `Sentence ${Math.min(currentSentence + 1, sentences.length)} of ${sentences.length}` : 'No reading text found'}</small>
                </div>
                <p className="custom-lesson-reader-note">The highlighted sentence follows the narration. Move the progress bar to jump to another sentence.</p>
                <div className="la-audio-sentence-list-heading"><strong>Jump to a lesson part</strong><button type="button" onClick={() => setShowSentenceList(value => !value)}>{showSentenceList ? "Hide list" : "Show list"}</button></div>
                {showSentenceList && <div className="la-audio-sentence-list" aria-label="Jump to lesson sentence">{sentences.map((sentence, index) => <button type="button" key={index} className={index === currentSentence ? "is-current" : ""} onClick={() => { setCurrentSentence(index); currentSentenceRef.current = index; if (isPlaying) playFrom(index); else highlightSentence(index); }}><span>{index + 1}</span><span>{sentence.text}</span></button>)}</div>}
                <div className="la-audio-modal-footer"><span>Floating button position: {audioDockLeft ? "Bottom Left" : "Bottom Right"}</span><button type="button" onClick={() => setAudioDockLeft(value => !value)}>{audioDockLeft ? "Move to Right" : "Move to Left"}</button></div>
              </>
            ) : (
              <p className="custom-lesson-reader-note">Audio reading is not supported by this browser. You can still read the lesson normally.</p>
            )}
          </>
        )}
      </section>
      </div>, document.body)}
      </div>, document.body)}
      {zipWelcomeMode && typeof document !== 'undefined' && createPortal(
        <div id="reader-toast" className={`la-reader-toast ${readerToast ? 'is-visible' : ''}`} role="status" aria-live="polite">
          <span className="la-reader-toast-dot" aria-hidden="true" />
          <span>{readerToast || 'Updated'}</span>
        </div>, document.body
      )}
      {zipWelcomeMode ? (
        <div className="la-read-wrap">
          <article id="reading-column" ref={readingRef} className="custom-lesson-system reading-column" aria-label={lesson?.title || 'Custom lesson'}>
            <div ref={contentRef} className="custom-lesson-reading-content">{children}</div>
          </article>
          {canComplete && (
            <section id="completion-module" className="custom-lesson-completion" aria-label="Complete this lesson">
              <p>You've reached the end of this lesson. Click below to mark it as complete and continue to your next lesson.</p>
              {isCompleted ? (
                <button id="complete-toggle-btn" type="button" className="is-completed" disabled aria-label="Lesson completed"><svg className="complete-check" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12" /></svg> COMPLETED</button>
              ) : (
                <button id="complete-toggle-btn" type="button" onClick={onComplete} disabled={isSaving}>{isSaving ? 'SAVING...' : 'MARK AS COMPLETE'}</button>
              )}
            </section>
          )}
          <div className="custom-lesson-content-end" aria-hidden="true" />
        </div>
      ) : (
        <article ref={readingRef} className={`custom-lesson-system ${editorialMode ? 'la-editorial-reading' : ''}`} aria-label={lesson?.title || 'Custom lesson'}>
          <div ref={contentRef} className="custom-lesson-reading-content">{children}</div>
          {canComplete && (
            <section className="custom-lesson-completion" aria-label="Complete this lesson">
              <p>You've reached the end of this lesson. Click below to mark it as complete and continue to your next lesson.</p>
              {isCompleted ? (
                <button type="button" className="is-completed" disabled aria-label="Lesson completed">COMPLETED <span aria-hidden="true">✓</span></button>
              ) : (
                <button type="button" onClick={onComplete} disabled={isSaving}>{isSaving ? 'SAVING...' : 'MARK AS COMPLETE'}</button>
              )}
            </section>
          )}
          <div className="custom-lesson-content-end" aria-hidden="true" />
        </article>
      )}
    </div>
  );
}
