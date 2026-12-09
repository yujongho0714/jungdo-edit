#!/usr/bin/env python3
"""말 시간 맞추기: whisper.cpp 단어 시간(DTW) + 소리 에너지로 단어마다 시작·끝 초를 정한다.

whisper.cpp 기본 단어 시간은 많이 어긋난다(10/21 시험: "제가"를 1.56초로, 실제는 3.3초).
그래서 DTW 시간(-dtw large.v3.turbo -nfa)을 쓰고, 말소리가 시작하는 지점(무음이 끝나는 곳)에 맞춘다.

사용:
  (whisper.cpp) whisper-cli -m ggml-large-v3-turbo.bin -f 소리.wav -l ko -dtw large.v3.turbo -nfa -ojf -of 결과
  (mlx-whisper) mlx_whisper.transcribe(소리, path_or_hf_repo="mlx-community/whisper-large-v3-turbo", language="ko", word_timestamps=True) 결과를 json으로 저장
  python align_words.py 결과.json 소리.wav > words.json
결과: [{"text": "안녕하세요", "start": 0.09, "end": 0.5}, ...]  (초)
"""
import json
import subprocess
import sys

DTW_LEAD = 0.12  # DTW 시간은 단어 시작보다 0.1~0.15초 늦게 찍힌다(10/21 무음 경계와 비교)
SNAP = 0.25  # 이 안에 말소리 시작이 있으면 거기에 맞춘다


def silences(wav, db=-38, dur=0.2):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", wav, "-af", f"silencedetect=n={db}dB:d={dur}", "-f", "null", "-"],
                       capture_output=True, text=True)
    out, start = [], None
    for ln in r.stderr.splitlines():
        if "silence_start:" in ln:
            start = float(ln.split("silence_start:")[1].split()[0])
        elif "silence_end:" in ln and start is not None:
            out.append((start, float(ln.split("silence_end:")[1].split("|")[0])))
            start = None
    return out


def words_from_mlx(doc):
    """mlx-whisper / openai-whisper 결과(segments[].words[])"""
    words = []
    for seg in doc["segments"]:
        for w in seg.get("words", []):
            # mlx-whisper 단어 시작은 DTW처럼 늦게 찍히지 않아 앞당기지 않는다
            words.append({"text": w["word"].strip(), "t": w["start"] + DTW_LEAD, "seg_end": seg["end"]})
    return words


def words_from_dtw(doc):
    """토큰을 단어로 합친다(띄어쓰기로 시작하는 토큰이 새 단어)"""
    words = []
    for seg in doc["transcription"]:
        for tk in seg["tokens"]:
            t = tk["text"]
            if t.startswith("[_") or tk.get("t_dtw", -1) < 0:
                continue
            if t.startswith(" ") or not words:
                words.append({"text": t.strip(), "t": tk["t_dtw"] / 100, "seg_end": seg["offsets"]["to"] / 1000})
            else:
                words[-1]["text"] += t
    return words


def voice_onsets(wav, db=-38, min_gap=0.08):
    """10ms 에너지로 말소리가 시작하는 곳(조용하다가 소리가 나는 곳). 파일 맨 앞 소리 시작도 포함"""
    import numpy as np
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", wav, "-ac", "1", "-ar", "16000", "-f", "s16le", "-"], capture_output=True).stdout
    x = np.frombuffer(raw, dtype=np.int16).astype(np.float64) / 32768
    hop = 160
    n = len(x) // hop
    rms = np.sqrt(np.mean(x[: n * hop].reshape(n, hop) ** 2, axis=1) + 1e-12)
    loud = 20 * np.log10(rms) > db
    out, quiet = [], min_gap * 100  # 맨 앞은 조용했던 것으로 친다
    for i, v in enumerate(loud):
        if v and quiet >= min_gap * 100:
            out.append(round(i / 100, 2))
        quiet = 0 if v else quiet + 1
    return out


def align(doc, wav):
    sil = silences(wav)
    ws = words_from_mlx(doc) if "segments" in doc else words_from_dtw(doc)
    onsets = voice_onsets(wav)
    used, prev = set(), -1.0
    for w in ws:
        s = max(0.0, w["t"] - DTW_LEAD)
        near = [o for o in onsets if abs(o - s) <= SNAP and o not in used and o > prev + 0.1]
        if near:
            o = min(near, key=lambda q: abs(q - s))
            used.add(o)
            s = o
        w["start"] = round(max(s, prev + 0.12), 2)  # 단어마다 0.12초 이상
        prev = w["start"]
    for i, w in enumerate(ws):
        nxt = ws[i + 1]["start"] if i + 1 < len(ws) else w["seg_end"]
        # 다음 단어 전에 무음이 있으면 무음 시작에서 끝낸다
        gap = [a for a, b in sil if w["start"] < a < nxt]
        w["end"] = round(min(gap) if gap else nxt, 2)
    return [{"text": w["text"], "start": w["start"], "end": w["end"]} for w in ws]


if __name__ == "__main__":
    doc = json.load(open(sys.argv[1], encoding="utf-8"))
    print(json.dumps(align(doc, sys.argv[2]), ensure_ascii=False, indent=1))
