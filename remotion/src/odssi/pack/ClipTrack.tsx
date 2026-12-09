// 영상 조각 트랙: 컷·전환(화이트 플래시, 휙, 디졸브)·줌(느린 푸시인, 짧은 줌인, 아주 느린 줌)·하이라이트 번짐
import React from "react";
import { AbsoluteFill, Easing, interpolate, OffthreadVideo, Sequence, useCurrentFrame, useVideoConfig } from "remotion";
import { mediaUrl } from "../assets";
import type { Clip, PackSpec, Transition } from "./types";

const sec = (s: number, fps: number) => Math.round(s * fps);

/** 조각마다 타임라인 시작 초(start가 없으면 앞 조각 바로 뒤) */
export function placeClips(clips: Clip[]): (Clip & { start: number })[] {
  let t = 0;
  return clips.map((c) => {
    const start = c.start ?? t;
    t = start + (c.to - c.from);
    return { ...c, start };
  });
}

/** i번째 조각이 들어올 때의 전환 */
export function transitionOf(spec: PackSpec["transition"], clips: Clip[], i: number): Transition {
  if (clips[i].transitionIn) return clips[i].transitionIn!;
  if (i === 0) return "cut";
  const ev = spec.accent_every;
  if (spec.accent?.length && ev && i % ev === 0) return spec.accent[(i / ev - 1) % spec.accent.length];
  return spec.main;
}

const ClipView: React.FC<{ clip: Clip; len: number; tIn: Transition; tOut: Transition; n: number; zoom: PackSpec["zoom"]; halation: number }> = ({ clip, len, tIn, tOut, n, zoom, halation }) => {
  const f = useCurrentFrame();
  const { fps, width } = useVideoConfig();
  let scale = 1;
  if (zoom.type === "pushin" || zoom.type === "drift") scale = interpolate(f, [0, len], [zoom.from ?? 1, zoom.to ?? 1.04], { extrapolateRight: "clamp" });
  if (zoom.type === "pulse") scale = interpolate(f, [0, zoom.frames ?? 5], [zoom.from ?? 1, zoom.to ?? 1.06], { extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  let x = 0, opacity = 1;
  if (tIn === "dissolve") opacity = interpolate(f, [0, n], [0, 1], { extrapolateRight: "clamp" });
  if (tIn === "whoosh") x = interpolate(f, [0, n], [width, 0], { extrapolateRight: "clamp", easing: Easing.out(Easing.cubic) });
  if (tOut === "whoosh" && f >= len) x = interpolate(f, [len, len + n], [0, -width], { extrapolateLeft: "clamp", easing: Easing.in(Easing.cubic) });
  const video = (style: React.CSSProperties = {}) => (
    <OffthreadVideo src={mediaUrl(clip.src)} startFrom={sec(clip.from, fps)} muted={clip.muted} style={{ width: "100%", height: "100%", objectFit: "cover", ...style }} />
  );
  return (
    <AbsoluteFill style={{ opacity, transform: `translateX(${x}px) scale(${scale})` }}>
      {video()}
      {halation > 0 ? (
        // 하이라이트 번짐: 밝은 곳만 퍼지도록 흐리게 한 같은 영상을 '스크린'으로 얹는다
        <AbsoluteFill style={{ mixBlendMode: "screen", opacity: halation }}>{video({ filter: "blur(18px) brightness(1.15) contrast(1.6)" })}</AbsoluteFill>
      ) : null}
    </AbsoluteFill>
  );
};

/** 화이트 플래시: 컷 직전 1프레임부터 n프레임 동안 하얗게 번쩍 */
const Flash: React.FC<{ n: number }> = ({ n }) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [0, 1, 1 + n], [0.6, 1, 0], { extrapolateRight: "clamp" });
  return <AbsoluteFill style={{ background: "#fff", opacity: o }} />;
};

export const ClipTrack: React.FC<{ clips: Clip[]; spec: PackSpec; muted?: boolean; zoom?: boolean }> = ({ clips, spec, muted = false, zoom = true }) => {
  const { fps } = useVideoConfig();
  const placed = placeClips(clips);
  const n = spec.transition.frames || 6;
  return (
    <AbsoluteFill>
      {placed.map((c, i) => {
        const tIn = transitionOf(spec.transition, clips, i);
        const tOut = i + 1 < placed.length ? transitionOf(spec.transition, clips, i + 1) : "cut";
        // 시작·끝 프레임을 각각 반올림해 길이를 낸다(길이만 반올림하면 조각 사이에 빈 프레임이 생긴다, T4 시험 11/03)
        const from = sec(c.start, fps);
        const len = sec(c.start + (c.to - c.from), fps) - from;
        const extend = tOut === "dissolve" || tOut === "whoosh" ? n : 0; // 다음 조각이 겹쳐 들어오는 동안 아래에 남는다
        return (
          <Sequence key={i} from={from} durationInFrames={len + extend} name={`조각 ${i + 1} ${c.src.split("/").pop()}`}>
            <ClipView clip={{ ...c, muted: muted || c.muted }} len={len} tIn={tIn} tOut={tOut} n={n} zoom={zoom ? spec.zoom : { type: "none" }} halation={spec.look.halation} />
          </Sequence>
        );
      })}
      {placed.map((c, i) =>
        transitionOf(spec.transition, clips, i) === "flash" ? (
          <Sequence key={`f${i}`} from={Math.max(0, sec(c.start, fps) - 1)} durationInFrames={n + 2} name="화이트 플래시">
            <Flash n={n} />
          </Sequence>
        ) : null,
      )}
    </AbsoluteFill>
  );
};
