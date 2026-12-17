/**
 * Exercise both real printPdf control paths without invoking an operating-system
 * print dialog. The PDF geometry is covered separately by verify:statement.
 */
import assert from 'node:assert/strict';
import { printPdf } from '../src/lib/pdf.js';

const original = {
  window: globalThis.window,
  document: globalThis.document,
  URL: globalThis.URL,
  requestAnimationFrame: globalThis.requestAnimationFrame,
};
const blob = new Blob(['%PDF-test'], { type: 'application/pdf' });
const makeWindow = () => {
  const listeners = {};
  return {
    listeners,
    addEventListener(name, fn) { listeners[name] = fn; },
    focusCount: 0,
    printCount: 0,
    focus() { this.focusCount += 1; },
    print() { this.printCount += 1; },
  };
};

try {
  // Popup path: a PDF tab is opened synchronously, the load handler prints,
  // the timeout fallback is bounded, and afterprint releases the blob URL.
  {
    const popup = makeWindow();
    const timers = [];
    const revoked = [];
    globalThis.URL = {
      createObjectURL: () => 'blob:receipt-pdf',
      revokeObjectURL: (url) => revoked.push(url),
    };
    globalThis.requestAnimationFrame = (fn) => fn();
    globalThis.window = {
      open: (url, target) => {
        assert.equal(url, 'blob:receipt-pdf');
        assert.equal(target, '_blank');
        return popup;
      },
      setTimeout: (fn, ms) => { timers.push({ fn, ms }); return 1; },
    };
    printPdf({ output: (kind) => { assert.equal(kind, 'blob'); return blob; } });
    assert.equal(timers[0].ms, 1200, 'popup fallback should be bounded');
    popup.listeners.load();
    assert.equal(popup.focusCount, 1);
    assert.equal(popup.printCount, 1);
    timers[0].fn();
    assert.equal(popup.printCount, 1, 'load and timeout must not print twice');
    popup.listeners.afterprint();
    assert.deepEqual(revoked, ['blob:receipt-pdf']);
  }

  // Popup-blocked path: the fallback iframe occupies the viewport, loads the
  // same PDF blob, invokes print, and is removed after printing.
  {
    let appended;
    let revoked = 0;
    const timers = [];
    const frameListeners = {};
    const frameWindow = {
      focusCount: 0, printCount: 0,
      focus() { this.focusCount += 1; },
      print() { this.printCount += 1; },
      addEventListener(name, fn) { frameListeners[name] = fn; },
    };
    const iframe = {
      style: {},
      contentWindow: frameWindow,
      setAttribute() {},
      removeCount: 0,
      remove() { this.removeCount += 1; },
    };
    globalThis.URL = {
      createObjectURL: () => 'blob:receipt-fallback',
      revokeObjectURL: () => { revoked += 1; },
    };
    globalThis.window = {
      open: () => null,
      setTimeout: (fn, ms) => { timers.push({ fn, ms }); return 1; },
    };
    globalThis.document = {
      createElement: (tag) => { assert.equal(tag, 'iframe'); return iframe; },
      body: { appendChild: (node) => { appended = node; } },
    };
    printPdf({ output: () => blob });
    assert.equal(appended, iframe);
    assert.equal(iframe.style.width, '100vw');
    assert.equal(iframe.style.height, '100vh');
    assert.equal(timers[0].ms, 120000);
    iframe.onload();
    assert.equal(frameWindow.focusCount, 1);
    assert.equal(frameWindow.printCount, 1);
    frameListeners.afterprint();
    assert.equal(iframe.removeCount, 1);
    assert.equal(revoked, 1);
  }

  console.log('PASS receipt PDF print: popup, bounded load fallback, viewport iframe and cleanup');
} finally {
  for (const [key, value] of Object.entries(original)) {
    if (value === undefined) delete globalThis[key];
    else globalThis[key] = value;
  }
}
