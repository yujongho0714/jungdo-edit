// 팩 자산 불러오기: 자막 디자인 시스템, 색 선택지, 서체(public/fonts/installed.json)
import { staticFile } from "remotion";
import type { ColorPreset, SubtitleDoc } from "./types";

// files[].src: FontFace 소스를 직접 줄 때(웹앱 '툴킷 결과 고치기': 사용자 폴더 파일 blob 주소, local(), 대체 서체 순서)
export type InstalledFont = { family: string; files: { file: string; weight: number | string; src?: string }[]; fallback?: boolean };
export type Kit = {
  doc: SubtitleDoc;
  presets: ColorPreset[];
  fonts: Record<string, InstalledFont>;
  base: string; // 자막 자산 폴더 URL(끝에 /)
  asset: (file: string) => string; // 자막 자산 파일 주소(자막 자산 폴더 기준 상대 경로)
};

export const DEFAULT_PATHS = {
  subtitles: "odssi/subtitles/subtitles.json",
  presets: "odssi/color_presets.json",
  fonts: "fonts/installed.json",
  sfx: "odssi/sfx/",
};

let kitPromise: Promise<Kit> | null = null;
let kitPaths = DEFAULT_PATHS;
let kitFonts: Record<string, InstalledFont> | null = null;
let mediaResolver: ((src: string) => string | undefined) | null = null;

/** 처음 불러오기 전에 읽을 파일을 바꾼다(웹앱: OFL 서체만 담은 fonts/installed.webapp.json) */
export function setKitPaths(p: Partial<typeof DEFAULT_PATHS>) {
  kitPaths = { ...kitPaths, ...p };
  kitPromise = null;
}

/** 서체 목록을 파일 대신 바로 넣는다(웹앱 '툴킷 결과 고치기': 사용자 툴킷 폴더의 서체) */
export function setKitFonts(fonts: Record<string, InstalledFont> | null) {
  kitFonts = fonts;
  kitPromise = null;
}

/** 영상·소리 경로를 다른 주소로 바꿔 끼운다(웹앱 '툴킷 결과 고치기': 사용자 폴더 파일 blob 주소). 없으면 public 폴더 */
export function setMediaResolver(f: ((src: string) => string | undefined) | null) {
  mediaResolver = f;
}

/** project.json의 영상·소리 경로 → 주소 */
export function mediaUrl(src: string) {
  const r = mediaResolver?.(src);
  if (r) return r;
  return /^(https?:|data:|blob:|\/)/.test(src) ? src : staticFile(src);
}

/** 한 번만 불러온다. 서체는 FontFace로 등록한다(이름: odssi-<서체 id>) */
export function loadKit(paths = kitPaths): Promise<Kit> {
  kitPromise ??= (async () => {
    const get = async (p: string) => {
      const r = await fetch(mediaUrl(p));
      if (!r.ok) throw new Error(`${p}를 불러오지 못했습니다(HTTP ${r.status}). remotion 폴더에서 npm run sync를 먼저 실행하세요.`);
      return r.json();
    };
    const [doc, presets, fonts] = await Promise.all([get(paths.subtitles), get(paths.presets), kitFonts ?? get(paths.fonts)]);
    await Promise.all(
      Object.entries(fonts as Record<string, InstalledFont>).flatMap(([id, f]) =>
        f.files.map(async (file) => {
          const face = new FontFace(familyOf(id), file.src ?? `url("${encodeURI(mediaUrl("fonts/" + file.file))}")`, { weight: String(file.weight) });
          document.fonts.add(await face.load());
        }),
      ),
    );
    const dir = paths.subtitles.replace(/[^/]+$/, "");
    const base = staticFile(dir);
    return { doc, presets: presets.options, fonts, base: base.endsWith("/") ? base : base + "/", asset: (file: string) => mediaUrl(dir + file) };
  })();
  return kitPromise;
}

export const familyOf = (fontId: string) => `odssi-${fontId}`;

const WEIGHTS: [RegExp, number][] = [[/black|heavy/i, 900], [/extrabold/i, 800], [/semibold/i, 600], [/bold/i, 700], [/medium/i, 500], [/light/i, 300]];

/** 포스트스크립트 이름의 굵기(…-Bold 등). 설치된 굵기가 하나면 그 값 */
export function weightOf(postscript: string | null | undefined, font: InstalledFont): number | string {
  if (font.files.length === 1) return font.files[0].weight;
  for (const [re, w] of WEIGHTS) if (postscript && re.test(postscript.split("-").pop() ?? "")) return w;
  return 400;
}
