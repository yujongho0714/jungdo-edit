// 오디씨 스타일 팩 Remotion 부품 — 다른 Remotion 프로젝트(오디워크룸 광고 편집기 등)에서 가져다 쓰는 입구
export { StyledSubtitle } from "./StyledSubtitle";
export type { StyledSubtitleProps } from "./StyledSubtitle";
export { SubtitleTrack, SfxTrack, AutoSfxTrack, BgmTrack, AutoBgmTrack, autoSfx, speechRanges, sfxUrl, loadSfxIndex } from "./Tracks";
export { loadKit, DEFAULT_PATHS } from "./assets";
export { MOTIONS_IN, MOTIONS_OUT, UNIT_MOTIONS } from "./motions";
export { renderSubtitle, wrapText } from "./render";
export type * from "./types";
export { PackVideo, cutSfx } from "./pack/PackVideo";
export { ClipTrack, placeClips } from "./pack/ClipTrack";
export { Look } from "./pack/Look";
export type { Clip, PackProject, PackSpec, Transition } from "./pack/types";
export { composePack, modeOf, colorByUse, LEGACY_PACKS } from "./pack/compose";
export type { LayoutSpec, DesignSpec, Mode } from "./pack/compose";
