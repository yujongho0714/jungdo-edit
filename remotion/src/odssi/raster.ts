// 픽셀 연산 — packs/_common/tools/render_style.py의 numpy·scipy 계산을 그대로 옮겼다
// 마스크는 0~1 Float32 배열, 그림판(Surface)은 미리 곱한 RGBA Float32 배열이다.

export type Mask = { w: number; h: number; a: Float32Array };

export const mask = (w: number, h: number): Mask => ({ w, h, a: new Float32Array(w * h) });

export function canvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

export function ctx2d(c: HTMLCanvasElement) {
  const g = c.getContext("2d", { willReadFrequently: true });
  if (!g) throw new Error("canvas 2d를 만들 수 없습니다");
  return g;
}

/** 캔버스 알파 → 마스크 */
export function maskFromCanvas(c: HTMLCanvasElement): Mask {
  const d = ctx2d(c).getImageData(0, 0, c.width, c.height).data;
  const m = mask(c.width, c.height);
  for (let i = 0; i < m.a.length; i++) m.a[i] = d[i * 4 + 3] / 255;
  return m;
}

/** 마스크 → 흰색 알파 캔버스(크기 바꾸기·기울이기용) */
export function maskToCanvas(m: Mask): HTMLCanvasElement {
  const c = canvas(m.w, m.h);
  const g = ctx2d(c);
  const img = g.createImageData(m.w, m.h);
  for (let i = 0; i < m.a.length; i++) {
    img.data[i * 4] = 255; img.data[i * 4 + 1] = 255; img.data[i * 4 + 2] = 255;
    img.data[i * 4 + 3] = Math.round(Math.min(1, Math.max(0, m.a[i])) * 255);
  }
  g.putImageData(img, 0, 0);
  return c;
}

export function resizeMask(m: Mask, w: number, h: number): Mask {
  const c = canvas(w, h);
  const g = ctx2d(c);
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "high";
  g.drawImage(maskToCanvas(m), 0, 0, c.width, c.height);
  return maskFromCanvas(c);
}

export function padMask(m: Mask, p: number): Mask {
  const out = mask(m.w + 2 * p, m.h + 2 * p);
  for (let y = 0; y < m.h; y++) out.a.set(m.a.subarray(y * m.w, (y + 1) * m.w), (y + p) * out.w + p);
  return out;
}

export function cropMask(m: Mask, x0: number, y0: number, w: number, h: number): Mask {
  const out = mask(w, h);
  for (let y = 0; y < h; y++) out.a.set(m.a.subarray((y + y0) * m.w + x0, (y + y0) * m.w + x0 + w), y * w);
  return out;
}

/** 0.02보다 진한 곳의 범위 [x, y, w, h] (없으면 null) */
export function inkBounds(m: Mask, thr = 0.02): [number, number, number, number] | null {
  let x0 = m.w, y0 = m.h, x1 = -1, y1 = -1;
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) if (m.a[y * m.w + x] > thr) {
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return x1 < 0 ? null : [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
}

/** 0.02보다 진한 곳만 남기게 자른다 */
export function cropToInk(m: Mask, thr = 0.02): Mask {
  const b = inkBounds(m, thr);
  return b ? cropMask(m, ...b) : mask(1, 1);
}

// ---------- 거리 변환(scipy distance_transform_edt와 같은 결과) ----------
function edt1d(f: Float64Array, n: number, d: Float64Array, v: Int32Array, z: Float64Array) {
  let k = 0;
  v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
  for (let q = 1; q < n; q++) {
    let s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
    while (s <= z[k]) { k--; s = (f[q] + q * q - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
    k++; v[k] = q; z[k] = s; z[k + 1] = Infinity;
  }
  k = 0;
  for (let q = 0; q < n; q++) {
    while (z[k + 1] < q) k++;
    d[q] = (q - v[k]) * (q - v[k]) + f[v[k]];
  }
}

/** inside(true)인 칸까지의 거리 */
export function distanceToInside(w: number, h: number, inside: (i: number) => boolean): Float64Array {
  const INF = 1e20, n = Math.max(w, h);
  const g = new Float64Array(w * h);
  for (let i = 0; i < w * h; i++) g[i] = inside(i) ? 0 : INF;
  const f = new Float64Array(n), d = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) f[y] = g[y * w + x];
    edt1d(f, h, d, v, z);
    for (let y = 0; y < h; y++) g[y * w + x] = d[y];
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) f[x] = g[y * w + x];
    edt1d(f, w, d, v, z);
    for (let x = 0; x < w; x++) g[y * w + x] = Math.sqrt(d[x]);
  }
  return g;
}

