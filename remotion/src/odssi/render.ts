// 자막 하나를 그린다 — packs/_common/tools/render_style.py의 render()를 옮기고, 새 문구에 맞춰 박스·말풍선을 다시 배치한다.
// 결과는 레이어 캔버스 목록이다(곱하기 혼합 박스는 영상 위에서 CSS로 곱하기 위해 따로 둔다).
import { familyOf, type Kit, weightOf } from "./assets";
import { NEUTRAL_C, Recolor, hexToRgb, oklchToRgb, resolveColor, rgbToOklch } from "./color";
import {
  Surface, canvas, cropMask, ctx2d, erode, gaussian, grow, imagePixels, inkBounds, loadImage, type Mask, mask, maskFromCanvas,
  maskToCanvas, padMask, resizeMask, tile, distanceToInside } from "./raster";
import type { Bbox, ImageItem, Item, ShapeItem, Subtitle, TextItem, Bevel } from "./types";

const SHEAR = 0.21; // 포토샵 가짜 기울임(약 12°)
const GLOW_GAIN = 1.25; // 그림자·광선 세기 보정
const BEVEL_BLUR = 0.45; // 경사 높이 흐림(크기 배수), render_style.py와 같음
const DODGE_GAIN = 0.7; // 색상 닷지 광선 세기 보정(10/23, render_style.DODGE_GAIN과 같다)
const SCALE = 2; // 글자는 2배로 그려 부드럽게 줄인다
const BOX_MAX_W = 1080 - 2 * 60; // 박스가 늘어날 수 있는 최대 폭

export type Rendered = {
  /** role: base(글자 앞의 박스·말풍선) / text(글자) / deco(글자 뒤의 장식) — "박스 먼저, 글자 나중" 같은 모션이 층마다 따로 움직인다 */
  layers: { canvas: HTMLCanvasElement; blend: "normal" | "multiply" | "color-dodge"; role: "base" | "text" | "deco" }[];
  origin: [number, number]; // 레이어 왼쪽 위의 아트보드 좌표
  size: [number, number];
  box: Bbox; // 자막(효과 제외)의 아트보드 좌표 — 이 가운데를 화면 위치에 맞춘다
  fontUsed: string[]; // 실제로 쓴 서체 id(대체 서체 확인용)
  /** 단어·글자 단위로 그렸을 때: 단위마다 층(그림자·외곽선·채우기) 캔버스. 같은 층끼리 모아 쌓아야 이웃 외곽선이 글자를 덮지 않는다 */
  units?: UnitRender[];
};

export type UnitRender = {
  text: string;
  emph: boolean;
  center: [number, number]; // 레이어 좌표
  levels: { canvas: HTMLCanvasElement; x: number; y: number }[];
  accent?: { canvas: HTMLCanvasElement; x: number; y: number }; // 강조 단어의 강조색 채우기
};

/** 강조색: 고른 색과 같은 색상의 진한 색(밝은 박스 위에서도 읽히게) */
function accentOf(target: string | null, palette: Record<string, string>): [number, number, number] {
  if (target === "mono") return [85, 85, 85];
  const src = target ?? Object.values(palette).find((h) => rgbToOklch(...hexToRgb(h))[1] >= NEUTRAL_C);
  if (!src) return [232, 80, 91];
  const [, C, Hh] = rgbToOklch(...hexToRgb(src));
  return oklchToRgb([0.52, Math.max(C * 1.8, 0.17), Hh]);
}

type Rc = (c: string | null | undefined) => [number, number, number] | null;

// ---------- 글자 ----------
type TextFace = { family: string; weight: number | string; item: TextItem };

/** 원본 서체가 없으면 대체 서체 값으로 바꾼 글자 설정 */
function faceFor(item: TextItem, kit: Kit, used: string[]): TextFace {
  const id = item.font.pack_font_id;
  const inst = id ? kit.fonts[id] : undefined;
  if (id && inst && inst.files.length && !inst.fallback) {
    used.push(id);
    return { family: familyOf(id), weight: weightOf(item.font.postscript, inst), item };
  }
  const fb = item.font.fallback;
  if (fb && kit.fonts[fb.pack_font_id]?.files.length) {
    used.push(fb.pack_font_id);
    const { pack_font_id, fit_ratio, ...vals } = fb;
    return { family: familyOf(pack_font_id), weight: weightOf(null, kit.fonts[pack_font_id]), item: { ...item, ...vals } as TextItem };
  }
  used.push(`${id ?? "?"}(없음)`);
  console.warn(`[odssi] 서체 ${id}가 설치되지 않았고 대체 서체도 없습니다. 기본 서체로 그립니다.`);
  return { family: "sans-serif", weight: 700, item };
}

