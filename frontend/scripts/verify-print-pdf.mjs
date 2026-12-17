/**
 * Verify receipt PDF print routing and object-URL lifecycle without opening
 * an operating-system print dialog. PDF layout is covered by verify:statement.
 */
import assert from 'node:assert/strict';
import { printPdf } from '../src/lib/pdf.js';

const originalDescriptors = Object.fromEntries(
  ['window', 'document', 'URL', 'navigator'].map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)])
);
const setGlobal = (key, value) => Object.defineProperty(globalThis, key, {
  configurable: true, enumerable: true, writable: true, value,
});
const blob = new Blob(['%PDF-test'], { type: 'application/pdf' });
const makeWindow = () => {
  const listeners = {};
  return {
    listeners,
    location: { replace(value) { this.replaced = value; } },
    addEventListener(name, fn) { listeners[name] = fn; },
    focusCount: 0,
    printCount: 0,
    focus() { this.focusCount += 1; },
    print() { this.printCount += 1; },
  };
};

try {
  // Desktop: print after load, revoke only after print completes. A pagehide
  // caused by navigating the reserved blank tab must never revoke the PDF URL.
  {
    const popup = makeWindow();
    const timers = [];
    const revoked = [];
    setGlobal('URL', {
      createObjectURL: () => 'blob:receipt-desktop',
      revokeObjectURL: (url) => revoked.push(url),
    });
    setGlobal('navigator', { userAgent: 'Desktop Chrome' });
    setGlobal('window', {
      open: () => popup,
      setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    });
    printPdf({ output: (kind) => { assert.equal(kind, 'blob'); return blob; } });
    assert.equal(popup.location.replaced, 'blob:receipt-desktop');
    assert.equal(popup.listeners.pagehide, undefined);
    assert.equal(revoked.length, 0, 'URL must survive tab navigation');
    popup.listeners.load();
    assert.equal(timers[0].ms, 2200, 'keep a fallback for browsers that do not emit load');
    assert.equal(timers[1].ms, 1800000, 'safety cleanup must not run before the viewer is closed');
    popup.listeners.load();
    assert.equal(timers[2].ms, 900, 'print shortly after the PDF viewer loads');
    timers[2].fn();
    assert.equal(popup.printCount, 1);
    popup.listeners.afterprint();
    assert.deepEqual(revoked, ['blob:receipt-desktop']);
  }

  // Android: show the PDF viewer and do not invoke print before the user
  // chooses Print in the viewer. Keep the URL alive for the open viewer.
  {
    const popup = makeWindow();
    const timers = [];
    const revoked = [];
    setGlobal('URL', {
      createObjectURL: () => 'blob:receipt-android',
      revokeObjectURL: (url) => revoked.push(url),
    });
    setGlobal('navigator', { userAgent: 'Mozilla/5.0 Android' });
    setGlobal('window', {
      open: () => popup,
      setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    });
    printPdf({ output: () => blob });
    assert.equal(popup.location.replaced, 'blob:receipt-android');
    assert.equal(popup.printCount, 0, 'mobile viewer must not auto-print');
    assert.equal(revoked.length, 0, 'mobile PDF URL must remain available');
    assert.equal(timers[0].ms, 1800000);
  }

  // Popup-blocked Android: navigate the current tab to the PDF, never a hidden iframe.
  {
    let assigned;
    const timers = [];
    setGlobal('URL', {
      createObjectURL: () => 'blob:receipt-blocked',
      revokeObjectURL: () => {},
    });
    setGlobal('navigator', { userAgent: 'Android' });
    setGlobal('window', {
      open: () => null,
      location: { assign(value) { assigned = value; } },
      setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    });
    printPdf({ output: () => blob });
    assert.equal(assigned, 'blob:receipt-blocked');
    assert.equal(timers[0].ms, 1800000);
  }

  console.log('PASS receipt print: desktop load/afterprint, Android PDF viewer, blocked-popup fallback and safe URL lifecycle');
} finally {
  for (const [key, descriptor] of Object.entries(originalDescriptors)) {
    if (descriptor) Object.defineProperty(globalThis, key, descriptor);
    else delete globalThis[key];
  }
}
