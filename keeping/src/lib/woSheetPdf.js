
function formatQrQty(qty) {
  if (qty == null || qty === '') return '0001';
  const clean = String(qty).replace(/[^0-9]/g, '');
  if (!clean) return '0001';
  return clean.padStart(4, '0');
}

function cleanQrPartNo(partNo) {
  if (!partNo) return '';
  const s = String(partNo).trim();
  if (s.endsWith('-00-80')) return s.slice(0, -6);
  if (s.length > 10 && /-[0-9A-Za-z]{2}-[0-9A-Za-z]{2}$/.test(s)) return s.slice(0, -6);
  return s;
}
// Work Order A4 Sheet Generator (PDFKit)
// Produces an A4 Portrait PDF containing 3 identical Work Order labels
// Matching the layout and specification of Work_Order_Generator.html.
const PDFDocument = require('pdfkit');
const path = require('path');
const db = require('../../db');
const qrcode = require('../../public/vendor/qrcode-generator.min.js');

const LOGO_D = 'M160.692 132.756C256.126 44.5819 382.135 -2.97979 512.029 0.145508C641.923 3.27111 765.499 56.8385 856.581 149.5C928.133 222.293 975.216 314.721 992.551 414.001H835.862C820.812 355.231 790.469 300.933 747.252 256.966C684.096 192.715 598.409 155.572 508.342 153.404C418.274 151.237 330.899 184.216 264.727 245.355C198.554 306.495 158.78 390.993 153.829 480.95C148.879 570.908 179.141 659.26 238.205 727.291C297.269 795.322 380.498 837.69 470.259 845.419C560.02 853.148 649.265 825.632 719.09 768.699C783.521 716.164 826.747 642.389 841.291 561.001H996.267C980.536 688.984 915.958 805.984 815.967 887.514C715.267 969.621 586.559 1009.3 457.106 998.157C327.654 987.01 207.624 925.908 122.442 827.795C37.2611 729.681 -6.38264 602.261 0.756836 472.526C7.8965 342.791 65.259 220.93 160.692 132.756ZM544.646 812.719L580.909 807.705L583.311 825.076L527.015 832.859L514.743 744.104L534.776 741.334L544.646 812.719ZM447.115 735.544C453.036 734.44 459.019 734.431 465.066 735.517C471.114 736.603 476.721 738.693 481.887 741.788C487.053 744.883 491.424 748.789 494.998 753.506C498.657 758.238 501.241 763.644 502.75 769.724C504.259 775.803 504.38 782.371 503.113 789.426C501.846 796.481 499.447 802.596 495.917 807.771C492.387 812.945 488.083 817.115 483.007 820.278C478.015 823.456 472.558 825.597 466.638 826.701C460.717 827.805 454.734 827.815 448.687 826.729C442.639 825.643 437.032 823.552 431.866 820.457C426.784 817.377 422.413 813.471 418.755 808.739C415.18 804.022 412.638 798.624 411.129 792.544C409.704 786.479 409.626 779.919 410.893 772.864C412.16 765.809 414.516 759.687 417.962 754.497C421.492 749.322 425.754 745.145 430.746 741.967C435.822 738.804 441.279 736.663 447.115 735.544ZM396.881 717.23L379.474 810.988L361.062 800.128L365.089 780.955L336.424 764.048L321.482 776.782L303.401 766.117L376.926 705.46L396.881 717.23ZM461.831 753.532C457.8 752.808 453.63 753.1 449.32 754.406C445.11 755.644 441.333 758.087 437.99 761.735C434.747 765.314 432.559 770.254 431.428 776.553C430.312 782.768 430.644 788.16 432.425 792.728C434.22 797.211 436.869 800.808 440.37 803.518C443.956 806.242 447.806 807.974 451.922 808.713C456.037 809.452 460.25 809.168 464.56 807.861C468.869 806.555 472.645 804.112 475.889 800.533C479.231 796.885 481.461 791.953 482.577 785.738C483.708 779.439 483.335 774.04 481.455 769.541C479.59 764.958 476.857 761.346 473.257 758.705C469.671 755.98 465.863 754.256 461.831 753.532ZM625.233 709.434C631.233 708.911 637.064 709.513 642.726 711.237C648.464 712.925 653.727 715.788 658.515 719.828C663.302 723.868 667.251 729.117 670.362 735.574C673.473 742.032 675.116 748.392 675.291 754.654C675.466 760.916 674.425 766.817 672.168 772.355C669.988 777.857 666.824 782.792 662.676 787.158C658.528 791.524 653.686 795.041 648.15 797.707C642.615 800.373 636.847 801.968 630.848 802.49C624.925 802.975 619.095 802.374 613.356 800.687C607.695 798.962 602.47 796.08 597.683 792.04C592.972 787.963 589.061 782.696 585.95 776.238C582.839 769.781 581.158 763.44 580.906 757.215C580.731 750.953 581.734 745.07 583.914 739.568C586.171 734.029 589.335 729.096 593.406 724.767C597.554 720.4 602.396 716.883 607.932 714.217C613.467 711.551 619.234 709.956 625.233 709.434ZM628.163 728.198C623.661 728.094 619.565 728.93 615.875 730.708C612.185 732.486 608.977 735.167 606.253 738.753C603.568 742.225 601.942 746.418 601.373 751.333C600.844 756.134 601.97 761.418 604.747 767.184C607.488 772.872 610.918 777.045 615.039 779.701C619.123 782.28 623.378 783.641 627.803 783.782C632.305 783.887 636.439 783.031 640.206 781.217C643.973 779.402 647.219 776.702 649.943 773.116C652.668 769.531 654.295 765.336 654.823 760.535C655.392 755.62 654.306 750.319 651.565 744.63C648.788 738.864 645.319 734.71 641.158 732.168C636.96 729.549 632.628 728.226 628.163 728.198ZM349.469 753.018L368.542 764.268L375.423 730.431L349.469 753.018ZM772.21 697.991L758.101 712.48L691.143 700.695L731.399 739.898L717.289 754.388L653.099 691.876L667.208 677.387L734.35 689.351L693.91 649.969L708.02 635.479L772.21 697.991ZM310.784 646.66L285.852 669.088L309.906 695.829L334.839 673.401L348.278 688.342L281.664 748.264L268.225 733.323L296.964 707.471L272.909 680.73L244.17 706.583L230.645 691.547L297.259 631.624L310.784 646.66ZM693.991 432.251H593.002V660.001H407.002V432.251H306.012L500.002 166.001L693.991 432.251ZM747.025 569.611C754.725 565.477 763.147 564.444 772.292 566.514L762.563 586.549C758.973 586.323 755.72 587.163 752.804 589.066C749.81 590.933 747.269 594.016 745.182 598.314C743.057 602.69 742.211 607.069 742.644 611.453C742.999 615.8 744.612 619.903 747.48 623.763C750.387 627.545 754.603 630.779 760.13 633.463C765.503 636.072 770.498 637.311 775.114 637.182C779.731 637.052 783.743 635.822 787.15 633.493C790.595 631.087 793.287 627.888 795.226 623.896C798.021 618.139 798.974 613.053 798.083 608.636C797.115 604.182 794.934 600.372 791.539 597.205L780.188 620.578L764.529 612.975L784.994 570.832L828.863 592.136L820.756 608.831L811.219 605.907C813.364 609.89 814.406 614.19 814.345 618.809C814.321 623.35 812.986 628.347 810.34 633.797C806.65 641.396 801.717 647.254 795.544 651.371C789.331 655.374 782.391 657.458 774.722 657.623C767.053 657.788 759.111 655.877 750.897 651.889C742.991 648.049 736.598 643.047 731.718 636.883C726.875 630.642 724.045 623.576 723.229 615.686C722.373 607.681 724.125 599.187 728.486 590.206C733.183 580.534 739.363 573.669 747.025 569.611ZM241.335 565.692C249.196 565.798 256.332 567.984 262.74 572.249C269.149 576.514 274.352 582.94 278.349 591.527C283.03 601.585 284.329 611.051 282.248 619.926C280.244 628.765 274.942 636.079 266.343 641.87L256.999 621.795C260.585 619.185 262.758 615.866 263.52 611.841C264.317 607.893 263.636 603.598 261.476 598.956C259.603 594.933 256.962 591.786 253.552 589.515C250.219 587.207 246.243 586.045 241.624 586.03C237.082 585.979 231.949 587.286 226.224 589.95C220.653 592.543 216.369 595.573 213.37 599.039C210.485 602.547 208.813 606.337 208.355 610.409C207.975 614.445 208.739 618.513 210.647 622.613C212.808 627.255 215.539 630.596 218.842 632.636C222.258 634.717 225.964 635.298 229.96 634.379L239.304 654.455C229.955 657.018 221.292 656.203 213.316 652.009C205.34 647.815 199.012 640.688 194.331 630.631C190.406 622.198 188.837 614.175 189.623 606.562C190.487 598.912 193.313 592.043 198.104 585.955C202.93 579.944 209.405 575.047 217.528 571.267C225.651 567.486 233.587 565.628 241.335 565.692Z';