/** 마스크를 r px 바깥으로 넓힌다(둥근 획), 경계는 부드럽게 — render_style.grow */
export function grow(m: Mask, r: number): Mask {
  if (r <= 0) return m;
  const dist = distanceToInside(m.w, m.h, (i) => m.a[i] >= 0.5);
  const out = mask(m.w, m.h);
  for (let i = 0; i < out.a.length; i++) out.a[i] = Math.max(m.a[i], Math.min(1, Math.max(0, r + 0.5 - dist[i])));
  return out;
}

// ---------- 가우스 흐림(scipy gaussian_filter, mode="reflect", truncate=4) ----------
function kernel(sigma: number) {
  const r = Math.floor(4 * sigma + 0.5);
  const k = new Float32Array(2 * r + 1);
  let s = 0;
  for (let i = -r; i <= r; i++) { k[i + r] = Math.exp(-0.5 * (i / sigma) ** 2); s += k[i + r]; }
  for (let i = 0; i < k.length; i++) k[i] /= s;
  return { k, r };
}

const reflect = (i: number, n: number) => {
  // scipy "reflect": d c b a | a b c d | d c b a
  const period = 2 * n;
  i = ((i % period) + period) % period;
  return i < n ? i : period - 1 - i;
};

export function gaussian(m: Mask, sigma: number): Mask {
  if (sigma <= 0) return m;
  const { k, r } = kernel(sigma);
  const tmp = new Float32Array(m.w * m.h), out = mask(m.w, m.h);
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    let s = 0;
    for (let j = -r; j <= r; j++) s += k[j + r] * m.a[y * m.w + reflect(x + j, m.w)];
    tmp[y * m.w + x] = s;
  }
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    let s = 0;
    for (let j = -r; j <= r; j++) s += k[j + r] * tmp[reflect(y + j, m.h) * m.w + x];
    out.a[y * m.w + x] = s;
  }
  return out;
}

/** 이진 침식(scipy binary_erosion, 십자 구조, iterations번) */
export function erode(inside: Uint8Array, w: number, h: number, iterations: number): Uint8Array {
  let cur = inside;
  for (let it = 0; it < iterations; it++) {
    const nxt = new Uint8Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      nxt[i] = cur[i] && x > 0 && cur[i - 1] && x < w - 1 && cur[i + 1] && y > 0 && cur[i - w] && y < h - 1 && cur[i + w] ? 1 : 0;
    }
    cur = nxt;
  }
  return cur;
}

// ---------- 그림판(미리 곱한 RGBA) ----------
export class Surface {
  data: Float32Array;
  constructor(public w: number, public h: number) {
    this.data = new Float32Array(w * h * 4);
  }

  /** 단색 + 알파 마스크를 (x, y)에 얹는다(alpha_composite) */
  solid(color: [number, number, number], m: Mask, x: number, y: number) {
    x = Math.round(x); y = Math.round(y);
    for (let my = 0; my < m.h; my++) {
      const sy = my + y;
      if (sy < 0 || sy >= this.h) continue;
      for (let mx = 0; mx < m.w; mx++) {
        const sx = mx + x;
        if (sx < 0 || sx >= this.w) continue;
        const a = Math.min(1, Math.max(0, m.a[my * m.w + mx]));
        if (a <= 0) continue;
        const o = (sy * this.w + sx) * 4, ia = 1 - a;
        this.data[o] = color[0] * a + this.data[o] * ia;
        this.data[o + 1] = color[1] * a + this.data[o + 1] * ia;
        this.data[o + 2] = color[2] * a + this.data[o + 2] * ia;
        this.data[o + 3] = a + this.data[o + 3] * ia;
      }
    }
  }

