import argparse
import asyncio
import json
import os
import subprocess
import tempfile
import time
from pathlib import Path
import aiohttp
from aiohttp import web
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont
import imageio_ffmpeg

PROD_DIR = Path(__file__).resolve().parent
EP_DIR = PROD_DIR.parent
STICK_ROOT = EP_DIR.parent.parent
AUDIO_DIR = PROD_DIR / "audio"
SEG_DIR = PROD_DIR / "segments"
OUT_DIR = EP_DIR / "03_Output"
OUT_DIR.mkdir(parents=True, exist_ok=True)
SEG_DIR.mkdir(parents=True, exist_ok=True)

CHROME = r"C:\Program Files\Google\Chrome\Application\chrome.exe"
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
W, H, FPS = 1080, 1920, 60
N_WORKERS = 3

with open(AUDIO_DIR / "voice_manifest.json", "r", encoding="utf-8") as f:
    MANIFEST = json.load(f)

DURATION_S = float(MANIFEST["total_duration_s"])
TOTAL_FRAMES = int(np.ceil(DURATION_S * FPS))

TRANSITIONS = [
    (4.92,  "whip_left"),
    (8.05,  "xfade"),
    (14.48, "whip_left"),
    (19.61, "xfade"),
    (26.40, "xfade"),
    (28.73, "whip_right"),
    (35.10, "xfade"),
    (39.56, "whip_left"),
    (43.16, "xfade"),
]
TRANS_DUR = 0.16


def build_caption_chunks(words):
    chunks = []
    i = 0
    while i < len(words):
        w1 = words[i]
        t1 = w1["word"].strip()
        if i + 1 < len(words):
            w2 = words[i + 1]
            t2 = w2["word"].strip()
            gap = w2["start_s"] - w1["end_s"]
            comb = f"{t1} {t2}"
            if len(comb) <= 14 and gap < 0.28 and not t1.endswith((".", "?", "!", ":", ",")):
                chunks.append({"text": comb, "start_s": w1["start_s"], "end_s": w2["end_s"] + 0.14})
                i += 2
                continue
        chunks.append({"text": t1, "start_s": w1["start_s"], "end_s": w1["end_s"] + 0.14})
        i += 1
    for k in range(len(chunks) - 1):
        chunks[k]["end_s"] = min(chunks[k]["end_s"], chunks[k + 1]["start_s"])
    return chunks


CHUNKS = build_caption_chunks(MANIFEST["words"])
FONT_PATH = r"C:\Windows\Fonts\seguibl.ttf"
if not os.path.exists(FONT_PATH):
    FONT_PATH = r"C:\Windows\Fonts\ariblk.ttf"
FONT = ImageFont.truetype(FONT_PATH, 86)
CAP_CACHE = {}


def get_cap(txt):
    if txt not in CAP_CACHE:
        pad = 36
        d0 = ImageDraw.Draw(Image.new("RGBA", (10, 10)))
        bx = d0.textbbox((0, 0), txt, font=FONT, stroke_width=10)
        tw, th = bx[2] - bx[0] + pad * 2, bx[3] - bx[1] + pad * 2
        im = Image.new("RGBA", (tw, th), (0, 0, 0, 0))
        dr = ImageDraw.Draw(im)
        tx, ty = pad - bx[0], pad - bx[1]
        dr.text((tx + 3, ty + 6), txt, font=FONT, fill=(0, 0, 0, 195), stroke_width=11, stroke_fill=(0, 0, 0, 195))
        dr.text((tx, ty), txt, font=FONT, fill=(255, 255, 255, 255), stroke_width=10, stroke_fill=(12, 10, 10, 255))
        CAP_CACHE[txt] = cv2.cvtColor(np.array(im), cv2.COLOR_RGBA2BGRA)
    return CAP_CACHE[txt]


def overlay_caption(frame, t_sec):
    for ch in CHUNKS:
        if ch["start_s"] <= t_sec < ch["end_s"]:
            patch = get_cap(ch["text"])
            ph, pw = patch.shape[:2]
            x0, y0 = (W - pw) // 2, int(H * 0.68) - ph // 2
            x1, y1 = max(0, x0), max(0, y0)
            x2, y2 = min(W, x0 + pw), min(H, y0 + ph)
            sub = patch[y1 - y0:y2 - y0, x1 - x0:x2 - x0]
            a = sub[:, :, 3:4].astype(np.float32) / 255.0
            roi = frame[y1:y2, x1:x2].astype(np.float32)
            frame[y1:y2, x1:x2] = np.clip(sub[:, :, :3].astype(np.float32) * a + roi * (1.0 - a), 0, 255).astype(np.uint8)
            break
    return frame


