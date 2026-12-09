// 자막 하나: 디자인 시스템대로 한 번 그려 두고(캐시), 프레임마다 등장·퇴장 모션만 입힌다
import React, { useEffect, useRef, useState } from "react";
import { BOX_EVENT, type BoxEventDetail } from "./overlay";
import { cancelRender, continueRender, delayRender, Img, useCurrentFrame, useVideoConfig } from "remotion";
import { loadKit } from "./assets";
import { combine, emphasisPulse, type MotionFrame, MOTIONS_IN, MOTIONS_LOOP, MOTIONS_OUT, motionIn, motionOut, UNIT_MOTIONS } from "./motions";
import { type Rendered, renderSubtitle } from "./render";
import type { Use } from "./types";

type Shown = Rendered & { use: Use; urls: string[]; unitUrls?: string[][]; motion: { in: string; out: string; inFrames?: number; outFrames?: number }; pos: { x: number; y: number } };

const cache = new Map<string, Promise<Shown>>();

export type StyledSubtitleProps = {
  style: string; // 자막 id
  text?: string | null; // 없으면 디자인 예시 문구
  color?: string | null; // 색 선택지 id | "mono" | #RRGGBB
  /** 종류별 색(메인·서브 컬러). color가 없을 때 이 자막의 쓰임으로 고른다 */
  colorByUse?: Record<string, string | null>;
  use?: Use;
  position?: { x: number; y: number }; // 화면 비율(0~1), 자막 가운데
  /** 등장·퇴장 모션 이름(motions.ts: MOTIONS_IN 또는 단어·글자 단위 UNIT_MOTIONS). 없으면 자막 종류별 기본값 */
  motionIn?: string;
  /** 단어·글자 단위 모션에서 단위마다 시작 시간(문구 시작 기준 초) — 말하는 시간에 맞출 때 */
  unitTimes?: number[];
  motionOut?: string;
  /** 떠 있는 내내 반복하는 모션(MOTIONS_LOOP 이름) */
  motionLoop?: string;
  /** 크기 배율(팩마다 말자막을 작게 할 때 등). 기본 1 */
  scale?: number;
  /** 팩이 정한 종류별 위치·크기(position·scale을 직접 주면 그게 우선) */
  positionByUse?: Record<string, { x: number; y: number }>;
  scaleByUse?: Record<string, number>;
  /** 한 줄로만(자동 줄바꿈 끄기). 화면 폭(1000px)을 넘으면 자막 전체를 줄여 맞춘다 */
  /** 꿀렁임: 4프레임마다 가장자리를 다시 흔든다(손그림 라인 보일, 11/04 오디씨). 팩이 쓰임별로 켠다 */
  boil?: boolean | BoilSpec;
  boilUses?: string[];
  singleLine?: boolean;
  singleLineUses?: string[];
  /** 편집 화면: 이 자막이 project.json subtitles[]의 몇 번째인지(그려진 자리를 BOX_EVENT DOM 이벤트로 알린다) */
  cueIndex?: number;
  /** "artboard": 오디씨 PSD 위치 그대로(비교·검수용) */
  placement?: "position" | "artboard";
  durationInFrames?: number; // 퇴장 모션 계산용(Sequence 길이)
  animate?: boolean;
};

export type BoilSpec = { every?: number; amount?: number; size?: number };

