// 자막 디자인 시스템(subtitles.json, schema odssi-subtitle/1)과 편집 데이터(project.json) 형식

export type Bbox = [number, number, number, number];

export type Stroke = { color: string | null; width: number; position: "outside" | "inside" | "center"; opacity: number };
export type Shadow = { color: string; blur: number; distance: number; angle: number; opacity: number; spread?: number; blend?: string; kind?: string };
/** 포토샵 경사와 엠보스(안쪽 경사). direction down = 찍어 누르기 */
export type Bevel = { style: string; direction: "up" | "down"; size: number; depth: number; soften?: number; angle: number; altitude: number; highlight: { color: string; opacity: number }; shadow: { color: string; opacity: number } };
export type GradientStop = { color: string; at: number; alpha?: number };

export type FontRef = {
  postscript: string | null;
  file?: string | null;
  pack_font_id: string | null;
  fallback?: { pack_font_id: string; size?: number; leading?: number; baseline_shift?: number; faux_bold?: boolean; faux_italic?: boolean; fit_ratio?: number };
};

export type TextItem = {
  kind: "text";
  text: string;
  bbox: Bbox;
  font: FontRef;
  size: number;
  tracking?: number;
  faux_italic?: boolean;
  faux_bold?: boolean;
  v_scale?: number;
  h_scale?: number;
  leading?: number | null;
  kerning?: string;
  align?: "left" | "center" | "right";
  fill: string;
  opacity?: number;
  strokes: Stroke[];
  shadows: Shadow[];
  pattern_overlay?: { pattern: string; scale: number; opacity: number } | null;
  bevel?: Bevel | null;
};

export type ShapeFill =
  | { type: "solid"; color: string }
  | { type: "gradient"; stops: GradientStop[]; angle: number }
  | { type: "pattern"; pattern: string; scale: number };

export type ShapeItem = {
  kind: "rect" | "ellipse" | "star";
  bbox: Bbox;
  fill: ShapeFill;
  opacity?: number;
  blend?: string;
  inner_glow?: { color: string; size: number; opacity: number } | null;
  border?: { color: string; width: number } | null;
};

export type ImageItem = { kind: "image"; bbox: Bbox; file: string };

export type Item = TextItem | ShapeItem | ImageItem;

export type Slot = {
  item: number;
  sample: string;
  lines: number;
  max_chars_per_line: number;
  holder?: number;
  fit?: "min_width" | "scale" | "hug";
  min_width?: number;
  padding?: { min_x?: number; x?: number; y: number };
};

export type Anim = {
  type: string; // motions.ts의 이름(soft_pop, stamp …). 예전 이름 pop·bounce·fade·none도 받는다
  frames?: number;
  from_scale?: number;
  from_y?: number;
  rotate?: number;
  easing?: string;
};

export type Use = "speech" | "hook_title" | "point" | "note";

export type UseDefaults = {
  position?: { anchor?: string; x: number; y: number };
  animation?: { in?: Anim; out?: Anim };
  sfx?: { in?: string; out?: string };
  max_chars_per_line?: number;
  duration_s?: [number, number];
};

export type Subtitle = {
  id: string;
  name_ko: string;
  uses: Use[];
  bbox: Bbox;
  palette: Record<string, string>;
  tint_colors: string[];
  /** keep: 색 바꿀 때 밝기·채도 유지(색상만) */
  recolor_tone?: "match" | "keep";
  slots: Slot[];
  position?: UseDefaults["position"];
  animation?: UseDefaults["animation"];
  sfx?: UseDefaults["sfx"];
  items: Item[];
};

export type SubtitleDoc = {
  schema: "odssi-subtitle/1";
  canvas: { width: number; height: number; fps: number; safe_area: Record<string, number> };
  use_defaults: Record<Use, UseDefaults>;
  patterns: Record<string, { name: string; file: string }>;
  subtitles: Subtitle[];
};

export type ColorPreset = { id: string; name_ko: string; hex: string | null; mode: "match" | "mono" };

// ---------- 편집 데이터(project.json) — 오디워크룸 광고 편집기와 같은 형식 ----------
/** color: 색 선택지 id(coral 등) | "mono" | "#RRGGBB". 없으면 프로젝트 기본 색 */
export type SubtitleCue = {
  start: number; // 초
  end: number; // 초
  text: string; // 줄바꿈은 \n
  style: string; // 자막 id (speech_01, title_02, bubble_05 …)
  color?: string;
  use?: Use; // 없으면 그 자막의 첫 쓰임
  position?: { x: number; y: number }; // 화면 비율(0~1), 자막 가운데 기준
  motionIn?: string; // 등장 모션(motions.ts의 MOTIONS_IN). 없으면 자막 종류별 기본값
  motionLoop?: string; // 떠 있는 내내 반복하는 모션(MOTIONS_LOOP). 없으면 없음
  motionOut?: string; // 퇴장 모션(MOTIONS_OUT)
  unitTimes?: number[]; // 단어·글자 단위 모션: 단위마다 시작 시간(문구 시작 기준 초). 없으면 일정 간격
  scale?: number; // 크기 배율(팩 기본값보다 우선)
  boil?: boolean; // 꿀렁임 켜기·끄기(없으면 디자인의 boil_uses)
  sfx?: string | null; // 이 자막의 등장 효과음 파일 이름(ui_pop_02). null이면 없음, 없으면 종류 기본값(autoSfx)
};

export type Tier = "accent" | "normal" | "texture";
/** src: 효과음 이름(ui_pop_02) 또는 public 기준 경로/URL */
export type SfxCue = { src: string; start: number; tier?: Tier; volumeDb?: number };

export type BgmSpec = {
  src: string;
  normLufs?: number; // 맞출 음량(기본 -20)
  measuredLufs?: number; // 원본 음량(scripts/measure-lufs.mjs로 잼). 없으면 음량 맞추기를 건너뛴다
  baseDb?: number; // 기본 -6
  duckDb?: number; // 말할 때 -13
  fadeIn?: number; // 초
  fadeOut?: number; // 초
  startFrom?: number; // 음원 안에서 시작할 위치(초)
};
