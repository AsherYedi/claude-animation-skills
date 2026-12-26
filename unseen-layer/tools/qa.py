#!/usr/bin/env python3
"""Automated QA for a finished Unseen Layer video.
usage: python3 tools/qa.py <prod_dir>      (expects final.mp4, timing.json, narration.wav in prod_dir)

Writes <prod_dir>/qa.json and <prod_dir>/qa_contact.png. Exit code 1 if a critical check fails.
Checks that need eyes or judgement (factual accuracy, visual quality) are NOT automated here:
inspect qa_contact.png and the script, and record that review in metadata.json.
"""
import difflib, json, os, re, subprocess, sys
import numpy as np, soundfile as sf

HERE = os.path.dirname(os.path.abspath(__file__))

def run(cmd):
    return subprocess.run(cmd, capture_output=True, text=True)

def words(s):
    s = s.lower().replace("-", " ")
    return re.findall(r"[a-z0-9]+", s)

def main(prod):
    mp4 = os.path.join(prod, "final.mp4")
    timing = json.load(open(os.path.join(prod, "timing.json")))
    res, crit = {}, []
    def check(name, ok, detail, critical=True):
        res[name] = {"pass": bool(ok), "detail": detail}
        if critical and not ok: crit.append(name)

    pr = json.loads(run(["ffprobe", "-v", "error", "-show_streams", "-show_format", "-of", "json", mp4]).stdout)
    v = next((s for s in pr["streams"] if s["codec_type"] == "video"), None)
    a = next((s for s in pr["streams"] if s["codec_type"] == "audio"), None)
    dur = float(pr["format"]["duration"])
    check("video_stream", v is not None, v and f'{v["codec_name"]} {v["width"]}x{v["height"]} {v["pix_fmt"]} {v["r_frame_rate"]}')
    check("audio_stream", a is not None, a and f'{a["codec_name"]} {a["sample_rate"]} Hz ch={a["channels"]}')
    if v:
        check("resolution_1080x1920", (v["width"], v["height"]) == (1080, 1920), f'{v["width"]}x{v["height"]}')
        check("fps_30", v["r_frame_rate"] in ("30/1", "30000/1000"), v["r_frame_rate"])
        check("codec_h264_yuv420p", v["codec_name"] == "h264" and v["pix_fmt"] == "yuv420p", f'{v["codec_name"]}/{v["pix_fmt"]}')
    if a: check("codec_aac", a["codec_name"] == "aac", a["codec_name"])
    check("duration_30_45s", 30 <= dur <= 45.5, f"{dur:.2f}s")
    dec = run(["ffmpeg", "-v", "error", "-i", mp4, "-f", "null", "-"])
    check("decodes_cleanly", dec.returncode == 0 and not dec.stderr.strip(), dec.stderr.strip()[:300] or "no decoder errors")

    # black frames: brand background is #101010 (~6% luma), so a true black is below 3%
    bd = run(["ffmpeg", "-v", "info", "-i", mp4, "-vf", "blackdetect=d=0.3:pix_th=0.03:pic_th=0.98", "-an", "-f", "null", "-"]).stderr
    blacks = re.findall(r"black_start:([\d.]+) black_end:([\d.]+)", bd)
    check("no_black_frames", not blacks, blacks or "none")
    # frozen stretches (render stalls) longer than 2.5 s
    fz = run(["ffmpeg", "-v", "info", "-i", mp4, "-vf", "freezedetect=n=0.0008:d=2.5", "-an", "-f", "null", "-"]).stderr
    freezes = re.findall(r"freeze_start: ([\d.]+)", fz)
    check("no_long_freezes", not freezes, freezes or "none", critical=False)

    # the opening decides whether anyone stays: frame 0 must already show the subject, and it must move
    raw = subprocess.run(["ffmpeg", "-v", "error", "-t", "1.5", "-i", mp4, "-vf", "fps=10,scale=108:192,format=gray",
                          "-f", "rawvideo", "-"], capture_output=True).stdout
    op = np.frombuffer(raw, np.uint8).reshape(-1, 192, 108).astype(float)
    bg = np.bincount(op[0].astype(int).ravel(), minlength=256).argmax()
    filled = float((np.abs(op[0] - bg) > 24).mean() * 100)
    motion = float(np.abs(np.diff(op, axis=0)).mean())
    check("frame0_shows_subject", filled >= 20, f"{filled:.0f}% of frame 0 differs from the background (need 20)")
    check("opening_moves", motion >= 1.0, f"mean change {motion:.2f} per 0.1 s in the first 1.5 s (need 1.0)")
    first = timing["segments"][0]["chunks"][0]
    check("voice_starts_at_once", first["start"] <= 0.3, f'first word at {first["start"]} s')

    # audio levels
    vd = run(["ffmpeg", "-v", "info", "-i", mp4, "-af", "volumedetect", "-vn", "-f", "null", "-"]).stderr
    mx = float(re.search(r"max_volume: ([-\d.]+) dB", vd).group(1))
    check("no_clipping", mx <= -0.5, f"max {mx} dB")
    eb = run(["ffmpeg", "-v", "info", "-i", mp4, "-af", "ebur128=peak=true", "-vn", "-f", "null", "-"]).stderr
    lufs = float(re.findall(r"I:\s+([-\d.]+) LUFS", eb)[-1])
    check("loudness_about_-14_LUFS", -16.5 <= lufs <= -12, f"{lufs} LUFS")
    sd = run(["ffmpeg", "-v", "info", "-i", mp4, "-af", "silencedetect=n=-45dB:d=1.5", "-vn", "-f", "null", "-"]).stderr
    sil = [float(x) for x in re.findall(r"silence_start: ([\d.]+)", sd)]
    last_speech = timing["segments"][-1]["end"]
    check("no_unintended_silence", not [s for s in sil if s < last_speech], sil or "none")

    # voice vs background: narration energy where speech is, against mix energy in pauses
    x, sr = sf.read(os.path.join(prod, "narration.wav"))
    seg_ok = []
    for s in timing["segments"]:
        for c in s["chunks"]:
            w = x[int(c["start"] * sr):int(c["end"] * sr)]
            rms = float(np.sqrt(np.mean(w ** 2))) if len(w) else 0
            seg_ok.append((c["show"], round(c["start"], 2), round(c["end"], 2), rms > 0.02))
    bad = [c for c in seg_ok if not c[3]]
    check("subtitle_windows_contain_speech", not bad, f"{len(seg_ok)} subtitle chunks; silent windows: {bad or 'none'}")
    gaps = [round(b["start"] - a_["end"], 2) for a_, b in zip(sum([s["chunks"] for s in timing["segments"]], [])[:-1], sum([s["chunks"] for s in timing["segments"]], [])[1:])]
    check("subtitles_continuous", all(g < 0.9 for g in gaps), f"max gap {max(gaps)} s")
    longest = max(len(c[0].replace("*", "")) for c in seg_ok)
    check("subtitle_line_length", longest <= 44, f"longest {longest} chars")

    # intelligibility: Whisper transcript vs the script the voice was asked to say
    tr = run([sys.executable, os.path.join(HERE, "transcribe.py"), mp4, os.path.join(prod, "timing.json")]).stdout
    heard = " ".join(l.split(None, 1)[1] if len(l.split(None, 1)) > 1 else "" for l in tr.strip().splitlines())
    script = " ".join(c["show"].replace("*", "") for s in timing["segments"] for c in s["chunks"])
    ratio = difflib.SequenceMatcher(None, words(script), words(heard)).ratio()
    check("asr_matches_script", ratio >= 0.85, f"word match {ratio:.2f}")
    res["asr_transcript"] = heard

    # contact sheet of representative frames (every ~2.8 s) for the human/visual review
    n = 16; times = [round(0.4 + i * (dur - 0.8) / (n - 1), 2) for i in range(n)]
    sel = "+".join(f"eq(n\\,{int(t * 30)})" for t in times)
    run(["ffmpeg", "-y", "-v", "error", "-i", mp4, "-vf", f"select='{sel}',scale=270:480,tile=8x2:padding=4:color=0x333333",
         "-frames:v", "1", "-vsync", "vfr", os.path.join(prod, "qa_contact.png")])
    res["contact_sheet_times"] = times

    out = {"critical_failures": crit, "passed": not crit, "checks": res}
    json.dump(out, open(os.path.join(prod, "qa.json"), "w"), indent=1, ensure_ascii=False)
    for k_, r in res.items():
        if isinstance(r, dict): print(f'{"PASS" if r["pass"] else "FAIL"}  {k_}: {r["detail"]}')
    print("QA", "PASSED" if not crit else f"FAILED: {crit}")
    sys.exit(1 if crit else 0)

if __name__ == "__main__":
    main(sys.argv[1])
