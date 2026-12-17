/**
 * pdf.js — real, downloadable PDF documents for certificates, badges and
 * payment receipts.
 *
 * Certificates and badges are captured from the SAME on-screen DOM the user
 * previews (via html2canvas-pro), so the downloaded file is pixel-identical to
 * the preview — including the seal, the QR code and the exact typography.
 * html2canvas-pro is used rather than html2canvas because the app's theme is
 * authored in CSS `oklch()` colour, which the original html2canvas cannot parse
 * (it throws "unsupported color function oklch").
 *
 * The captured image is placed on a fixed A4 page, so the geometry the brief
 * asks for is guaranteed by construction:
 *   - landscape for certificates and badges (the page box is 297x210mm), and
 *   - exactly one page (a single image is drawn and no page is ever added).
 *
 * Payment statements are tables, so they are drawn as real vector text with
 * jsPDF instead — crisper, selectable, and able to paginate cleanly. The
 * statement builder and the small drawing helpers are pure JS with no DOM
 * access, so they also run in Node (used by scripts/verify-pdf.mjs).
 */
import { formatMoney } from './money.js';
import { formatPaymentMethod } from './paymentMethod.js';

// ── Page geometry (mm) ───────────────────────────────────────────────────────
export const A4_LANDSCAPE = { w: 297, h: 210 };
export const A4_PORTRAIT = { w: 210, h: 297 };

// ── Brand palette ────────────────────────────────────────────────────────────
const BRAND = {
  deepGreen: [11, 61, 46],      // #0B3D2E
  emerald:   [16, 185, 129],    // #10B981
  gold:      [212, 175, 55],    // #D4AF37
  goldSoft:  [233, 212, 148],   // #E9D494
  ink:       [17, 24, 39],      // #111827
  slate:     [71, 85, 105],     // #475569
  slateLite: [148, 163, 184],   // #94A3B8
  line:      [203, 213, 225],   // #CBD5E1
  white:     [255, 255, 255],
  paper:     [252, 252, 250],
};

const SANS = 'helvetica';

// ── DOM capture (certificate / badge) ────────────────────────────────────────
//
// The on-screen preview and the download must be the SAME thing, so the PDF is
// built from a capture of the very node the user is looking at, rather than
// from a second, hand-drawn copy that could silently drift. html2canvas-pro
// walks the live DOM and inlines the computed styles; a few things still need
// help before it runs:
//
//   * An ancestor applies a CSS transform (the ScaleToFit slide-viewer), which
//     html2canvas bakes into the raster, shrinking it to the preview size. The
//     transform is removed from the ancestors for the capture and restored after.
//   * Real <img> elements must be inlined as data URLs, and web fonts must be
//     loaded, or the capture can come out blank or fall back to a serif face.

function blobToDataURL(blob) {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(fr.result);
    fr.onerror = () => reject(new Error('Could not read image data.'));
    fr.readAsDataURL(blob);
  });
}

function nextFrame() {
  return new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
}

async function inlineImages(root) {
  const images = Array.from(root.querySelectorAll('img'));
  await Promise.all(images.map(async (img) => {
    const src = img.getAttribute('src') || '';
    if (!src || src.startsWith('data:')) return;
    const abs = new URL(src, window.location.href).href;
    // Same-origin images can be read via the canvas; cross-origin ones need a
    // CORS-enabled fetch. Either way the result is inlined so html2canvas never
    // has to re-request (and never taints the canvas).
    try {
      const res = await fetch(abs, { mode: 'cors', credentials: 'omit' });
      const blob = await res.blob();
      img.setAttribute('data-la-orig', src);
      img.setAttribute('src', await blobToDataURL(blob));
    } catch {
      // Leave the original src; html2canvas will try its own best effort.
    }
  }));
}

function restoreImages(root) {
  root.querySelectorAll('img[data-la-orig]').forEach((img) => {
    img.setAttribute('src', img.getAttribute('data-la-orig'));
    img.removeAttribute('data-la-orig');
  });
}

