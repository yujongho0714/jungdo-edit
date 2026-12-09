// 자막 등장·퇴장 모션 — 자막 전체(그려 둔 그림)에 움직임을 입힌다. 30fps 기준 프레임 수.
import type React from "react";
import { Easing, interpolate } from "remotion";

export type Role = "base" | "text" | "deco";
export type MotionBox = {
  w: number; h: number; // 자막 그림 크기(px)
  cx: number; cy: number; // 그림 안에서 자막 가운데(px)
  top: number; // 그림 안에서 자막 위쪽 끝(px)
  left: number; // 화면에서 그림 왼쪽(px)
  screenH: number;
};
export type MotionFrame = {
  x?: number; y?: number; sx?: number; sy?: number; rot?: number; opacity?: number;
  blur?: number; brightness?: number;
  origin?: "center" | "top";
  clip?: string; // clip-path
  layer?: (role: Role) => React.CSSProperties; // 층마다 따로(박스 먼저, 글자 나중)
};
type Motion = { name_ko: string; frames: number; sfx?: string; at: (f: number, n: number, b: MotionBox) => MotionFrame };

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
/** 키프레임: 프레임 비율(0~1) 목록과 값 목록 */
const kf = (f: number, n: number, at: number[], v: number[], easing = Easing.out(Easing.cubic)) =>
  interpolate(f, at.map((a) => a * n), v, { ...clamp, easing });
const appear = (f: number, k = 2) => Math.min(1, Math.max(0, (f + 1) / k)); // 처음 몇 프레임에 바로 보이게
// 프레임마다 정해진 흔들림(렌더할 때마다 같은 값)
const jitter = (f: number, seed: number) => Math.sin(f * 12.9898 + seed * 78.233) * 43758.5453 % 1;

export const MOTIONS_IN: Record<string, Motion> = {
  soft_pop: { name_ko: "소프트 팝", frames: 5, at: (f, n) => ({ sx: kf(f, n, [0, 1], [0.92, 1]), opacity: appear(f) }) },
  bounce_pop: { name_ko: "바운스 팝", frames: 8, sfx: "ui_pop", at: (f, n) => {
    const s = kf(f, n, [0, 0.6, 1], [0.6, 1.1, 1]);
    return { sx: s, opacity: appear(f) };
  } },
  stamp: { name_ko: "스탬프 쾅", frames: 7, sfx: "pop_soft", at: (f, n) => ({
    sx: kf(f, n, [0, 0.55, 0.75, 1], [1.6, 0.95, 1.02, 1], Easing.in(Easing.quad)),
    rot: kf(f, n, [0.55, 0.7, 0.85, 1], [0, -2, 1.5, 0]),
    opacity: kf(f, n, [0, 0.3], [0, 1]),
  }) },
  jelly: { name_ko: "젤리 말랑", frames: 10, sfx: "pop_cute", at: (f, n) => {
    const at = [0, 0.3, 0.6, 0.8, 1];
    return { sx: kf(f, n, at, [0.6, 1.2, 0.92, 1.04, 1]), sy: kf(f, n, at, [0.6, 0.85, 1.1, 0.97, 1]), opacity: appear(f) };
  } },
  swing: { name_ko: "스윙", frames: 10, sfx: "pop_bubble", at: (f, n) => ({
    rot: kf(f, n, [0, 0.45, 0.75, 1], [-12, 4, -1.5, 0]), origin: "top", opacity: appear(f),
  }) },
  slide_up: { name_ko: "슬라이드 업", frames: 6, at: (f, n) => ({ y: kf(f, n, [0, 1], [40, 0]), opacity: kf(f, n, [0, 1], [0, 1]) }) },
  slide_in: { name_ko: "옆에서 쓱", frames: 8, sfx: "whoosh_short", at: (f, n, b) => ({
    x: kf(f, n, [0, 0.7, 1], [-(b.left + b.w), 18, 0]),
  }) },
  drop: { name_ko: "툭 떨어짐", frames: 10, sfx: "pop_bubble", at: (f, n, b) => ({
    y: kf(f, n, [0, 0.55, 0.75, 1], [-Math.min(260, b.top + b.h + 60), 0, -18, 0], Easing.inOut(Easing.quad)),
    sy: kf(f, n, [0.5, 0.6, 0.75], [1, 0.9, 1]), opacity: appear(f),
  }) },
  focus: { name_ko: "초점 맞추기", frames: 8, at: (f, n) => ({
    sx: kf(f, n, [0, 1], [1.3, 1]), blur: kf(f, n, [0, 1], [10, 0]), opacity: kf(f, n, [0, 0.6], [0, 1]),
  }) },
  fade: { name_ko: "페이드", frames: 12, at: (f, n) => ({ opacity: kf(f, n, [0, 1], [0, 1], Easing.inOut(Easing.quad)) }) },
  wipe: { name_ko: "와이프", frames: 8, sfx: "click_ui", at: (f, n) => ({ clip: `inset(0 ${(1 - kf(f, n, [0, 1], [0, 1])) * 100}% 0 0)` }) },
  box_then_text: { name_ko: "박스 먼저, 글자 나중", frames: 11, sfx: "click_ui", at: (f, n, b) => {
    const boxT = kf(f, n, [0, 0.5], [0, 1]);
    const textS = kf(f, n, [0.45, 0.8, 1], [0.6, 1.08, 1]);
    const textO = kf(f, n, [0.45, 0.55], [0, 1]);
    return {
      layer: (role) => role === "text"
        ? { transform: `scale(${textS})`, transformOrigin: `${b.cx}px ${b.cy}px`, opacity: textO }
        : { transform: `scaleX(${boxT})`, transformOrigin: `${b.cx}px ${b.cy}px`, opacity: Math.min(1, boxT * 4) },
    };
  } },
  shake: { name_ko: "덜덜 떨림", frames: 12, sfx: "pop_cute", at: (f, n) => ({
    sx: kf(f, n, [0, 0.3], [0.8, 1]), x: kf(f, n, [0.3, 0.42, 0.54, 0.66, 0.78, 0.9, 1], [0, -7, 7, -5, 5, -2, 0], Easing.linear), opacity: appear(f),
  }) },
  flash: { name_ko: "플래시", frames: 5, sfx: "flash_sparkle", at: (f, n) => ({
    brightness: kf(f, n, [0, 1], [4, 1]), sx: kf(f, n, [0, 1], [1.06, 1]), opacity: appear(f),
  }) },
  glitch: { name_ko: "글리치", frames: 7, sfx: "click_ui", at: (f, n) => {
    if (f >= n) return {};
    const k = 1 - f / n;
    const a = jitter(f, 1), c = jitter(f, 2);
    const top = Math.abs(a) * 60, bottom = Math.abs(c) * 40;
    return { x: a * 18 * k, opacity: f % 2 === 0 ? 1 : 0.7, clip: f < n - 1 ? `inset(${top}% 0 ${bottom}% 0)` : undefined };
  } },
};