export const StyledSubtitle: React.FC<StyledSubtitleProps> = ({ style, text = null, color = null, colorByUse, use, position, motionIn: mIn, motionOut: mOut, motionLoop: mLoop, unitTimes, scale, positionByUse, scaleByUse, singleLine, singleLineUses, cueIndex, placement = "position", durationInFrames, animate = true, boil, boilUses }) => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const um = mIn ? UNIT_MOTIONS[mIn] : undefined;
  const unitKind = um?.unit;
  const [shown, setShown] = useState<Shown | null>(null);
  const [handle] = useState(() => delayRender(`자막 그리기 ${style}`));

  useEffect(() => {
    const key = JSON.stringify([style, text, color, colorByUse, use, unitKind, singleLine, singleLineUses]);
    if (!cache.has(key)) {
      cache.set(key, (async () => {
        const kit = await loadKit();
        const sub = kit.doc.subtitles.find((s) => s.id === style);
        if (!sub) throw new Error(`자막 ${style}이 디자인 시스템에 없습니다`);
        const one = singleLine ?? (singleLineUses ?? []).includes(use ?? sub.uses[0]);
        const col = color ?? colorByUse?.[use ?? sub.uses[0]] ?? null;
        const r = await renderSubtitle(kit, sub, text, col, { units: unitKind, singleLine: one });
        // 그 자막의 첫 쓰임이면 자막에 정해진 값, 다른 쓰임으로 쓰면 그 종류의 기본값
        const u = use ?? sub.uses[0];
        const d = u !== sub.uses[0] ? kit.doc.use_defaults[u] ?? {} : { animation: sub.animation, position: sub.position };
        const a = d.animation ?? {};
        return {
          ...r,
          use: u,
          urls: r.layers.map((l) => l.canvas.toDataURL("image/png")),
          unitUrls: r.units?.map((u) => [...u.levels.map((l) => l.canvas.toDataURL("image/png")), ...(u.accent ? [u.accent.canvas.toDataURL("image/png")] : [])]),
          motion: { in: motionIn(a.in?.type, a.in?.from_scale), out: motionOut(a.out?.type), inFrames: a.in?.frames, outFrames: a.out?.frames },
          pos: d.position ?? { x: 0.5, y: 0.5 },
        };
      })());
    }
    cache.get(key)!.then((s) => { setShown(s); continueRender(handle); }).catch((e) => cancelRender(e));
  }, [style, text, color, colorByUse, use, unitKind, singleLine, singleLineUses, handle]);

  // 편집 화면에 그려진 자리를 DOM 이벤트로 알린다(자막 본체 영역, 효과 여백 제외)
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!shown || cueIndex === undefined || !rootRef.current) return;
    const kk = Math.min((width / 1080) * (scale ?? scaleByUse?.[shown.use] ?? 1), ((width / 1080) * 1000) / Math.max(1, shown.box[2] - shown.box[0]));
    const bw = (shown.box[2] - shown.box[0]) * kk, bh = (shown.box[3] - shown.box[1]) * kk;
    const pp = position ?? positionByUse?.[shown.use] ?? shown.pos;
    const detail: BoxEventDetail = { cueIndex, box: { left: pp.x * width - bw / 2, top: pp.y * height - bh / 2, w: bw, h: bh } };
    // 부모(편집 화면)의 리스너가 붙은 뒤에 알리도록 한 프레임 늦춘다(자식 효과가 부모 효과보다 먼저 돈다)
    const el = rootRef.current;
    const id = requestAnimationFrame(() => el.dispatchEvent(new CustomEvent(BOX_EVENT, { bubbles: true, detail })));
    return () => cancelAnimationFrame(id);
  }, [shown, cueIndex, width, height, scale, scaleByUse, position, positionByUse]);

  if (!shown) return null;
  const k0 = (width / 1080) * (scale ?? scaleByUse?.[shown.use] ?? 1); // 디자인은 가로 1080 기준
  // 화면 폭 1000px(가로 1080 기준)을 넘으면 자막 전체를 줄여 맞춘다
  const k = Math.min(k0, ((width / 1080) * 1000) / Math.max(1, shown.box[2] - shown.box[0]));
  const [ox, oy] = shown.origin;
  const bcx = (shown.box[0] + shown.box[2]) / 2, bcy = (shown.box[1] + shown.box[3]) / 2;
  const p = position ?? positionByUse?.[shown.use] ?? shown.pos;
  const left = placement === "artboard" ? ox * k : p.x * width - (bcx - ox) * k;
  const top = placement === "artboard" ? oy * k : p.y * height - (bcy - oy) * k;
  const w = shown.size[0] * k, h = shown.size[1] * k;
  const box = { w, h, cx: (bcx - ox) * k, cy: (bcy - oy) * k, top: (shown.box[1] - oy) * k, left, screenH: height };

  const outFrame = (): MotionFrame => {
    const nameOut = mOut ?? shown.motion.out;
    const mo = MOTIONS_OUT[nameOut];
    const n = (mOut ? undefined : shown.motion.outFrames) ?? mo?.frames ?? 0;
    return mo && n && durationInFrames ? mo.at(frame - (durationInFrames - n), n, box) : {};
  };
  const inFrame = (name: string, frames?: number): MotionFrame => {
    const mi = MOTIONS_IN[name];
    return mi ? mi.at(frame, frames ?? mi.frames, box) : {};
  };

  // 단위 모드: 박스는 base 모션, 글자는 단위마다. 단위 모드가 아니면 자막 전체에 모션
  const units = shown.units;
  let mf: MotionFrame = {};
  let baseMf: MotionFrame = {};
  if (animate) {
    if (units && um) {
      baseMf = inFrame(um.base);
      mf = outFrame();
    } else {
      const nameIn = mIn && MOTIONS_IN[mIn] ? mIn : shown.motion.in;
      mf = combine(inFrame(nameIn, mIn ? undefined : shown.motion.inFrames), outFrame());
    }
    // 유지 모션: 등장이 끝난 뒤부터 반복
    const lp = mLoop ? MOTIONS_LOOP[mLoop] : undefined;
    if (lp) {
      const inLen = units && um ? MOTIONS_IN[um.base]?.frames ?? 0 : MOTIONS_IN[mIn && MOTIONS_IN[mIn] ? mIn : shown.motion.in]?.frames ?? 0;
      const lf = Math.max(0, frame - inLen);
      const loopMf = lp.at(lf, lp.frames, box);
      if (units && um) baseMf = combine(baseMf, loopMf);
      mf = combine(mf, loopMf);
    }
  }
  const css = (m: MotionFrame, ox0: number, oy0: number, originTop?: number): React.CSSProperties => {
    const sx = m.sx ?? 1, sy = m.sy ?? sx;
    const filters = [m.blur ? `blur(${m.blur}px)` : "", m.brightness && m.brightness !== 1 ? `brightness(${m.brightness})` : ""].filter(Boolean).join(" ");
    return {
      opacity: m.opacity ?? 1,
      transform: `translate(${m.x ?? 0}px, ${m.y ?? 0}px) scale(${sx}, ${sy}) rotate(${m.rot ?? 0}deg)`,
      transformOrigin: m.origin === "top" && originTop !== undefined ? `${ox0}px ${originTop}px` : `${ox0}px ${oy0}px`,
      filter: filters || undefined, clipPath: m.clip,
    };
  };

  const layerImg = (i: number) => {
    const l = shown.layers[i];
    const extra = mf.layer ? mf.layer(l.role) : units && um ? css(baseMf, box.cx, box.cy, box.top) : {};
    return <Img key={`l${i}`} src={shown.urls[i]} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", mixBlendMode: l.blend === "multiply" ? "multiply" : "normal", ...extra }} />;
  };

  // 단위 시작 프레임
  let emphOrder = 0;
  const unitStart = units?.map((u, i) => {
    if (unitTimes?.[i] !== undefined) return Math.round(unitTimes[i] * fps);
    if (um && um.stagger) return um.delay + i * um.stagger;
    if (u.emph && !unitTimes) return 6 + 8 * emphOrder++; // 강조 단어 색 바뀜: 자막이 나온 뒤 차례로
    return 0;
  });
  const unitStyle = (i: number): React.CSSProperties => {
    const u = units![i];
    let m: MotionFrame = um && animate ? um.at(frame - unitStart![i], um.frames, i) : {};
    if (u.emph && animate && (!um || mIn === "emphasis")) m = combine(m, { sx: emphasisPulse(frame - unitStart![i]) });
    return css(m, u.center[0] * k, u.center[1] * k);
  };
  const accentOn = (i: number) => !animate || frame >= unitStart![i];
  const pos = (c: HTMLCanvasElement, x: number, y: number): React.CSSProperties => ({ position: "absolute", left: x * k, top: y * k, width: c.width * k, height: c.height * k });

  const nLevels = units?.[0]?.levels.length ?? 0;
  // 꿀렁임: 잡음으로 가장자리를 밀고, 잡음 씨앗을 every프레임마다 바꾼다
  const useBoil = animate && (typeof boil === "boolean" ? boil : !!boil || (boilUses ?? []).includes(use ?? ""));
  const bs: BoilSpec = typeof boil === "object" ? boil : {};
  const boilId = `boil-${cueIndex ?? 0}-${style}`;
  const boilSeed = (Math.floor(frame / (bs.every ?? 4)) * 7919 + (cueIndex ?? 0) * 131) % 1000;
  const base = css(mf, box.cx, box.cy, box.top);
  const rootStyle: React.CSSProperties = { position: "absolute", left, top, width: w, height: h, ...base, filter: useBoil ? [`url(#${boilId})`, base.filter].filter(Boolean).join(" ") : base.filter };
  // 색상 닷지 광선(10/23 흰 글자 자막): 자막 묶음은 모션 때문에 따로 떨어진 층이라 그 안에서는 아래 영상과 섞이지 않는다
  // → 묶음 바깥 형제로 같은 자리·같은 움직임을 주고 mix-blend-mode: color-dodge로 영상 위에 겹친다
  const dodge = shown.layers.map((l, i) => (l.blend === "color-dodge" ? <Img key={`d${i}`} src={shown.urls[i]} style={{ ...rootStyle, mixBlendMode: "color-dodge" }} /> : null));
  return (
    <>
    {useBoil ? (
      <svg width={0} height={0} style={{ position: "absolute" }}>
        <filter id={boilId} x="-5%" y="-5%" width="110%" height="110%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency={1 / ((bs.size ?? 50) * (width / 1080))} numOctaves={1} seed={boilSeed} />
          <feDisplacementMap in="SourceGraphic" scale={(bs.amount ?? 8) * (width / 1080)} xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
    ) : null}
    {dodge}
    <div ref={rootRef} style={rootStyle}>
      {shown.layers.map((l, i) => (l.role === "base" && l.blend !== "color-dodge" ? layerImg(i) : null))}
      {units
        ? Array.from({ length: nLevels }, (_, L) => units.map((u, i) => {
          const lv = u.levels[L];
          const isFill = L === nLevels - 1;
          return (
            <div key={`u${L}-${i}`} style={{ position: "absolute", inset: 0, ...unitStyle(i) }}>
              <Img src={shown.unitUrls![i][L]} style={pos(lv.canvas, lv.x, lv.y)} />
              {isFill && u.accent ? <Img src={shown.unitUrls![i][nLevels]} style={{ ...pos(u.accent.canvas, u.accent.x, u.accent.y), opacity: accentOn(i) ? 1 : 0 }} /> : null}
            </div>
          );
        }))
        : shown.layers.map((l, i) => (l.role === "text" && l.blend !== "color-dodge" ? layerImg(i) : null))}
      {shown.layers.map((l, i) => (l.role === "deco" && l.blend !== "color-dodge" ? layerImg(i) : null))}
    </div>
    </>
  );
};