function renderWoLabel(doc, v, qrText, bx, by) {
  const bw = 527.24;

  // 1. Header: Logo + "Work Order" title
  doc.save();
  doc.translate(bx, by + 2);
  doc.scale(0.03685);
  doc.path(LOGO_D).fill('#FF0000');
  doc.restore();

  doc.font('Helvetica-Bold').fontSize(26).fillColor('#000000')
     .text('Work Order', bx + 45, by + 6, { lineBreak: false });

  // 2. Table: 4 rows x 5 columns
  const ty = by + 42.5;
  const rowH = 15.87;
  const colW = [110.72, 63.27, 131.81, 73.81, 147.63];
  const tableH = rowH * 4;

  // Outer border
  doc.rect(bx, ty, bw, tableH).lineWidth(1.2).strokeColor('#000000').stroke();

  // Horizontal lines
  for (let i = 1; i < 4; i++) {
    const y = ty + i * rowH;
    const xEnd = (i === 3) ? (bx + colW[0] + colW[1] + colW[2] + colW[3]) : (bx + bw);
    doc.moveTo(bx, y).lineTo(xEnd, y).lineWidth(0.6).strokeColor('#000000').stroke();
  }

  // Vertical lines
  let xAcc = bx;
  // after col 0
  xAcc += colW[0];
  doc.moveTo(xAcc, ty).lineTo(xAcc, ty + tableH).lineWidth(0.6).strokeColor('#000000').stroke();

  // after col 1 (only rows 0 and 1)
  const xCol1 = xAcc + colW[1];
  doc.moveTo(xCol1, ty).lineTo(xCol1, ty + 2 * rowH).lineWidth(0.6).strokeColor('#000000').stroke();

  // after col 2 (all rows)
  const xCol2 = xAcc + colW[1] + colW[2];
  doc.moveTo(xCol2, ty).lineTo(xCol2, ty + tableH).lineWidth(0.6).strokeColor('#000000').stroke();

  // after col 3 (all rows)
  const xCol3 = xCol2 + colW[3];
  doc.moveTo(xCol3, ty).lineTo(xCol3, ty + tableH).lineWidth(0.6).strokeColor('#000000').stroke();

  // Texts inside table
  doc.font('Helvetica').fontSize(8.5).fillColor('#000000');
  const padY = 3.5;
  const padX = 3.5;

  // Row 0
  doc.text('Work Order No.', bx + padX, ty + padY, { width: colW[0] - 2 * padX, ellipsis: true });
  doc.text('Line', bx + colW[0] + padX, ty + padY, { width: colW[1] - 2 * padX, ellipsis: true });
  doc.text(String(v.line || '-'), bx + colW[0] + colW[1] + padX, ty + padY, { width: colW[2] - 2 * padX, align: 'center', ellipsis: true });
  doc.text('Plan', xCol2 + padX, ty + padY, { width: colW[3] - 2 * padX, align: 'center', ellipsis: true });
  doc.text('OK', xCol3 + padX, ty + padY, { width: colW[4] - 2 * padX, ellipsis: true });

  // Row 1
  const y1 = ty + rowH;
  doc.text(String(v.woNo || '-'), bx + padX, y1 + padY, { width: colW[0] - 2 * padX, ellipsis: true });
  doc.text('Shift', bx + colW[0] + padX, y1 + padY, { width: colW[1] - 2 * padX, ellipsis: true });
  doc.text(String(v.shift ?? '0'), bx + colW[0] + colW[1] + padX, y1 + padY, { width: colW[2] - 2 * padX, align: 'center', ellipsis: true });
  doc.text(String(v.plan != null ? Number(v.plan).toLocaleString() : '-'), xCol2 + padX, y1 + padY, { width: colW[3] - 2 * padX, align: 'center', ellipsis: true });
  doc.text('NG', xCol3 + padX, y1 + padY, { width: colW[4] - 2 * padX, ellipsis: true });

  // Row 2
  const y2 = ty + 2 * rowH;
  doc.text('Part Number', bx + padX, y2 + padY, { width: colW[0] - 2 * padX, ellipsis: true });
  doc.text(String(v.partNo || '-'), bx + colW[0] + padX, y2 + padY, { width: (colW[1] + colW[2]) - 2 * padX, align: 'center', ellipsis: true });
  doc.text('Start Date', xCol2 + padX, y2 + padY, { width: colW[3] - 2 * padX, ellipsis: true });
  doc.text('TOTAL', xCol3 + padX, y2 + 2, { width: colW[4] - 2 * padX, ellipsis: true });

  // Row 3
  const y3 = ty + 3 * rowH;
  doc.text('Part Name', bx + padX, y3 + padY, { width: colW[0] - 2 * padX, ellipsis: true });
  doc.text(String(v.partName || '-'), bx + colW[0] + padX, y3 + padY, { width: (colW[1] + colW[2]) - 2 * padX, align: 'center', ellipsis: true });
  doc.text(String(v.startDate || '-'), xCol2 + padX, y3 + padY, { width: colW[3] - 2 * padX, align: 'center', ellipsis: true });

  // 3. Lower Section: Signatures (left) + QR Box (right)
  const ly = ty + tableH + 8.5;
  const signW = 70.87;
  const signGap = 19.84;
  const signs = ['Estimated By', 'Prepared By', 'Approved By'];

  signs.forEach((role, i) => {
    const sx = bx + 3 + i * (signW + signGap);
    doc.font('Helvetica').fontSize(9).fillColor('#000000')
       .text(role, sx, ly + 14, { width: signW, align: 'left' });
    doc.moveTo(sx, ly + 85).lineTo(sx + signW, ly + 85).lineWidth(0.7).strokeColor('#000000').stroke();
    doc.font('Helvetica').fontSize(9).fillColor('#000000')
       .text('Dept:', sx, ly + 89, { width: signW, align: 'left' });
  });

  // QR Box
  const qx = bx + bw - 19.84 - 79.37;
  const qy = ly + 14;

  doc.font('Helvetica-Bold').fontSize(5.6).fillColor('#000000')
     .text(qrText, bx + bw - 220, ly + 2, { width: 200, align: 'right' });

  // Draw QR Modules
  const qr = qrcode(0, 'H');
  qr.addData(qrText);
  qr.make();
  const count = qr.getModuleCount();
  const modW = 79.37 / count;
  doc.fillColor('#000000');
  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (qr.isDark(r, c)) {
        doc.rect(qx + c * modW, qy + r * modW, modW, modW).fill();
      }
    }
  }

  // White box and red logo in center of QR
  const boxSize = 79.37 * 0.26;
  const boxX = qx + (79.37 - boxSize) / 2;
  const boxY = qy + (79.37 - boxSize) / 2;
  doc.fillColor('#FFFFFF').rect(boxX, boxY, boxSize, boxSize).fill();
  const logoSize = boxSize * 0.82;
  const logoX = qx + (79.37 - logoSize) / 2;
  const logoY = qy + (79.37 - logoSize) / 2;
  doc.save();
  doc.translate(logoX, logoY);
  doc.scale(logoSize / 1000);
  doc.path(LOGO_D).fill('#FF0000');
  doc.restore();

  // Document Code
  doc.font('Helvetica').fontSize(7).fillColor('#000000')
     .text(String(v.docCode || 'F-SYSTEM-25-01'), qx, qy + 79.37 + 10, { width: 79.37, align: 'center' });
}