export const MOTIONS_OUT: Record<string, Motion> = {
  cut: { name_ko: "바로 사라짐", frames: 0, at: () => ({}) },
  fade_out: { name_ko: "페이드 아웃", frames: 5, at: (f, n) => ({ opacity: kf(f, n, [0, 1], [1, 0]) }) },
  pop_out: { name_ko: "팝 축소", frames: 5, at: (f, n) => ({ sx: kf(f, n, [0, 1], [1, 0.6], Easing.in(Easing.cubic)), opacity: kf(f, n, [0, 1], [1, 0]) }) },
  slide_down: { name_ko: "아래로 쓱", frames: 6, at: (f, n) => ({ y: kf(f, n, [0, 1], [0, 50], Easing.in(Easing.cubic)), opacity: kf(f, n, [0, 1], [1, 0]) }) },
};

/** 예전 이름(pop·bounce·fade·none)도 받는다 */
export function motionIn(type?: string, fromScale?: number): string {
  if (!type || type === "none") return "none";
  if (type === "pop") return (fromScale ?? 0.92) >= 0.85 ? "soft_pop" : "bounce_pop";
  if (type === "bounce") return "drop";
  return MOTIONS_IN[type] ? type : "soft_pop";
}
export function motionOut(type?: string): string {
  if (!type || type === "none") return "cut";
  if (type === "fade") return "fade_out";
  if (type === "pop") return "pop_out";
  return MOTIONS_OUT[type] ? type : "cut";
}

