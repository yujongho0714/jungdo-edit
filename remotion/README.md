# 오디씨 스타일 Remotion 부품

자막 디자인 시스템(`packs/_common/subtitles/subtitles.json`)을 **그대로 읽어** Remotion에서 그린다. 색 바꾸기·새 문구에 맞춘 박스·말풍선 다시 배치·등장 애니메이션·효과음·BGM까지 한 번에 붙인다.
편집 데이터 형식은 오디워크룸 광고 편집기 `project.json`과 같다(`subtitles` / `sfx` / `bgm`).

## 처음 한 번
```
cd remotion
npm install
npm run sync -- --accept-conditional   # 자막·색 선택지·효과음 복사 + 서체 받기(조건부 서체 조건은 화면에 출력)
npm run dev                            # Remotion Studio: Demo, Compare
```
- 자동으로 못 받는 서체(메모먼트 꾹꾹, EF_제주돌담)는 받는 곳이 출력된다. 받아서 `public/fonts/<서체 id>/`에 넣고 `npm run sync`를 다시 하면 원본으로, 안 하면 대체 서체(원본 폭에 맞춘 크기)로 그린다.
- `public/`은 저장소에 올리지 않는다(서체 파일 재배포 금지).

## 쓰는 법
```tsx
import { SubtitleTrack, AutoSfxTrack, SfxTrack, AutoBgmTrack } from "./odssi";

<SubtitleTrack cues={project.subtitles} defaultColor="coral" />   // 사용자가 처음 고른 색
<SfxTrack cues={project.sfx} />                                    // 직접 적은 효과음
<AutoSfxTrack cues={project.subtitles} existing={project.sfx} />   // 자막 종류별 기본 효과음(선택)
<AutoBgmTrack bgm={project.bgm} cues={project.subtitles} durationInFrames={총프레임} />
```

### 편집 데이터 형식
- `subtitles[]`: `{ start, end, text, style, color?, use?, position? }`
  - 시간은 초, 줄바꿈은 `\n`
  - `style` = 자막 id(`speech_01`~`09`, `title_01`~`06`, `mood_01`·`02`, `bubble_01`~`06`)
  - `color` = 색 선택지 id(coral, lavender, pink, lime, mint, skyblue, yellow, mono) 또는 `#RRGGBB`
  - `use` = speech·hook_title·point·note. 없으면 그 자막의 첫 쓰임
  - `position` = `{x, y}` 화면 비율(자막 가운데). 없으면 종류별 기본 위치
- `sfx[]`: `{ src, start, tier?, volumeDb? }`
  - `src` = 효과음 이름(`ui_pop_02`) 또는 경로
  - 툴킷 효과음은 등급 음량이 이미 들어가 있어서 `tier`로는 추가 조정만 한다(기본 0dB)
- `bgm`: `{ src, normLufs=-20, measuredLufs, baseDb=-6, duckDb=-13, fadeIn=1.2, fadeOut=1.0, startFrom? }`
  - `measuredLufs`는 `node scripts/measure-lufs.mjs <파일>`로 잰다
  - 말자막 구간에서 duckDb만큼 낮춘다(0.15초 내려가고 0.3초 돌아옴)

## 등장·퇴장 모션 (`src/odssi/motions.ts`)
- 등장 15종: soft_pop 소프트 팝, bounce_pop 바운스 팝, stamp 스탬프 쾅, jelly 젤리 말랑, swing 스윙, slide_up 슬라이드 업, slide_in 옆에서 쓱, drop 툭 떨어짐, focus 초점 맞추기, fade 페이드, wipe 와이프, box_then_text 박스 먼저·글자 나중, shake 덜덜 떨림, flash 플래시, glitch 글리치
- 퇴장 4종: cut 바로 사라짐, fade_out, pop_out 팝 축소, slide_down 아래로 쓱
- 꿀렁임(`boil`): 잡음으로 가장자리를 밀고 4프레임마다 잡음을 바꾼다(7.5fps 라인 보일). 기본은 꺼져 있고 문구마다 `boil: true`로 켠다(디자인 `subtitles.boil_uses`로 쓰임 전체를 켤 수도 있다).
- 기본값: **말자막은 모션·효과음 없음**(10/21 오디씨 결정, 사용자가 요청할 때만), 훅 제목 bounce_pop, 포인트 stamp, 말풍선은 종류별(타원·손그림 drop, 집중선 bounce_pop, 생각 slide_up, 놀람 shake, 뾰족 외침 stamp), 감성 한마디 focus(효과음 없음).
- 상황별로 고르는 규칙: `packs/_common/motion_guide.json`(훅 제목, 코너 시작, 결과 공개, 웃긴 포인트, 놀람, 외침, 리액션, 생각, 감성, 귀여운 제목, 라벨, 큰 제목, 트렌디 + 디자인별 선호·금지 모션 + 횟수 규칙).
- 문구마다 바꾸기: `subtitles[]`에 `motionIn`, `motionOut`.
- 단어·글자 단위 5종(`UNIT_MOTIONS`): word_pop 단어 팝, typewriter 타자기, char_wave 글자 웨이브, scatter 흩어진 글자 모이기, emphasis 강조 단어 색 바뀜
  - 박스·말풍선은 먼저 나오고, 글자는 단위마다 차례로 나온다.
  - 말하는 시간에 맞추려면 `unitTimes`에 단위마다 시작 시간(문구 시작 기준 초)을 넣는다(음성 인식 단어 시간).
  - 외곽선·광선은 모든 단위의 같은 층끼리 모아 쌓는다. 그래서 이웃 글자의 굵은 외곽선이 글자를 덮지 않는다.