function sendWoSheetPdf(res, order, opts = {}) {
  // Query product details from database if not supplied
  let partNo = opts.partNo;
  let partName = opts.partName;
  if ((!partNo || !partName) && order.model) {
    try {
      const prod = db.prepare('SELECT part_name, part_number FROM products WHERE model = ?').get(order.model);
      if (prod) {
        if (!partNo) partNo = prod.part_number;
        if (!partName) partName = prod.part_name;
      }
    } catch (e) {}
  }
  if (!partNo) partNo = order.model || '-';
  if (!partName) partName = order.model || '-';

  // Format date DD/MM/YYYY
  let startDate = opts.startDate;
  if (!startDate) {
    const raw = order.created_at || new Date().toISOString();
    const isoDate = raw.slice(0, 10);
    const p = isoDate.split('-');
    startDate = (p.length === 3) ? `${p[2]}/${p[1]}/${p[0]}` : isoDate;
  } else if (startDate.includes('-')) {
    const p = startDate.split('-');
    if (p.length === 3) startDate = `${p[2]}/${p[1]}/${p[0]}`;
  }

  const v = {
    woNo: String(opts.woNo || order.no || '').trim(),
    line: String(opts.line || 'CCU').trim(),
    shift: String(opts.shift !== undefined ? opts.shift : '0').trim(),
    plan: opts.plan !== undefined ? opts.plan : (order.qty_plan != null ? order.qty_plan : ''),
    partNo: String(partNo).trim(),
    partName: String(partName).trim(),
    startDate: String(startDate).trim(),
    docCode: String(opts.docCode || 'F-SYSTEM-25-01').trim()
  };

  const qrPartNo = cleanQrPartNo(v.partNo);
  const qrPlan = formatQrQty(v.plan);
  const qrText = `${v.woNo}-P${qrPartNo}-Q${qrPlan}-S${v.shift}`;
  const safe = `WO-${v.woNo.replace(/[^A-Za-z0-9._-]+/g, '-')}`;

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${safe}.pdf"`);

  const doc = new PDFDocument({ size: 'A4', margins: { top: 0, bottom: 0, left: 0, right: 0 }, compress: false });
  doc.pipe(res);

  const bx = 34.02;
  const tops = [17.01, 291.97, 566.93];

  tops.forEach((top, idx) => {
    renderWoLabel(doc, v, qrText, bx, top);
    if (idx < 2) {
      const cutY = top + 257.95 + 8.5;
      doc.save();
      doc.strokeColor('#999999').lineWidth(0.6).dash(4, { space: 2 }).moveTo(bx, cutY).lineTo(bx + 527.24, cutY).stroke();
      doc.restore();
    }
  });

  doc.end();
}

module.exports = { sendWoSheetPdf, renderWoLabel, cleanQrPartNo, formatQrQty };