/** 한 줄 마스크(2배 크기, 자르기 전) — render_style.text_mask와 같은 순서: 그리기 → 가짜 굵게 → 가로세로 비율 → 기울임 */
function lineMask(face: TextFace, ln: string, maxW: number, widths: { w: number; adv: number[] }, lineH: number, draw?: (j: number) => boolean): Mask {
  const it = face.item;
  const size = it.size * SCALE;
  const W = maxW + size, H = lineH + size;
  const c = canvas(W, H);
  const g = ctx2d(c);
  g.font = `${face.weight} ${Math.round(size)}px "${face.family}"`;
  g.fontKerning = "normal";
  g.fillStyle = "#fff";
  g.textBaseline = "alphabetic";
  const ascent = g.measureText("가").fontBoundingBoxAscent;
  const align = it.align ?? "center";
  let x = size / 2 + (align === "left" ? 0 : align === "right" ? maxW - widths.w : (maxW - widths.w) / 2);
  Array.from(ln).forEach((ch, j) => {
    if (!draw || draw(j)) g.fillText(ch, x, size / 2 + ascent);
    x += widths.adv[j];
  });
  let m = maskFromCanvas(c);
  if (it.faux_bold) m = grow(m, it.size * SCALE * 0.012);
  const hs = it.h_scale ?? 1, vs = it.v_scale ?? 1;
  if (hs !== 1 || vs !== 1) m = resizeMask(m, Math.max(1, Math.round(m.w * hs)), Math.max(1, Math.round(m.h * vs)));
  if (it.faux_italic) {
    const sc = canvas(m.w + Math.floor(m.h * SHEAR), m.h);
    const sg = ctx2d(sc);
    sg.setTransform(1, 0, -SHEAR, 1, m.h * SHEAR, 0);
    sg.drawImage(maskToCanvas(m), 0, 0);
    m = maskFromCanvas(sc);
  }
  return m;
}

/** 글자 모양(2배 크기, 자르기 전). draw로 그릴 글자만 고를 수 있다(줄 번호, 줄 안 글자 번호) */
function textMaskRaw(face: TextFace, text: string, draw?: (line: number, j: number) => boolean): Mask {
  const it = face.item;
  const size = it.size * SCALE;
  const probe = ctx2d(canvas(4, 4));
  probe.font = `${face.weight} ${Math.round(size)}px "${face.family}"`;
  probe.fontKerning = "normal";
  const len = (s: string) => probe.measureText(s).width;
  const lines = text.split("\n");
  const track = (it.tracking ?? 0) * size;
  const kern = (it.kerning ?? "metrics") === "metrics";
  const info = lines.map((ln) => {
    const ch = Array.from(ln);
    const adv = ch.map((c, i) => (kern && i + 1 < ch.length ? len(c + ch[i + 1]) - len(ch[i + 1]) : len(c)) + track);
    return { w: adv.reduce((s, v) => s + v, 0) - track, adv };
  });
  const maxW = Math.max(...info.map((i) => i.w));
  const lineH = (it.leading || it.size * 1.2) * SCALE;
  const parts = lines.map((ln, i) => lineMask(face, ln, maxW, info[i], lineH, draw ? (j) => draw(i, j) : undefined));
  if (parts.length === 1) return parts[0];
  const step = lineH * (it.v_scale ?? 1);
  const m = mask(Math.max(...parts.map((p) => p.w)), Math.ceil(parts[0].h + step * (parts.length - 1)));
  parts.forEach((p, i) => {
    const oy = Math.round(i * step);
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
      const o = (y + oy) * m.w + x;
      m.a[o] = Math.max(m.a[o], p.a[y * p.w + x]);
    }
  });
  return m;
}

/**
 * 글자 모양 마스크 — render_style.text_mask (서체·크기·자간·커닝·행간·가로세로 비율·가짜 굵게·기울임·정렬).
 * 여러 줄이면 줄마다 따로 기울여 쌓는다(포토샵처럼 줄마다 제 기준선에서 기울어지게).
 * units를 주면 단위(단어·글자)마다 같은 자리의 마스크도 돌려준다.
 */
function textMasks(face: TextFace, text: string, units: Unit[] = []): { m: Mask; units: Mask[] } {
  const full = textMaskRaw(face, text);
  const b = inkBounds(full) ?? [0, 0, 1, 1];
  const w = Math.max(1, Math.round(b[2] / SCALE)), h = Math.max(1, Math.round(b[3] / SCALE));
  const down = (raw: Mask) => resizeMask(cropMask(raw, ...b), w, h);
  return { m: down(full), units: units.map((u) => down(textMaskRaw(face, text, (line, j) => u.cells.has(`${line}:${j}`)))) };
}