function neutraliseAncestorTransforms(element) {
  const saved = [];
  let node = element.parentElement;
  while (node && node !== document.documentElement) {
    if (node.style.transform) {
      saved.push([node, node.style.transform, node.style.transformOrigin]);
      node.style.transform = 'none';
    }
    node = node.parentElement;
  }
  return saved;
}

function restoreTransforms(saved) {
  for (const [node, transform, origin] of saved) {
    node.style.transform = transform;
    node.style.transformOrigin = origin;
  }
}

/**
 * Render a DOM node to a jsPDF page.
 *
 * The node is drawn onto a fixed page (`format`, `orientation`) and scaled to
 * fit with margins, so the page geometry is guaranteed by construction: the
 * MediaBox is always the requested A4 orientation and the document is always
 * exactly one page (a single image is added, and no page is ever inserted).
 */
export async function drawCapturedDocument({
  element,
  format = 'a4',
  orientation = 'landscape',
  marginMm = 0,
  background = '#ffffff',
  scale = 3,
} = {}) {
  if (!element) throw new Error('Nothing to capture.');
  // Load the heavy PDF dependencies only when a certificate or badge is
  // actually exported, keeping them out of the initial application bundle.
  const [{ jsPDF }, { default: html2canvas }] = await Promise.all([
    import('jspdf'),
    import('html2canvas-pro'),
  ]);
  if (document.fonts?.ready) { try { await document.fonts.ready; } catch { /* non-fatal */ } }

  let saved = [];
  try {
    await inlineImages(element);
    await nextFrame();
    // Undo the preview's fit transform so the capture is full-resolution.
    saved = neutraliseAncestorTransforms(element);
    await nextFrame();

    const canvas = await html2canvas(element, {
      backgroundColor: background,
      scale,
      useCORS: true,
      allowTaint: false,
      logging: false,
      windowWidth: element.scrollWidth,
      windowHeight: element.scrollHeight,
    });

    const doc = new jsPDF({ orientation, unit: 'mm', format });
    const pw = doc.internal.pageSize.getWidth();
    const ph = doc.internal.pageSize.getHeight();
    const availW = pw - marginMm * 2;
    const availH = ph - marginMm * 2;
    const ratio = Math.min(availW / canvas.width, availH / canvas.height);
    const w = canvas.width * ratio;
    const h = canvas.height * ratio;
    doc.addImage(canvas.toDataURL('image/jpeg', 0.98), 'JPEG', (pw - w) / 2, (ph - h) / 2, w, h, undefined, 'FAST');
    return doc;
  } finally {
    restoreTransforms(saved);
    restoreImages(element);
  }
}

// ── Payment statement (portrait, paginates if needed) ────────────────────────
const P = A4_PORTRAIT;
const PDF_SAFE_MARGIN_MM = 18;
const PDF_RIGHT_EDGE = P.w - PDF_SAFE_MARGIN_MM;
const PDF_CONTENT_WIDTH = P.w - PDF_SAFE_MARGIN_MM * 2;

function statementHeader(doc, tx, pageNo) {
  const payerName = String(tx?.buyer?.name || 'Name not available');
  const payerLines = doc.splitTextToSize(payerName, PDF_CONTENT_WIDTH);
  const headerHeight = Math.max(43, 43 + (payerLines.length - 1) * 4.2);
  doc.setFillColor(...BRAND.deepGreen);
  doc.rect(0, 0, P.w, headerHeight, 'F');
  doc.setTextColor(...BRAND.white);
  doc.setFont(SANS, 'bold');
  doc.setFontSize(15);
  doc.text('LearnAfrica', PDF_SAFE_MARGIN_MM, 15);
  doc.setFont(SANS, 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...BRAND.goldSoft);
  doc.text('PAYMENT RECEIPT', PDF_SAFE_MARGIN_MM, 21, { charSpace: 1.6 });
  doc.setFontSize(7);
  doc.setTextColor(...BRAND.goldSoft);
  doc.text('PREPARED FOR', PDF_SAFE_MARGIN_MM, 29);
  doc.setFont(SANS, 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...BRAND.white);
  doc.setFontSize(payerLines.length > 1 ? 8.5 : 10);
  doc.text(payerLines, PDF_SAFE_MARGIN_MM, 36, { lineHeightFactor: 1.0 });
  if (pageNo > 1) {
    doc.setFontSize(8);
    doc.setTextColor(...BRAND.goldSoft);
    doc.text(`Page ${pageNo}`, PDF_RIGHT_EDGE, 21, { align: 'right' });
  }
  return headerHeight;
}

