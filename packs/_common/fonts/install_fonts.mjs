#!/usr/bin/env node
// 스타일 팩 서체 설치 (사용자의 클로드가 실행한다)
//
// fonts.json의 공식 주소에서 서체를 받아 sha256을 확인하고 프로젝트 폴더에 넣는다.
// 서체 파일은 팩에 들어 있지 않다. 받은 서체의 저작권은 각 배포처에 있다.
//
// 사용법
//   node install_fonts.mjs --style ../../A_wordpop/A1/style.json      스타일이 쓰는 서체만
//   node install_fonts.mjs --subtitles ../subtitles/subtitles.json    자막 디자인 시스템이 쓰는 서체 전부(대체 서체 포함)
//   node install_fonts.mjs --subtitles ../subtitles/subtitles.json --ids speech_01,title_05   고른 자막만
//   node install_fonts.mjs --fonts paperlogy,bm-jua                   서체 id로
//   node install_fonts.mjs --all                                      목록 전부
// 옵션
//   --dest <폴더>          받을 곳 (기본: ./public/fonts, Remotion이 읽는 곳)
//   --system              운영체제 서체 폴더에도 설치 (프리미어·AE에서 쓸 때)
//   --accept-conditional  조건이 붙은 서체(예: 게임 업계 사용 금지)도 설치. 조건은 화면에 출력된다
//
// 자동으로 못 받는 서체(status manual: 회원가입·주문이 필요한 곳)는 받는 곳(page)을 알려 준다.
//   사용자가 직접 받아 <dest>/<서체 id>/ 폴더에 서체 파일을 넣고 다시 실행하면 원본으로 쓴다.
//   넣지 않으면 installed.json에 "fallback"으로 적히고, 자막은 대체 서체로 그린다.
// 결과: <dest>/<서체 id>/<파일>, <dest>/fonts.css(@font-face), <dest>/installed.json
// 필요: Node 18 이상. 압축 서체는 tar(맥·윈도우 기본) 또는 unzip으로 푼다.

import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir, platform, tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const MANIFEST = JSON.parse(readFileSync(join(HERE, "fonts.json"), "utf8"));

function args() {
  const a = process.argv.slice(2);
  const get = (k) => (a.includes(k) ? a[a.indexOf(k) + 1] : undefined);
  return {
    style: get("--style"),
    subtitles: get("--subtitles"),
    ids: get("--ids"),
    fonts: get("--fonts"),
    all: a.includes("--all"),
    dest: resolve(get("--dest") ?? "public/fonts"),
    system: a.includes("--system"),
    acceptConditional: a.includes("--accept-conditional"),
  };
}

function wantedIds(opt) {
  if (opt.all) return Object.keys(MANIFEST.fonts);
  if (opt.fonts) return opt.fonts.split(",").map((s) => s.trim()).filter(Boolean);
  if (opt.subtitles) {
    const doc = JSON.parse(readFileSync(opt.subtitles, "utf8"));
    const pick = opt.ids ? new Set(opt.ids.split(",").map((s) => s.trim())) : null;
    const texts = doc.subtitles.filter((s) => !pick || pick.has(s.id)).flatMap((s) => s.items.filter((it) => it.kind === "text"));
    return [...new Set(texts.flatMap((it) => [it.font.pack_font_id, it.font.fallback?.pack_font_id]).filter(Boolean))];
  }
  if (opt.style) {
    const style = JSON.parse(readFileSync(opt.style, "utf8"));
    // 대체 서체(fallback)도 같이 받는다: 조건부 서체를 건너뛰어도 자막이 깨지지 않게
    return [...new Set(Object.values(style.fonts ?? {}).flatMap((f) => [f.id, f.fallback].filter(Boolean)))];
  }
  throw new Error("--style, --fonts, --all 중 하나를 주세요.");
}

const sha256 = (buf) => createHash("sha256").update(buf).digest("hex");

const UA = "Mozilla/5.0 odssi-style-pack-installer";

