"""Builds the 54.0 s promo. Usage: build.py WORKDIR video_1.mp4 ... video_6.mp4
WORKDIR must hold Heebo.ttf. Output: WORKDIR/promo_1080p.mp4"""
import re
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
work = Path(sys.argv[1]).resolve()
clips = [str(Path(p).resolve()) for p in sys.argv[2:8]]
titles = work / "titles"
titles.mkdir(parents=True, exist_ok=True)

FPS = 30
CUTS = [(0, 9.5), (0, 9.0), (0, 9.0), (0.5, 9.5), (0, 9.5), (0.5, 8.9)]
TEXT = [(1.0, 8.5), (10.5, 17.5), (19.5, 26.5), (28.5, 35.5), (37.5, 44.5), (46.5, 53.5)]
DISSOLVE, TOTAL = 0.4, 54.0
FOLEY_TARGET = -34.0   # LUFS per clip; boost capped so room tone stays subtle


def run(*args):
    return subprocess.run(args, check=True, capture_output=True, text=True)


def foley_gain(path, start, end):
    log = run("ffmpeg", "-hide_banner", "-ss", str(start), "-to", str(end), "-i", path,
              "-af", "ebur128=peak=sample", "-f", "null", "-").stderr
    summary = log[log.rindex("Summary:"):]
    loud = float(re.search(r"I:\s+(-?[\d.]+) LUFS", summary).group(1))
    peak = float(re.search(r"Peak:\s+(-?[\d.]+) dBFS", summary).group(1))
    return min(FOLEY_TARGET - loud, -3.0 - peak, 6.0)


run("node", str(HERE / "titles.js"), str(work / "Heebo.ttf"), str(titles))
run(sys.executable, "-I", str(HERE / "music.py"), str(work / "music.wav"))

inputs, graph = [], []
for i, (clip, (a, b)) in enumerate(zip(clips, CUTS)):
    inputs += ["-i", clip]
    d = b - a
    gain = foley_gain(clip, a, b)
    print(f"clip {i + 1}: {d:.2f}s foley gain {gain:+.1f} dB")
    graph.append(
        f"[{i}:v]trim={a}:{b},setpts=PTS-STARTPTS,"
        f"scale=1920:1080:flags=lanczos:in_color_matrix=bt709:out_color_matrix=bt709,"
        f"unsharp=5:5:0.35,fps={FPS},trim=end_frame={round(d * FPS)},setsar=1,"
        f"format=yuv420p,settb=1/{FPS}[v{i}]")
    graph.append(
        f"[{i}:a]atrim={a}:{b},asetpts=PTS-STARTPTS,volume={gain:.2f}dB,"
        f"apad,atrim=0:{d},afade=t=in:d=0.03,afade=t=out:st={d - 0.03:.3f}:d=0.03[a{i}]")

# hard cuts 1-5, dissolve 5-6, one grade over everything, then titles
head = sum(b - a for a, b in CUTS[:5])
graph.append("".join(f"[v{i}]" for i in range(5)) + "concat=n=5:v=1:a=0,settb=1/30[head]")
graph.append(f"[head][v5]xfade=transition=fade:duration={DISSOLVE}:offset={head - DISSOLVE:.3f}[joined]")
graph.append("[joined]colortemperature=temperature=6100:pl=1,eq=contrast=1.06:saturation=1.03,"
             "vignette=angle=PI/12:dither=1,format=yuv420p[g0]")
for k, (start, end) in enumerate(TEXT):
    inputs += ["-loop", "1", "-framerate", str(FPS), "-t", str(TOTAL), "-i", str(titles / f"t{k + 1}.png")]
    idx = 6 + k
    graph.append(f"[{idx}:v]format=rgba,fade=t=in:st={start}:d=0.5:alpha=1,"
                 f"fade=t=out:st={end - 0.4}:d=0.4:alpha=1[t{k}]")
    graph.append(f"[g{k}][t{k}]overlay=x=0:y='if(lt(t,{start + 0.6}),18*pow(1-min(max((t-{start})/0.6,0),1),3),0)'"
                 f":eval=frame:format=auto:enable='between(t,{start},{end})'[g{k + 1}]")
graph.append(f"[g6]fade=t=out:st={TOTAL - 0.8}:d=0.8,format=yuv420p,"
             "setparams=range=tv:colorspace=bt709:color_primaries=bt709:color_trc=bt709[vout]")

# audio: foley (same joins as picture) + music
graph.append("".join(f"[a{i}]" for i in range(5)) + "concat=n=5:v=0:a=1[ahead]")
graph.append(f"[ahead][a5]acrossfade=d={DISSOLVE}[foley]")
inputs += ["-i", str(work / "music.wav")]
graph.append("[12:a]volume=-9dB[bed]")
graph.append(f"[foley][bed]amix=inputs=2:normalize=0,atrim=0:{TOTAL},"
             f"afade=t=out:st={TOTAL - 0.8}:d=0.8[premix]")

# video pass, with the unnormalised mix kept as PCM
run("ffmpeg", "-v", "error", "-y", *inputs, "-filter_complex", ";".join(graph),
    "-map", "[vout]", "-r", str(FPS), "-c:v", "libx264", "-preset", "slow", "-profile:v", "high",
    "-b:v", "12M", "-maxrate", "18M", "-bufsize", "24M", "-t", str(TOTAL), str(work / "video.mp4"),
    "-map", "[premix]", "-c:a", "pcm_f32le", str(work / "premix.wav"))

# linear gain to -16 LUFS, limiter for true peaks
log = run("ffmpeg", "-hide_banner", "-i", str(work / "premix.wav"), "-af", "ebur128", "-f", "null", "-").stderr
loud = float(re.search(r"I:\s+(-?[\d.]+) LUFS", log[log.rindex("Summary:"):]).group(1))
run("ffmpeg", "-v", "error", "-y", "-i", str(work / "video.mp4"), "-i", str(work / "premix.wav"),
    "-map", "0:v", "-map", "1:a", "-c:v", "copy",
    "-af", f"volume={-16 - loud:.2f}dB,aresample=192000,alimiter=limit=0.82:level=false,aresample=48000",
    "-c:a", "aac", "-b:a", "256k", "-movflags", "+faststart", str(work / "promo_1080p.mp4"))
print("done", work / "promo_1080p.mp4")
