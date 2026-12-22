// keepsake-pdf.js: everything someone wrote, with their stars, as a PDF to download. No library: each A4 page is
// drawn on a canvas (so accents and emoji come out as typed) and the pictures are wrapped in a small PDF.
// The text in the file is therefore not selectable; "Save as text" on the same screen covers copying.

export const PAGE = Object.freeze({ width: 1240, height: 1754, margin: 130 });   // A4 at 150 dpi

const STYLES = {
  title:   { size: 56, line: 70, weight: 700 },
  date:    { size: 26, line: 40, weight: 400, colour: '#666666' },
  words:   { size: 36, line: 52, weight: 400, before: 30 },
  heading: { size: 30, line: 46, weight: 700, before: 56 },
  body:    { size: 25, line: 39, weight: 400 },
};

// The published address, and its QR code (made once with `qrencode -l M`; remake both if the address changes).
export const PDF_LINK = 'https://mildlydiverting.github.io/are.na-toolkit/arena-midwintering.html';
export const PDF_QR = Object.freeze([
  '1111111000010111010001011110101111111',
  '1000001001000011110010100001001000001',
  '1011101011001111100001110011101011101',
  '1011101010001010110000101111001011101',
  '1011101010100100011100010010101011101',
  '1000001010100001110010101111001000001',
  '1111111010101010101010101010101111111',
  '0000000010000010111111010011100000000',
  '1011111000101001100100111111001111100',
  '0001000011100011001010010000100100110',
  '0000011000111101101101001111110011011',
  '1001110000110111000111110001011000001',
  '1110001111101001110100111110011011111',
  '1010100111011000100110111100100100000',
  '1111011101011111101011000001111111011',
  '1100100000111111100001010011011110010',
  '0001011100101010001110101110011110110',
  '0110000010111111100001110000100101110',
  '1000001011101110011011100011100100111',
  '0001010110100100101001001011111000001',
  '0011001110110110010000111110111011100',
  '1110100110111010011111010110100001000',
  '1100111101101101110001101111010111011',
  '1100000011010101011111010001100110010',
  '1011111101001111100100111110011010110',
  '1001010100101011001010010010100101100',
  '1010001100000011100101001101110110011',
  '1011110010111001000111011001101110001',
  '1001011101000011011100101110111110100',
  '0000000011011000101100110011100011000',
  '1111111000000111001001100010101010111',
  '1000001010001010100101101000100011001',
  '1011101010101100001000110111111110111',
  '1011101011110101110001010001011010001',
  '1011101011111110010001100010000001011',
  '1000001000101010101011100001101011001',
  '1111111010000110010100101111011011111',
]);

// Breaks one paragraph into lines no wider than maxWidth. A word too long for a line is split.
export function wrapLine(text, measure, maxWidth) {
  const lines = [];
  let line = '';
  for (const word of String(text).split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (measure(next) <= maxWidth) { line = next; continue; }
    if (line) lines.push(line);
    line = '';
    for (const ch of word) {
      if (line && measure(line + ch) > maxWidth) { lines.push(line); line = ''; }
      line += ch;
    }
  }
  lines.push(line);   // an empty paragraph stays as a blank line
  return lines;
}

// Places everything on pages. measure(text, style) → width. Returns [[{ y, text, style } | { y, picture, size }]].
export function layoutKeepsake({ date, words, sections, pictureSize = 0 }, measure) {
  const width = PAGE.width - PAGE.margin * 2;
  const bottom = PAGE.height - PAGE.margin;
  const pages = [[]];
  let y = PAGE.margin;
  const turn = () => { pages.push([]); y = PAGE.margin; };
  function add(text, name, keep = 0) {
    const style = STYLES[name];
    for (const para of String(text).split('\n')) {
      for (const line of wrapLine(para, (t) => measure(t, style), width)) {
        if (y + style.line + keep > bottom) turn();
        if (!line && y === PAGE.margin) continue;   // no blank line at the top of a page
        pages.at(-1).push({ y, text: line, style });
        y += style.line;
      }
    }
  }
  const space = (name) => { if (y > PAGE.margin) y += STYLES[name].before || 0; };

  add('Midwintering', 'title');
  add(date, 'date');
  if (words) { space('words'); add(words, 'words'); }
  if (pictureSize) {
    y += 40;
    if (y + pictureSize > bottom) turn();
    pages.at(-1).push({ y, picture: true, size: pictureSize });
    y += pictureSize;
  }
  for (const [title, body] of sections) {
    space('heading');
    add(title, 'heading', STYLES.body.line * 2);   // a heading never sits alone at the foot
    add(body.trim(), 'body');
  }
  return pages;
}