function labelValue(doc, label, value, x, y, {
  valueColor = BRAND.ink, valueStyle = 'bold', valueSize = 10,
  maxWidth = 80, align = 'left',
} = {}) {
  doc.setFont(SANS, 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...BRAND.slateLite);
  doc.text(label.toUpperCase(), x, y, { charSpace: 1.1, align });
  doc.setFont(SANS, valueStyle);
  doc.setFontSize(valueSize);
  doc.setTextColor(...valueColor);
  // Split to the column's own width, not the page width, so a long value in one
  // column can never run into the other column (that was the overlap bug).
  const lines = doc.splitTextToSize(String(value ?? '—'), maxWidth);
  // Render every wrapped line. Previously only lines[0] was drawn, silently
  // dropping the rest of long emails, references and payment details.
  doc.text(lines, x, y + 5.2, { align, lineHeightFactor: 1.15 });
  return y + 5.2 + Math.max(0, lines.length - 1) * 4.2;
}

const STATUS_COLOR = {
  success:  [16, 122, 87],
  pending:  [180, 120, 10],
  failed:   [190, 40, 40],
  refunded: [90, 100, 115],
};

/**
 * tx: the shaped transaction from GET /api/transactions/<id>
 */
export async function drawStatementPdf(tx) { // retained export name for existing callers; renders an individual receipt.
  // Statements are also generated on demand; defer jsPDF until the user
  // requests a statement download or print.
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  let pageNo = 1;
  let y = statementHeader(doc, tx, pageNo) + 7;
  const cur = tx?.currency || 'GHS';
  const money = (n) => formatMoney(n, cur);

  // Lay out each column using the actual wrapped height of its values.
  const LEFT_X = PDF_SAFE_MARGIN_MM;
  const RIGHT_X = PDF_RIGHT_EDGE;
  const COL_W = (PDF_CONTENT_WIDTH - 12) / 2;
  let leftBottom = labelValue(doc, 'Receipt Number', tx?.receipt_id || '—', LEFT_X, y, { maxWidth: COL_W }) + 7;
  if (tx?.buyer?.email) {
    leftBottom = labelValue(doc, 'Student Account', tx.buyer.email, LEFT_X, leftBottom, { valueStyle: 'normal', valueSize: 8.5, maxWidth: COL_W }) + 7;
  }
  const payerPhone = tx?.buyer?.phone || tx?.buyer?.contact?.phone || tx?.buyer?.contact?.phone_number || tx?.buyer?.contact?.mobile || '';
  if (payerPhone) {
    leftBottom = labelValue(doc, 'Contact Number', payerPhone, LEFT_X, leftBottom, { valueStyle: 'normal', valueSize: 8.5, maxWidth: COL_W }) + 7;
  }

  const dateStr = tx?.created_at ? new Date(tx.created_at).toLocaleString('en-GB') : '—';
  let rightBottom = labelValue(doc, 'Payment Date & Time', dateStr, RIGHT_X, y, { valueStyle: 'normal', valueSize: 8.5, align: 'right', maxWidth: COL_W }) + 5;
  const statusY = Math.max(y + 16, rightBottom);
  doc.setFont(SANS, 'bold');
  doc.setFontSize(7.5);
  doc.setTextColor(...BRAND.slateLite);
  doc.text('STATUS', RIGHT_X, statusY, { charSpace: 1.1, align: 'right' });
  const sc = STATUS_COLOR[String(tx?.status || '').toLowerCase()] || BRAND.slate;
  doc.setFillColor(sc[0], sc[1], sc[2]);
  const statusTxt = String(tx?.status || 'unknown').toUpperCase();
  const sw = doc.getTextWidth(statusTxt) + 8;
  doc.roundedRect(RIGHT_X - sw, statusY + 2, sw, 7, 1.5, 1.5, 'F');
  doc.setTextColor(...BRAND.white);
  doc.setFontSize(8);
  doc.text(statusTxt, RIGHT_X - sw + 4, statusY + 6.8);
  rightBottom = statusY + 12;
  rightBottom = labelValue(doc, 'Reference', tx?.reference || tx?.provider_ref || '—', RIGHT_X, rightBottom, { valueStyle: 'normal', valueSize: 8, align: 'right', maxWidth: COL_W }) + 7;
  rightBottom = labelValue(doc, 'Payment Method', formatPaymentMethod(tx?.payment_method), RIGHT_X, rightBottom, { valueStyle: 'normal', valueSize: 8.5, align: 'right', maxWidth: COL_W }) + 7;

  y = Math.max(y + 68, leftBottom, rightBottom) + 5;
  if (y > P.h - 80) {
    doc.addPage();
    pageNo += 1;
    y = statementHeader(doc, tx, pageNo) + 7;
  }
  doc.setDrawColor(...BRAND.line);
  doc.setLineWidth(0.3);
  doc.line(PDF_SAFE_MARGIN_MM, y, PDF_RIGHT_EDGE, y);
  y += 8;

  // Itemised courses table.
  doc.setFont(SANS, 'bold');
  doc.setFontSize(8);
  doc.setTextColor(...BRAND.slate);
  doc.text('COURSE', PDF_SAFE_MARGIN_MM, y, { charSpace: 1 });
  doc.text('AMOUNT', PDF_RIGHT_EDGE, y, { align: 'right', charSpace: 1 });
  y += 3;
  doc.setDrawColor(...BRAND.deepGreen);
  doc.setLineWidth(0.5);
  doc.line(PDF_SAFE_MARGIN_MM, y, PDF_RIGHT_EDGE, y);
  y += 7;

  const items = Array.isArray(tx?.line_items) && tx.line_items.length
    ? tx.line_items
    : [{ title: tx?.course_title || 'Course purchase', amount: tx?.original_amount ?? tx?.amount ?? 0 }];

  const drawCourseHeading = () => {
    doc.setFont(SANS, 'bold');
    doc.setFontSize(8);
    doc.setTextColor(...BRAND.slate);
    doc.text('COURSE', PDF_SAFE_MARGIN_MM, y, { charSpace: 1 });
    doc.text('AMOUNT', PDF_RIGHT_EDGE, y, { align: 'right', charSpace: 1 });
    y += 3;
    doc.setDrawColor(...BRAND.deepGreen);
    doc.setLineWidth(0.5);
    doc.line(PDF_SAFE_MARGIN_MM, y, PDF_RIGHT_EDGE, y);
    y += 7;
  };

  doc.setFont(SANS, 'normal');
  for (const it of items) {
    doc.setFontSize(10);
    doc.setTextColor(...BRAND.ink);
    const itemTitle = String(it.title || 'Course') + (it.instructor_name ? ` · Instructor: ${it.instructor_name}` : '');
    const titleLines = doc.splitTextToSize(itemTitle, PDF_CONTENT_WIDTH - 42);
    // A single exceptionally long title must paginate too; never let one row
    // run through the footer or off the bottom of an A4 page.
    const chunks = [];
    for (let i = 0; i < titleLines.length; i += 32) chunks.push(titleLines.slice(i, i + 32));
    for (let chunkIndex = 0; chunkIndex < chunks.length; chunkIndex += 1) {
      const chunk = chunks[chunkIndex];
      const rowHeight = chunk.length * 5.5 + 4;
      if (y + rowHeight > P.h - 24) {
        doc.addPage();
        pageNo += 1;
        y = statementHeader(doc, tx, pageNo) + 7;
        drawCourseHeading();
      }
      doc.setFont(SANS, 'normal');
      doc.setFontSize(10);
      doc.setTextColor(...BRAND.ink);
      doc.text(chunk, PDF_SAFE_MARGIN_MM, y, { lineHeightFactor: 1.15 });
      if (chunkIndex === 0) {
        doc.setFont(SANS, 'bold');
        doc.setFontSize(9);
        doc.text(money(it.amount), PDF_RIGHT_EDGE, y, { align: 'right' });
      }
      y += rowHeight;
    }
  }

  // Keep the totals and confirmation area together on a fresh page when the
  // item list leaves insufficient room.
  if (y > P.h - 92) {
    doc.addPage();
    pageNo += 1;
    y = statementHeader(doc, tx, pageNo) + 7;
  }

  // Totals.
  y += 2;
  doc.setDrawColor(...BRAND.line);
  doc.setLineWidth(0.3);
  doc.line(PDF_SAFE_MARGIN_MM, y, PDF_RIGHT_EDGE, y);
  y += 7;
  const totalsRow = (label, value, { bold = false, color = BRAND.ink } = {}) => {
    doc.setFont(SANS, bold ? 'bold' : 'normal');
    doc.setFontSize(bold ? 11 : 9.5);
    doc.setTextColor(...color);
    const labelLines = doc.splitTextToSize(String(label), 58);
    const valueLines = doc.splitTextToSize(String(value), 28);
    doc.text(labelLines, PDF_RIGHT_EDGE - 90, y, { lineHeightFactor: 1.0 });
    doc.text(valueLines, PDF_RIGHT_EDGE, y, { align: 'right', lineHeightFactor: 1.0 });
    y += Math.max(labelLines.length, valueLines.length) * (bold ? 4.8 : 4.2) + (bold ? 3 : 2);
  };

  const original = Number(tx?.original_amount ?? tx?.amount ?? 0);
  const discount = Number(tx?.discount_applied || 0);
  totalsRow('Subtotal', money(original));
  if (discount > 0) {
    const suffix = tx?.coupon_code ? ` (${tx.coupon_code})` : '';
    totalsRow(`Discount${suffix}`, `- ${money(discount)}`, { color: [16, 122, 87] });
  }
  doc.setDrawColor(...BRAND.line);
  doc.line(PDF_RIGHT_EDGE - 90, y - 3, PDF_RIGHT_EDGE, y - 3);
  const receiptStatus = String(tx?.status || '').toLowerCase();
  const totalLabel = receiptStatus === 'success' ? 'Total Paid' : receiptStatus === 'refunded' ? 'Refunded Amount' : 'Transaction Amount';
  totalsRow(totalLabel, money(tx?.amount), { bold: true, color: BRAND.deepGreen });

  y += 6;
  // Confirmation message — reflects the true status only.
  const status = String(tx?.status || '').toLowerCase();
  const msg = status === 'success'
    ? 'Payment confirmed. Thank you — this transaction is complete and the course(s) above are on your account.'
    : status === 'pending'
      ? 'This payment is still pending and has not been confirmed as successful. No course access is granted until it succeeds.'
      : status === 'failed'
        ? 'This payment did not complete. You were not charged for a successful purchase.'
        : status === 'refunded'
          ? 'This payment was refunded.'
          : 'This payment has an unrecognised status. Please contact support.';
  doc.setFillColor(...BRAND.paper);
  doc.setDrawColor(...BRAND.line);
  const msgLines = doc.splitTextToSize(msg, P.w - 40);
  const msgBoxHeight = Math.max(20, 10 + msgLines.length * 4.2);
  if (y + msgBoxHeight > P.h - 22) {
    doc.addPage();
    pageNo += 1;
    y = statementHeader(doc, tx, pageNo) + 7;
  }
  doc.roundedRect(PDF_SAFE_MARGIN_MM, y, PDF_CONTENT_WIDTH, msgBoxHeight, 2, 2, 'FD');
  doc.setFont(SANS, 'italic');
  doc.setFontSize(9);
  doc.setTextColor(...BRAND.slate);
  doc.text(msgLines, PDF_SAFE_MARGIN_MM + 4, y + 7, { lineHeightFactor: 1.15 });

  // Repeat the footer on every page, including pages created by a very long
  // course title or multi-course purchase.
  const totalPages = doc.internal.getNumberOfPages();
  for (let page = 1; page <= totalPages; page += 1) {
    doc.setPage(page);
    doc.setFont(SANS, 'normal');
    doc.setFontSize(7);
    doc.setTextColor(...BRAND.slateLite);
    doc.text('Computer-generated payment receipt · LearnAfrica', PDF_SAFE_MARGIN_MM, P.h - 12);
    if (tx?.receipt_id) {
      doc.text('Receipt ' + String(tx.receipt_id), PDF_RIGHT_EDGE, P.h - 12, {
        align: 'right', maxWidth: 65,
      });
    }
  }

  return doc;
}