- 강조 표시: 문구에 `*단어*`라고 쓰면 그 부분만 강조색으로 칠한다(고른 색과 같은 색상의 진한 색). 단어 안 일부도 된다(`*손해*예요`).
  - 단어 팝이면 강조 단어가 강조색으로 바로 나오고, 다른 모션이면 자막이 나온 뒤 강조 단어가 차례로 색이 바뀌며 살짝 커졌다 돌아온다.
- 미리보기: Studio의 `UnitMotions` → `samples/remotion/unit_motions_5.mp4`
- 미리보기: Studio의 `Motions`(15종 × 1.6초) → `samples/remotion/motions_15.mp4`

## 팩 = 레이아웃 × 디자인 (`src/odssi/pack/`, 10/22 구조 변경)
- 레이아웃 `packs/layouts/{vertical,info}.json`(화면 배치·자막 위치·한 줄 자막·제목 고정) × 디자인 `packs/designs/{cute,emotional,minimal}/design.json`(자막 세트·크기·모션 선호·색감·전환·줌·효과음·띠 배경·BGM).
- `composePack(layout, design, mode)` → `PackSpec`. `mode`: `talk`(말소리 영상: 점프컷, 디자인 `talk` 전환·줌) / `music`(말 없음: 디자인 `music` 컷 길이·전환·줌·컷 효과음). `modeOf(project)`는 `project.mode`가 없으면 말자막 유무로 정한다.
- `PackVideo pack={PackSpec} project={…}`: 화면 배치(전체·레터박스) + 영상 조각(전환·줌·색감) + B롤 + 자막(위치·크기) + 효과음 + BGM.
- 편집 데이터(`project.json`): `layout`, `design`, `mode?`, `color`(메인: 말자막·훅 제목), `color2?`(서브: 포인트·말풍선·띠), `clips[{src, from, to, start?, transitionIn?, muted?}]`(주 영상), `broll[{src, from, to, start}]`(소리 없이 덮기), `subtitles`, `sfx`, `bgm`, `title`(정보성 위 고정 제목), `autoSfx`, `bandColor`·`bandPattern`(띠 바꾸기). 예전 `"pack": "A_wordpop"`도 받는다(`LEGACY_PACKS`).
- `colorByUse(color, color2)`: 자막 종류별 색. `SubtitleTrack`·`StyledSubtitle`에 `colorByUse`로 넘긴다.
- 렌더: `npx remotion render Edit out.mp4 --props=project.json` (키트 루트 `src/KitRoot.tsx`).
- 전환: cut, flash(화이트 플래시), whoosh(휙), dissolve(디졸브). 줌: pushin, pulse, drift. 색감: CSS 필터 + 블랙 띄우기 + 그레인 + 하이라이트 번짐.
- 샘플: Studio의 `Pack-<레이아웃>-<디자인>` 6개(편집 데이터 `samples/<레이아웃>-<디자인>.json`, 만드는 스크립트 `samples/make_samples.py`, 소스는 `public/samples/`에 T1.mp4·b1~b6.mp4). 미리보기 `../samples/packs/<레이아웃>-<디자인>.mp4`.

## 이렇게 그린다
- `src/odssi/render.ts`는 파이썬 재현(`packs/_common/tools/render_style.py`)을 그대로 옮긴 것이다. 여러 겹 외곽선, 광선(확산), 안쪽 광선, 패턴·그라데이션, 곱하기 박스, 세로 비율, 가짜 굵게·기울임이 들어 있다.
- 자막 하나를 처음 한 번 그려 두고, 프레임마다 등장·퇴장 움직임만 입힌다.
- 새 문구가 들어오면 이렇게 맞춘다.
  - 한 줄 글자 수를 넘으면 띄어쓰기에서 줄을 나눈다.
  - 박스는 PSD 폭을 최소로 해서 늘어난다(최대 960px).
  - 말풍선은 안쪽 여유 공간의 35%까지 쓰고, 그 이상이면 같이 커진다.
  - 글자가 짧으면 말풍선이 글자에 맞춰 줄어든다(원본의 60%까지, 11/04).
  - 별 같은 장식은 늘어난 만큼 따라 움직인다.
- 곱하기 박스(실버 그라데이션 띠)는 영상 위에서 CSS `mix-blend-mode: multiply`로 섞는다.
- Remotion은 모노 소리를 스테레오로 펼칠 때 -3dB 낮추므로 모노 효과음은 그만큼 되돌린다.

## 검수
- `node scripts/compare-stills.mjs coral`: 23개를 PSD 위치 그대로 PNG로 저장한다(파이썬 재현과 비교용).
- 결과(10/21): 23개 모두 눈으로는 같고, 픽셀 평균차는 0.5~8/255다(글자 가장자리 안티앨리어싱 차이). → `samples/remotion/remotion_vs_python.jpg`
