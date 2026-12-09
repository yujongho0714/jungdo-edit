// 편집 데이터(project.json)의 subtitles·sfx·bgm을 그대로 받는 트랙 — 오디워크룸 광고 편집기와 같은 형식
import React, { useEffect, useState } from "react";
import { Audio, cancelRender, continueRender, delayRender, interpolate, Sequence, useVideoConfig } from "remotion";
import { DEFAULT_PATHS, loadKit, mediaUrl } from "./assets";
import { StyledSubtitle } from "./StyledSubtitle";
import type { BgmSpec, SfxCue, SubtitleCue, Tier, Use } from "./types";

const dbToGain = (db: number) => 10 ** (db / 20);
const sec = (s: number, fps: number) => Math.round(s * fps);

/**
 * 자막 트랙: 문구마다 자막 하나. color가 없으면 defaultColor(사용자가 처음 고른 색).
 * positions·scales: 팩이 정한 종류별 위치·크기(문구에 position·scale이 있으면 그게 우선)
 */
export const SubtitleTrack: React.FC<{ cues: SubtitleCue[]; defaultColor?: string | null; colorByUse?: Record<string, string | null>; positions?: Record<string, { x: number; y: number }>; scales?: Record<string, number>; singleLineUses?: string[]; boilUses?: string[] }> = ({ cues, defaultColor = null, colorByUse, positions, scales, singleLineUses, boilUses }) => {
  const { fps } = useVideoConfig();
  return (
    <>
      {cues.map((c, i) => {
        const dur = Math.max(1, sec(c.end, fps) - sec(c.start, fps));
        return (
          <Sequence key={i} from={sec(c.start, fps)} durationInFrames={dur} name={`${c.style} ${c.text.slice(0, 12)}`}>
            <StyledSubtitle style={c.style} text={c.text} color={c.color ?? (colorByUse ? null : defaultColor)} colorByUse={colorByUse} use={c.use} position={c.position} scale={c.scale} positionByUse={positions} scaleByUse={scales} singleLineUses={singleLineUses} boilUses={boilUses} boil={c.boil} cueIndex={i} motionIn={c.motionIn} motionLoop={c.motionLoop} motionOut={c.motionOut} unitTimes={c.unitTimes} durationInFrames={dur} />
          </Sequence>
        );
      })}
    </>
  );
};

/** 효과음 이름(ui_pop_02) 또는 경로 → URL */
export function sfxUrl(src: string) {
  if (/^(https?:|data:|blob:|\/)/.test(src) || /\.(wav|mp3|m4a|ogg)$/i.test(src)) return mediaUrl(src);
  return mediaUrl(`${DEFAULT_PATHS.sfx}${src}.wav`);
}

let indexPromise: Promise<Record<string, number>> | null = null;
/** 효과음 목록(파일 이름 → 채널 수). npm run sync가 만든다 */
export function loadSfxIndex() {
  indexPromise ??= fetch(mediaUrl(`${DEFAULT_PATHS.sfx}index.json`)).then((r) => r.json());
  return indexPromise;
}

// Remotion은 모노 소리를 스테레오로 펼칠 때 채널마다 -3dB로 낮춘다. 툴킷 효과음은 피크를 맞춰 둔 모노라 그만큼 되돌린다
const MONO_COMP_DB = 3.01;

/** 툴킷 효과음은 등급별 음량이 이미 들어가 있다. 등급 값은 추가 조정용(기본 0dB) */
export const SfxTrack: React.FC<{ cues: SfxCue[]; tierDb?: Partial<Record<Tier, number>> }> = ({ cues, tierDb = {} }) => {
  const { fps } = useVideoConfig();
  const [index, setIndex] = useState<Record<string, number> | null>(null);
  const [h] = useState(() => delayRender("효과음 목록"));
  useEffect(() => { loadSfxIndex().then((i) => { setIndex(i); continueRender(h); }).catch((e) => cancelRender(e)); }, [h]);
  if (!index) return null;
  return (
    <>
      {cues.map((c, i) => {
        const mono = index[`${c.src}.wav`] === 1 ? MONO_COMP_DB : 0;
        return (
          <Sequence key={i} from={sec(c.start, fps)} name={`효과음 ${c.src}`} layout="none">
            <Audio src={sfxUrl(c.src)} volume={dbToGain(mono + (tierDb[c.tier ?? "normal"] ?? 0) + (c.volumeDb ?? 0))} />
          </Sequence>
        );
      })}
    </>
  );
};

/**
 * 자막 종류별 기본 효과음을 붙인다(디자인 시스템 use_defaults.sfx). 말자막은 붙이지 않는다.
 * 같은 소리가 반복되면 기계 같아서 변형(_01, _02 …)을 돌려 쓴다. 이미 적힌 효과음과 0.15초 안에 겹치면 건너뛴다.
 */