/** Build a separate, official consolidated statement from the approved request payload. */
export async function drawOfficialStatementPdf(statement) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const margin = PDF_SAFE_MARGIN_MM;
  const right = PDF_RIGHT_EDGE;
  const contentWidth = PDF_CONTENT_WIDTH;
  const rows = Array.isArray(statement?.transactions) ? statement.transactions : [];
  const student = statement?.student || {};
  let y = 0;

  const drawHeader = () => {
    const nameLines = doc.splitTextToSize(String(student.name || 'Student'), contentWidth);
    const emailLines = doc.splitTextToSize(String(student.email || ''), contentWidth);
    const headerHeight = Math.max(54, 26 + nameLines.length * 4 + emailLines.length * 3.5 + 8);
    doc.setFillColor(...BRAND.deepGreen);
    doc.rect(0, 0, P.w, headerHeight, 'F');
    doc.setTextColor(...BRAND.white);
    doc.setFont(SANS, 'bold');
    doc.setFontSize(16);
    doc.text('LearnAfrica', margin, 15);
    doc.setFont(SANS, 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...BRAND.goldSoft);
    doc.text('OFFICIAL PAYMENT STATEMENT', margin, 22, { charSpace: 1.2 });
    doc.setFont(SANS, 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(...BRAND.white);
    doc.text(nameLines, margin, 31, { lineHeightFactor: 1.0 });
    doc.setFont(SANS, 'normal');
    doc.setFontSize(7);
    const emailY = 31 + nameLines.length * 4 + 1;
    doc.text(emailLines, margin, emailY, { lineHeightFactor: 1.0 });

    const metaY = headerHeight + 7;
    doc.setTextColor(...BRAND.slate);
    doc.setFontSize(7);
    const statementLines = doc.splitTextToSize(`Statement: ${String(statement?.statement_no || '—')}`, contentWidth * 0.52);
    const generatedLines = doc.splitTextToSize(
      `Generated: ${statement?.generated_at ? new Date(statement.generated_at).toLocaleDateString('en-GB') : '—'}`,
      contentWidth * 0.42
    );
    doc.text(statementLines, margin, metaY, { lineHeightFactor: 1.0 });
    doc.text(generatedLines, right, metaY, { align: 'right', lineHeightFactor: 1.0 });
    const periodLines = doc.splitTextToSize(
      `Period: ${statement?.start_date && statement?.end_date ? statement.start_date + ' to ' + statement.end_date : 'All time'}`,
      contentWidth
    );
    const periodY = metaY + Math.max(statementLines.length, generatedLines.length) * 3.5 + 3;
    doc.text(periodLines, margin, periodY, { lineHeightFactor: 1.0 });

    const tableY = periodY + periodLines.length * 3.5 + 5;
    const dateX = margin + 2;
    const descX = margin + 30;
    const statusX = right - 49;
    const amountX = right - 2;
    const descWidth = statusX - descX - 5;
    const statusWidth = 22;
    doc.setFillColor(240, 245, 242);
    doc.rect(margin, tableY - 5, contentWidth, 9, 'F');
    doc.setFont(SANS, 'bold');
    doc.setFontSize(7);
    doc.setTextColor(...BRAND.slate);
    doc.text('DATE', dateX, tableY);
    doc.text('DESCRIPTION', descX, tableY);
    doc.text('STATUS', statusX, tableY);
    doc.text('AMOUNT', amountX, tableY, { align: 'right' });
    y = tableY + 8;
    return { dateX, descX, descWidth, statusX, statusWidth, amountX };
  };

  let columns = drawHeader();
  const drawNewPage = () => {
    doc.addPage();
    columns = drawHeader();
    doc.setFont(SANS, 'normal');
    doc.setFontSize(8);
    doc.setTextColor(...BRAND.ink);
  };

  doc.setFont(SANS, 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...BRAND.ink);
  for (const tx of rows) {
    const desc = String(tx?.course_title || tx?.type || 'Payment')
      + (tx?.receipt_id || tx?.provider_ref ? ` · ${tx.receipt_id || tx.provider_ref}` : '');
    const lines = doc.splitTextToSize(desc, columns.descWidth);
    const statusLines = doc.splitTextToSize(String(tx?.status || 'unknown').toUpperCase(), columns.statusWidth);
    const lineCount = Math.max(lines.length, statusLines.length);
    const rowHeight = Math.max(9, lineCount * 4.2 + 4);
    if (y + rowHeight > P.h - 22) drawNewPage();
    doc.setDrawColor(...BRAND.line);
    doc.line(margin, y + rowHeight - 1, right, y + rowHeight - 1);
    doc.text(tx?.created_at ? new Date(tx.created_at).toLocaleDateString('en-GB') : '—', columns.dateX, y + 3);
    doc.text(lines, columns.descX, y + 3, { lineHeightFactor: 1.1 });
    doc.text(statusLines, columns.statusX, y + 3, { lineHeightFactor: 1.1 });
    doc.text(formatMoney(tx?.amount, tx?.currency || 'GHS'), columns.amountX, y + 3, { align: 'right' });
    y += rowHeight;
  }

  const summaryRows = [];
  for (const [currency, amount] of Object.entries(statement?.totals_successful || {})) {
    summaryRows.push({ label: `${currency} successful payments`, value: formatMoney(amount, currency), bold: true });
  }
  for (const status of ['pending', 'failed', 'refunded']) {
    for (const [currency, amount] of Object.entries(statement?.totals_by_status?.[status] || {})) {
      summaryRows.push({ label: `${currency} ${status} total`, value: formatMoney(amount, currency), bold: false });
    }
  }
  if (y + 15 > P.h - 22) drawNewPage();
  y += 5;
  doc.setDrawColor(...BRAND.deepGreen);
  doc.line(margin, y, right, y);
  y += 8;
  doc.setFont(SANS, 'bold');
  doc.setFontSize(10);
  doc.setTextColor(...BRAND.deepGreen);
  doc.text('PAYMENT TOTALS BY STATUS', margin, y);
  y += 7;
  for (const item of summaryRows) {
    const labelLines = doc.splitTextToSize(item.label, contentWidth * 0.62);
    const valueLines = doc.splitTextToSize(item.value, contentWidth * 0.32);
    const rowHeight = Math.max(labelLines.length, valueLines.length) * 3.8 + 2;
    if (y + rowHeight > P.h - 22) drawNewPage();
    doc.setFont(SANS, item.bold ? 'bold' : 'normal');
    doc.setFontSize(item.bold ? 9 : 8);
    doc.setTextColor(...BRAND.ink);
    doc.text(labelLines, margin, y, { lineHeightFactor: 1.0 });
    doc.text(valueLines, right, y, { align: 'right', lineHeightFactor: 1.0 });
    y += rowHeight;
  }

  for (let i = 1; i <= doc.internal.getNumberOfPages(); i++) {
    doc.setPage(i);
    doc.setFont(SANS, 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(...BRAND.slateLite);
    const noteLines = doc.splitTextToSize(
      'Pending, failed and refunded transactions are itemised separately and are not included in successful-payment totals.',
      contentWidth * 0.72
    );
    doc.text(noteLines, margin, P.h - 14 - (noteLines.length - 1) * 3, { lineHeightFactor: 1.0 });
    doc.setFontSize(7);
    doc.text(`LearnAfrica · Official statement · Page ${i} of ${doc.internal.getNumberOfPages()}`,
      right, P.h - 7, { align: 'right' });
  }
  return doc;
}


// ── Output helpers (browser) ─────────────────────────────────────────────────
export function downloadPdf(doc, filename) {
  doc.save(filename);
}

/** Print a jsPDF document via a hidden iframe, so the real PDF is what prints. */
export function printPdf(doc) {
  // Open the PDF in a real-sized browsing context. Printing from a zero-sized
  // iframe can cause browser print engines to calculate the page viewport
  // incorrectly and clip/shift otherwise correctly positioned A4 content.
  const blob = doc.output('blob');
  const url = URL.createObjectURL(blob);
  const printWindow = window.open(url, '_blank');

  if (printWindow) {
    const revoke = () => {
      try { URL.revokeObjectURL(url); } catch { /* ignore */ }
    };
    let printRequested = false;
    const requestPrint = () => {
      if (printRequested) return;
      printRequested = true;
      try {
        printWindow.focus();
        printWindow.print();
      } catch {
        // Some mobile PDF viewers own their print UI; leave the PDF tab open.
      }
    };
    printWindow.addEventListener('load', () => {
      try {
        // Let the built-in PDF viewer finish laying out its A4 pages.
        requestAnimationFrame(() => requestAnimationFrame(requestPrint));
      } catch {
        requestPrint();
      }
    }, { once: true });
    printWindow.addEventListener('afterprint', revoke, { once: true });
    // Revoke even if the user closes the tab without printing.
    printWindow.addEventListener('pagehide', revoke, { once: true });
    // A few built-in PDF viewers do not bubble a normal load event to the
    // opener. This bounded fallback prevents the print action from stalling.
    window.setTimeout(requestPrint, 1200);
    return;
  }

  // Popup-blocked fallback: use a viewport-sized iframe rather than a
  // zero-width/zero-height frame so the print engine has a valid layout box.
  const iframe = document.createElement('iframe');
  iframe.title = 'LearnAfrica receipt PDF';
  iframe.setAttribute('aria-hidden', 'true');
  iframe.style.position = 'fixed';
  iframe.style.inset = '0';
  iframe.style.width = '100vw';
  iframe.style.height = '100vh';
  iframe.style.opacity = '0';
  iframe.style.pointerEvents = 'none';
  iframe.style.border = '0';
  iframe.onload = () => {
    try {
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
    } catch {
      window.open(url, '_blank');
    }
  };
  iframe.src = url;
  document.body.appendChild(iframe);
  const cleanup = () => {
    try { iframe.remove(); } catch { /* ignore */ }
    try { URL.revokeObjectURL(url); } catch { /* ignore */ }
  };
  iframe.contentWindow?.addEventListener('afterprint', cleanup, { once: true });
  window.setTimeout(cleanup, 120000);
}
