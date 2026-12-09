// 팩 연출(pack.json, schema odssi-pack/1)과 팩 편집 데이터
import type { BgmSpec, SfxCue, SubtitleCue } from "../types";

export type Transition = "cut" | "flash" | "whoosh" | "dissolve";

export type PackSpec = {
  id: string;
  name_ko: string;
  layout: {
    type: "full" | "letterbox"; video_aspect?: string; video_top?: number;
    /** 띠: 단색 또는 툴킷 패턴 배경(고른 자막 색마다 어울리는 배경 목록, 첫 번째가 기본) */
    band?: { type: "color" | "pattern"; color?: string; dark_color?: string; fallback_color?: string; dir?: string; by_color?: Record<string, string[]>; pattern_opacity?: number };
  };
  transition: { main: Transition; broll_in?: Transition; broll_out?: Transition; accent?: Transition[]; accent_every?: number; frames: number };
  zoom: { type: "none" | "pushin" | "pulse" | "drift"; from?: number; to?: number; frames?: number };
  look: { filter: string; grain: number; halation: number; lift: string | null };
  subtitles: { positions?: Record<string, { x: number; y: number }>; scale?: Record<string, number>; single_line?: string[]; fixed_title?: boolean; title_motion?: string; boil_uses?: string[] };
  sfx: { per_cut?: string[]; flash?: string; whoosh?: string; broll_in?: string | null; end?: string };
  bgm: { mood_ko: string; baseDb?: number; duckDb?: number };
};

/** 영상 조각: 원본 src의 from~to초를 타임라인 start초에 놓는다(start가 없으면 앞 조각 바로 뒤) */
export type Clip = {
  src: string;
  from: number;
  to: number;
  start?: number;
  muted?: boolean;
  transitionIn?: Transition; // 없으면 팩 기본
};

export type PackProject = {
  clips: Clip[]; // 주 영상(소리 포함)
  broll?: Clip[]; // 위에 덮는 B롤(소리 없음, start 필수)
  voice?: Clip[]; // 따로 녹음한 나레이션 조각(소리만, start 필수). 있으면 영상 조각은 보통 muted (웹앱 10/23)
  subtitles: SubtitleCue[];
  sfx?: SfxCue[];
  bgm?: BgmSpec | null;
  title?: { text: string; style: string; color?: string } | null; // B 레터박스 위 고정 제목
  color?: string | null; // 메인 컬러: 말자막·훅 제목(사용자가 고른 색)
  color2?: string | null; // 서브 컬러: 포인트·말풍선·레터박스 띠(없으면 메인)
  layout?: string; // packs/layouts/<id>.json (vertical | info)
  design?: string; // packs/designs/<id>/design.json (cute | emotional | minimal)
  mode?: "talk" | "music"; // 말소리 영상 / 음악만. 없으면 말자막 유무로 정한다
  autoSfx?: boolean; // 자막 종류별 효과음 + 컷 효과음(C)
  bandColor?: string; // B 띠를 단색으로(#RRGGBB)
  bandPattern?: string; // B 띠 패턴 배경 파일 이름(없으면 고른 색에 어울리는 기본)
};
