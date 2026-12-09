// 색감: CSS 필터 + 블랙 띄우기 + 필름 그레인. 하이라이트 번짐은 ClipTrack이 조각마다 그린다
import React, { useEffect, useRef } from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import type { PackSpec } from "./types";

/** 프레임마다 다른 고운 그레인(같은 프레임은 항상 같은 무늬) */
const Grain: React.FC<{ amount: number }> = ({ amount }) => {
  const frame = useCurrentFrame();
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const g = c.getContext("2d")!;
    const img = g.createImageData(c.width, c.height);
    let s = (frame * 2654435761) >>> 0;
    for (let i = 0; i < img.data.length; i += 4) {
      s = (s * 1664525 + 1013904223) >>> 0;
      const v = 128 + ((s >>> 24) - 128) * 0.9;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }, [frame]);
  return <canvas ref={ref} width={540} height={960} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", mixBlendMode: "overlay", opacity: amount * 2.2 }} />;
};

export const Look: React.FC<{ look: PackSpec["look"]; children: React.ReactNode }> = ({ look, children }) => (
  <AbsoluteFill>
    <AbsoluteFill style={{ filter: look.filter && look.filter !== "none" ? look.filter : undefined }}>{children}</AbsoluteFill>
    {look.lift ? <AbsoluteFill style={{ background: look.lift, mixBlendMode: "lighten" }} /> : null}
    {look.grain > 0 ? <Grain amount={look.grain} /> : null}
  </AbsoluteFill>
);
