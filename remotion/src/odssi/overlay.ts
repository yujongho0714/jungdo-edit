// 편집 화면용: 자막이 화면 어디에 그려졌는지 알려 준다(드래그 핸들을 그 자리에 놓기 위해)
// React 컨텍스트는 Player 안까지 전달되지 않아서 DOM 이벤트로 알린다(버블링).

/** 컴포지션 좌표(실제 컴포지션 px) */
export type SubtitleBox = { left: number; top: number; w: number; h: number };
export const BOX_EVENT = "odssi-subtitle-box";
export type BoxEventDetail = { cueIndex: number; box: SubtitleBox };
