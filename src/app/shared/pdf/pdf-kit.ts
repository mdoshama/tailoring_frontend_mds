import type { PDFDocument, PDFFont, PDFImage, PDFPage } from 'pdf-lib';

/** US Letter, in points, and the margin every paper keeps. */
export const W = 612, H = 792, M = 40;
export type Rgb = readonly [number, number, number];
export const INK: Rgb = [0.11, 0.11, 0.12], SOFT: Rgb = [0.43, 0.43, 0.45], LINE: Rgb = [0.86, 0.86, 0.88], TINT: Rgb = [0.96, 0.96, 0.97],
  GOLD: Rgb = [0.66, 0.54, 0.35], WHITE: Rgb = [1, 1, 1], PALE: Rgb = [0.78, 0.78, 0.8];

/** Characters the built-in PDF fonts cannot draw become "?", so an unusual name never stops a paper being made. */
export function printable(text: string, known: ReadonlySet<number>): string {
  return [...text.replace(/\s+/g, ' ').trim()].map((ch) => (known.has(ch.codePointAt(0) ?? 0) ? ch : '?')).join('');
}

/** Breaks text into lines no wider than the given width. A single over-long word is cut. */
export function wrap(text: string, width: number, measure: (s: string) => number): string[] {
  const lines: string[] = [];
  let line = '';
  for (let word of text.split(' ').filter(Boolean)) {
    while (measure(word) > width && word.length > 1) {
      let n = word.length - 1;
      while (n > 1 && measure(word.slice(0, n)) > width) n--;
      if (line) { lines.push(line); line = ''; }
      lines.push(word.slice(0, n));
      word = word.slice(n);
    }
    const next = line ? `${line} ${word}` : word;
    if (line && measure(next) > width) { lines.push(line); line = word; } else { line = next; }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * One of the shop's papers being drawn: the receipt or invoice a customer keeps, or the workshop's job sheet.
 * It holds the page being written and how far down it has got, and knows the house style: the dark band that
 * opens the paper, the slim strip that heads every following page, labelled boxes, section headings and the footer.
 */
export class Paper {
  page: PDFPage;
  /** How far down the page the next thing goes (points from the bottom, as PDFs count). */
  y = 0;
  private readonly known: ReadonlySet<number>;

  private constructor(
    readonly doc: PDFDocument, readonly regular: PDFFont, readonly bold: PDFFont,
    private readonly rgb: (r: number, g: number, b: number) => ReturnType<typeof import('pdf-lib').rgb>,
    /** What the slim strip on following pages says: the paper's kind and the order number. */
    private readonly running: string,
  ) {
    this.known = new Set(regular.getCharacterSet());
    this.page = doc.addPage([W, H]);
  }

  static async open(title: string, running: string): Promise<Paper> {
    const { PDFDocument, StandardFonts, rgb } = await import('pdf-lib');
    const doc = await PDFDocument.create();
    const paper = new Paper(doc, await doc.embedFont(StandardFonts.Helvetica), await doc.embedFont(StandardFonts.HelveticaBold), rgb, running);
    doc.setTitle(paper.clean(title));
    doc.setCreator('MDs Bespoke Tailor');
    return paper;
  }

  clean(s: string | null | undefined): string {
    return printable(s ?? '', this.known);
  }

  width(s: string, size: number, font: PDFFont = this.regular): number {
    return font.widthOfTextAtSize(s, size);
  }

  text(s: string, x: number, at: number, size: number, font: PDFFont = this.regular, colour: Rgb = INK): void {
    this.page.drawText(s, { x, y: at, size, font, color: this.rgb(...colour) });
  }

  /** Text that ends at `edge` (the right margin unless told otherwise). */
  right(s: string, at: number, size: number, font: PDFFont = this.regular, colour: Rgb = INK, edge = W - M): void {
    this.text(s, edge - font.widthOfTextAtSize(s, size), at, size, font, colour);
  }

  /** Small capitals above a value: "ORDER", "DELIVER TO". */
  label(s: string, x: number, at: number, colour: Rgb = SOFT): void {
    this.text(s.toUpperCase(), x, at, 7, this.bold, colour);
  }

  rule(at: number, x1 = M, x2 = W - M, thickness = 0.6, colour: Rgb = LINE): void {
    this.page.drawLine({ start: { x: x1, y: at }, end: { x: x2, y: at }, thickness, color: this.rgb(...colour) });
  }

  /** A filled rectangle whose top-left corner is at (x, top). */
  box(x: number, top: number, w: number, h: number, fill: Rgb = TINT, border?: Rgb): void {
    this.page.drawRectangle({ x, y: top - h, width: w, height: h, color: this.rgb(...fill), ...(border ? { borderColor: this.rgb(...border), borderWidth: 0.6 } : {}) });
  }

  image(img: PDFImage, x: number, top: number, w: number, h: number): void {
    this.page.drawImage(img, { x, y: top - h, width: w, height: h });
  }

  /** Cuts a line that is too wide for its column, ending it with "...". */
  fit(s: string, width: number, size: number, font: PDFFont = this.regular): string {
    let out = s;
    while (out.length > 4 && font.widthOfTextAtSize(out, size) > width) {
      out = `${out.slice(0, -4).trimEnd()}...`;
    }
    return out;
  }

  lines(s: string, width: number, size: number, font: PDFFont = this.regular): string[] {
    return wrap(this.clean(s), width, (t) => font.widthOfTextAtSize(t, size));
  }

  /** Starts a new page, headed by the slim strip, when fewer than `need` points are left. True when it did. */
  room(need: number): boolean {
    if (this.y - need >= M + 26) {
      return false;
    }
    this.newPage();
    return true;
  }

  newPage(): void {
    this.page = this.doc.addPage([W, H]);
    this.box(0, H, W, 30, INK);
    this.text('MDs', M, H - 20, 11, this.bold, WHITE);
    this.text('BESPOKE TAILOR', M + this.width('MDs', 11, this.bold) + 7, H - 19.5, 6.5, this.bold, GOLD);
    this.right(this.clean(this.running), H - 19.5, 8, this.regular, PALE);
    this.y = H - 30 - 22;
  }

  /**
   * The band that opens a paper: the shop on the left; on the right what the paper is, and the order it is for.
   * `under` is a line or two of small print below the shop's name (its address, or who the paper is for).
   */
  band(kind: string, orderNumber: string, under: readonly string[] = []): void {
    const h = 96;
    this.box(0, H, W, h, INK);
    this.box(0, H - h, W, 3, GOLD);
    this.text('MDs', M, H - 46, 26, this.bold, WHITE);
    this.text('BESPOKE TAILOR', M + this.width('MDs', 26, this.bold) + 10, H - 45, 8.5, this.bold, GOLD);
    under.slice(0, 2).forEach((line, i) => this.text(this.fit(this.clean(line), 300, 8.5), M, H - 64 - i * 12, 8.5, this.regular, PALE));
    this.right(kind.toUpperCase(), H - 36, 9, this.bold, GOLD);
    this.right(this.clean(orderNumber), H - 62, 22, this.bold, WHITE);
    this.y = H - h - 3 - 22;
  }

  /** A row of labelled boxes of equal width, each a heading and a few lines. Returns nothing; moves down past them. */
  facts(columns: readonly { label: string; lines: readonly string[]; strong?: boolean }[], gap = 10): void {
    const w = (W - 2 * M - gap * (columns.length - 1)) / columns.length;
    const tallest = Math.max(...columns.map((c) => c.lines.length));
    const h = 30 + tallest * 13.5;
    columns.forEach((c, i) => {
      const x = M + i * (w + gap);
      this.box(x, this.y, w, h, TINT);
      this.label(c.label, x + 12, this.y - 16, GOLD);
      c.lines.forEach((line, n) => this.text(this.fit(this.clean(line), w - 24, n === 0 ? 11 : 9.5, n === 0 && c.strong !== false ? this.bold : this.regular), x + 12, this.y - 32 - n * 13.5,
        n === 0 ? 11 : 9.5, n === 0 && c.strong !== false ? this.bold : this.regular, n === 0 ? INK : SOFT));
    });
    this.y -= h + 18;
  }

  /** A section heading: a short gold stroke, the words, and a rule to the margin. */
  heading(s: string, need = 46): void {
    this.room(need);
    this.y -= 16;
    this.box(M, this.y + 9, 3, 11, GOLD);
    this.text(s.toUpperCase(), M + 9, this.y, 8.5, this.bold, INK);
    this.rule(this.y + 3, M + 15 + this.width(s.toUpperCase(), 8.5, this.bold), W - M);
    this.y -= 8;
  }

  /** A paragraph across the page. */
  paragraph(s: string, size = 10, colour: Rgb = INK, x = M, width = W - 2 * M): void {
    for (const line of this.lines(s, width, size)) {
      this.room(size + 5);
      this.y -= size + 4;
      this.text(line, x, this.y, size, this.regular, colour);
    }
  }

  /**
   * Names and values in columns, a hairline under each row. Long values wrap. Used for a garment's design,
   * a cutting list, a set of measurements.
   */
  grid(rows: readonly { name: string; value: string; strong?: boolean }[], columns = 2, nameWidth = 104, valueSize = 9.5): void {
    const gap = 18;
    const colW = (W - 2 * M - gap * (columns - 1)) / columns;
    const cells = rows.map((r) => ({
      name: this.lines(r.name, nameWidth - 6, 8), value: this.lines(r.value, colW - nameWidth, valueSize, this.bold), strong: r.strong,
    }));
    for (let i = 0; i < cells.length; i += columns) {
      const row = cells.slice(i, i + columns);
      const n = Math.max(...row.map((c) => Math.max(c.name.length, c.value.length)));
      this.room(n * 11.5 + 8);
      row.forEach((c, col) => {
        const x = M + col * (colW + gap);
        c.name.forEach((l, k) => this.text(l, x, this.y - 11 - k * 11.5, 8, this.regular, SOFT));
        c.value.forEach((l, k) => this.text(l, x + nameWidth, this.y - 11 - k * 11.5, valueSize, this.bold, c.strong ? GOLD : INK));
      });
      this.y -= n * 11.5 + 5;
      this.rule(this.y, M, W - M, 0.4);
    }
  }

  /** The footer of every page: a line of small print on the left, the order and page number on the right. */
  footers(left: string, rightText: string): void {
    const pages = this.doc.getPages();
    pages.forEach((pg, i) => {
      this.page = pg;
      this.rule(M + 12);
      this.text(this.fit(this.clean(left), W - 2 * M - 170, 8), M, M - 2, 8, this.regular, SOFT);
      this.right(`${this.clean(rightText)}  ·  Page ${i + 1} of ${pages.length}`, M - 2, 8, this.regular, SOFT);
    });
  }

  save(): Promise<Uint8Array> {
    return this.doc.save();
  }
}
