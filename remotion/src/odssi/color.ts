// 색 바꾸기 — packs/_common/tools/render_style.py의 Recolor와 같은 계산(OKLCH)
// 무채색은 두고, 자막의 대표색(채도 높고 밝은 색)을 고른 색과 같은 밝기·채도·색상으로 맞춘 뒤 나머지 유채색도 같은 만큼 옮긴다.
import type { ColorPreset } from "./types";

export const NEUTRAL_C = 0.02; // render_style.py와 같은 값(아주 연한 줄무늬도 색 바꾸기에 들어가게)
export const DARK_L = 0.45; // 이보다 어두운 유채색은 밝기를 옮기지 않는다

type LCH = [number, number, number];

const lin = (c: number) => {
  c /= 255;
  return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
};
const gam = (c: number) => {
  c = Math.min(1, Math.max(0, c));
  return (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055) * 255;
};

export function rgbToOklch(R: number, G: number, B: number): LCH {
  const r = lin(R), g = lin(G), b = lin(B);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bb = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [L, Math.hypot(a, bb), Math.atan2(bb, a)];
}

export function oklchToRgb([L, C, H]: LCH): [number, number, number] {
  const a = C * Math.cos(H), b = C * Math.sin(H);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const r = 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s;
  const g = -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s;
  const bl = -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s;
  return [gam(r), gam(g), gam(bl)];
}

export const hexToRgb = (h: string): [number, number, number] => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
export const rgbToHex = (r: number, g: number, b: number) =>
  "#" + [r, g, b].map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("").toUpperCase();

/** 선택지 id(coral 등)·"mono"·#RRGGBB → [목표색, 방식] */
export function resolveColor(color: string | null | undefined, presets: ColorPreset[]): [string | null, "match" | "mono"] {
  if (!color) return [null, "match"];
  const p = presets.find((o) => o.id === color);
  if (p) return p.mode === "mono" ? ["mono", "mono"] : [p.hex, "match"];
  if (color === "mono") return ["mono", "mono"];
  return [color, "match"];
}

export class Recolor {
  active = false;
  dh = 0;
  cr = 1;
  dl = 0;

  /** tone "keep": 밝기·채도는 원래대로, 색상만 고른 색으로(render_style.py와 같음) */
  constructor(palette: Record<string, string>, target: string | null, extraColors: string[] = [], tone: "match" | "keep" = "match") {
    const all = [...Object.values(palette), ...extraColors].map((h) => rgbToOklch(...hexToRgb(h)));
    let colored = all.filter((v) => v[1] >= NEUTRAL_C && v[0] >= DARK_L);
    if (!colored.length) colored = all.filter((v) => v[1] >= NEUTRAL_C);
    this.active = colored.length > 0 && target !== null;
    if (!this.active) return;
    const base = colored.reduce((best, v) => (v[1] * (0.5 + v[0]) > best[1] * (0.5 + best[0]) ? v : best));
    if (target === "mono") {
      this.dh = 0; this.cr = 0; this.dl = 0;
    } else {
      const t = rgbToOklch(...hexToRgb(target!));
      this.dh = t[2] - base[2];
      this.cr = Math.min(3, Math.max(0.15, t[1] / Math.max(base[1], 1e-6)));
      this.dl = t[0] - base[0];
      if (tone === "keep") { this.cr = 1; this.dl = 0; }
    }
  }

  lch(v: LCH): LCH {
    const [L, C, H] = v;
    if (C < NEUTRAL_C) return v;
    const light = L >= DARK_L;
    // render_style.py도 결과를 0~255로 잘라 쓰므로 범위 밖 보정은 따로 하지 않는다
    const out: LCH = [light ? Math.min(0.985, Math.max(DARK_L, L + this.dl)) : L, light ? C * this.cr : C * Math.min(this.cr, 1), H + this.dh];
    return out;
  }

  color(h: string | null | undefined): string | null {
    if (!h) return null;
    if (!this.active) return h;
    return rgbToHex(...oklchToRgb(this.lch(rgbToOklch(...hexToRgb(h)))));
  }

  /** RGBA 픽셀(0~255)을 제자리에서 바꾼다 — 패턴·이미지용 */
  pixels(data: Uint8ClampedArray) {
    if (!this.active) return;
    const cache = new Map<number, [number, number, number]>();
    for (let i = 0; i < data.length; i += 4) {
      const key = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2];
      let rgb = cache.get(key);
      if (!rgb) {
        rgb = oklchToRgb(this.lch(rgbToOklch(data[i], data[i + 1], data[i + 2])));
        cache.set(key, rgb);
      }
      data[i] = rgb[0]; data[i + 1] = rgb[1]; data[i + 2] = rgb[2];
    }
  }
}
