#!/usr/bin/env node
/**
 * Renders the native splash's wordmark from assets/bootsplash/splash.json.
 *
 * The splash is the night background with the app icon and "Nyxo" at the bottom and a small
 * byline under them. Launch screens can't draw text (iOS storyboards render no custom fonts
 * before the app runs, and Android's splash is a drawable), so the lockup ships as images at
 * every density either platform asks for, each rendered at its own scale so text stays crisp.
 *
 * Output (all committed; plugins/with-bootsplash.ts copies them at prebuild):
 *   - assets/bootsplash/wordmark-<light|dark>@<scale>x.png   brand-box sized, transparent
 *   - assets/bootsplash/previews/<light|dark>.png             a phone-sized mock, not shipped
 *
 * Fonts: Plus Jakarta Sans ExtraBold for the wordmark and Medium for the byline, the app's own.
 * Rendering is Skia via canvaskit-wasm. A design-time tool, not part of the build.
 *
 * Usage: npm run splash
 */
import { mkdirSync, readFileSync, writeFileSync } from 'fs';
import { createRequire } from 'module';
import { join } from 'path';

const require = createRequire(import.meta.url);
const CanvasKitInit = require('canvaskit-wasm/bin/full/canvaskit.js');

const ROOT = process.cwd();
const DIR = join(ROOT, 'assets/bootsplash');
const FONT = join(ROOT, 'assets/fonts/PlusJakartaSans-ExtraBold.ttf');
const BYLINE_FONT = join(ROOT, 'assets/fonts/PlusJakartaSans-Medium.ttf');

/** Every density iOS (1–3x) and Android (mdpi–xxxhdpi) asks for. */
const SCALES = [1, 1.5, 2, 3, 4];

/** Preview canvas: an iPhone-sized screen in points, rendered at 2x. */
const PREVIEW = { width: 393, height: 852, scale: 2 };

const spec = JSON.parse(readFileSync(join(DIR, 'splash.json'), 'utf8'));

