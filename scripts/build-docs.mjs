import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { resolve, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

import { marked } from "marked";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import sharp from "sharp";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const docsDir = join(root, "docs");
const sourcePath = join(docsDir, "PROJECT_DOCUMENTATION.md");
const htmlPath = join(docsDir, "PROJECT_DOCUMENTATION.html");
const pdfPath = join(docsDir, "ShopWave-Project-Documentation.pdf");
const chromePaths = [
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
];

if (!existsSync(sourcePath)) {
  throw new Error(`Missing source: ${sourcePath}`);
}

let markdown = readFileSync(sourcePath, "utf8");

// Embed local images as data URIs so Chrome needs no file access and the PDF is portable.
// Screenshots are downscaled to 1280 px JPEG (q80) and diagrams palette-compressed so the
// final PDF stays comfortably under the 5 MB upload limit of the internship portal.
const imagePattern = /!\[([^\]]*)\]\(((?:assets|screenshots)\/[^)]+)\)/g;
for (const match of [...markdown.matchAll(imagePattern)]) {
  const [full, alt, relative] = match;
  const imagePath = join(docsDir, relative);
  if (!existsSync(imagePath)) {
    console.warn(`Warning: image not found, keeping relative path: ${relative}`);
    continue;
  }
  const extension = relative.split(".").pop()?.toLowerCase() ?? "png";
  let mime;
  let base64;
  if (extension === "png") {
    const pipeline = sharp(imagePath);
    const buffer = relative.startsWith("screenshots/")
      ? await pipeline.resize({ width: 1280, withoutEnlargement: true }).jpeg({ quality: 80, mozjpeg: true }).toBuffer()
      : await pipeline.png({ compressionLevel: 9, palette: true, quality: 90 }).toBuffer();
    mime = relative.startsWith("screenshots/") ? "image/jpeg" : "image/png";
    base64 = buffer.toString("base64");
  } else {
    mime = extension === "svg" ? "image/svg+xml" : `image/${extension}`;
    base64 = readFileSync(imagePath).toString("base64");
  }
  markdown = markdown.replace(full, () => `![${alt}](data:${mime};base64,${base64})`);
}

marked.setOptions({ gfm: true, breaks: false });