// ---------- 단어·글자 단위 ----------
export type Unit = { text: string; cells: Set<string>; emph: boolean };

/** *강조* 표시를 떼고, 글자마다 강조 여부 */
export function stripEmphasis(text: string): { clean: string; emph: boolean[] } {
  const emph: boolean[] = [];
  let clean = "", on = false;
  for (const ch of Array.from(text)) {
    if (ch === "*") { on = !on; continue; }
    clean += ch;
    emph.push(on);
  }
  return { clean, emph };
}

/** 줄바꿈된 문구를 단어 또는 글자 단위로 나눈다(띄어쓰기는 단위가 아니다) */
export function splitUnits(text: string, emph: boolean[], kind: "word" | "char"): Unit[] {
  const units: Unit[] = [];
  let line = 0, j = 0, cur: Unit | null = null;
  Array.from(text).forEach((ch, i) => {
    if (ch === "\n") { line++; j = 0; cur = null; return; }
    if (ch === " ") { j++; cur = null; return; }
    // 단어 안에서도 강조가 시작·끝나는 곳에서 나눈다(*손해*예요 → 손해 | 예요)
    if (kind === "char" || !cur || cur.emph !== (emph[i] ?? false)) { cur = { text: "", cells: new Set(), emph: emph[i] ?? false }; units.push(cur); }
    cur.text += ch;
    cur.cells.add(`${line}:${j}`);
    j++;
  });
  return units;
}

function effectPad(it: TextItem) {
  return Math.floor(Math.max(...it.strokes.map((s) => s.width), ...it.shadows.map((s) => s.blur * 2.2 + s.distance), 4)) + 4;
}

type Level = { surf: Surface; dx: number; dy: number }; // dx, dy: 글자 마스크 왼쪽 위 기준

/** 그림자·광선 하나의 알파 마스크(글자 마스크에 pad를 붙인 크기) — render_style.shadow_layers */
function shadowMask(big: Mask, s: { blur: number; spread?: number; opacity: number }): Mask {
  const size = s.blur, spread = s.spread ?? 0;
  let sm = grow(big, size * spread);
  sm = gaussian(sm, Math.max(size * (1 - spread), 0.5) / 2.2);
  for (let i = 0; i < sm.a.length; i++) sm.a[i] = Math.min(1, Math.max(0, sm.a[i] * GLOW_GAIN)) * s.opacity;
  return sm;
}

/** 포토샵 경사와 엠보스(안쪽 경사) — render_style.bevel_layer와 같은 계산(10/23) */
function bevelSurface(m: Mask, bv: Bevel, rc: Rc): Surface {
  const SS = 4, size = Math.max(bv.size, 0.5);
  const m4 = resizeMask(m, m.w * SS, m.h * SS);
  const d4 = distanceToInside(m4.w, m4.h, (i) => m4.a[i] <= 0.5); // 글자 안쪽 칸의 바깥까지 거리
  let h: Mask = { w: m.w, h: m.h, a: new Float32Array(m.w * m.h) };
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    let acc = 0;
    for (let j = 0; j < SS; j++) for (let i = 0; i < SS; i++) {
      const t = Math.min(1, Math.max(0, d4[(y * SS + j) * m4.w + x * SS + i] / SS / size));
      acc += 1 - (1 - t) * (1 - t); // 둥근 어깨(render_style.py와 같음)
    }
    h.a[y * m.w + x] = acc / (SS * SS);
  }
  h = gaussian(h, Math.max(0.7, size * BEVEL_BLUR, (bv.soften ?? 0) / 2));
  const k = (bv.direction === "down" ? -1 : 1) * size * (bv.depth ?? 1);
  const at = (x: number, y: number) => h.a[y * m.w + x] * k;
  const ang = (bv.angle * Math.PI) / 180, alt = (bv.altitude * Math.PI) / 180;
  const lx = Math.cos(alt) * Math.cos(ang), ly = -Math.cos(alt) * Math.sin(ang), lz = Math.sin(alt);
  const hi: Mask = { w: m.w, h: m.h, a: new Float32Array(m.w * m.h) }, sh: Mask = { w: m.w, h: m.h, a: new Float32Array(m.w * m.h) };
  for (let y = 0; y < m.h; y++) for (let x = 0; x < m.w; x++) {
    // np.gradient: 안쪽은 가운데 차, 가장자리는 한쪽 차
    const gx = m.w < 2 ? 0 : x === 0 ? at(1, y) - at(0, y) : x === m.w - 1 ? at(x, y) - at(x - 1, y) : (at(x + 1, y) - at(x - 1, y)) / 2;
    const gy = m.h < 2 ? 0 : y === 0 ? at(x, 1) - at(x, 0) : y === m.h - 1 ? at(x, y) - at(x, y - 1) : (at(x, y + 1) - at(x, y - 1)) / 2;
    const nz = 1 / Math.sqrt(gx * gx + gy * gy + 1);
    const d = -gx * nz * lx - gy * nz * ly + nz * lz - lz;
    const i = y * m.w + x, mm = m.a[i];
    hi.a[i] = Math.min(1, Math.max(0, d / Math.max(1 - lz, 1e-3))) * bv.highlight.opacity * mm;
    sh.a[i] = Math.min(1, Math.max(0, -d / Math.max(lz, 1e-3))) * bv.shadow.opacity * mm;
  }
  const surf = new Surface(m.w, m.h);
  const sc = rc(bv.shadow.color), hc = rc(bv.highlight.color);
  if (sc) surf.solid(sc, sh, 0, 0);
  if (hc) surf.solid(hc, hi, 0, 0);
  return surf;
}

