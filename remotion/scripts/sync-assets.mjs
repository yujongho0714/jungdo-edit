#!/usr/bin/env node
// 팩 자산을 Remotion public 폴더로 모은다 (사용자의 클로드가 편집 전에 한 번 실행)
//
//   node scripts/sync-assets.mjs                       자막·색 선택지·효과음 복사 + 서체 받기
//   node scripts/sync-assets.mjs --accept-conditional  조건부 서체도 받기(조건은 화면에 출력)
//
// 결과
//   public/odssi/subtitles/   subtitles.json + assets/ (자막 디자인 시스템)
//   public/odssi/color_presets.json
//   public/odssi/sfx/         효과음 WAV
//   public/fonts/             서체(install_fonts.mjs) + installed.json
// 자동으로 못 받는 서체는 받는 곳이 출력된다. 받아서 public/fonts/<서체 id>/에 넣고 다시 실행하면 원본으로 쓴다.
import { execFileSync } from "node:child_process";
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(HERE, "..", "..");
const PUB = resolve(HERE, "..", "public");
const COMMON = join(ROOT, "packs", "_common");

mkdirSync(join(PUB, "odssi"), { recursive: true });
cpSync(join(COMMON, "subtitles", "subtitles.json"), join(PUB, "odssi", "subtitles", "subtitles.json"));
cpSync(join(COMMON, "subtitles", "assets"), join(PUB, "odssi", "subtitles", "assets"), { recursive: true });
cpSync(join(COMMON, "color_presets.json"), join(PUB, "odssi", "color_presets.json"));
cpSync(join(ROOT, "sfx", "files"), join(PUB, "odssi", "sfx"), { recursive: true });
// 효과음 목록: 파일 이름 → 채널 수(자동 효과음이 변형을 돌려 쓰고, 모노 파일 음량을 보정할 때 읽는다)
const wavChannels = (buf) => {
  for (let o = 12; o + 8 <= buf.length; o += 8 + buf.readUInt32LE(o + 4)) if (buf.toString("ascii", o, o + 4) === "fmt ") return buf.readUInt16LE(o + 10);
  return 2;
};
const sfxDir = join(PUB, "odssi", "sfx");
const index = Object.fromEntries(readdirSync(sfxDir).filter((f) => f.endsWith(".wav")).sort().map((f) => [f, wavChannels(readFileSync(join(sfxDir, f)))]));
writeFileSync(join(sfxDir, "index.json"), JSON.stringify(index));
// 데모용 배경 한 장
mkdirSync(join(PUB, "odssi", "bg"), { recursive: true });
cpSync(join(COMMON, "patterns", "backgrounds", "tinydots_mono.jpg"), join(PUB, "odssi", "bg", "demo.jpg"));
// 패턴 배경(정보성 레이아웃 띠). 10/23 배경을 무늬 × 색으로 다시 만들어서, 지난 파일이 남지 않게 비우고 복사한다
rmSync(join(PUB, "odssi", "bg", "patterns"), { recursive: true, force: true });
cpSync(join(COMMON, "patterns", "backgrounds"), join(PUB, "odssi", "bg", "patterns"), { recursive: true });
console.log("자막·색 선택지·효과음 복사 완료 → public/odssi/");

const args = ["--subtitles", join(COMMON, "subtitles", "subtitles.json"), "--dest", join(PUB, "fonts")];
if (process.argv.includes("--accept-conditional")) args.push("--accept-conditional");
try {
  execFileSync(process.execPath, [join(COMMON, "fonts", "install_fonts.mjs"), ...args], { stdio: "inherit" });
} catch {
  process.exitCode = 1; // 실패한 서체는 위에 출력됨. 대체 서체가 있으면 자막은 그대로 그려진다
}
