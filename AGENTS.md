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

## Pushing

The sandbox token can read this repository but is not granted contents:write
(`git push` returns 403). Ask the user for a push-capable token or have them
push the branch themselves.