def blend_transition(fa, fb, kind, u):
    eu = 0.5 - 0.5 * np.cos(np.pi * np.clip(u, 0.0, 1.0))
    if kind == "whip_left":
        shift = int(round(W * eu))
        out = np.empty_like(fa)
        if shift < W:
            out[:, :W - shift] = fa[:, shift:]
        if shift > 0:
            out[:, W - shift:] = fb[:, :shift]
        k = int(round(np.sin(np.pi * u) * 14))
        if k >= 3:
            out = cv2.blur(out, (k | 1, 1))
        return out
    elif kind == "whip_right":
        shift = int(round(W * eu))
        out = np.empty_like(fa)
        if shift > 0:
            out[:, :shift] = fb[:, W - shift:]
        if shift < W:
            out[:, shift:] = fa[:, :W - shift]
        k = int(round(np.sin(np.pi * u) * 14))
        if k >= 3:
            out = cv2.blur(out, (k | 1, 1))
        return out
    return cv2.addWeighted(fa, float(1.0 - eu), fb, float(eu), 0)


def raw_rgba_to_bgr(raw_bytes):
    arr = np.frombuffer(raw_bytes, dtype=np.uint8).reshape(H, W, 4)
    return cv2.flip(cv2.cvtColor(arr, cv2.COLOR_RGBA2BGR), 0)