// Wraps one JPEG per page into an A4 PDF. jpegs: [Uint8Array], each pixel.width × pixel.height.
export function pdfFromJpegs(jpegs, pixels = PAGE) {
  const [w, h] = [595.28, 841.89];
  const encode = (s) => new TextEncoder().encode(s);
  const parts = [encode('%PDF-1.4\n%âãÏÓ\n')];
  const offsets = [];
  let length = parts[0].length;
  const push = (bytes) => { parts.push(bytes); length += bytes.length; };
  function object(id, dict, stream) {
    offsets[id] = length;
    push(encode(`${id} 0 obj\n${dict}\n`));
    if (stream) { push(encode('stream\n')); push(stream); push(encode('\nendstream\n')); }
    push(encode('endobj\n'));
  }
  const pageId = (i) => 3 + i * 3;
  object(1, '<< /Type /Catalog /Pages 2 0 R >>');
  object(2, `<< /Type /Pages /Count ${jpegs.length} /Kids [${jpegs.map((_, i) => `${pageId(i)} 0 R`).join(' ')}] >>`);
  jpegs.forEach((jpeg, i) => {
    const id = pageId(i);
    const content = encode(`q ${w} 0 0 ${h} 0 0 cm /Im0 Do Q`);
    object(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Im0 ${id + 2} 0 R >> >> /Contents ${id + 1} 0 R >>`);
    object(id + 1, `<< /Length ${content.length} >>`, content);
    object(id + 2, `<< /Type /XObject /Subtype /Image /Width ${pixels.width} /Height ${pixels.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`, jpeg);
  });
  const xref = length;
  const count = offsets.length;
  push(encode(`xref\n0 ${count}\n0000000000 65535 f \n${offsets.slice(1).map(o => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`));
  push(encode(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`));
  const out = new Uint8Array(length);
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

// Browser only. picture is a square canvas (the stars); fontFamily is the page's own.
export async function keepsakePdf({ date, words, sections, picture, fontFamily = 'Arial, sans-serif' }) {
  const canvas = document.createElement('canvas');
  canvas.width = PAGE.width; canvas.height = PAGE.height;
  const g = canvas.getContext('2d');
  const font = (s) => `${s.weight} ${s.size}px ${fontFamily}`;
  const measure = (text, style) => { g.font = font(style); return g.measureText(text).width; };
  const pages = layoutKeepsake({ date, words, sections, pictureSize: picture ? 620 : 0 }, measure);
  const jpegs = [];
  for (const items of pages) {
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, PAGE.width, PAGE.height);
    g.textBaseline = 'middle';
    for (const item of items) {
      if (item.picture) {
        const x = (PAGE.width - item.size) / 2;
        g.drawImage(picture, x, item.y, item.size, item.size);
        g.strokeStyle = '#dddddd';
        g.strokeRect(x, item.y, item.size, item.size);
      } else {
        g.font = font(item.style);
        g.fillStyle = item.style.colour || '#111111';
        g.fillText(item.text, PAGE.margin, item.y + item.style.line / 2);
      }
    }
    // Foot of the page, inside the bottom margin: the address, with its code to the right.
    const cell = 3, side = PDF_QR.length * cell;
    const left = PAGE.width - PAGE.margin - side, top = PAGE.height - PAGE.margin + 4;
    g.fillStyle = '#000000';
    PDF_QR.forEach((row, y) => [...row].forEach((v, x) => { if (v === '1') g.fillRect(left + x * cell, top + y * cell, cell, cell); }));
    g.font = font({ weight: 400, size: 20 });
    g.fillStyle = '#666666';
    g.fillText(PDF_LINK.replace('https://', ''), PAGE.margin, top + side / 2);
    const blob = await new Promise((resolve, reject) => canvas.toBlob(b => (b ? resolve(b) : reject(new Error('No JPEG'))), 'image/jpeg', 0.92));
    jpegs.push(new Uint8Array(await blob.arrayBuffer()));
  }
  return new Blob([pdfFromJpegs(jpegs)], { type: 'application/pdf' });
}
