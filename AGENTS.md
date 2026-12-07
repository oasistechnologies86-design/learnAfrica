# learnAfrica

React 19 + Vite frontend in `frontend/`, served in dev with
`npm run dev` (the reader work was checked at `localhost:5199`).

## Custom lesson reader

`frontend/src/components/customLessons/CustomLessonFrame.jsx` is the single
presentation path for every custom lesson (student, preview and instructor).
`LessonPage` renders it for all custom lessons, so a change there reaches every
lesson page. Styling lives in `ZipWelcomeLesson.css` (reader chrome) plus the
`--font-display` typography rules in `src/index.css`.

Notes worth remembering:

* Banner art (`dragon-header-original.svg`, `journey-original.svg`) is injected
  once through refs. Do not switch it back to `dangerouslySetInnerHTML`: React
  19 replaces those nodes on re-render, which silently detaches the SVG the
  journey layout mutates and the header falls back to its placeholder viewBox.
* `#journey-svg` is laid out from its measured width, so the layout effect
  retries with `requestAnimationFrame` until the banner has a real size and
  also listens for `load`, `resize` and a `ResizeObserver`.
* Reader type scale: Newsreader (self-hosted in `public/fonts/`) at
  1.875rem/3rem for h1, 1.5rem/1.6875rem for h2, 17.5px body at 1.85.
* Dark mode inverts only `.la-original-dragon-art`. The journey SVG must keep its
  own palette (`filter: none`), otherwise the walker and its lamp disappear into
  the banner.
* Narration highlighting has one definition: `::highlight(custom-lesson-current-sentence)`
  in `ZipWelcomeLesson.css`, plus the `.custom-lesson-reading-active` class for
  browsers without the Custom Highlight API. Never set `color` inside
  `::highlight`, or headings stop being green. Do not inject a runtime `<style>`
  for it: the bundle rule must stay the single source of truth.

## Lesson workspace layout

`LessonContentsSidebar` (`components/lesson/LessonContentsSidebar.jsx`) is the
one course-contents panel, used by `LessonPage` and `QuizPage`. On desktop it is
a flex sibling that animates `20rem` → `0`, so the pane takes the freed width;
on mobile it is a drawer. Keep lesson and quiz content fluid — no `max-width`
caps on the reading column.

* Scrollbars are 6px and brand green. `scrollbar-width`/`scrollbar-color` are
  inherited and make Chrome fall back to its ~10px standard scrollbar, ignoring
  `::-webkit-scrollbar`, so they belong only in the
  `@supports not selector(::-webkit-scrollbar)` fallback in `index.css`.
* The audio dock is portalled to `body` and positioned from
  `#audio-dock-container` alone. `.is-navigation-open` parks it beside the
  contents sidebar; the reading column reserves `--la-dock-lane` (≥1280px) so
  the player never covers text.

## Pushing

The sandbox token can read this repository but is not granted contents:write
(`git push` returns 403). Ask the user for a push-capable token or have them
push the branch themselves.
