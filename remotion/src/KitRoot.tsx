// 키트용 Root: 사용자의 편집 데이터(work/project.json)를 그대로 렌더한다
//   npx remotion render Edit ../편집/v1.mp4 --props=../work/project.json
//   project.json = { "layout": "vertical", "design": "cute", "color": "coral", ...PackProject } (remotion/README.md)
import React from "react";
import { AbsoluteFill, Composition, type CalculateMetadataFunction } from "remotion";
import { composePack, LEGACY_PACKS, modeOf, MOTIONS_IN, PackVideo, StyledSubtitle, UNIT_MOTIONS } from "./odssi";
import type { DesignSpec, LayoutSpec, Mode, PackProject } from "./odssi";
import info from "../../packs/layouts/info.json";
import vertical from "../../packs/layouts/vertical.json";
import cute from "../../packs/designs/cute/design.json";
import emotional from "../../packs/designs/emotional/design.json";
import minimal from "../../packs/designs/minimal/design.json";

const LAYOUTS: Record<string, LayoutSpec> = { vertical: vertical as unknown as LayoutSpec, info: info as unknown as LayoutSpec };
const DESIGNS: Record<string, DesignSpec> = { cute: cute as unknown as DesignSpec, emotional: emotional as unknown as DesignSpec, minimal: minimal as unknown as DesignSpec };

// project.json = { layout: "vertical"|"info", design: "cute"|"emotional"|"minimal", color, color2?, mode?: "talk"|"music", ...PackProject }
// 예전 { pack: "A_wordpop" } 도 받는다(LEGACY_PACKS)
type EditProps = PackProject & { pack?: string; layout?: string; design?: string; mode?: Mode; fps?: number; duration?: number };

const Edit: React.FC<EditProps> = ({ pack, layout, design, ...project }) => {
  const legacy = pack ? LEGACY_PACKS[pack] : undefined;
  const L = LAYOUTS[layout ?? legacy?.layout ?? "vertical"];
  const D = DESIGNS[design ?? legacy?.design ?? "cute"];
  if (!L) throw new Error(`레이아웃 ${layout}이 없습니다. vertical(세로), info(정보성) 중 하나로 적어 주세요.`);
  if (!D) throw new Error(`디자인 ${design}이 없습니다. cute(귀여운), emotional(감성적), minimal(미니멀) 중 하나로 적어 주세요.`);
  return <PackVideo pack={composePack(L, D, modeOf(project))} project={project} />;
};

/** 길이: duration(초)이 있으면 그 값, 없으면 영상 조각·자막 중 가장 늦게 끝나는 시각 */
const editMetadata: CalculateMetadataFunction<EditProps> = ({ props }) => {
  const fps = props.fps ?? 30;
  let t = 0;
  for (const c of props.clips ?? []) {
    t = (c.start ?? t) + (c.to - c.from);
  }
  const ends = [t, ...(props.broll ?? []).map((b) => (b.start ?? 0) + b.to - b.from), ...(props.subtitles ?? []).map((s) => s.end)];
  const sec = props.duration ?? Math.max(1, ...ends);
  return { durationInFrames: Math.round(sec * fps), fps };
};

// 자막 미리보기: 사용자가 색·자막을 고를 때 보여 주는 정지 화면
const SubtitlePreview: React.FC<{ style: string; color: string | null; text: string | null }> = ({ style, color, text }) => (
  <AbsoluteFill style={{ background: "#8FA39A" }}>
    <StyledSubtitle style={style} color={color} text={text} position={{ x: 0.5, y: 0.5 }} animate={false} />
  </AbsoluteFill>
);

export const KitRoot: React.FC = () => (
  <>
    <Composition id="Edit" component={Edit} width={1080} height={1920} fps={30} durationInFrames={300} calculateMetadata={editMetadata}
      defaultProps={{ layout: "vertical", design: "cute", clips: [], subtitles: [], color: "coral" } as EditProps} />
    <Composition id="SubtitlePreview" component={SubtitlePreview} width={1080} height={1080} fps={30} durationInFrames={1}
      defaultProps={{ style: "speech_01", color: "coral" as string | null, text: null as string | null }} />
  </>
);

// 모션 이름 목록(편집할 때 참고): MOTIONS_IN, UNIT_MOTIONS
export const MOTION_NAMES = [...Object.keys(MOTIONS_IN), ...Object.keys(UNIT_MOTIONS)];