/** 색상 닷지 광선 층: 검은 바탕(닷지에서 변화 없음)에 광선 색×세기를 더한 불투명 그림. 화면에서 mix-blend-mode: color-dodge로 겹친다 */
function dodgeCanvas(it: TextItem, m: Mask, rc: Rc, W: number, H: number, bx: number, by: number): HTMLCanvasElement | null {
  const ds = it.shadows.filter((s) => s.blend === "color_dodge");
  if (!ds.length) return null;
  const pad = effectPad(it);
  const big = padMask(m, pad);
  const acc = new Float32Array(W * H * 3);
  for (const s of ds) {
    const sm = shadowMask(big, s);
    const col = rc(s.color);
    if (!col) continue;
    const ang = (s.angle * Math.PI) / 180;
    const x0 = Math.round(bx - pad - Math.cos(ang) * s.distance), y0 = Math.round(by - pad + Math.sin(ang) * s.distance);
    for (let y = 0; y < sm.h; y++) for (let x = 0; x < sm.w; x++) {
      const X = x + x0, Y = y + y0;
      if (X < 0 || Y < 0 || X >= W || Y >= H) continue;
      const a = sm.a[y * sm.w + x] * DODGE_GAIN, o = (Y * W + X) * 3;
      for (let c = 0; c < 3; c++) acc[o + c] = Math.min(1, acc[o + c] + (col[c] / 255) * a);
    }
  }
  const c = canvas(W, H), g = ctx2d(c), img = g.createImageData(W, H);
  for (let i = 0; i < W * H; i++) {
    const v = Math.max(acc[i * 3], acc[i * 3 + 1], acc[i * 3 + 2]);
    if (v < 0.003) continue; // 광선이 없는 곳은 투명(닷지에서 검정과 같다)
    img.data[i * 4] = Math.round(acc[i * 3] * 255); img.data[i * 4 + 1] = Math.round(acc[i * 3 + 1] * 255); img.data[i * 4 + 2] = Math.round(acc[i * 3 + 2] * 255); img.data[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}

/** 글자 효과를 아래층부터: 그림자·광선(목록 위쪽이 맨 위 → 거꾸로) → 외곽선(거꾸로) → 채우기(+패턴) */
function textLevels(it: TextItem, m: Mask, rc: Rc, patterns: Record<string, ImageData>, recolorPixels: (d: ImageData) => ImageData, absX: number, absY: number, fillColor?: [number, number, number] | null): Level[] {
  const pad = effectPad(it);
  const big = padMask(m, pad);
  const out: Level[] = [];
  for (const s of [...it.shadows].reverse()) {
    if (s.blend === "color_dodge") continue; // 색상 닷지 광선은 따로 한 층(dodgeCanvas)
    const sm = shadowMask(big, s);
    const ang = (s.angle * Math.PI) / 180;
    const surf = new Surface(sm.w, sm.h);
    const col = rc(s.color);
    if (col) surf.solid(col, sm, 0, 0);
    out.push({ surf, dx: -pad - Math.cos(ang) * s.distance, dy: -pad + Math.sin(ang) * s.distance });
  }
  for (const s of [...it.strokes].reverse()) {
    const w = s.position === "center" ? s.width / 2 : s.width;
    const sm = grow(big, w);
    if (s.opacity !== 1) for (let i = 0; i < sm.a.length; i++) sm.a[i] *= s.opacity;
    const surf = new Surface(sm.w, sm.h);
    const col = rc(s.color);
    if (col) surf.solid(col, sm, 0, 0);
    out.push({ surf, dx: -pad, dy: -pad });
  }
  const op = it.opacity ?? 1;
  const fill: Mask = { w: m.w, h: m.h, a: m.a.map((v) => v * op) };
  const surf = new Surface(m.w, m.h);
  const fc = fillColor ?? rc(it.fill);
  if (fc) surf.solid(fc, fill, 0, 0);
  const po = it.pattern_overlay;
  if (po && patterns[po.pattern] && !fillColor) {
    const t = tile(recolorPixels(patterns[po.pattern]), m.w, m.h, po.scale, [Math.trunc(absX), Math.trunc(absY)]);
    for (let i = 0; i < fill.a.length; i++) t.data[i * 4 + 3] = Math.round(fill.a[i] * 255 * po.opacity);
    surf.image(t, 0, 0);
  }
  out.push({ surf, dx: 0, dy: 0 });
  if (it.bevel && !fillColor) out.push({ surf: bevelSurface(m, it.bevel, rc), dx: 0, dy: 0 });
  return out;
}

function drawText(sf: Surface, it: TextItem, m: Mask, rc: Rc, patterns: Record<string, ImageData>, recolorPixels: (d: ImageData) => ImageData, ox: number, oy: number) {
  const bx = (it.bbox[0] + it.bbox[2]) / 2 - m.w / 2 - ox;
  const by = (it.bbox[1] + it.bbox[3]) / 2 - m.h / 2 - oy;
  for (const l of textLevels(it, m, rc, patterns, recolorPixels, bx + ox, by + oy)) sf.over(l.surf, bx + l.dx, by + l.dy);
}

// ---------- 도형 ----------
function shapeMask(it: ShapeItem, w: number, h: number): Mask {
  const c = canvas(w * 2, h * 2);
  const g = ctx2d(c);
  g.fillStyle = "#fff";
  g.beginPath();
  if (it.kind === "ellipse") g.ellipse(w, h, w, h, 0, 0, Math.PI * 2);
  else if (it.kind === "star") {
    const R = Math.min(w, h);
    for (let i = 0; i < 8; i++) {
      const r = i % 2 === 0 ? R : R * 0.5, a = Math.PI / 4 + (i * Math.PI) / 4;
      if (i === 0) g.moveTo(w + r * Math.cos(a), h + r * Math.sin(a));
      else g.lineTo(w + r * Math.cos(a), h + r * Math.sin(a));
    }
    g.closePath();
  } else g.rect(0, 0, w * 2, h * 2);
  g.fill();
  return resizeMask(maskFromCanvas(c), w, h);
}

function gradientImg(w: number, h: number, stops: { color: string; at: number; alpha?: number }[], angle: number, rc: Rc): ImageData {
  const out = new ImageData(w, h);
  const a = (angle * Math.PI) / 180, dx = Math.cos(a), dy = -Math.sin(a);
  const half = Math.abs((w / 2) * dx) + Math.abs((h / 2) * dy) || 1;
  const cols = stops.map((s) => rc(s.color) ?? [0, 0, 0]);
  const interp = (t: number, vals: number[]) => {
    if (t <= stops[0].at) return vals[0];
    for (let i = 1; i < stops.length; i++) if (t <= stops[i].at) {
      const f = (t - stops[i - 1].at) / (stops[i].at - stops[i - 1].at || 1);
      return vals[i - 1] + (vals[i] - vals[i - 1]) * f;
    }
    return vals[vals.length - 1];
  };
  const alphas = stops.map((s) => s.alpha ?? 1);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = (x - w / 2) * dx + (y - h / 2) * dy;
    const t = Math.min(1, Math.max(0, (p / half + 1) / 2));
    const o = (y * w + x) * 4;
    for (let k = 0; k < 3; k++) out.data[o + k] = interp(t, cols.map((c) => c[k]));
    out.data[o + 3] = interp(t, alphas) * 255;
  }
  return out;
}

function drawShape(it: ShapeItem, rc: Rc, patterns: Record<string, ImageData>, recolorPixels: (d: ImageData) => ImageData): { layer: Surface; x: number; y: number; multiply: boolean } {
  const [x0, y0, x1, y1] = it.bbox.map(Math.round);
  const w = Math.max(1, x1 - x0), h = Math.max(1, y1 - y0);
  const m = shapeMask(it, w, h);
  const layer = new Surface(w, h);
  const f = it.fill;
  if (f.type === "solid") {
    const col = rc(f.color);
    if (col) layer.solid(col, m, 0, 0);
  } else {
    const img = f.type === "gradient" ? gradientImg(w, h, f.stops, f.angle, rc) : patterns[f.pattern] ? tile(recolorPixels(patterns[f.pattern]), w, h, f.scale, [x0, y0]) : null;
    if (img) layer.image(img, 0, 0, m);
  }
  if (it.inner_glow) {
    // 포토샵 안쪽 광선(부드럽게): 도형 밖을 흐려 가장자리부터 안쪽으로 번지게
    const g = it.inner_glow, p = Math.floor(g.size) + 2;
    const outside: Mask = { w, h, a: m.a.map((v) => 1 - v) };
    const padded = padMask(outside, p);
    for (let y = 0; y < padded.h; y++) for (let x = 0; x < padded.w; x++) if (x < p || y < p || x >= p + w || y >= p + h) padded.a[y * padded.w + x] = 1;
    const soft = gaussian(padded, g.size / 2.4);
    const ga = mask(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x;
      ga.a[i] = Math.min(1, Math.max(0, soft.a[(y + p) * padded.w + x + p] * 2)) * g.opacity * m.a[i];
    }
    const col = rc(g.color);
    if (col) layer.solid(col, ga, 0, 0);
  }
  if (it.border) {
    const inside = new Uint8Array(w * h);
    for (let i = 0; i < inside.length; i++) inside[i] = m.a[i] > 0.5 ? 1 : 0;
    const er = erode(inside, w, h, Math.max(1, Math.round(it.border.width)));
    const edge: Mask = { w, h, a: m.a.map((v, i) => Math.min(1, Math.max(0, v - er[i]))) };
    const col = rc(it.border.color);
    if (col) layer.solid(col, edge, 0, 0);
  }
  const op = it.opacity ?? 1;
  if (op < 1) for (let i = 3; i < layer.data.length; i += 4) {
    for (let k = 1; k <= 3; k++) layer.data[i - k] *= op;
    layer.data[i] *= op;
  }
  return { layer, x: x0, y: y0, multiply: it.blend === "multiply" };
}

// ---------- 새 문구에 맞춰 다시 배치 ----------
const same = (a: Bbox, b: Bbox) => a.every((v, i) => Math.abs(v - b[i]) <= 3); // 같은 자리 박스(1~2px 차이는 같은 것으로)
const cx = (b: Bbox) => (b[0] + b[2]) / 2;
const cy = (b: Bbox) => (b[1] + b[3]) / 2;
const box = (x: number, y: number, w: number, h: number): Bbox => [x - w / 2, y - h / 2, x + w / 2, y + h / 2];

/** 한 줄 글자 수 상한을 넘으면 띄어쓰기에서 줄을 나눈다(직접 \n을 넣었으면 그대로) */
export function wrapText(text: string, maxChars: number): string {
  if (text.includes("\n") || Array.from(text).length <= maxChars) return text;
  const words = text.split(" ");
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    const next = cur ? cur + " " + w : w;
    if (Array.from(next).length > maxChars && cur) { lines.push(cur); cur = w; } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines.join("\n");
}

const BUBBLE_MIN = 0.6; // 말풍선이 줄어드는 한계(원본 그림 크기 대비)

function relayout(sub: Subtitle, ti: number, m: Mask): Item[] {
  const items: Item[] = sub.items.map((it) => ({ ...it, bbox: [...it.bbox] as Bbox }));
  const t = sub.items[ti] as TextItem;
  const ow = t.bbox[2] - t.bbox[0], oh = t.bbox[3] - t.bbox[1];
  const tx = cx(t.bbox), ty = cy(t.bbox);
  const slot = sub.slots.find((s) => s.item === ti);
  let growX = (m.w - ow) / 2;
  const holder = slot?.holder !== undefined ? sub.items[slot.holder] : undefined;
  const moved = new Set<number>([ti]);
  if (holder && slot) {
    const hb = holder.bbox, hw = hb[2] - hb[0], hh = hb[3] - hb[1];
    let nb: Bbox;
    if (slot.fit === "scale") {
      // 말풍선 안 여유 공간의 35%까지는 글자가 그대로 쓰고, 넘치면 말풍선을 글자 가운데 기준으로 키운다.
      // 글자가 짧으면 말풍선을 글자에 맞춰 줄인다(11/04 오디씨: 글자에 비해 말풍선이 너무 큼)
      const s = Math.max(BUBBLE_MIN, m.w / (ow + (hw - ow) * 0.35), m.h / (oh + (hh - oh) * 0.35));
      nb = [tx + (hb[0] - tx) * s, ty + (hb[1] - ty) * s, tx + (hb[2] - tx) * s, ty + (hb[3] - ty) * s];
    } else if (slot.fit === "hug") {
      // 네모 박스: 글자 + 여백만큼
      nb = box(cx(hb), cy(hb), Math.min(BOX_MAX_W, m.w + 2 * (slot.padding?.x ?? 24)), m.h + 2 * (slot.padding?.y ?? 12));
    } else {
      const nw = Math.min(BOX_MAX_W, Math.max(slot.min_width ?? hw, m.w + 2 * (slot.padding?.min_x ?? 20)));
      const nh = Math.max(hh, m.h + 2 * (slot.padding?.y ?? 0));
      nb = box(cx(hb), cy(hb), nw, nh);
    }
    growX = (nb[2] - nb[0] - hw) / 2;
    sub.items.forEach((it, i) => {
      if (it.kind !== "text" && same(it.bbox, hb)) { items[i].bbox = [...nb] as Bbox; moved.add(i); }
    });
  }
  // 나머지 장식(별 등)은 왼쪽·오른쪽으로 늘어난 만큼 따라 움직인다
  if (holder && slot?.fit === "hug") {
    // 글자는 박스 가로 가운데로(render_style.py hug_layout과 같음)
    const sx = cx(holder.bbox) - tx;
    items[ti].bbox = [t.bbox[0] + sx, t.bbox[1], t.bbox[2] + sx, t.bbox[3]];
  }
  sub.items.forEach((it, i) => {
    if (moved.has(i)) return;
    const d = cx(it.bbox) - tx;
    if (Math.abs(d) < 1) return;
    const sh = Math.sign(d) * growX;
    items[i].bbox = [it.bbox[0] + sh, it.bbox[1], it.bbox[2] + sh, it.bbox[3]];
  });
  return items;
}

// ---------- 전체 ----------
const imageCache = new Map<string, Promise<HTMLImageElement>>();
const pixelsOf = (src: string) => {
  if (!imageCache.has(src)) imageCache.set(src, loadImage(src));
  return imageCache.get(src)!;
};

/** 패턴에서 가장 많이 쓰인 색 3개(색 바꾸기 기준색 찾기용) */
function topColors(d: ImageData, n = 3): string[] {
  const cnt = new Map<number, number>();
  for (let i = 0; i < d.data.length; i += 4) {
    const k = (d.data[i] << 16) | (d.data[i + 1] << 8) | d.data[i + 2];
    cnt.set(k, (cnt.get(k) ?? 0) + 1);
  }
  return [...cnt.entries()].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k]) => "#" + k.toString(16).padStart(6, "0").toUpperCase());
}

