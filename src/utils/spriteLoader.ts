import { RAW_IMAGE_PATHS } from '../data/vocab';
import type { SpriteAsset, SpriteMap, VocabId } from '../types/game';

/**
 * Loads an image URL and waits until it is decoded.
 */
function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

/**
 * Checks whether a pixel is close to solid pure white background.
 */
function isBgWhite(r: number, g: number, b: number, threshold = 236): boolean {
  const minC = Math.min(r, g, b);
  const maxC = Math.max(r, g, b);
  // Bright and very low saturation (neutral white/off-white)
  return minC >= threshold && maxC - minC <= 26;
}

/**
 * Removes ONLY the connected exterior white background using border flood-fill
 * so interior whites (Santa's beard, whipped cream cake, stocking cuff, icing)
 * remain 100% solid and vibrant.
 */
function removeExteriorWhiteAndTrim(
  sourceCanvas: HTMLCanvasElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  maxDim = 512
): { dataUrl: string; width: number; height: number } {
  const scale = Math.min(1, maxDim / Math.max(sw, sh));
  const w = Math.max(1, Math.round(sw * scale));
  const h = Math.max(1, Math.round(sh * scale));

  const work = document.createElement('canvas');
  work.width = w;
  work.height = h;
  const ctx = work.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return { dataUrl: sourceCanvas.toDataURL('image/png'), width: w, height: h };
  }

  ctx.drawImage(sourceCanvas, sx, sy, sw, sh, 0, 0, w, h);
  const imgData = ctx.getImageData(0, 0, w, h);
  const data = imgData.data;

  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const pushIfBg = (x: number, y: number) => {
    const idx = y * w + x;
    if (visited[idx]) return;
    const p = idx * 4;
    if (isBgWhite(data[p], data[p + 1], data[p + 2], 232)) {
      visited[idx] = 1;
      queue[tail++] = idx;
    }
  };

  // Seed flood fill from all 4 outer edges
  for (let x = 0; x < w; x++) {
    pushIfBg(x, 0);
    pushIfBg(x, h - 1);
  }
  for (let y = 1; y < h - 1; y++) {
    pushIfBg(0, y);
    pushIfBg(w - 1, y);
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % w;
    const y = (idx - x) / w;
    const p = idx * 4;
    data[p + 3] = 0; // transparent background

    if (x > 0) pushIfBg(x - 1, y);
    if (x + 1 < w) pushIfBg(x + 1, y);
    if (y > 0) pushIfBg(x, y - 1);
    if (y + 1 < h) pushIfBg(x, y + 1);
  }

  // Gentle 1px feather on white-adjacent boundary pixels for smooth anti-aliased edges
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const idx = y * w + x;
      if (visited[idx]) continue;
      const p = idx * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const lum = (r + g + b) / 3;
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      if (lum > 205 && sat < 35) {
        const touchesBg =
          visited[idx - 1] ||
          visited[idx + 1] ||
          visited[idx - w] ||
          visited[idx + w];
        if (touchesBg) {
          // Softly reduce alpha proportional to closeness to white
          const fade = Math.max(0, Math.min(1, (245 - lum) / 40));
          data[p + 3] = Math.round(data[p + 3] * fade);
        }
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);

  // Find tight visible bounding box
  let minX = w;
  let minY = h;
  let maxX = 0;
  let maxY = 0;
  let found = false;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] > 28) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        found = true;
      }
    }
  }

  if (!found) {
    return { dataUrl: work.toDataURL('image/png'), width: w, height: h };
  }

  const pad = 10;
  const cx = Math.max(0, minX - pad);
  const cy = Math.max(0, minY - pad);
  const cw = Math.min(w - cx, maxX - minX + 1 + pad * 2);
  const ch = Math.min(h - cy, maxY - minY + 1 + pad * 2);

  const trimmed = document.createElement('canvas');
  trimmed.width = cw;
  trimmed.height = ch;
  const tctx = trimmed.getContext('2d');
  if (tctx) {
    tctx.drawImage(work, cx, cy, cw, ch, 0, 0, cw, ch);
  }

  return {
    dataUrl: trimmed.toDataURL('image/png'),
    width: cw,
    height: ch,
  };
}

/**
 * Finds the cleanest empty vertical split column in the middle band
 * of the side-by-side tree & gift illustration sheet.
 */
function findVerticalSplitX(canvas: HTMLCanvasElement): number {
  const w = canvas.width;
  const h = canvas.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return Math.round(w * 0.5);

  const startX = Math.round(w * 0.35);
  const endX = Math.round(w * 0.65);
  const imgData = ctx.getImageData(startX, 0, endX - startX, h).data;
  const bandW = endX - startX;

  let bestRunStart = -1;
  let bestRunLen = 0;
  let curStart = -1;
  let curLen = 0;

  for (let bx = 0; bx < bandW; bx++) {
    let nonWhite = 0;
    for (let y = 0; y < h; y += 2) {
      const p = (y * bandW + bx) * 4;
      if (!isBgWhite(imgData[p], imgData[p + 1], imgData[p + 2], 238)) {
        nonWhite++;
      }
    }
    if (nonWhite === 0) {
      if (curStart === -1) curStart = bx;
      curLen++;
      if (curLen > bestRunLen) {
        bestRunLen = curLen;
        bestRunStart = curStart;
      }
    } else {
      curStart = -1;
      curLen = 0;
    }
  }

  if (bestRunLen > 0) {
    return startX + bestRunStart + Math.floor(bestRunLen / 2);
  }
  return Math.round(w * 0.5);
}