const ck = await CanvasKitInit({ locateFile: (file) => require.resolve(`canvaskit-wasm/bin/full/${file}`) });
const load = (file) => {
  const bytes = readFileSync(file);
  const face = ck.Typeface.MakeFreeTypeFaceFromData(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
  if (!face) throw new Error(`Couldn't load ${file}`);
  return face;
};
const typeface = load(FONT);
const bylineTypeface = load(BYLINE_FONT);
const iconImage = ck.MakeImageFromEncoded(readFileSync(join(ROOT, spec.icon.source)));
if (!iconImage) throw new Error(`Couldn't decode ${spec.icon.source}`);

/** Lays glyphs out left to right with the spec's tracking; returns the width. */
function layout(font, text, tracking) {
  const glyphs = font.getGlyphIDs(text);
  const widths = font.getGlyphWidths(glyphs);
  const positions = [];
  let x = 0;
  widths.forEach((w, i) => {
    positions.push(x, 0);
    x += w + (i < widths.length - 1 ? tracking : 0);
  });
  return { glyphs, positions, width: x };
}

/**
 * Draws the lockup — icon, wordmark, and the byline under them — centred in
 * a `width`×`height` box. The wordmark is centred on its cap height against
 * the icon rather than on its ink box: the "y" descender would otherwise pull
 * the word visibly upward.
 */
function drawWordmark(canvas, font, bylineFont, appearance, scale, box) {
  const word = layout(font, spec.wordmark, spec.letterSpacing * scale);
  const by = layout(bylineFont, spec.byline.text, 0);
  const iconSize = spec.icon.size * scale;
  const iconGap = spec.icon.gap * scale;
  const lockupWidth = iconSize + iconGap + word.width;
  if (lockupWidth > box.width || by.width > box.width) {
    throw new Error(`Lockup (${lockupWidth / scale}pt) is wider than the brand box`);
  }

  const bylineCap = capHeightOf(bylineFont);
  const blockHeight = iconSize + spec.byline.gap * scale + bylineCap;
  if (blockHeight > box.height) {
    throw new Error(`Lockup (${blockHeight / scale}pt) is taller than the brand box`);
  }
  const top = box.y + (box.height - blockHeight) / 2;

  // The icon, rounded like the home screen draws it.
  const left = box.x + (box.width - lockupWidth) / 2;
  const iconRect = ck.XYWHRect(left, top, iconSize, iconSize);
  const radius = iconSize * spec.icon.cornerRadius;
  canvas.save();
  canvas.clipRRect(ck.RRectXY(iconRect, radius, radius), ck.ClipOp.Intersect, true);
  const imagePaint = new ck.Paint();
  imagePaint.setAntiAlias(true);
  canvas.drawImageRectOptions(
    iconImage,
    ck.XYWHRect(0, 0, iconImage.width(), iconImage.height()),
    iconRect,
    ck.FilterMode.Linear,
    ck.MipmapMode.Linear,
    imagePaint
  );
  imagePaint.delete();
  canvas.restore();

  const paint = new ck.Paint();
  paint.setAntiAlias(true);
  paint.setColor(ck.parseColorString(spec[appearance].wordmark));
  const wordBaseline = top + (iconSize + capHeightOf(font)) / 2;
  canvas.drawGlyphs(word.glyphs, word.positions, left + iconSize + iconGap, wordBaseline, font, paint);

  paint.setColor(ck.parseColorString(spec[appearance].byline));
  const bylineBaseline = top + iconSize + spec.byline.gap * scale + bylineCap;
  canvas.drawGlyphs(
    by.glyphs,
    by.positions,
    box.x + (box.width - by.width) / 2,
    bylineBaseline,
    bylineFont,
    paint
  );
  paint.delete();
}

/** Measured from the "N": its ink top is the cap height. */
function capHeightOf(font) {
  const [n] = font.getGlyphIDs("N");
  const bounds = font.getGlyphBounds([n]);
  return -bounds[1];
}

function makeFont(scale, face = typeface, size = spec.fontSize) {
  const font = new ck.Font(face, size * scale);
  font.setSubpixel(true);
  // Greyscale AA: LCD subpixel AA would bake colour fringes into a
  // transparent image that gets composited over an unknown background.
  font.setEdging(ck.FontEdging.AntiAlias);
  font.setHinting(ck.FontHinting.Slight);
  return font;
}

function encode(surface) {
  const image = surface.makeImageSnapshot();
  const png = image.encodeToBytes();
  image.delete();
  if (!png) throw new Error("PNG encode failed");
  return png;
}

function scaleSuffix(scale) {
  return `@${scale}x`;
}

function renderWordmark(appearance, scale) {
  const width = Math.round(spec.brand.width * scale);
  const height = Math.round(spec.brand.height * scale);
  const surface = ck.MakeSurface(width, height);
  if (!surface) throw new Error("Couldn't create surface");
  const canvas = surface.getCanvas();
  canvas.clear(ck.TRANSPARENT);
  const font = makeFont(scale);
  const bylineFont = makeFont(scale, bylineTypeface, spec.byline.fontSize);
  drawWordmark(canvas, font, bylineFont, appearance, scale, { x: 0, y: 0, width, height });
  font.delete();
  bylineFont.delete();
  const png = encode(surface);
  surface.delete();
  return png;
}

function renderPreview(appearance) {
  const s = PREVIEW.scale;
  const surface = ck.MakeSurface(PREVIEW.width * s, PREVIEW.height * s);
  if (!surface) throw new Error("Couldn't create surface");
  const canvas = surface.getCanvas();
  canvas.clear(ck.parseColorString(spec[appearance].background));
  const font = makeFont(s);
  const bylineFont = makeFont(s, bylineTypeface, spec.byline.fontSize);
  const box = {
    width: spec.brand.width * s,
    height: spec.brand.height * s,
    x: ((PREVIEW.width - spec.brand.width) / 2) * s,
    y: (PREVIEW.height - spec.brand.bottom - spec.brand.height) * s,
  };
  drawWordmark(canvas, font, bylineFont, appearance, s, box);
  font.delete();
  bylineFont.delete();
  const png = encode(surface);
  surface.delete();
  return png;
}

mkdirSync(join(DIR, "previews"), { recursive: true });
for (const appearance of ["light", "dark"]) {
  for (const scale of SCALES) {
    const file = join(DIR, `wordmark-${appearance}${scaleSuffix(scale)}.png`);
    writeFileSync(file, renderWordmark(appearance, scale));
    console.log(`wrote ${file.replace(ROOT + "/", "")}`);
  }
  const preview = join(DIR, "previews", `${appearance}.png`);
  writeFileSync(preview, renderPreview(appearance));
  console.log(`wrote ${preview.replace(ROOT + "/", "")}`);
}