  /** 곧은 알파 RGBA(0~255) 이미지를 얹는다. alphaMul(마스크)과 opacity로 알파를 줄일 수 있다 */
  image(img: ImageData | { width: number; height: number; data: Uint8ClampedArray }, x: number, y: number, alphaMul?: Mask, opacity = 1) {
    x = Math.round(x); y = Math.round(y);
    for (let iy = 0; iy < img.height; iy++) {
      const sy = iy + y;
      if (sy < 0 || sy >= this.h) continue;
      for (let ix = 0; ix < img.width; ix++) {
        const sx = ix + x;
        if (sx < 0 || sx >= this.w) continue;
        const p = (iy * img.width + ix) * 4;
        let a = (img.data[p + 3] / 255) * opacity;
        if (alphaMul) a *= alphaMul.a[iy * alphaMul.w + ix];
        if (a <= 0) continue;
        const o = (sy * this.w + sx) * 4, ia = 1 - a;
        this.data[o] = img.data[p] * a + this.data[o] * ia;
        this.data[o + 1] = img.data[p + 1] * a + this.data[o + 1] * ia;
        this.data[o + 2] = img.data[p + 2] * a + this.data[o + 2] * ia;
        this.data[o + 3] = a + this.data[o + 3] * ia;
      }
    }
  }

  /** 다른 그림판을 얹는다 */
  over(s: Surface, x: number, y: number) {
    x = Math.round(x); y = Math.round(y);
    for (let iy = 0; iy < s.h; iy++) {
      const sy = iy + y;
      if (sy < 0 || sy >= this.h) continue;
      for (let ix = 0; ix < s.w; ix++) {
        const sx = ix + x;
        if (sx < 0 || sx >= this.w) continue;
        const p = (iy * s.w + ix) * 4, a = s.data[p + 3];
        if (a <= 0) continue;
        const o = (sy * this.w + sx) * 4, ia = 1 - a;
        for (let c = 0; c < 3; c++) this.data[o + c] = s.data[p + c] + this.data[o + c] * ia;
        this.data[o + 3] = a + this.data[o + 3] * ia;
      }
    }
  }

  toCanvas(): HTMLCanvasElement {
    const c = canvas(this.w, this.h);
    const g = ctx2d(c);
    const img = g.createImageData(this.w, this.h);
    for (let i = 0; i < this.w * this.h; i++) {
      const a = this.data[i * 4 + 3];
      img.data[i * 4 + 3] = Math.round(a * 255);
      if (a > 0) for (let k = 0; k < 3; k++) img.data[i * 4 + k] = Math.round(this.data[i * 4 + k] / a);
    }
    g.putImageData(img, 0, 0);
    return c;
  }
}

// ---------- 이미지 ----------
export function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((ok, fail) => {
    const im = new Image();
    im.crossOrigin = "anonymous";
    im.onload = () => ok(im);
    im.onerror = () => fail(new Error(`이미지를 불러오지 못했습니다: ${src}`));
    im.src = src;
  });
}

/** 이미지를 w×h로 줄이거나 늘린 픽셀 */
export function imagePixels(src: CanvasImageSource, w: number, h: number): ImageData {
  const c = canvas(w, h);
  const g = ctx2d(c);
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "high";
  g.drawImage(src, 0, 0, c.width, c.height);
  return g.getImageData(0, 0, c.width, c.height);
}

/** 패턴 바둑판 — render_style.tile (origin: 바둑판 기준점) */
export function tile(src: ImageData, w: number, h: number, scale: number, origin: [number, number]): ImageData {
  const tw = Math.max(1, Math.round(src.width * scale)), th = Math.max(1, Math.round(src.height * scale));
  const sc = canvas(src.width, src.height);
  ctx2d(sc).putImageData(src, 0, 0);
  const t = imagePixels(sc, tw, th);
  const out = new ImageData(Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
  const ox = ((origin[0] % tw) + tw) % tw, oy = ((origin[1] % th) + th) % th;
  for (let y = 0; y < out.height; y++) for (let x = 0; x < out.width; x++) {
    const p = (((y + oy) % th) * tw + ((x + ox) % tw)) * 4, o = (y * out.width + x) * 4;
    out.data[o] = t.data[p]; out.data[o + 1] = t.data[p + 1]; out.data[o + 2] = t.data[p + 2]; out.data[o + 3] = t.data[p + 3];
  }
  return out;
}
