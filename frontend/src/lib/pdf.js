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

// ── Receipt export from the exact on-screen receipt ──────────────────────────
/**
 * Capture the receipt DOM that the user sees, at a stable desktop/A4 layout
 * width, then split the rendered page into A4 sheets. This prevents the
 * preview and downloaded PDF from drifting into two separately maintained
 * designs, and avoids shrinking a long receipt to fit one page.
 */
export async function drawReceiptElementPdf(element) {
  if (!element) throw new Error('Receipt preview is not available.');
  const [{ jsPDF }, { default: html2canvas }] = await Promise.all([
    import('jspdf'),
    import('html2canvas-pro'),
  ]);
  if (document.fonts?.ready) { try { await document.fonts.ready; } catch { /* non-fatal */ } }

  const original = {
    width: element.style.width,
    minWidth: element.style.minWidth,
    boxSizing: element.style.boxSizing,
    maxWidth: element.style.maxWidth,
    overflow: element.style.overflow,
    overflowX: element.style.overflowX,
  };
  let savedTransforms = [];
  const ancestorStyles = [];
  try {
    await inlineImages(element);
    // A mobile viewport can leave an ancestor with overflow clipping. Expand
    // the capture chain as well as the receipt itself so the right edge,
    // amount column, borders and shadows are never cut off in the PDF.
    let ancestor = element.parentElement;
    while (ancestor && ancestor !== document.body) {
      ancestorStyles.push({
        node: ancestor,
        width: ancestor.style.width,
        maxWidth: ancestor.style.maxWidth,
        overflow: ancestor.style.overflow,
        overflowX: ancestor.style.overflowX,
      });
      ancestor.style.overflow = 'visible';
      ancestor.style.overflowX = 'visible';
      ancestor = ancestor.parentElement;
    }
    element.style.boxSizing = 'border-box';
    element.style.width = '780px';
    element.style.minWidth = '780px';
    element.style.maxWidth = '780px';
    element.style.overflow = 'visible';
    element.style.overflowX = 'visible';
    await nextFrame();
    savedTransforms = neutraliseAncestorTransforms(element);
    await nextFrame();
    const canvas = await html2canvas(element, {
      backgroundColor: '#ffffff',
      scale: 2,
      useCORS: true,
      allowTaint: false,
      logging: false,
      windowWidth: 900,
      windowHeight: Math.max(element.scrollHeight, 1100),
      scrollX: 0,
      scrollY: 0,
    });

    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
    const pageW = doc.internal.pageSize.getWidth();
    const pageH = doc.internal.pageSize.getHeight();
    const margin = 8;
    const contentW = pageW - margin * 2;
    const contentH = pageH - margin * 2;
    const sourcePageHeight = Math.floor(canvas.width * contentH / contentW);
    let offset = 0;
    let page = 0;

    while (offset < canvas.height) {
      const sliceHeight = Math.min(sourcePageHeight, canvas.height - offset);
      const slice = document.createElement('canvas');
      slice.width = canvas.width;
      slice.height = sliceHeight;
      const context = slice.getContext('2d');
      if (!context) throw new Error('Could not prepare the receipt pages.');
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, slice.width, slice.height);
      context.drawImage(canvas, 0, offset, canvas.width, sliceHeight, 0, 0, canvas.width, sliceHeight);
      const image = slice.toDataURL('image/jpeg', 0.96);
      const renderedH = sliceHeight * contentW / canvas.width;
      if (page > 0) doc.addPage('a4', 'portrait');
      doc.addImage(image, 'JPEG', margin, margin, contentW, renderedH, undefined, 'FAST');
      offset += sliceHeight;
      page += 1;
    }
    return doc;
  } finally {
    restoreTransforms(savedTransforms);
    restoreImages(element);
    element.style.width = original.width;
    element.style.minWidth = original.minWidth;
    element.style.boxSizing = original.boxSizing;
    element.style.maxWidth = original.maxWidth;
    element.style.overflow = original.overflow;
    element.style.overflowX = original.overflowX;
    for (const saved of ancestorStyles.reverse()) {
      saved.node.style.width = saved.width;
      saved.node.style.maxWidth = saved.maxWidth;
      saved.node.style.overflow = saved.overflow;
      saved.node.style.overflowX = saved.overflowX;
    }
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
export async function drawStatementPdf(tx) {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const W=P.w, H=P.h, M=11, R=W-M, CW=R-M, cur=tx?.currency||'GHS';
  const money=(n)=>formatMoney(n,cur), status=String(tx?.status||'pending').toLowerCase();
  const sc=STATUS_COLOR[status]||BRAND.slate;
  const statusLabel=({success:'PAYMENT SUCCESSFUL',pending:'PAYMENT PENDING',failed:'PAYMENT FAILED',refunded:'PAYMENT REFUNDED'})[status]||'PAYMENT STATUS';
  const items=Array.isArray(tx?.line_items)&&tx.line_items.length?tx.line_items:[{title:tx?.course_title||'Course purchase',amount:tx?.original_amount??tx?.amount??0}];
  const phone=tx?.buyer?.phone||tx?.buyer?.contact?.phone||tx?.buyer?.contact?.phone_number||tx?.buyer?.contact?.mobile||'—';
  const date=tx?.created_at?new Date(tx.created_at).toLocaleString('en-GB',{dateStyle:'medium',timeStyle:'short'}):'—';
  const receiptId=String(tx?.receipt_id||'—'); let page=1,y=0;
  const txt=(v,x,yy,size=9,font='normal',color=BRAND.ink,opts={})=>{doc.setFont(SANS,font);doc.setFontSize(size);doc.setTextColor(...color);doc.text(Array.isArray(v)?v:String(v??'—'),x,yy,opts);};
  let logoData=null;
  try { const response=await fetch('/logo-light.png',{credentials:'same-origin'}); if(response.ok) logoData=await blobToDataURL(await response.blob()); } catch { /* use text mark if logo asset is unavailable */ }
  const rule=(yy,color=BRAND.line,width=.35)=>{doc.setDrawColor(...color);doc.setLineWidth(width);doc.line(M,yy,R,yy);};
  const section=(label,yy)=>{doc.setFillColor(...BRAND.gold);doc.roundedRect(M,yy-3,1.7,5.8,.7,.7,'F');txt(label.toUpperCase(),M+5,yy+.5,8,'bold',BRAND.deepGreen,{charSpace:1});};
  const footer=()=>{rule(H-17);txt('LEARN AFRICA  ·  OFFICIAL PAYMENT RECEIPT',M,H-10,6.7,'bold',BRAND.slateLite,{charSpace:.6});txt('RECEIPT '+receiptId,R,H-10,6.7,'normal',BRAND.slateLite,{align:'right',maxWidth:85});txt('PAGE '+page,R,H-5,6,'normal',BRAND.slateLite,{align:'right'});};
  const header=(continued=false)=>{
    doc.setFillColor(...BRAND.deepGreen);doc.rect(0,0,W,continued?34:54,'F');if(!continued){doc.setFillColor(...BRAND.gold);doc.rect(0,54,W,1.3,'F');}
    // Use the real LearnAfrica brand asset in the exported document. The
    // fallback remains text-only if the asset is unavailable or unsupported.
    if (logoData) {
      try {
        const imageFormat = logoData.startsWith('data:image/jpeg') ? 'JPEG' : 'PNG';
        doc.addImage(logoData, imageFormat, M + 2, continued ? 7 : 10, 22, 12, 'learnafrica-logo', 'FAST');
      } catch {
        txt('LearnAfrica',M+3,continued?17:21,continued?15:18,'bold',BRAND.white);
      }
    } else {
      txt('LearnAfrica',M+3,continued?17:21,continued?15:18,'bold',BRAND.white);
    }
    txt('LEARNING  ·  PROGRESS  ·  OPPORTUNITY',M+28,continued?21:26,6.2,'bold',BRAND.goldSoft,{charSpace:.8});
    txt(continued?'RECEIPT CONTINUED':'OFFICIAL TRANSACTION DOCUMENT',R,continued?14:18,6.2,'bold',BRAND.goldSoft,{align:'right',charSpace:.5});
    txt(continued?'PAGE '+page:'PAYMENT RECEIPT',R,continued?22:30,continued?10:16,'bold',BRAND.white,{align:'right'});
    if(!continued){
      doc.setFillColor(255,255,255);doc.roundedRect(M,59,CW,24,2,2,'F');
      txt('TOTAL AMOUNT',M+7,66,7,'bold',BRAND.slate,{charSpace:1});txt(money(tx?.amount),M+7,77,19,'bold',BRAND.deepGreen);txt('Currency: '+cur,M+7,81,6.2,'normal',BRAND.slate);
      doc.setFillColor(...sc);doc.roundedRect(R-54,64,47,9,2,2,'F');txt(statusLabel,R-30.5,70,6.2,'bold',BRAND.white,{align:'center'});
      txt('PAYMENT DATE',R,76,6.2,'bold',BRAND.slate,{align:'right',charSpace:.4});txt(date,R,81,7.2,'bold',BRAND.ink,{align:'right'});y=85;
    }else y=44;
  };
  const nextPage=()=>{footer();doc.addPage();page++;header(true);};
  const ensure=(h)=>{if(y+h>H-24)nextPage();};
  const field=(label,value,x,yy,width,mono=false)=>{
    txt(label.toUpperCase(),x,yy,6.3,'bold',BRAND.slateLite,{charSpace:.7});
    doc.setFont(SANS,mono?'normal':'bold');doc.setFontSize(mono?7.3:9);doc.setTextColor(...BRAND.ink);
    const lines=doc.splitTextToSize(String(value??'—'),width);doc.text(lines,x,yy+6,{lineHeightFactor:1.1});
    return yy+6+Math.max(0,lines.length-1)*4;
  };
  header(false);
  section('Receipt overview',y);y+=7;const gap=10,col=(CW-gap)/2;
  let a=field('Receipt number',receiptId,M,y,col),b=field('Payment reference',tx?.reference||tx?.provider_ref||'—',M+col+gap,y,col,true);y=Math.max(a,b)+4;
  a=field('Student / payer',tx?.buyer?.name||'Name not available',M,y,col);b=field('Student account',tx?.buyer?.email||'—',M+col+gap,y,col);y=Math.max(a,b)+4;
  a=field('Contact number',phone,M,y,col);b=field('Payment provider',tx?.provider||'—',M+col+gap,y,col);y=Math.max(a,b)+5;
  field('Payment method',formatPaymentMethod(tx?.payment_method)||'—',M,y,CW);y+=6;rule(y);y+=6;
  section(tx?.type==='quiz_extra_attempt'?'Service details':'Purchased courses',y);y+=7;
  doc.setFillColor(239,245,241);doc.roundedRect(M,y-4,CW,10,1.2,1.2,'F');
  txt('DESCRIPTION',M+4,y+2,6.5,'bold',BRAND.slate,{charSpace:.7});txt('AMOUNT ('+cur+')',R,y+2,6.5,'bold',BRAND.slate,{align:'right',charSpace:.5});y+=10;
  for(const item of items){
    const title=String(item?.title||'Course purchase'),instructor=item?.instructor_name?'Instructor: '+item.instructor_name:'';
    const lines=doc.splitTextToSize(title,CW-55),subs=instructor?doc.splitTextToSize(instructor,CW-55):[];
    const rowH=Math.max(15,lines.length*5+subs.length*3.5+8);ensure(rowH+3);
    txt(lines,M+4,y+2,9.2,'bold',BRAND.ink,{lineHeightFactor:1.12});if(subs.length)txt(subs,M+4,y+2+lines.length*5,7.2,'normal',BRAND.slate,{lineHeightFactor:1.1});
    txt(money(item?.amount),R,y+2,9,'bold',BRAND.ink,{align:'right'});rule(y+rowH-2);y+=rowH;
  }
  y+=5;ensure(42);const totalsX=R-83;
  const totalRow=(label,value,bold=false,color=BRAND.ink)=>{txt(label,totalsX,y,bold?9:8,'normal',color);txt(value,R,y,bold?12:8.5,'bold',color,{align:'right'});y+=bold?10:7;};
  totalRow('Subtotal',money(tx?.original_amount??tx?.amount??0));
  const discount=Number(tx?.discount_applied||0);if(discount>0)totalRow('Discount'+(tx?.coupon_code?' ('+tx.coupon_code+')':''),'− '+money(discount),false,[16,122,87]);
  rule(y-3,BRAND.deepGreen,.7);totalRow(status==='success'?'TOTAL PAID':status==='refunded'?'REFUNDED AMOUNT':'TRANSACTION AMOUNT',money(tx?.amount),true,BRAND.deepGreen);y+=5;
  const note=status==='success'?(tx?.type==='quiz_extra_attempt'?'Payment confirmed. The additional quiz attempt has been credited to your account.':'Payment confirmed. This transaction is complete. The course(s) listed on this receipt are associated with your account.'):status==='pending'?'Payment is pending and has not yet been confirmed. Access is granted only after successful payment.':status==='failed'?'This payment did not complete. No successful purchase was recorded.':status==='refunded'?'This payment was refunded.':'Please contact LearnAfrica support to confirm this transaction status.';
  const noteLines=doc.splitTextToSize(note,CW-18),noteH=Math.max(23,12+noteLines.length*4.1);ensure(noteH+8);
  doc.setFillColor(246,248,247);doc.roundedRect(M,y,CW,noteH,2,2,'F');doc.setFillColor(...sc);doc.roundedRect(M,y,2,noteH,1,1,'F');
  txt('TRANSACTION NOTE',M+8,y+8,6.5,'bold',BRAND.slate,{charSpace:.7});txt(noteLines,M+8,y+15,8,'normal',BRAND.ink,{lineHeightFactor:1.15});y+=noteH+7;
  ensure(18);txt('Thank you for choosing LearnAfrica.',M,y,9,'bold',BRAND.deepGreen);txt('This is a computer-generated receipt. Please retain it for your records.',M,y+6,7,'normal',BRAND.slate);
  footer();return doc;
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

/** Open the generated PDF itself for printing.
 * Mobile browsers need the PDF viewer to finish rendering before the system
 * print sheet is opened. Auto-calling print() on the viewer's early load event
 * can hand Android's print service a blank surface, so mobile keeps the real
 * PDF visible and lets the user choose Print / Save as PDF from its viewer.
 */
export function printPdf(doc, reservedWindow = null) {
  const blob = doc.output('blob');
  const url = URL.createObjectURL(blob);
  const userAgent = navigator.userAgent || '';
  const isMobile = /Android|iPhone|iPad|iPod/i.test(userAgent);
  const printWindow = reservedWindow || window.open('about:blank', '_blank');

  // Never revoke on pagehide/beforeunload: those events also fire when the
  // reserved blank tab navigates TO the PDF. Revoking there creates a blank
  // PDF viewer on mobile. Keep the blob alive until printing finishes, or
  // use a long safety timeout if the browser does not expose afterprint.
  let cleaned = false;
  const revoke = () => {
    if (cleaned) return;
    cleaned = true;
    try { URL.revokeObjectURL(url); } catch { /* ignore */ }
  };

  if (printWindow) {
    printWindow.addEventListener('afterprint', revoke, { once: true });

    if (!isMobile) {
      let requested = false;
      const requestPrint = () => {
        if (requested) return;
        requested = true;
        try {
          printWindow.focus();
          printWindow.print();
        } catch {
          // Leave the PDF open if this browser owns its own print interface.
        }
      };
      // Register before navigating so a fast PDF load cannot beat the handler.
      printWindow.addEventListener('load', () => {
        window.setTimeout(requestPrint, 900);
      }, { once: true });
      window.setTimeout(requestPrint, 2200);
    }

    // Keep the PDF URL alive while the native mobile PDF viewer is open.
    // The fallback prevents leaking object URLs indefinitely if afterprint
    // is never emitted (for example, when the user simply closes the tab).
    window.setTimeout(revoke, 30 * 60 * 1000);
    printWindow.location.replace(url);
    return;
  }

  // Popup blocked: mobile must show the PDF in the current tab. Do not use a
  // hidden iframe because Android's print service can capture it as a blank page.
  if (isMobile) {
    window.setTimeout(revoke, 30 * 60 * 1000);
    window.location.assign(url);
    return;
  }

  const iframe = document.createElement('iframe');
  iframe.title = 'LearnAfrica receipt PDF';
  iframe.style.position = 'fixed';
  iframe.style.inset = '0';
  iframe.style.width = '100vw';
  iframe.style.height = '100vh';
  iframe.style.border = '0';
  iframe.src = url;
  iframe.onload = () => {
    try {
      iframe.contentWindow.focus();
      window.setTimeout(() => iframe.contentWindow.print(), 900);
    } catch {
      window.location.assign(url);
    }
  };
  document.body.appendChild(iframe);
  const cleanup = () => {
    try { iframe.remove(); } catch { /* ignore */ }
    revoke();
  };
  iframe.contentWindow?.addEventListener('afterprint', cleanup, { once: true });
  window.setTimeout(cleanup, 120000);
}