async function download(url, request) {
  if (request) return downloadWithSession(url, request);
  const res = await fetch(url, { headers: { "User-Agent": UA }, redirect: "follow" });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
}

// 다운로드 주소가 매번 바뀌는 배포처(블로그 첨부 등): 공식 글을 불러와 그 순간의 주소를 뽑아 받는다
async function downloadScraped(scrape) {
  const page = await fetch(scrape.page, { headers: { "User-Agent": UA } });
  if (!page.ok) throw new Error(`공식 글 HTTP ${page.status}`);
  const m = (await page.text()).match(new RegExp(scrape.pattern));
  if (!m) throw new Error(`공식 글에서 다운로드 주소를 찾지 못했습니다(글이 바뀌었을 수 있음). 직접 받기: ${scrape.page}`);
  return download(m[0].replace(/&amp;/g, "&"));
}

// 고정 주소가 없는 배포처: 안내 페이지를 열어 세션 쿠키를 받고, 다운로드 요청(POST)을 보내 서명된 주소로 이동한다
async function downloadWithSession(url, request) {
  const page = await fetch(request.session_page, { headers: { "User-Agent": UA } });
  const cookie = (page.headers.getSetCookie?.() ?? []).map((c) => c.split(";")[0]).join("; ");
  const res = await fetch(url, {
    method: request.method ?? "POST",
    headers: { "User-Agent": UA, Cookie: cookie, Referer: request.session_page, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(request.form).toString(),
    redirect: "follow",
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  if ((res.headers.get("content-type") ?? "").includes("text/html")) throw new Error(`배포처 다운로드 절차가 바뀌었습니다. 직접 받기: ${request.session_page}`);
  return Buffer.from(await res.arrayBuffer());
}

function unzip(buf) {
  const dir = mkdtempSync(join(tmpdir(), "odssi-font-"));
  const zipPath = join(dir, "a.zip");
  writeFileSync(zipPath, buf);
  try {
    execFileSync("tar", ["-xf", zipPath, "-C", dir], { stdio: "ignore" });
  } catch {
    execFileSync("unzip", ["-o", "-q", zipPath, "-d", dir], { stdio: "ignore" });
  }
  return dir;
}

function systemFontDir() {
  const p = platform();
  if (p === "darwin") return join(homedir(), "Library", "Fonts");
  if (p === "win32") return join(process.env.LOCALAPPDATA, "Microsoft", "Windows", "Fonts");
  return join(homedir(), ".local", "share", "fonts");
}

function installSystem(src, entry, file) {
  const dir = systemFontDir();
  mkdirSync(dir, { recursive: true });
  const target = join(dir, basename(src));
  copyFileSync(src, target);
  if (platform() === "win32") {
    // 사용자 서체는 레지스트리에 등록해야 앱이 인식한다
    const label = `${file.embedded_family ?? entry.family} (TrueType)`;
    execFileSync("reg", ["add", "HKCU\\Software\\Microsoft\\Windows NT\\CurrentVersion\\Fonts", "/v", label, "/t", "REG_SZ", "/d", target, "/f"], { stdio: "ignore" });
  } else if (platform() === "linux") {
    try { execFileSync("fc-cache", ["-f"], { stdio: "ignore" }); } catch { /* fc-cache가 없으면 다음 로그인 때 인식 */ }
  }
}

function cssWeight(w) {
  return typeof w === "string" ? w : String(w);
}

async function main() {
  const opt = args();
  const ids = wantedIds(opt);
  mkdirSync(opt.dest, { recursive: true });
  const installedPath = join(opt.dest, "installed.json");
  const installed = existsSync(installedPath) ? JSON.parse(readFileSync(installedPath, "utf8")) : {};
  const report = { ok: [], manual: [], skipped: [], failed: [] };

  for (const id of ids) {
    const entry = MANIFEST.fonts[id];
    if (!entry) { report.failed.push(`${id}: 목록에 없는 서체`); continue; }
    if (entry.status === "manual") {
      // 사용자가 직접 받아 넣은 파일이 있으면 원본으로 쓴다
      const dir = join(opt.dest, id);
      const own = existsSync(dir) ? readdirSync(dir).filter((f) => /\.(otf|ttf)$/i.test(f)) : [];
      if (own.length) {
        installed[id] = { family: entry.family, files: own.map((f) => ({ file: `${id}/${f}`, weight: 400 })), license: entry.license, source: "user" };
        report.ok.push(`${id} (${entry.family}) ※ 직접 받은 파일 사용`);
      } else {
        installed[id] = { family: entry.family, files: [], license: entry.license, fallback: true };
        report.manual.push(`${id} (${entry.family}): 자동으로 받을 수 없는 서체. 원본을 쓰려면 ${entry.page} 에서 직접 받아 ${dir}/ 에 넣고 다시 실행. 지금은 대체 서체로 그린다.`);
      }
      continue;
    }
    if (entry.status === "unavailable" || entry.status === "paid") {
      report.skipped.push(`${id} (${entry.family}): ${entry.note_ko}`);
      continue;
    }
    if (entry.status === "conditional" && !opt.acceptConditional) {
      report.skipped.push(`${id} (${entry.family}): 조건부 서체. 조건을 확인한 뒤 --accept-conditional로 다시 실행. 조건: ${entry.license.summary_ko}`);
      continue;
    }
    try {
      const outDir = join(opt.dest, id);
      mkdirSync(outDir, { recursive: true });
      let unzipped;
      if (entry.archive) {
        const buf = await download(entry.archive.url, entry.archive.request);
        if (sha256(buf) !== entry.archive.sha256) throw new Error(`압축 파일 체크섬 불일치(배포처가 파일을 바꿨을 수 있음). 확인: ${entry.page}`);
        unzipped = unzip(buf);
      }
      for (const f of entry.files) {
        const buf = f.in_archive ? readFileSync(join(unzipped, f.in_archive)) : f.scrape ? await downloadScraped(f.scrape) : await download(f.url);
        if (sha256(buf) !== f.sha256) throw new Error(`${f.file} 체크섬 불일치(배포처가 파일을 바꿨을 수 있음). 확인: ${entry.page}`);
        const target = join(outDir, f.file);
        writeFileSync(target, buf);
        if (opt.system) installSystem(target, entry, f);
      }
      installed[id] = { family: entry.family, files: entry.files.map((f) => ({ file: `${id}/${f.file}`, weight: f.weight })), license: entry.license };
      report.ok.push(`${id} (${entry.family})${entry.status === "conditional" ? " ※ 조건: " + entry.license.summary_ko : ""}`);
    } catch (e) {
      report.failed.push(`${id}: ${e.message}`);
    }
  }

  const css = Object.entries(installed).flatMap(([, v]) => v.files.map((f) =>
    `@font-face { font-family: "${v.family}"; src: url("./${f.file}"); font-weight: ${cssWeight(f.weight)}; font-display: block; }`));
  writeFileSync(join(opt.dest, "fonts.css"), css.join("\n") + "\n");
  writeFileSync(installedPath, JSON.stringify(installed, null, 2));

  console.log(`설치 완료 ${report.ok.length}개 → ${opt.dest}${opt.system ? " (+ 운영체제 서체 폴더)" : ""}`);
  report.ok.forEach((s) => console.log(`  ✓ ${s}`));
  if (report.manual.length) { console.log(`직접 받을 서체 ${report.manual.length}개(안 받아도 대체 서체로 됨)`); report.manual.forEach((s) => console.log(`  ○ ${s}`)); }
  if (report.skipped.length) { console.log(`건너뜀 ${report.skipped.length}개`); report.skipped.forEach((s) => console.log(`  - ${s}`)); }
  if (report.failed.length) { console.log(`실패 ${report.failed.length}개`); report.failed.forEach((s) => console.log(`  ✗ ${s}`)); process.exitCode = 1; }
}

main();
