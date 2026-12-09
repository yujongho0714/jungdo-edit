# 배경 전체 목록

> 총 168장 = 무늬 21종 × 색 8가지(코랄 · 라벤더 · 핑크 · 라임 · 민트 · 스카이블루 · 옐로 · 모노톤). 모두 1080×1920. 한눈에 보기: `backgrounds_catalog.jpg`
> 파일 이름은 `<무늬>_<색>`이고 색은 자막 색 선택지 id와 같다(`color_presets.json`). 고른 서브 컬러(없으면 메인)와 같은 색 버전을 쓰면 된다.
> 이 문서는 `tools/make_catalog.py`가 `tools/make_variants.py`의 표를 읽어 자동으로 만든다. 직접 고치지 말고 스크립트를 고친다.
> 라이선스·생성 기록: `IMAGES-LICENSE.md`

## 폴더
| 폴더 | 내용 |
|---|---|
| `patterns/backgrounds/` | 배경(모양·스트라이프·아가일은 PNG, 소프트 화이트는 종이 결 때문에 JPG) |
| `patterns/tiles/` | 모양·스트라이프·아가일 반복용 타일(무늬 한 주기). 소프트 화이트는 흔들림 때문에 타일이 없다 |
| `patterns/motifs/` | 모양 알파 PNG(하트·별·반짝이·꽃·도트·리본·두꺼운 리본·고양이). 색·크기를 바꿔 새 조합을 만들 때 |
| `patterns/source/` | AI 생성 모양 시트 원본 |
| `papers/source/` | AI 생성 흰 종이 원본(소프트 화이트의 종이 결). 종이 질감 배경 4장은 10/23 오디씨가 버림 |
| `tools/` | `make_variants.py`(배경 전체), 그리는 함수 `make_patterns.py`(모양)·`make_geometric.py`(스트라이프·아가일)·`make_soft.py`(소프트 화이트), `make_catalog.py`(이 목록) |

## 모양 패턴

| 무늬 | 이름 | 파일 |
|---|---|---|
| flower | 꽃 · 파스텔 바탕 + 흰 꽃 | `patterns/backgrounds/flower_<색>.png` |
| heartdot | 하트·도트 · 흰빛 바탕 | `patterns/backgrounds/heartdot_<색>.png` |
| star | 별 · 파스텔 바탕 + 흰 별 | `patterns/backgrounds/star_<색>.png` |
| blackstar | 별 · 검정 바탕 | `patterns/backgrounds/blackstar_<색>.png` |
| brownstar | 별·반짝이 · 다크 브라운 바탕 | `patterns/backgrounds/brownstar_<색>.png` |
| heart | 하트 · 흰빛 바탕 | `patterns/backgrounds/heart_<색>.png` |
| sparkle | 반짝이 · 파스텔 바탕 + 흰 반짝이 | `patterns/backgrounds/sparkle_<색>.png` |
| ribbon | 리본 · 파스텔 바탕 + 흰 리본 | `patterns/backgrounds/ribbon_<색>.png` |
| cat | 고양이 · 파스텔 바탕 + 흰 고양이 | `patterns/backgrounds/cat_<색>.png` |
| catsparkle | 고양이·반짝이 · 흰빛 바탕 | `patterns/backgrounds/catsparkle_<색>.png` |
| flowerdot | 꽃·도트 · 흰빛 바탕 | `patterns/backgrounds/flowerdot_<색>.png` |

## 스트라이프

| 무늬 | 이름 | 파일 |
|---|---|---|
| widestripe | 굵은 세로 줄 · 흰색 × 파스텔 | `patterns/backgrounds/widestripe_<색>.png` |
| pinstripe | 핀스트라이프 · 파스텔 바탕 + 흰 선 | `patterns/backgrounds/pinstripe_<색>.png` |
| ticking | 가는 세로 줄 · 흰 바탕 | `patterns/backgrounds/ticking_<색>.png` |
| thinline | 가는 세로 선 · 흰빛 바탕 | `patterns/backgrounds/thinline_<색>.png` |

## 아가일

| 무늬 | 이름 | 파일 |
|---|---|---|
| argyle | 아가일 · 파스텔 두 톤 + 흰 점선 | `patterns/backgrounds/argyle_<색>.png` |

## 소프트 화이트

| 무늬 | 이름 | 파일 |
|---|---|---|
| gingham | 물결 깅엄 · 소프트 화이트 | `patterns/backgrounds/gingham_<색>.jpg` |
| tinydots | 작은 도트 · 소프트 화이트 | `patterns/backgrounds/tinydots_<색>.jpg` |
| softstripe | 가는 줄 · 소프트 화이트 | `patterns/backgrounds/softstripe_<색>.jpg` |
| ribbonline | 리본 점선 줄 · 소프트 화이트 | `patterns/backgrounds/ribbonline_<색>.jpg` |
| polka | 폴카 도트 · 소프트 화이트 | `patterns/backgrounds/polka_<색>.jpg` |

## 원래 그림 그대로인 색 버전
10/23 오디씨가 "쓰기"로 고른 5장과 예전 소프트 화이트·아가일은 해당 색 버전에 원래 값을 그대로 썼다.

| 파일 | 예전 이름 |
|---|---|
| `flower_skyblue.png` | r06_sky_flower |
| `heartdot_pink.png` | r07_cream_heart_dot |
| `star_mint.png` | r08_mint_star |
| `blackstar_pink.png` | r09_black_pinkstar |
| `brownstar_pink.png` | r10_brown_star_sparkle |
| `argyle_pink.png` | a01_pink_argyle |
| `argyle_mint.png` | a02_mint_argyle |
| `argyle_skyblue.png` | a03_sky_argyle |
| `argyle_lavender.png` | a04_lavender_argyle |
| `gingham_skyblue.jpg` | w01_gingham_blue |
| `gingham_pink.jpg` | w06_gingham_pink |
| `tinydots_mono.jpg` | w02_tinydots_mist |
| `tinydots_pink.jpg` | w07_tinydots_blush |
| `softstripe_skyblue.jpg` | w03_stripes_blue |
| `softstripe_pink.jpg` | w08_stripes_pink |
| `ribbonline_skyblue.jpg` | w04_ribbonline_blue |
| `ribbonline_pink.jpg` | w09_ribbonline_pink |
| `polka_skyblue.jpg` | w05_polka_blue_cream |
| `polka_pink.jpg` | w10_polka_pink_white |
