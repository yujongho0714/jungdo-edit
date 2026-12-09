# 배경 이미지 라이선스 기록

## 10/23 배경 정리 · 색 배리에이션 (오디씨 요청)
- 지금 세트: **168장 = 무늬 21종 × 자막 색 선택지 8가지**. 만들기 `tools/make_variants.py`, 목록 `BACKGROUNDS.md`.
- AI 생성은 새로 하지 않았다. 아래 기록의 AI 생성 모양(하트·별·반짝이·꽃·도트·리본·고양이)과 흰 종이 결을 코드로 다시 칠하고 배치했다.
- 오디씨가 "쓰기"로 고른 5장(r06 하늘 꽃, r07 크림 핑크 하트·도트, r08 민트 별, r09 검정 핑크 별, r10 다크 브라운 별·반짝이)과 예전 소프트 화이트·아가일은 해당 색 버전에 원래 값을 그대로 썼다.
- 버린 것: 겹치는 모양 조합, 종이 질감 4장(paper01~04), 사선 줄(s03)·가로 줄(s04). 나머지 더스티 톤은 "칙칙하고 촌스럽다"는 피드백으로 맑은 파스텔·흰 바탕으로 다시 칠했다.
- 흰 종이 원본(`papers/source/white_paper_soul2.png`)은 소프트 화이트의 종이 결로 계속 쓴다. 검정 종이 원본 2장은 기록으로만 남는다(키트에 안 들어감).

아래는 처음 만들 때의 기록이다(파일 이름은 10/23 이전 것).

## 패턴 배경 (2026-10-20, 3차)
- r 시리즈 10장: 1차 패턴(사용자가 모양을 좋아함)을 색을 조금 옮기고 기울기를 더해 살렸다.
- m 시리즈 12장: 채도를 낮춘 더스티 파스텔 + 얇은 끈 리본·고양이 실루엣.
- 2차의 쨍한 색 조합 12장은 "색이 너무 튄다"는 피드백으로 폐기했다.
- **모양 시트 1(하트·별·반짝이·꽃·도트):** 힉스필드에서 **AI로 생성**했다.
  - 모델: GPT Image 2 (OpenAI, 힉스필드 경유), 2k, medium
  - 생성 작업 ID: c638ad02-5a5e-4145-9b47-e5f9336c547f
  - 요금제: 유료(Ultra)
  - 생성 원본은 `patterns/source/motif_sheet_gpt-image-2.png`에 그대로 보관한다. C2PA 메타데이터가 들어 있다.
  - 프롬프트: A sticker sheet of five cute flat icons arranged in one horizontal row with generous equal spacing on a plain pure white background: a chubby rounded heart, a soft five-point star with rounded tips, a four-point sparkle twinkle, a small five-petal flower, a perfect round dot. Every icon is a solid pure black filled silhouette, smooth clean edges, slightly playful hand-drawn feel, same visual weight, no outlines, no shading, no gradients, no text, no shadows.
- **모양 시트 2(리본·고양이 얼굴):** 힉스필드에서 AI로 생성했다.
  - 모델: GPT Image 2 (OpenAI, 힉스필드 경유), 2k, medium / 생성 작업 ID: acb7100b-95d7-4399-b71b-bf53d3368fce / 요금제: 유료(Ultra)
  - 생성 원본: `patterns/source/motif_sheet2_gpt-image-2.png`
  - 프롬프트: A sticker sheet of two cute flat icons side by side with generous spacing on a plain pure white background: on the left a chubby ribbon bow with two rounded loops, a small center knot and two short tails; on the right a simple cute cat face with two pointed ears, round cheeks, two small round eyes and a tiny nose cut out as white negative space. Each icon is one single connected solid pure black filled silhouette, smooth clean edges, playful kawaii style, same visual weight, no outlines, no whiskers, no shading, no gradients, no text.