/** units: 단어·글자 단위로 나눠 그리기(단어 팝·타자기 등). 문구에 *강조*가 있으면 단어 단위로 나눠 강조색도 그린다 */
export async function renderSubtitle(kit: Kit, sub: Subtitle, text: string | null, color: string | null | undefined, opts: { units?: "word" | "char"; singleLine?: boolean } = {}): Promise<Rendered> {
  const [target] = resolveColor(color, kit.presets);
  const tint = new Set(sub.tint_colors.map((c) => c.toUpperCase()));
  // 패턴 픽셀
  const patterns: Record<string, ImageData> = {};
  const extra: string[] = [];
  for (const it of sub.items) {
    const ids = [it.kind !== "text" && it.kind !== "image" && it.fill.type === "pattern" ? it.fill.pattern : null, it.kind === "text" ? it.pattern_overlay?.pattern : null];
    for (const id of ids) if (id && !patterns[id]) {
      const im = await pixelsOf(kit.asset(kit.doc.patterns[id].file));
      patterns[id] = imagePixels(im, im.naturalWidth, im.naturalHeight);
      extra.push(...topColors(patterns[id]));
    }
  }
  const R = new Recolor(sub.palette, target, extra, sub.recolor_tone ?? "match");
  const rc: Rc = (c) => {
    if (!c) return null;
    const h = sub.palette[c] ?? c;
    if (tint.has(h.toUpperCase()) && target && target !== "mono") return hexToRgb(target);
    return hexToRgb(R.color(h)!);
  };
  const recolorPixels = (d: ImageData) => {
    const out = new ImageData(new Uint8ClampedArray(d.data), d.width, d.height);
    R.pixels(out.data);
    return out;
  };

  // 글자 마스크 + 다시 배치
  const used: string[] = [];
  const ti = sub.items.findIndex((it) => it.kind === "text");
  const t = sub.items[ti] as TextItem;
  const slot = sub.slots.find((s) => s.item === ti);
  const face = faceFor(t, kit, used);
  const { clean, emph } = stripEmphasis(text ?? t.text);
  const str = text === null ? clean : opts.singleLine ? clean.replace(/\n/g, " ") : wrapText(clean, slot?.max_chars_per_line ?? 16);
  const unitKind = opts.units ?? (emph.some(Boolean) ? "word" : undefined);
  const unitList = unitKind ? splitUnits(str, emph, unitKind) : [];
  const { m, units: unitMasks } = textMasks(face, str, unitList);
  const items = text === null && face.item === t && slot?.fit !== "hug" ? sub.items : relayout(sub, ti, m);

  // 그릴 영역
  const uni: Bbox = [Infinity, Infinity, -Infinity, -Infinity];
  for (const it of items) {
    const b = it.kind === "text" ? box(cx(it.bbox), cy(it.bbox), m.w, m.h) : it.bbox;
    uni[0] = Math.min(uni[0], b[0]); uni[1] = Math.min(uni[1], b[1]); uni[2] = Math.max(uni[2], b[2]); uni[3] = Math.max(uni[3], b[3]);
  }
  const margin = effectPad(face.item) + 8;
  const ox = Math.floor(uni[0] - margin), oy = Math.floor(uni[1] - margin);
  const W = Math.ceil(uni[2] + margin) - ox, H = Math.ceil(uni[3] + margin) - oy;

  const layers: Rendered["layers"] = [];
  let tItem: TextItem | null = null;
  let cur = new Surface(W, H);
  let role: "base" | "text" | "deco" = "base";
  let dirty = false;
  const flush = () => {
    if (dirty) layers.push({ canvas: cur.toCanvas(), blend: "normal", role });
    cur = new Surface(W, H);
    dirty = false;
  };
  for (const it of items) {
    if (it.kind === "text") {
      flush();
      role = "text";
      if (unitKind) {
        tItem = { ...face.item, bbox: it.bbox };
      } else {
        const tb = { ...face.item, bbox: it.bbox };
        const dc = dodgeCanvas(tb, m, rc, W, H, (it.bbox[0] + it.bbox[2]) / 2 - m.w / 2 - ox, (it.bbox[1] + it.bbox[3]) / 2 - m.h / 2 - oy);
        if (dc) layers.push({ canvas: dc, blend: "color-dodge", role: "text" });
        drawText(cur, tb, m, rc, patterns, recolorPixels, ox, oy);
        dirty = true;
      }
      flush();
      role = "deco";
    } else if (it.kind === "image") {
      const im = await pixelsOf(kit.asset((it as ImageItem).file));
      const [x0, y0, x1, y1] = it.bbox.map(Math.round);
      cur.image(recolorPixels(imagePixels(im, x1 - x0, y1 - y0)), x0 - ox, y0 - oy);
      dirty = true;
    } else {
      const s = drawShape(it, rc, patterns, recolorPixels);
      if (s.multiply) {
        flush();
        const ml = new Surface(W, H);
        ml.over(s.layer, s.x - ox, s.y - oy);
        layers.push({ canvas: ml.toCanvas(), blend: "multiply", role });
      } else {
        cur.over(s.layer, s.x - ox, s.y - oy);
        dirty = true;
      }
    }
  }
  flush();

  // 단위마다 층 캔버스(단위 잉크 범위만 잘라서)
  let units: UnitRender[] | undefined;
  if (unitKind && tItem) {
    const ti2 = tItem;
    const bx = cx(ti2.bbox) - m.w / 2, by = cy(ti2.bbox) - m.h / 2; // 아트보드 좌표
    const accent = accentOf(target, sub.palette);
    units = unitList.map((u, i) => {
      const um = unitMasks[i];
      const ib = inkBounds(um) ?? [0, 0, 1, 1];
      const crop = cropMask(um, ...ib);
      const ax = bx + ib[0], ay = by + ib[1];
      const toLayer = (l: { surf: Surface; dx: number; dy: number }) => ({ canvas: l.surf.toCanvas(), x: ax + l.dx - ox, y: ay + l.dy - oy });
      const levels = textLevels(ti2, crop, rc, patterns, recolorPixels, ax, ay).map(toLayer);
      const acc = u.emph ? textLevels(ti2, crop, rc, patterns, recolorPixels, ax, ay, accent).slice(-1).map(toLayer)[0] : undefined;
      return { text: u.text, emph: u.emph, center: [ax + ib[2] / 2 - ox, ay + ib[3] / 2 - oy] as [number, number], levels, accent: acc };
    });
  }
  return { layers, origin: [ox, oy], size: [W, H], box: uni, fontUsed: used, units };
}