const rendered = marked.parse(markdown);
const firstDivider = rendered.indexOf("<hr>");
const contentBody = firstDivider === -1 ? rendered : rendered.slice(firstDivider + 4);

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>ShopWave — Project Documentation</title>
<style>
  :root {
    --slate-950: #020617;
    --slate-900: #0f172a;
    --slate-800: #1e293b;
    --slate-700: #334155;
    --slate-600: #475569;
    --slate-500: #64748b;
    --slate-400: #94a3b8;
    --slate-300: #cbd5e1;
    --slate-200: #e2e8f0;
    --slate-100: #f1f5f9;
    --slate-50: #f8fafc;
    --violet-700: #6d28d9;
    --violet-600: #7c3aed;
    --violet-500: #8b5cf6;
    --violet-400: #a78bfa;
    --violet-300: #c4b5fd;
    --violet-50: #f5f3ff;
  }

  @page {
    size: A4;
    margin: 19mm 16mm 20mm;
  }

  * { box-sizing: border-box; }

  html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }

  body {
    margin: 0;
    color: var(--slate-700);
    font-family: "Segoe UI", "Inter", -apple-system, BlinkMacSystemFont, Arial, sans-serif;
    font-size: 10.2pt;
    line-height: 1.62;
  }

  /* ---------- Cover ---------- */
  .cover {
    min-height: 247mm;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    page-break-after: always;
    background: var(--slate-950);
    color: #fff;
    margin: -19mm -16mm;
    padding: 26mm 22mm 22mm;
    position: relative;
    overflow: hidden;
  }
  .cover::before {
    content: "";
    position: absolute;
    width: 440px; height: 440px;
    right: -160px; top: -140px;
    background: radial-gradient(circle, rgba(139,92,246,.38), transparent 68%);
  }
  .cover::after {
    content: "";
    position: absolute;
    width: 360px; height: 360px;
    left: -160px; bottom: -150px;
    background: radial-gradient(circle, rgba(14,165,233,.20), transparent 68%);
  }
  .cover-grid {
    content: "";
    position: absolute;
    inset: 0;
    background-image: linear-gradient(rgba(255,255,255,.035) 1px, transparent 1px),
      linear-gradient(90deg, rgba(255,255,255,.035) 1px, transparent 1px);
    background-size: 34px 34px;
    mask-image: linear-gradient(to bottom, black, transparent 78%);
  }
  .cover-top { position: relative; z-index: 1; }
  .brand { display: flex; align-items: center; gap: 12px; }
  .brand-mark {
    width: 46px; height: 46px; border-radius: 13px;
    background: var(--violet-500); color: #fff;
    display: grid; place-items: center;
    font-size: 22px; font-weight: 800; letter-spacing: -.4px;
  }
  .brand-name { font-size: 20px; font-weight: 700; letter-spacing: -.3px; }
  .brand-sub { font-size: 8.5pt; color: var(--slate-400); letter-spacing: .18em; text-transform: uppercase; }
  .cover-kicker {
    margin-top: 50mm; color: var(--violet-300);
    font-size: 9pt; font-weight: 700; letter-spacing: .24em; text-transform: uppercase;
  }
  .cover h1 {
    margin: 6mm 0 0; padding: 0; border: 0;
    page-break-before: avoid;
    font-size: 34pt; line-height: 1.09;
    letter-spacing: -1.2px; color: #fff; max-width: 150mm;
  }
  .cover .lead {
    margin-top: 5mm; max-width: 140mm; color: var(--slate-300);
    font-size: 11.3pt; line-height: 1.55;
  }
  .cover-meta {
    position: relative; z-index: 1;
    display: grid; grid-template-columns: 1fr 1fr; gap: 5mm 10mm;
    padding-top: 9mm; border-top: 1px solid rgba(255,255,255,.12);
    font-size: 9pt; color: var(--slate-400);
  }
  .cover-meta strong { display: block; color: #fff; font-size: 10.5pt; font-weight: 600; margin-top: 1mm; }
  .cover-meta .full { grid-column: 1 / -1; }

  /* ---------- Content ---------- */
  .content { counter-reset: figure; }
  .content > h1:first-child { page-break-before: avoid; }
  h1, h2, h3, h4 { color: var(--slate-950); line-height: 1.25; }
  h1 {
    font-size: 21pt; letter-spacing: -.6px; font-weight: 750;
    margin: 0 0 6mm; padding-bottom: 3.5mm;
    border-bottom: 2px solid var(--violet-500);
    page-break-before: always;
  }
  h2 {
    font-size: 14pt; margin: 0 0 3.5mm; letter-spacing: -.25px;
    page-break-before: always; break-before: page;
    page-break-after: avoid;
  }
  h2:first-of-type { margin-top: 0; }
  h3 { font-size: 11.5pt; margin: 6mm 0 2.5mm; page-break-after: avoid; }
  h4 { font-size: 10.5pt; margin: 5mm 0 2mm; page-break-after: avoid; }
  p { margin: 0 0 3mm; orphans: 3; widows: 3; }
  ul, ol { margin: 0 0 3.5mm; padding-left: 5mm; }
  li { margin-bottom: 1.2mm; }
  a { color: var(--violet-700); text-decoration: none; }
  strong { color: var(--slate-900); }
  hr { border: 0; border-top: 1px solid var(--slate-200); margin: 6mm 0; }
  blockquote {
    margin: 4mm 0; padding: 3.5mm 5mm;
    border-left: 3px solid var(--violet-500); background: var(--violet-50);
    color: var(--slate-700); font-size: 9.5pt;
  }
  code {
    font-family: "Cascadia Code", "SFMono-Regular", Consolas, monospace;
    font-size: 8.8pt; background: var(--slate-100);
    border: 1px solid var(--slate-200); border-radius: 4px;
    padding: 0.5mm 1.4mm; color: #5b21b6;
  }
  pre {
    margin: 4mm 0; padding: 4mm 4.5mm; border-radius: 6px;
    background: var(--slate-950); color: #e2e8f0;
    font-size: 8.1pt; line-height: 1.55; overflow: hidden;
    page-break-inside: avoid;
  }
  pre code { background: transparent; border: 0; padding: 0; color: inherit; font-size: inherit; }
  table {
    width: 100%; border-collapse: collapse; margin: 4mm 0 5mm;
    font-size: 8.9pt; line-height: 1.42;
  }
  thead { display: table-header-group; }
  tr { page-break-inside: avoid; }
  th {
    text-align: left; background: var(--slate-900); color: #ede9fe;
    font-weight: 600; padding: 2.2mm 2.6mm; border: 1px solid var(--slate-900);
  }
  td { padding: 2mm 2.6mm; border: 1px solid var(--slate-200); vertical-align: top; }
  tbody tr:nth-child(even) { background: var(--slate-50); }
  img {
    display: block; max-width: 100%; max-height: 190mm;
    margin: 4mm auto 2mm; page-break-inside: avoid;
  }
  img + em, p > em:only-child { color: var(--slate-500); font-size: 8.5pt; }
  figure { margin: 0; }

  .page-break { page-break-before: always; }
  .avoid-break { page-break-inside: avoid; }

  @media screen {
    body { background: #e5e7eb; }
    .cover, .content { width: 210mm; margin: 0 auto; }
    .cover { margin-bottom: 8mm; }
    .content { padding: 19mm 16mm; background: #fff; }
  }
</style>
</head>
<body>
  <section class="cover">
    <div class="cover-grid"></div>
    <div class="cover-top">
      <div class="brand">
        <div class="brand-mark">S</div>
        <div>
          <div class="brand-name">ShopWave</div>
          <div class="brand-sub">Everyday, elevated</div>
        </div>
      </div>
      <div class="cover-kicker">Devloria Full Stack Internship · Project 7</div>
      <h1>E-commerce with<br/>Online Payment</h1>
      <p class="lead">A full-stack storefront and admin console with catalogue search, cart and wishlist, a deterministic sandbox checkout for card, JazzCash and cash on delivery, order tracking, verified reviews and sales analytics.</p>
    </div>
    <div class="cover-meta">
      <div><span>Prepared by</span><strong>Abdullah Zafar</strong></div>
      <div><span>Programme</span><strong>Full Stack Development Internship</strong></div>
      <div><span>Technology</span><strong>Next.js · Node.js · Supabase · Prisma</strong></div>
      <div><span>Date</span><strong>December 2026</strong></div>
      <div class="full"><span>Repository</span><strong>github.com/AbdullahZafar9/shopwave-ecommerce</strong></div>
    </div>
  </section>

  <main class="content">
    ${contentBody}
  </main>
</body>
</html>`;

writeFileSync(htmlPath, html, "utf8");

const chrome = chromePaths.find((candidate) => existsSync(candidate));
if (!chrome) {
  throw new Error("Chrome/Edge not found. Install a Chromium browser to render the PDF.");
}

const fileUrl = `file:///${htmlPath.replace(/\\/g, "/")}`;
execFileSync(
  chrome,
  [
    "--headless=new",
    "--disable-gpu",
    "--no-sandbox",
    "--no-pdf-header-footer",
    "--print-to-pdf-no-header",
    `--print-to-pdf=${pdfPath}`,
    fileUrl,
  ],
  { stdio: "inherit" },
);

// Add a subtle footer with page numbers (skip the cover).
const pdf = await PDFDocument.load(readFileSync(pdfPath));
const font = await pdf.embedFont(StandardFonts.Helvetica);
const pages = pdf.getPages();
const total = pages.length - 1;
const slate = rgb(0.58, 0.64, 0.72);
const violet = rgb(0.49, 0.23, 0.93);

pages.forEach((page, index) => {
  if (index === 0) return;
  const { width } = page.getSize();
  const label = `ShopWave — Project 7  ·  ${index} / ${total}`;
  const textWidth = font.widthOfTextAtSize(label, 7.5);
  page.drawText(label, {
    x: (width - textWidth) / 2,
    y: 24,
    size: 7.5,
    font,
    color: slate,
  });
  page.drawRectangle({
    x: 45,
    y: 36,
    width: 28,
    height: 1.5,
    color: violet,
  });
});

pdf.setTitle("ShopWave — E-commerce with Online Payment");
pdf.setAuthor("Abdullah Zafar");
pdf.setSubject("Devloria Full Stack Internship — Project 7");
pdf.setKeywords(["e-commerce", "online payment", "Next.js", "Prisma", "Supabase", "ShopWave"]);
writeFileSync(pdfPath, await pdf.save());

console.log(`HTML: ${htmlPath}`);
console.log(`PDF:  ${pdfPath}`);
