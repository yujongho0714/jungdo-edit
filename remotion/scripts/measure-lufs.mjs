#!/usr/bin/env node
// BGM 음량 재기(통합 LUFS). 결과를 bgm.measuredLufs에 넣으면 BgmTrack이 normLufs(기본 -20)에 맞춘다.
//   node scripts/measure-lufs.mjs public/bgm/내음악.mp3
// 필요: ffmpeg
import { spawnSync } from "node:child_process";

const file = process.argv[2];
if (!file) { console.error("사용법: node scripts/measure-lufs.mjs <음원 파일>"); process.exit(1); }
const r = spawnSync("ffmpeg", ["-hide_banner", "-nostats", "-i", file, "-af", "loudnorm=print_format=json", "-f", "null", "-"], { encoding: "utf8" });
const m = r.stderr.match(/\{[\s\S]*?"input_i"[\s\S]*?\}/);
if (!m) { console.error("음량을 재지 못했습니다. ffmpeg가 설치돼 있는지 확인하세요.\n" + r.stderr.slice(-500)); process.exit(1); }
const j = JSON.parse(m[0]);
console.log(JSON.stringify({ measuredLufs: Number(j.input_i), truePeak: Number(j.input_tp) }));