function imageToCanvas(img: HTMLImageElement): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = img.naturalWidth || img.width;
  c.height = img.naturalHeight || img.height;
  const ctx = c.getContext('2d');
  if (ctx) ctx.drawImage(img, 0, 0);
  return c;
}

async function buildAsset(
  id: VocabId,
  dataUrl: string,
  width: number,
  height: number
): Promise<SpriteAsset> {
  const img = await loadImage(dataUrl);
  return {
    id,
    dataUrl,
    image: img,
    width,
    height,
    ready: true,
  };
}

let cachedPromise: Promise<SpriteMap> | null = null;

/**
 * Loads, cuts out, and caches all 7 fixed Christmas sprites ONCE per session.
 * Every view and canvas frame references the exact same immutable SpriteMap.
 */
export function loadFixedSprites(): Promise<SpriteMap> {
  if (cachedPromise) return cachedPromise;

  cachedPromise = (async () => {
    const [santaRaw, candleRaw, cakeRaw, cookiesRaw, bellRaw, sheetRaw] =
      await Promise.all([
        loadImage(RAW_IMAGE_PATHS.santa_claus),
        loadImage(RAW_IMAGE_PATHS.christmas_candle),
        loadImage(RAW_IMAGE_PATHS.christmas_cake),
        loadImage(RAW_IMAGE_PATHS.christmas_cookies),
        loadImage(RAW_IMAGE_PATHS.christmas_bell),
        loadImage(RAW_IMAGE_PATHS.tree_and_gift_sheet),
      ]);

    const santaCanvas = imageToCanvas(santaRaw);
    const candleCanvas = imageToCanvas(candleRaw);
    const cakeCanvas = imageToCanvas(cakeRaw);
    const cookiesCanvas = imageToCanvas(cookiesRaw);
    const bellCanvas = imageToCanvas(bellRaw);
    const sheetCanvas = imageToCanvas(sheetRaw);

    const splitX = findVerticalSplitX(sheetCanvas);

    const santaCut = removeExteriorWhiteAndTrim(
      santaCanvas,
      0,
      0,
      santaCanvas.width,
      santaCanvas.height,
      540
    );
    const candleCut = removeExteriorWhiteAndTrim(
      candleCanvas,
      0,
      0,
      candleCanvas.width,
      candleCanvas.height,
      440
    );
    const cakeCut = removeExteriorWhiteAndTrim(
      cakeCanvas,
      0,
      0,
      cakeCanvas.width,
      cakeCanvas.height,
      440
    );
    const cookiesCut = removeExteriorWhiteAndTrim(
      cookiesCanvas,
      0,
      0,
      cookiesCanvas.width,
      cookiesCanvas.height,
      440
    );
    const bellCut = removeExteriorWhiteAndTrim(
      bellCanvas,
      0,
      0,
      bellCanvas.width,
      bellCanvas.height,
      440
    );
    const treeCut = removeExteriorWhiteAndTrim(
      sheetCanvas,
      0,
      0,
      splitX,
      sheetCanvas.height,
      460
    );
    const giftCut = removeExteriorWhiteAndTrim(
      sheetCanvas,
      splitX,
      0,
      sheetCanvas.width - splitX,
      sheetCanvas.height,
      460
    );

    const [santa, candle, cake, cookies, bell, tree, gift] = await Promise.all([
      buildAsset('santa_claus', santaCut.dataUrl, santaCut.width, santaCut.height),
      buildAsset('christmas_candle', candleCut.dataUrl, candleCut.width, candleCut.height),
      buildAsset('christmas_cake', cakeCut.dataUrl, cakeCut.width, cakeCut.height),
      buildAsset('christmas_cookies', cookiesCut.dataUrl, cookiesCut.width, cookiesCut.height),
      buildAsset('christmas_bell', bellCut.dataUrl, bellCut.width, bellCut.height),
      buildAsset('christmas_tree', treeCut.dataUrl, treeCut.width, treeCut.height),
      buildAsset('christmas_gift', giftCut.dataUrl, giftCut.width, giftCut.height),
    ]);

    return {
      santa_claus: santa,
      christmas_candle: candle,
      christmas_cake: cake,
      christmas_cookies: cookies,
      christmas_bell: bell,
      christmas_tree: tree,
      christmas_gift: gift,
    };
  })();

  return cachedPromise;
}
