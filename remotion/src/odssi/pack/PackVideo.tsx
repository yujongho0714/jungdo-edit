// 팩 하나로 영상 전체를 만든다: 화면 배치 + 영상 조각(전환·줌·색감) + B롤 + 자막 + 효과음 + BGM
import React, { useEffect, useMemo, useState } from "react";
import { AbsoluteFill, Audio, cancelRender, continueRender, delayRender, Img, Sequence, useVideoConfig } from "remotion";
import { mediaUrl } from "../assets";
import { StyledSubtitle } from "../StyledSubtitle";
import { AutoBgmTrack, AutoSfxTrack, loadSfxIndex, SfxTrack, SubtitleTrack } from "../Tracks";
import type { SfxCue, SubtitleCue } from "../types";
import { ClipTrack, placeClips, transitionOf } from "./ClipTrack";
import { colorByUse, modeOf } from "./compose";
import { Look } from "./Look";
import type { Clip, PackProject, PackSpec } from "./types";

/** 컷 효과음(C 미니 브이로그): 컷마다 짧은 소리를 돌려 쓰고, 플래시·휙 전환엔 그 소리, 마지막 컷엔 종소리 */
export async function cutSfx(spec: PackSpec, clips: Clip[]): Promise<SfxCue[]> {
  const s = spec.sfx;
  if (!s.per_cut?.length) return [];
  const index = Object.keys(await loadSfxIndex());
  const turn: Record<string, number> = {};
  const pick = (name: string) => {
    const v = index.filter((f) => f.startsWith(name + "_")).sort();
    if (!v.length) return null;
    const n = turn[name] ?? 0;
    turn[name] = n + 1;
    return v[n % v.length].replace(/\.wav$/, "");
  };
  const placed = placeClips(clips);
  return placed.flatMap((c, i) => {
    const t = transitionOf(spec.transition, clips, i);
    const last = i === placed.length - 1 && s.end;
    const name = last ? s.end! : t === "flash" ? s.flash : t === "whoosh" ? s.whoosh : s.per_cut![i % s.per_cut!.length];
    const src = name ? pick(name) : null;
    return src ? [{ src, start: Math.max(0, c.start - (t === "whoosh" ? 0.05 : 0)), tier: "normal" as const }] : [];
  });
}

const CutSfxTrack: React.FC<{ spec: PackSpec; clips: Clip[] }> = ({ spec, clips }) => {
  const [cues, setCues] = useState<SfxCue[] | null>(null);
  const [h] = useState(() => delayRender("컷 효과음"));
  useEffect(() => { cutSfx(spec, clips).then((c) => { setCues(c); continueRender(h); }).catch((e) => cancelRender(e)); }, [spec, clips, h]);
  return cues ? <SfxTrack cues={cues} /> : null;
};

/** 따로 녹음한 나레이션: 조각마다 원본 from~to초를 타임라인 start초에 */
const VoiceTrack: React.FC<{ clips: Clip[] }> = ({ clips }) => {
  const { fps } = useVideoConfig();
  return (
    <>
      {clips.map((c, i) => (
        <Sequence key={i} from={Math.round((c.start ?? 0) * fps)} durationInFrames={Math.max(1, Math.round((c.to - c.from) * fps))} name="나레이션">
          <Audio src={mediaUrl(c.src)} startFrom={Math.round(c.from * fps)} />
        </Sequence>
      ))}
    </>
  );
};

export const PackVideo: React.FC<{ pack: PackSpec; project: PackProject }> = ({ pack, project }) => {
  const { width, height, durationInFrames, fps } = useVideoConfig();
  const k = width / 1080;
  const pos = pack.subtitles.positions ?? {};
  const scales = pack.subtitles.scale ?? {};
  const colors = useMemo(() => colorByUse(project.color, project.color2), [project.color, project.color2]);
  const video = (
    <Look look={pack.look}>
      <ClipTrack clips={project.clips} spec={pack} />
      {project.broll?.length ? <ClipTrack clips={project.broll.map((b) => ({ ...b, transitionIn: b.transitionIn ?? pack.transition.broll_in ?? "cut" }))} spec={pack} muted /> : null}
    </Look>
  );

  let frame: React.ReactNode;
  if (pack.layout.type === "letterbox") {
    const [aw, ah] = (pack.layout.video_aspect ?? "1:1").split(":").map(Number);
    const vh = width * (ah / aw);
    const b = pack.layout.band;
    const bandKey = project.color2 ?? project.color ?? ""; // 띠는 서브 컬러(없으면 메인)에 맞춘다
    const pattern = project.bandColor ? null : project.bandPattern ?? (b?.type === "pattern" ? (b.by_color?.[bandKey] ?? Object.values(b.by_color ?? {})[0])?.[0] : undefined);
    const band = project.bandColor ?? b?.color ?? b?.fallback_color ?? "#FFF8EE";
    frame = (
      <AbsoluteFill style={{ background: band }}>
        {pattern ? <Img src={mediaUrl(`odssi/bg/patterns/${pattern}`)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", opacity: b?.pattern_opacity ?? 1 }} /> : null}
        <div style={{ position: "absolute", left: 0, top: (pack.layout.video_top ?? (height - vh) / 2 / k) * k, width, height: vh, overflow: "hidden" }}>{video}</div>
      </AbsoluteFill>
    );
  } else frame = <AbsoluteFill style={{ background: "#000", overflow: "hidden" }}>{video}</AbsoluteFill>;

  const titleCue: SubtitleCue[] = project.title ? [{ start: 0, end: durationInFrames / fps, text: project.title.text, style: project.title.style, use: "hook_title" }] : [];
  return (
    <AbsoluteFill>
      {frame}
      {project.title ? (
        <Sequence durationInFrames={durationInFrames} name="위 고정 제목">
          <StyledSubtitle style={project.title.style} text={project.title.text} color={project.title.color ?? project.color} use="hook_title" singleLine boilUses={pack.subtitles.boil_uses}
            position={pos.hook_title} scale={scales.hook_title} motionIn={pack.subtitles.title_motion ?? "wipe"} motionOut="cut" durationInFrames={durationInFrames} />
        </Sequence>
      ) : null}
      <SubtitleTrack cues={project.subtitles} colorByUse={colors} positions={pos} scales={scales} singleLineUses={pack.subtitles.single_line} boilUses={pack.subtitles.boil_uses} />
      {project.voice?.length ? <VoiceTrack clips={project.voice} /> : null}
      {project.sfx?.length ? <SfxTrack cues={project.sfx} /> : null}
      {project.autoSfx ? <AutoSfxTrack cues={[...titleCue, ...project.subtitles]} existing={project.sfx ?? []} /> : null}
      {project.autoSfx ? <CutSfxTrack spec={pack} clips={project.clips} /> : null}
      {/* 말 없는 영상은 자막이 나와도 음악을 줄이지 않는다(T4 시험 11/03) */}
      {project.bgm ? <AutoBgmTrack bgm={{ baseDb: pack.bgm.baseDb, duckDb: pack.bgm.duckDb, ...project.bgm }} cues={modeOf(project) === "music" ? [] : project.subtitles} durationInFrames={durationInFrames} /> : null}
    </AbsoluteFill>
  );
};
