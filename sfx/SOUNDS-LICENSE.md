# 효과음 라이선스 기록

## 공통
- **출처:** 모든 파일은 **AI로 생성**했다. Stability AI의 **Stable Audio Open 1.0**을 이 맥에서 직접 돌렸다(클라우드 서비스·크레딧 없음).
- **라이선스:** Stability AI Community License (https://stability.ai/community-license-agreement)
  - 연 매출 100만 달러 미만 사용자는 등록 후 상업 이용 무료. **2026-10-20 등록 완료**(활동명 odssi).
  - 생성물은 사용자 소유("법이 허용하는 범위에서"). 생성물 판매·재배포를 막는 조항은 없다.
  - 금지: 생성물로 기반 생성 AI 모델을 만들거나 개선하기.
  - 모델 받기: https://huggingface.co/stabilityai/stable-audio-open-1.0 (2026-10-20 약관 동의)
  - 확인일: 2026-10-20
- **생성 설정:** 스텝 100, 스케줄러 CosineDPMSolverMultistepScheduler(모델 기본, 잡음 샘플러 범위 보정), 부정 프롬프트 아래 참고.
- **선별:** 후보 3배수 생성 → CLAP(laion/clap-htsat-unfused) 소리-글 유사도 채점 + 길이·잡음·타격 수로 자동 선별.
- **후처리:** 첫 소리만 자르기(공간음은 8초 반복 이음매 처리) → 48kHz 변환 → 피크 -6dBFS 정규화 → 등급 게인 → 트루피크 -1dBFS 이하 확인 → 24비트 WAV.
- **고지:** AI로 생성한 소리이며 고유성을 보장하지 않는다. 다른 사람이 비슷한 소리를 만들 수 있다.

## 구매자(사용자) 사용 범위
- 허용: 자기 영상·클라이언트 영상 안에서 사용(상업 사용 포함)
- 금지: 효과음 파일만 따로 재배포·재판매, 다른 효과음 팩·에셋 팩에 넣기
- 금지: AI·머신러닝 모델 학습에 사용

## 부정 프롬프트 (모든 파일 공통)
music, melody, chords, beat, drums, voice, speech, singing, human, vocal, talking, low quality, distortion, hiss, static, clipping

## 파일별 기록
| 파일 | 소리 | 등급 | 길이 | 원본 후보 | 시드 | CLAP 점수 | 생성일 |
|---|---|---|---|---|---|---|---|
| `pop_soft_01.wav` | 톡 (작고 둥근 팝) | 일반 -3dB | 0.1초 | pop_soft_c02.wav | 20261021 | 0.971 | 2026-10-20 |
| `pop_soft_02.wav` | 톡 (작고 둥근 팝) | 일반 -3dB | 0.1초 | pop_soft_c07.wav | 20261026 | 0.943 | 2026-10-20 |
| `pop_soft_03.wav` | 톡 (작고 둥근 팝) | 일반 -3dB | 0.1초 | pop_soft_c04.wav | 20261023 | 0.935 | 2026-10-20 |
| `click_ui_01.wav` | 틱·딸깍 (짧은 UI 클릭) | 일반 -3dB | 0.075초 | click_ui_c02.wav | 20261021 | 0.624 | 2026-10-20 |
| `click_ui_02.wav` | 틱·딸깍 (짧은 UI 클릭) | 일반 -3dB | 0.075초 | click_ui_c06.wav | 20261025 | 0.312 | 2026-10-20 |
| `click_ui_03.wav` | 틱·딸깍 (짧은 UI 클릭) | 일반 -3dB | 0.075초 | click_ui_c07.wav | 20261026 | 0.249 | 2026-10-20 |
| `whoosh_short_01.wav` | 휙 (짧고 어두운 위시) | 일반 -3dB | 0.235초 | whoosh_short_c08.wav | 20261027 | 0.994 | 2026-10-20 |
| `whoosh_short_02.wav` | 휙 (짧고 어두운 위시) | 일반 -3dB | 0.299초 | whoosh_short_c09.wav | 20261028 | 0.998 | 2026-10-20 |
| `whoosh_short_03.wav` | 휙 (짧고 어두운 위시) | 일반 -3dB | 0.554초 | whoosh_short_c05.wav | 20261024 | 0.998 | 2026-10-20 |
| `whoosh_soft_01.wav` | 슥 (부드러운 슬라이드) | 텍스처 -6dB | 0.3초 | whoosh_soft_c04.wav | 20261023 | 0.999 | 2026-10-20 |
| `whoosh_soft_02.wav` | 슥 (부드러운 슬라이드) | 텍스처 -6dB | 0.3초 | whoosh_soft_c05.wav | 20261024 | 0.999 | 2026-10-20 |
| `ding_01.wav` | 딩 (맑은 벨 한 번) | 액센트 0dB | 1.595초 | ding_c06.wav | 20261025 | 0.939 | 2026-10-20 |
| `ding_02.wav` | 딩 (맑은 벨 한 번) | 액센트 0dB | 1.238초 | ding_c04.wav | 20261023 | 0.743 | 2026-10-20 |
| `page_turn_01.wav` | 페이지 넘김 | 일반 -3dB | 0.73초 | page_turn_c02.wav | 20261021 | 0.992 | 2026-10-20 |
| `page_turn_02.wav` | 페이지 넘김 | 일반 -3dB | 0.525초 | page_turn_c04.wav | 20261023 | 0.973 | 2026-10-20 |
| `shutter_01.wav` | 찰칵 (카메라 셔터) | 일반 -3dB | 0.202초 | shutter_c06.wav | 20261025 | 0.633 | 2026-10-20 |
| `shutter_02.wav` | 찰칵 (카메라 셔터) | 일반 -3dB | 0.205초 | shutter_c04.wav | 20261023 | 0.405 | 2026-10-20 |
| `shutter_03.wav` | 찰칵 (카메라 셔터) | 일반 -3dB | 0.239초 | shutter_c05.wav | 20261024 | 0.35 | 2026-10-20 |
| `flash_sparkle_01.wav` | 파앗 (플래시 반짝) | 일반 -3dB | 0.96초 | flash_sparkle_c03.wav | 20261022 | 0.978 | 2026-10-20 |
| `flash_sparkle_02.wav` | 파앗 (플래시 반짝) | 일반 -3dB | 0.926초 | flash_sparkle_c06.wav | 20261025 | 0.916 | 2026-10-20 |
| `keyboard_tap_01.wav` | 타닥 (키보드 2~3타) | 텍스처 -6dB | 0.706초 | keyboard_tap_c03.wav | 20261022 | 0.994 | 2026-10-20 |
| `keyboard_tap_02.wav` | 타닥 (키보드 2~3타) | 텍스처 -6dB | 0.518초 | keyboard_tap_c05.wav | 20261024 | 0.951 | 2026-10-20 |
| `bell_small_01.wav` | 띵 (작은 종) | 액센트 0dB | 1.488초 | bell_small_c02.wav | 20261021 | 0.657 | 2026-10-20 |
| `pop_cute_01.wav` | 뾱 (귀여운 팝) | 액센트 0dB | 0.15초 | pop_cute_c02.wav | 20261021 | 0.974 | 2026-10-20 |
| `pop_cute_02.wav` | 뾱 (귀여운 팝) | 액센트 0dB | 0.15초 | pop_cute_c05.wav | 20261024 | 0.875 | 2026-10-20 |
| `film_wind_01.wav` | 필름 감는 드르륵 | 일반 -3dB | 0.602초 | film_wind_c03.wav | 20261022 | 0.977 | 2026-10-20 |
| `paper_rustle_01.wav` | 종이 바스락 | 텍스처 -6dB | 0.746초 | paper_rustle_c02.wav | 20261021 | 0.992 | 2026-10-20 |
| `ui_pop_01.wav` | UI 팝 (자막·스티커 등장) | 일반 -3dB | 0.208초 | ui_pop_c08.wav | 20261027 | 0.954 | 2026-10-21 |
| `ui_pop_02.wav` | UI 팝 (자막·스티커 등장) | 일반 -3dB | 0.107초 | ui_pop_c04.wav | 20261023 | 0.859 | 2026-10-21 |
| `ui_pop_03.wav` | UI 팝 (자막·스티커 등장) | 일반 -3dB | 0.1초 | ui_pop_c06.wav | 20261025 | 0.819 | 2026-10-21 |
| `ui_pop_04.wav` | UI 팝 (자막·스티커 등장) | 일반 -3dB | 0.1초 | ui_pop_c11.wav | 20261030 | 0.763 | 2026-10-21 |
| `pop_bubble_01.wav` | 버블 팝 (말풍선 등장) | 일반 -3dB | 0.134초 | pop_bubble_c02.wav | 20261021 | 0.974 | 2026-10-21 |
| `pop_bubble_02.wav` | 버블 팝 (말풍선 등장) | 일반 -3dB | 0.125초 | pop_bubble_c04.wav | 20261023 | 0.981 | 2026-10-21 |

## 프롬프트 원문 (모델 입력값)
- `pop_soft`: a single short soft round pop sound, clean minimal user interface pop, tiny bubble pop, close up, dry, isolated sound effect
- `click_ui`: a single crisp short click, clean neutral user interface button click, tactile switch tick, dry, isolated sound effect
- `whoosh_short`: a single quick short dark whoosh, fast air swipe passing by, smooth transition swoosh, clean, isolated sound effect
- `whoosh_soft`: a soft gentle slide swish, light airy fabric-like swoosh, subtle smooth movement, quiet and clean, isolated sound effect
- `ding`: a single clear bright bell ding, one clean chime hit with natural short decay, notification chime, isolated sound effect
- `page_turn`: a single paper page being turned in a book, crisp paper flip, close up foley, quiet room, isolated sound effect
- `shutter`: a single camera shutter click, mechanical film camera shutter release, crisp and short, close up, isolated sound effect
- `flash_sparkle`: a short bright shimmering sparkle burst, airy glittering flash swell, light magical twinkle, clean, isolated sound effect
- `keyboard_tap`: three quick keystrokes on a laptop keyboard, soft clean typing taps, close up, quiet room, isolated sound effect
- `bell_small`: a single small brass service bell ring, one clean ding with soft ringing decay, isolated sound effect
- `pop_cute`: a single cute bouncy cartoon pop, playful springy boop, rising pitch, light and adorable, isolated sound effect
- `film_wind`: film camera advance lever winding, short mechanical ratchet wind, analog camera, close up, isolated sound effect
- `paper_rustle`: a sheet of paper gently rustled and handled, soft crinkle, close up foley, quiet room, isolated sound effect
- `ui_pop`: a single bright crisp user interface pop, glossy modern app notification pop, clean playful plop when a sticker appears, short and punchy, dry, isolated sound effect
- `pop_bubble`: a single round bubbly pop, soft water bubble popping, cute speech bubble appearing, light and clean, dry, isolated sound effect
