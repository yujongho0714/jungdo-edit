// 팩 = 레이아웃(packs/layouts/*.json) × 디자인(packs/designs/*/design.json) — 10/22 구조 변경
// 둘을 합쳐 PackVideo가 받는 PackSpec 하나를 만든다. 컷 템포는 소스(mode)로 정한다:
//   talk  = 말소리가 있는 영상: 무음 점프컷, 디자인의 talk 전환·줌
//   music = 말 없이 음악만: 디자인의 music 컷 길이·전환·줌·컷 효과음
import type { PackProject, PackSpec, Transition } from "./types";

type Pos = Record<string, { x: number; y: number }>;
type Trans = PackSpec["transition"];
type Zoom = PackSpec["zoom"];

export type LayoutSpec = {
  id: "vertical" | "info" | string;
  name_ko: string;
  layout: { type: "full" | "letterbox"; video_aspect?: string; video_top?: number };
  subtitles: { positions?: Pos; scale_mul?: Record<string, number>; single_line?: string[]; fixed_title?: boolean; title_motion?: string };
};

export type DesignSpec = {
  id: "cute" | "emotional" | "minimal" | string;
  name_ko: string;
  subtitles: { picks: Record<string, string[]>; scale?: Record<string, number>; motions?: { prefer?: string[]; avoid?: string[] }; boil_uses?: string[] };
  look: PackSpec["look"];
  talk: { cut?: Record<string, unknown>; broll?: { cover_ratio: number[] }; transition: Trans; zoom: Zoom };
  music: { clip_s: [number, number]; transition: Trans; zoom: Zoom; sfx_per_cut?: { per_cut?: string[]; flash?: string; whoosh?: string; end?: string } | null };
  sfx: { max_per_10s?: number };
  band: NonNullable<PackSpec["layout"]["band"]>;
  bgm: PackSpec["bgm"];
};

export type Mode = "talk" | "music";

export function composePack(layout: LayoutSpec, design: DesignSpec, mode: Mode = "talk"): PackSpec {
  const m = mode === "music" ? design.music : design.talk;
  const uses = new Set([...Object.keys(design.subtitles.scale ?? {}), ...Object.keys(layout.subtitles.scale_mul ?? {})]);
  const scale: Record<string, number> = {};
  uses.forEach((u) => { scale[u] = (design.subtitles.scale?.[u] ?? 1) * (layout.subtitles.scale_mul?.[u] ?? 1); });
  const perCut = mode === "music" ? design.music.sfx_per_cut ?? null : null;
  return {
    id: `${layout.id}-${design.id}`,
    name_ko: `${layout.name_ko} · ${design.name_ko}`,
    layout: { ...layout.layout, ...(layout.layout.type === "letterbox" ? { band: design.band } : {}) },
    transition: m.transition,
    zoom: m.zoom,
    look: design.look,
    subtitles: { positions: layout.subtitles.positions, scale, single_line: layout.subtitles.single_line, fixed_title: layout.subtitles.fixed_title, title_motion: layout.subtitles.title_motion, boil_uses: design.subtitles.boil_uses },
    sfx: { ...(perCut ?? {}), broll_in: null },
    bgm: design.bgm,
  };
}

/** 말자막이 있으면 말소리 영상으로 본다(project.mode가 있으면 그게 우선) */
export function modeOf(project: Pick<PackProject, "subtitles"> & { mode?: Mode }): Mode {
  if (project.mode) return project.mode;
  return project.subtitles.some((s) => (s.use ?? (s.style.startsWith("speech") ? "speech" : "")) === "speech") ? "talk" : "music";
}

/** 메인 컬러 = 말자막·훅 제목, 서브 컬러 = 포인트·말풍선(없으면 메인) */
export function colorByUse(color?: string | null, color2?: string | null): Record<string, string | null> {
  const main = color ?? null, sub = color2 ?? color ?? null;
  return { speech: main, hook_title: main, point: sub, note: sub };
}

/** 예전 4팩 이름(10/22 이전 project.json) → 레이아웃·디자인 */
export const LEGACY_PACKS: Record<string, { layout: string; design: string }> = {
  A_wordpop: { layout: "vertical", design: "cute" },
  B_letterbox: { layout: "info", design: "cute" },
  C_minivlog: { layout: "vertical", design: "cute" },
  D_softfilm: { layout: "vertical", design: "emotional" },
};

export type { Transition };