- **모양 시트 3(얇은 끈 리본):** 힉스필드에서 AI로 생성했다. 패턴의 리본은 이것을 쓴다(시트 2의 두꺼운 리본은 `ribbon_bold`로만 보관).
  - 모델: GPT Image 2 (OpenAI, 힉스필드 경유), 2k, medium / 생성 작업 ID: 55c6463e-a0f0-41d6-81f3-ad2da3749413 / 요금제: 유료(Ultra)
  - 생성 원본: `patterns/source/motif_sheet3_thin-ribbon_gpt-image-2.png`
  - 프롬프트: A single delicate ribbon bow tied from a thin string, like a narrow satin cord or shoelace: two airy open loops drawn with an even thin line, a tiny knot in the center, and two long thin wavy tails hanging down. Solid pure black line on a plain pure white background, centered, generous empty margin, clean smooth stroke of uniform thickness, cute and dainty, no fill inside the loops, no shading, no gradients, no text, one single connected shape.
  - 패턴 크기에서 보이도록 선을 코드로 굵혔고, 꼬리는 사용자 요청으로 위쪽 55%만 남겨 짧게 줄였다.
- 고양이 얼굴은 눈코입 구멍을 코드로 메워 실루엣만 쓴다(사용자 요청).
- **배경·타일:** 위 모양을 코드(`tools/make_patterns.py`)로 떼어 내고, 색을 입혀 반복 배치했다. 바탕색과 배치는 직접 정했다.
- 근거 약관 (확인일 2026-10-16)
  - 힉스필드 이용약관(최종 수정 2026-07-26) 4.4조, 5.2조(iv), 8조: https://higgsfield.ai/terms-of-use-agreement
  - OpenAI 이용약관: https://openai.com/policies/row-terms-of-use
  - OpenAI 공유·게시 정책(AI 생성임을 밝힐 것): https://openai.com/policies/sharing-publication-policy

## 스트라이프·아가일 (2026-10-20)
- 스트라이프 6장, 아가일 4장. AI 생성 없이 코드(`tools/make_geometric.py`)로 그린 기하 무늬다. 색과 비율은 직접 정했다.

## 소프트 화이트 (2026-10-20)
- 물결 깅엄, 작은 도트, 가는 줄, 리본 점선 줄, 폴카 도트 × 연하늘·연핑크 = 10장.
- 코드(`tools/make_soft.py`)로 그렸다. 리본 점선 줄의 리본은 위의 AI 생성 얇은 리본 모양을 쓴다. 은은한 종이 결은 아래 흰 종이 원본(Soul 2.0)에서 뽑아 얹었다.

## 종이 질감 (2026-10-20)
- 흰색 2장, 검정 2장. 힉스필드 **Higgsfield Soul 2.0**으로 생성한 종이 사진에서 잔결만 뽑아(`tools/make_papers.py`) 무채색 바탕에 얹었다.
- 생성 원본은 `papers/source/`에 그대로 보관한다.

| 원본 | 생성 작업 ID | 프롬프트 |
|---|---|---|
| white_paper_soul2.png | c4f4ac13-b14c-4da2-9998-929db29297dd | Top-down flat scan of smooth matte bright white cotton paper filling the entire frame, neutral cool white, extremely subtle fine grain texture, almost plain, even lighting, no shadows, no edges, no objects, no text, seamless background texture |
| black_paper_soul2_a.png | 213778b1-5f66-49ad-b867-cda622bd8b2f | Top-down flat scan of smooth matte black cardstock paper filling the entire frame, neutral charcoal black, extremely subtle fine grain texture, almost plain, even lighting, no shadows, no edges, no objects, no text, seamless background texture |
| black_paper_soul2_b.png | fc3b5dc9-e831-45a6-87d0-c788de088fd7 | (위와 같음) |

- 버린 후보: 흰 종이 3장(노란 점, 테두리, 조명 얼룩), 검정 2장(가장자리 그림자, 파란 테두리).

## 사용자(구매자) 사용 범위
- 허용: 자기 영상과 클라이언트 영상 안에서 배경으로 사용(상업 사용 포함)
- 금지: 이미지 파일만 떼어 재배포·재판매, 스톡으로 판매
- 금지: AI·머신러닝 모델의 학습, 미세조정, 증류에 사용
- 안내: 모양은 AI로 생성했다. 독점성과 저작권 보호를 보장하지 않는다.

## 폐기한 것
- 10/16에 만든 실사 질감 배경 10장(종이·천·보케 등)은 10/20 감성 변경으로 팩에서 뺐다. 생성 기록은 git 기록에 남아 있다.