// ---------- 유지 모션(자막이 떠 있는 내내 반복) ----------
// frames = 한 바퀴 길이. at(f)의 f는 자막 시작 기준 프레임.
const TAU = Math.PI * 2;
export const MOTIONS_LOOP: Record<string, Motion> = {
  float: { name_ko: "둥실", frames: 48, at: (f, n) => ({ y: Math.sin((TAU * f) / n) * 7 }) },
  wobble: { name_ko: "살랑", frames: 40, at: (f, n) => ({ rot: Math.sin((TAU * f) / n) * 2.5, origin: "top" }) },
  pulse: { name_ko: "두근", frames: 30, at: (f, n) => ({ sx: 1 + 0.035 * Math.max(0, Math.sin((TAU * f) / n)) }) },
  jelly_loop: { name_ko: "말랑말랑", frames: 26, at: (f, n) => ({ sx: 1 + 0.04 * Math.sin((TAU * f) / n), sy: 1 - 0.04 * Math.sin((TAU * f) / n) }) },
  shimmer: { name_ko: "반짝반짝", frames: 24, at: (f, n) => ({ brightness: 1 + 0.14 * (0.5 + 0.5 * Math.sin((TAU * f) / n)) }) },
  shiver: { name_ko: "덜덜", frames: 6, at: (f) => ({ x: Math.sin(f * 2.1) * 1.6, y: Math.cos(f * 1.7) * 1.2 }) },
  sway: { name_ko: "좌우 흔들", frames: 54, at: (f, n) => ({ x: Math.sin((TAU * f) / n) * 10 }) },
  bob: { name_ko: "콩콩", frames: 18, at: (f, n) => ({ y: -Math.abs(Math.sin((TAU * f) / n)) * 8 }) },
};

/** 두 모션 결과를 합친다(등장 × 퇴장) */
export function combine(a: MotionFrame, b: MotionFrame): MotionFrame {
  const mul = (p?: number, q?: number) => (p ?? 1) * (q ?? 1);
  return {
    x: (a.x ?? 0) + (b.x ?? 0), y: (a.y ?? 0) + (b.y ?? 0),
    sx: mul(a.sx, b.sx), sy: mul(a.sy ?? a.sx, b.sy ?? b.sx), rot: (a.rot ?? 0) + (b.rot ?? 0),
    opacity: mul(a.opacity, b.opacity), blur: a.blur ?? b.blur, brightness: a.brightness ?? b.brightness,
    origin: a.origin ?? b.origin, clip: a.clip ?? b.clip, layer: a.layer ?? b.layer,
  };
}

// ---------- 단어·글자 단위 모션 ----------
// 자막 박스·말풍선(base)은 base 모션으로 먼저 나오고, 글자는 단위마다 시작 프레임이 다르다.
// 시작 프레임: unitTimes(문구 시작 기준 초, 말하는 시간에 맞출 때)가 있으면 그 값, 없으면 delay + 순서 × stagger.
export type UnitMotion = {
  name_ko: string;
  unit: "word" | "char";
  stagger: number; // 단위 사이 간격(프레임)
  delay: number; // 박스가 나온 뒤 첫 단위까지(프레임)
  frames: number; // 단위 하나가 나오는 길이
  base: string; // 박스·장식 등장 모션
  sfx?: string; // 처음 한 번
  at: (f: number, n: number, i: number) => MotionFrame; // f: 그 단위 기준 프레임(시작 전이면 음수)
};

export const UNIT_MOTIONS: Record<string, UnitMotion> = {
  word_pop: { name_ko: "단어 팝", unit: "word", stagger: 6, delay: 2, frames: 5, base: "soft_pop", sfx: "pop_soft",
    at: (f, n) => (f < 0 ? { opacity: 0 } : { sx: kf(f, n, [0, 0.6, 1], [0.6, 1.08, 1]), opacity: appear(f) }) },
  typewriter: { name_ko: "타자기", unit: "char", stagger: 2, delay: 3, frames: 1, base: "fade", sfx: "keyboard_tap",
    at: (f) => ({ opacity: f < 0 ? 0 : 1 }) },
  char_wave: { name_ko: "글자 웨이브", unit: "char", stagger: 2, delay: 1, frames: 8, base: "soft_pop", sfx: "pop_cute",
    at: (f, n) => (f < 0 ? { opacity: 0 } : { y: kf(f, n, [0, 0.5, 1], [30, -14, 0]), opacity: appear(f) }) },
  scatter: { name_ko: "흩어진 글자 모이기", unit: "char", stagger: 1, delay: 0, frames: 12, base: "fade", sfx: "whoosh_soft",
    at: (f, n, i) => {
      const t = Math.max(0, f);
      const k = 1 - kf(t, n, [0, 1], [0, 1], Easing.out(Easing.cubic));
      return { x: jitter(i, 3) * 260 * k, y: jitter(i, 4) * 180 * k, rot: jitter(i, 5) * 45 * k, opacity: f < 0 ? 0 : kf(t, n, [0, 0.15], [0, 1]) };
    } },
  emphasis: { name_ko: "강조 단어 색 바뀜", unit: "word", stagger: 0, delay: 0, frames: 6, base: "soft_pop",
    at: () => ({}) },
};

/** 강조 단어가 강조색으로 바뀌는 순간의 움찔(1 → 1.15 → 1) */
export const emphasisPulse = (f: number) => (f < 0 ? 1 : kf(f, 6, [0, 0.4, 1], [1, 1.15, 1]));
export { appear, kf };
