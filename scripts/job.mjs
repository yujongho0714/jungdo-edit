#!/usr/bin/env node
// 무비앱이 맡긴 편집 한 건 처리
//  입력: 환경변수 JOB (JSON) — 무비앱이 보냄
//  {
//    token: Firebase 로그인 토큰(1시간짜리, 영상 받기·올리기용),
//    bucket: "jungdo-attend-c2f06.firebasestorage.app",
//    out: "edits/<요청번호>.mp4"      ← 결과를 올릴 곳
//    kind: "vault" | "kakao" | "shorts",
//    design: "cute" | "emotional" | "minimal", color: "yellow", color2: "coral",
//    sound: "bgm" | "orig",            ← 태권도·심사는 bgm(원래 소리 끔), 줄넘기는 orig
//    title: "김도아\n노란띠 승급심사",  ← 첫 장면 큰 제목 (없으면 생략)
//    point: "기합 최고!",               ← (선택) 중간 포인트 자막
//    clips: [{ path: "videos/…/a.mp4" | url | "test:", s: 0, e: 12000, cuts: [[3000,4000]] }]  (ms)
//  }
//  결과: out 에 mp4, out + ".json" 에 상태 {ok, sec, msg}
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync, existsSync, statSync } from "node:fs";
import { join, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const RM = join(ROOT, "remotion");
const PUB = join(RM, "public");
const job = JSON.parse(process.env.JOB || "{}");
const t0 = Date.now();
const log = (...a) => console.log("[편집]", ...a);

const BGM = [
  "https://cdn.pixabay.com/download/audio/2025/06/04/audio_006b741f2d.mp3",
  "https://cdn.pixabay.com/download/audio/2025/06/04/audio_d149c69ea9.mp3",
  "https://cdn.pixabay.com/download/audio/2025/06/12/audio_04a2db9015.mp3",
  "https://cdn.pixabay.com/download/audio/2026/03/12/audio_bea8e8877a.mp3",
  "https://cdn.pixabay.com/download/audio/2026/10/04/audio_46874f005e.mp3",
  "https://cdn.pixabay.com/download/audio/2026/10/11/audio_8ffd879474.mp3",
];

const enc = (p) => encodeURIComponent(p);
const storageUrl = (p) => `https://firebasestorage.googleapis.com/v0/b/${job.bucket}/o/${enc(p)}`;

async function download(url, file, auth) {
  const r = await fetch(url, { headers: auth ? { Authorization: "Firebase " + job.token } : {} });
  if (!r.ok) throw new Error(`받기 실패 ${r.status} ${url.slice(0, 120)}`);
  writeFileSync(file, Buffer.from(await r.arrayBuffer()));
}

// 영상함 영상을 꾸민 영상으로 바꿔 넣을 때: 원래 정보(내려받기 이름·아이 이름·종류)를 그대로 두고 decor=1 표시
async function uploadKeep(path, buf, meta) {
  const boundary = "jde" + Date.now();
  const m = { name: path, contentType: "video/mp4", ...(meta.contentDisposition ? { contentDisposition: meta.contentDisposition } : {}), metadata: { ...(meta.metadata || {}), decor: "1" } };
  const body = Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Type: application/json; charset=utf-8\r\n\r\n${JSON.stringify(m)}\r\n--${boundary}\r\nContent-Type: video/mp4\r\n\r\n`),
    buf, Buffer.from(`\r\n--${boundary}--\r\n`)]);
  const r = await fetch(`https://firebasestorage.googleapis.com/v0/b/${job.bucket}/o?name=${enc(path)}`, {
    method: "POST", headers: { Authorization: "Firebase " + job.token, "X-Goog-Upload-Protocol": "multipart", "Content-Type": "multipart/related; boundary=" + boundary }, body,
  });
  if (!r.ok) throw new Error(`바꿔 넣기 실패 ${r.status} ${await r.text()}`);
}