async def run_render(preview_only=False):
    n_workers = 1 if preview_only else N_WORKERS
    chunk_size = ((TOTAL_FRAMES // n_workers) // 60) * 60
    ranges = []
    for i in range(n_workers):
        s = i * chunk_size
        e = TOTAL_FRAMES if i == n_workers - 1 else (i + 1) * chunk_size
        ranges.append((s, e))

    done_evs = [asyncio.Event() for _ in range(n_workers)]
    errs = [None] * n_workers
    progress = [0] * n_workers
    t_start = time.perf_counter()

    async def fetch_frame(ws, t_sec):
        await ws.send_str(json.dumps({"t": float(t_sec)}))
        msg = await asyncio.wait_for(ws.receive(), timeout=20.0)
        if msg.type == aiohttp.WSMsgType.TEXT:
            raise RuntimeError(f"JS error at t={t_sec:.2f}s: {msg.data}")
        if msg.type != aiohttp.WSMsgType.BINARY:
            raise RuntimeError(f"Unexpected WS type: {msg.type}")
        return raw_rgba_to_bgr(msg.data)

    async def handle_ws(req):
        wid = int(req.query.get("w", "0"))
        ws = web.WebSocketResponse(max_msg_size=32 * 1024 * 1024)
        await ws.prepare(req)
        try:
            ready_msg = await asyncio.wait_for(ws.receive(), timeout=25.0)
            ready_data = json.loads(ready_msg.data)
            if "error" in ready_data:
                raise RuntimeError(f"Worker {wid} init error: {ready_data['error']}")

            if preview_only:
                times = [2.2, 6.4, 12.2, 18.2, 22.0, 25.8, 27.5, 33.4, 37.4, 41.2, 46.2, 47.0]
                thumbs = []
                for ts in times:
                    fr = await fetch_frame(ws, ts)
                    fr = overlay_caption(fr, ts)
                    cv2.putText(fr, f"{ts:.1f}s", (24, 56), cv2.FONT_HERSHEY_SIMPLEX, 1.3, (255, 230, 120), 3, cv2.LINE_AA)
                    thumbs.append(cv2.resize(fr, (270, 480), interpolation=cv2.INTER_AREA))
                grid = np.vstack([
                    np.hstack(thumbs[0:4]),
                    np.hstack(thumbs[4:8]),
                    np.hstack(thumbs[8:12]),
                ])
                grid_path = PROD_DIR / "rendered_preview_grid_ep1.png"
                cv2.imwrite(str(grid_path), grid)
                print("Saved Ep1 preview grid ->", grid_path, flush=True)
            else:
                f_start, f_end = ranges[wid]
                seg_mp4 = SEG_DIR / f"seg_{wid}.mp4"
                ff_log = SEG_DIR / f"ffmpeg_seg_{wid}.log"
                cmd = [
                    FFMPEG, "-y",
                    "-f", "rawvideo", "-vcodec", "rawvideo",
                    "-s", f"{W}x{H}", "-pix_fmt", "bgr24", "-r", str(FPS),
                    "-i", "-", "-an",
                    "-c:v", "libx264", "-profile:v", "high", "-level", "4.2",
                    "-g", "60", "-fps_mode", "cfr", "-preset", "fast", "-crf", "18",
                    "-pix_fmt", "yuv420p", str(seg_mp4),
                ]
                with open(ff_log, "w", encoding="utf-8") as logf:
                    ff = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=logf)
                    for f_idx in range(f_start, f_end):
                        t_sec = f_idx / FPS
                        frame = await fetch_frame(ws, t_sec)
                        for t_cut, kind in TRANSITIONS:
                            if 0.0 <= (t_cut - t_sec) < TRANS_DUR:
                                next_fr = await fetch_frame(ws, t_cut + 0.005)
                                blend_u = 1.0 - ((t_cut - t_sec) / TRANS_DUR)
                                frame = blend_transition(frame, next_fr, kind, blend_u)
                                break
                        frame = overlay_caption(frame, t_sec)
                        ff.stdin.write(frame.tobytes())
                        progress[wid] += 1
                        tot = sum(progress)
                        if tot % 60 == 0:
                            el = time.perf_counter() - t_start
                            print(f"Ep1 progress: {tot}/{TOTAL_FRAMES} frames ({tot/el:.2f} fps)", flush=True)
                    ff.stdin.close()
                    ret = ff.wait()
                    if ret != 0:
                        raise RuntimeError(f"Worker {wid} FFmpeg failed ({ret})")
            await ws.send_str(json.dumps({"done": True}))
        except Exception as exc:
            errs[wid] = exc
        finally:
            done_evs[wid].set()
        return ws

    app = web.Application()
    app.router.add_get("/ws", handle_ws)
    app.router.add_static("/", str(STICK_ROOT))

    runner = web.AppRunner(app)
    await runner.setup()
    site = web.TCPSite(runner, "127.0.0.1", 0)
    await site.start()
    port = site._server.sockets[0].getsockname()[1]

    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as td:
        procs = []
        for wid in range(n_workers):
            p = subprocess.Popen([
                CHROME, "--headless=new", "--no-sandbox", "--no-first-run",
                "--disable-gpu-sandbox", "--enable-webgl", "--ignore-gpu-blocklist",
                f"--user-data-dir={td}/prof_{wid}",
                f"http://127.0.0.1:{port}/04_Episodes/Ep01_Steering_Wheel_Spike/02_Production/episode1.html?rpc=1&w={wid}",
            ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
            procs.append(p)
        print(f"Started {n_workers} browser(s) on port {port}", flush=True)
        try:
            await asyncio.wait_for(asyncio.gather(*(ev.wait() for ev in done_evs)), timeout=45.0 if preview_only else 1800.0)
            for e in errs:
                if e is not None:
                    raise e
        finally:
            for p in procs:
                try:
                    p.kill()
                except Exception:
                    pass
            await runner.cleanup()

    if preview_only:
        return

    concat_txt = SEG_DIR / "concat.txt"
    with open(concat_txt, "w", encoding="utf-8") as cf:
        for wid in range(n_workers):
            cf.write(f"file '{(SEG_DIR / f'seg_{wid}.mp4').as_posix()}'\n")

    out_mp4 = OUT_DIR / "Stickman_Ep1_Steering_Spike_60fps.mp4"
    audio_wav = AUDIO_DIR / "final_audio_mix.wav"
    ff_log = PROD_DIR / "ffmpeg_ep1.log"
    with open(ff_log, "w", encoding="utf-8") as logf:
        res = subprocess.run([
            FFMPEG, "-y",
            "-f", "concat", "-safe", "0", "-i", str(concat_txt),
            "-i", str(audio_wav),
            "-c:v", "copy", "-c:a", "aac", "-b:a", "192k", "-shortest",
            "-movflags", "+faststart", str(out_mp4),
        ], stderr=logf)
        if res.returncode != 0:
            raise RuntimeError(f"Final concat/mux failed, see {ff_log}")

    print(f"Rendered Ep1 ({TOTAL_FRAMES} frames, {DURATION_S:.2f}s, {time.perf_counter()-t_start:.1f}s) -> {out_mp4}")


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--preview", action="store_true")
    args = ap.parse_args()
    asyncio.run(run_render(preview_only=args.preview))