export async function autoSfx(cues: SubtitleCue[], existing: SfxCue[] = []): Promise<SfxCue[]> {
  const kit = await loadKit();
  const index = Object.keys(await loadSfxIndex());
  const turn: Record<string, number> = {};
  const out: SfxCue[] = [];
  for (const c of cues) {
    const sub = kit.doc.subtitles.find((s) => s.id === c.style);
    const use: Use | undefined = c.use ?? sub?.uses[0];
    // 그 자막의 첫 쓰임이면 자막에 정해진 소리, 다른 쓰임이면 그 종류의 기본 소리
    if (existing.some((e) => Math.abs(e.start - c.start) < 0.15)) continue;
    // 자막에 직접 정한 효과음(null이면 없음)이 먼저, 없으면 종류 기본값. 종류 이름(ui_pop)이면 변형을 돌려 쓰고, 파일 이름(ui_pop_02)이면 그대로
    const name = c.sfx !== undefined ? c.sfx : !use ? undefined : use === sub?.uses[0] ? sub?.sfx?.in : kit.doc.use_defaults[use]?.sfx?.in;
    if (!name) continue;
    if (index.includes(name + ".wav")) { out.push({ src: name, start: c.start, tier: "normal" }); continue; }
    const variants = index.filter((f) => f.startsWith(name + "_")).sort();
    if (!variants.length) continue;
    const n = turn[name] ?? 0;
    turn[name] = n + 1;
    out.push({ src: variants[n % variants.length].replace(/\.wav$/, ""), start: c.start, tier: "normal" });
  }
  return out;
}

/** autoSfx를 컴포넌트로: 자막 cues에 맞춰 효과음을 붙여 재생 */
export const AutoSfxTrack: React.FC<{ cues: SubtitleCue[]; existing?: SfxCue[] }> = ({ cues, existing = [] }) => {
  const [sfx, setSfx] = useState<SfxCue[] | null>(null);
  const [h] = useState(() => delayRender("자동 효과음"));
  useEffect(() => { autoSfx(cues, existing).then((s) => { setSfx(s); continueRender(h); }).catch((e) => cancelRender(e)); }, [cues, existing, h]);
  return sfx ? <SfxTrack cues={sfx} /> : null;
};

/**
 * BGM: 음량 맞추기(normLufs - measuredLufs) + 기본 음량(baseDb) + 말할 때 낮추기(duckDb) + 페이드.
 * duckRanges: 말하는 구간(초). 없으면 낮추지 않는다. 말자막 cues에서 만들려면 speechRanges() 사용.
 */
export const BgmTrack: React.FC<{ bgm: BgmSpec; durationInFrames: number; duckRanges?: [number, number][] }> = ({ bgm, durationInFrames, duckRanges = [] }) => {
  const { fps } = useVideoConfig();
  const norm = bgm.measuredLufs !== undefined ? (bgm.normLufs ?? -20) - bgm.measuredLufs : 0;
  const base = norm + (bgm.baseDb ?? -6);
  const duck = bgm.duckDb ?? -13;
  const fi = sec(bgm.fadeIn ?? 1.2, fps), fo = sec(bgm.fadeOut ?? 1.0, fps);
  const attack = sec(0.15, fps), release = sec(0.3, fps);
  const volume = (f: number) => {
    let d = 0;
    for (const [s, e] of duckRanges) {
      const a = sec(s, fps), b = sec(e, fps);
      const v = interpolate(f, [a - attack, a, b, b + release], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
      d = Math.max(d, v);
    }
    const fade = Math.min(interpolate(f, [0, Math.max(1, fi)], [0, 1], { extrapolateRight: "clamp" }), interpolate(f, [durationInFrames - Math.max(1, fo), durationInFrames], [1, 0], { extrapolateLeft: "clamp" }));
    return dbToGain(base + duck * d) * fade;
  };
  return <Audio src={mediaUrl(bgm.src)} volume={volume} startFrom={sec(bgm.startFrom ?? 0, fps)} loop />;
};

/** 말자막 구간(초) — BGM 낮추기용 */
export async function speechRanges(cues: SubtitleCue[]): Promise<[number, number][]> {
  const kit = await loadKit();
  return cues.filter((c) => (c.use ?? kit.doc.subtitles.find((s) => s.id === c.style)?.uses[0]) === "speech").map((c) => [c.start, c.end]);
}

/** BGM + 말자막 구간에서 자동으로 낮추기 */
export const AutoBgmTrack: React.FC<{ bgm: BgmSpec; cues: SubtitleCue[]; durationInFrames: number }> = ({ bgm, cues, durationInFrames }) => {
  const [ranges, setRanges] = useState<[number, number][] | null>(null);
  const [h] = useState(() => delayRender("BGM 낮출 구간"));
  useEffect(() => { speechRanges(cues).then((r) => { setRanges(r); continueRender(h); }).catch((e) => cancelRender(e)); }, [cues, h]);
  return ranges ? <BgmTrack bgm={bgm} durationInFrames={durationInFrames} duckRanges={ranges} /> : null;
};