async function upload(path, buf, type) {
  if (!job.token || !job.bucket) { writeFileSync(join(ROOT, "out", path.replace(/\//g, "_")), buf); return; }
  const r = await fetch(`https://firebasestorage.googleapis.com/v0/b/${job.bucket}/o?uploadType=media&name=${enc(path)}`, {
    method: "POST", headers: { Authorization: "Firebase " + job.token, "Content-Type": type }, body: buf,
  });
  if (!r.ok) throw new Error(`올리기 실패 ${r.status} ${await r.text()}`);
}

const probe = (f) => {
  const j = JSON.parse(execFileSync("ffprobe", ["-v", "error", "-print_format", "json", "-show_streams", "-show_format", f]).toString());
  const v = j.streams.find((s) => s.codec_type === "video") || {};
  let w = v.width, h = v.height;
  const rot = Math.abs(Number((v.side_data_list || []).find((d) => d.rotation !== undefined)?.rotation ?? v.tags?.rotate ?? 0));
  if (rot === 90 || rot === 270) [w, h] = [h, w];
  return { w, h, dur: Number(j.format.duration) || 0, audio: j.streams.some((s) => s.codec_type === "audio") };
};

async function main() {
  // 영상함 영상 꾸미기(inplace): 이미 꾸민 영상이면 다시 안 함
  let keepMeta = null;
  if (job.inplace && job.clips?.[0]?.path) {
    const r = await fetch(storageUrl(job.clips[0].path), { headers: { Authorization: "Firebase " + job.token } });
    if (!r.ok) throw new Error("영상함 영상 정보를 못 읽었어요 " + r.status);
    keepMeta = await r.json();
    if (keepMeta.metadata?.decor === "1") { log("이미 꾸민 영상이에요 - 건너뜀"); return; }
  }
  mkdirSync(join(PUB, "proxy"), { recursive: true });
  mkdirSync(join(PUB, "bgm"), { recursive: true });
  mkdirSync(join(ROOT, "out"), { recursive: true });
  const clips = [];
  let vertical = 0, horizontal = 0;
  for (let i = 0; i < (job.clips || []).length; i++) {
    const c = job.clips[i];
    const raw = join(ROOT, "out", `src${i}.mp4`);
    if (c.path === "test:" || c.url === "test:") {
      execFileSync("ffmpeg", ["-v", "error", "-y", "-f", "lavfi", "-i", "testsrc2=s=1080x1920:r=30:d=12", "-f", "lavfi", "-i", "sine=f=330:d=12", "-shortest", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-c:a", "aac", raw]);
    } else if (c.url) await download(c.url, raw, false);
    else await download(storageUrl(c.path) + "?alt=media", raw, true);
    const info = probe(raw);
    if (c.crop) { const [, , w, h] = String(c.crop).split(",").map(Number); info.w *= w; info.h *= h; }
    info.w >= info.h ? horizontal++ : vertical++;
    // 편집기용 사본: 30fps 고정 · 긴 변 1920 이하 · 회전 정리 · 일반 색(HDR → SDR)
    const px = `proxy/c${i}.mp4`;
    execFileSync("ffmpeg", ["-v", "error", "-y", "-i", raw,
      "-vf", (c.crop ? (() => { const [x, y, w, h] = String(c.crop).split(",").map(Number); return `crop=trunc(iw*${w}/2)*2:trunc(ih*${h}/2)*2:trunc(iw*${x}):trunc(ih*${y}),`; })() : "") + "scale='if(gt(iw,ih),min(1920,iw),-2)':'if(gt(iw,ih),-2,min(1920,ih))',fps=30,format=yuv420p",
      "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-c:a", "aac", "-ar", "48000", "-ac", "2", join(PUB, px)]);
    const dur = info.dur * 1000;
    const s = Math.max(0, c.s || 0), e = Math.min(dur, c.e > 0 ? c.e : dur);
    // 자른 구간(cuts)을 빼고 남는 조각들 → 편집기 조각으로
    const cuts = (c.cuts || []).filter((x) => x[1] > x[0]).sort((a, b) => a[0] - b[0]);
    let cur = s;
    const pieces = [];
    for (const [a, z] of cuts) { if (a > cur + 100) pieces.push([cur, Math.min(a, e)]); cur = Math.max(cur, z); }
    if (e > cur + 100) pieces.push([cur, e]);
    const trimmed = (c.s || 0) > 0 || (c.e > 0 && c.e < dur - 50) || cuts.length > 0;
    if (job.kind === "shorts" && !trimmed) pieces.splice(0, pieces.length, [Math.min(1000, dur / 3), Math.min(dur, Math.min(1000, dur / 3) + 4000)]);
    pieces.forEach(([a, z], k) => clips.push({ src: px, from: a / 1000, to: z / 1000, muted: job.sound !== "orig", trimmed: true, ...(k > 0 ? { transitionIn: "cut" } : {}) }));
  }
  if (!clips.length) throw new Error("영상이 없어요");
  const total = clips.reduce((t, c) => t + (c.to - c.from), 0);

  // 홍보 쇼츠: 구간을 안 정한 영상은 1초부터 4초만
  if (job.kind === "shorts") for (const c of clips) if (c.to - c.from > 6 && !c.trimmed) c.to = Math.min(c.to, c.from + 4);
  const total2 = clips.reduce((t, c) => t + (c.to - c.from), 0);
  // 자막: 첫 장면 큰 제목 + (선택) 포인트
  const design = job.design || "cute";
  const picks = JSON.parse(readFileSync(join(ROOT, "packs", "designs", design, "design.json"), "utf8")).subtitles.picks;
  const subtitles = [];
  if (job.title) subtitles.push({ start: 0.15, end: Math.min(3.2, total2 - 0.2), text: job.title, style: picks.hook_title[0], use: "hook_title" });
  if (job.point && total2 > 5) subtitles.push({ start: Math.min(total2 - 2.5, 3.6), end: Math.min(total2 - 0.3, 5.8), text: job.point, style: picks.point[0], use: "point" });

  // 배경음악 (원래 소리 끈 영상만)
  let bgm = null;
  if (job.sound !== "orig") {
    const url = BGM[Math.floor(Math.random() * BGM.length)];
    const f = join(PUB, "bgm", "song.mp3");
    try {
      await download(url, f, false);
      const m = JSON.parse(execFileSync("node", [join(RM, "scripts", "measure-lufs.mjs"), f]).toString());
      bgm = { src: "bgm/song.mp3", measuredLufs: m.measuredLufs, baseDb: -4, fadeIn: 0.6, fadeOut: 1.2 };
    } catch (e) { log("배경음악 못 받음:", e.message); }
  }

  const project = {
    layout: horizontal > vertical ? "info" : "vertical", design, color: job.color || "yellow", color2: job.color2 || "coral",
    mode: "music", clips, subtitles, sfx: [], bgm, title: horizontal > vertical && job.title ? { text: job.title.replace(/\n/g, " "), style: picks.fixed_title[0] } : null,
    autoSfx: true,
  };
  writeFileSync(join(ROOT, "out", "project.json"), JSON.stringify(project, null, 1));
  log("편집 시작", JSON.stringify({ clips: clips.length, total: total.toFixed(1), layout: project.layout, design }));
  const r = spawnSync("npx", ["remotion", "render", "Edit", join(ROOT, "out", "result.mp4"), `--props=${join(ROOT, "out", "project.json")}`, "--concurrency=2", "--crf=23"], { cwd: RM, stdio: "inherit" });
  if (r.status !== 0) throw new Error("편집 실패");
  const buf = readFileSync(join(ROOT, "out", "result.mp4"));
  log("결과", (buf.length / 1e6).toFixed(1) + "MB");
  if (keepMeta) { await uploadKeep(job.out, buf, keepMeta); return; }
  await upload(job.out || "edits/test.mp4", buf, "video/mp4");
  await upload((job.out || "edits/test.mp4") + ".json", Buffer.from(JSON.stringify({ ok: true, sec: Math.round((Date.now() - t0) / 1000), mb: +(buf.length / 1e6).toFixed(1) })), "application/json");
}

main().catch(async (e) => {
  console.error("[편집 실패]", e.message);
  if (job.inplace) process.exit(1);
  try { await upload((job.out || "edits/test.mp4") + ".json", Buffer.from(JSON.stringify({ ok: false, msg: e.message })), "application/json"); } catch {}
  process.exit(1);
});
