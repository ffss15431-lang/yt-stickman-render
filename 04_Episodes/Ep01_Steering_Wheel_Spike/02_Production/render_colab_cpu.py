import argparse
import asyncio
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
from pathlib import Path

import aiohttp
from aiohttp import web
import cv2
import imageio_ffmpeg
import numpy as np
from PIL import Image, ImageDraw, ImageFont

PROD_DIR = Path(__file__).resolve().parent
EP_DIR = PROD_DIR.parent
STICK_ROOT = EP_DIR.parent.parent
AUDIO_DIR = PROD_DIR / "audio"
OUT_DIR = EP_DIR / "03_Output"
OUT_DIR.mkdir(parents=True, exist_ok=True)

FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
W, H, FPS = 1080, 1920, 60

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


def find_browser():
    """Find Chrome/Chromium executable across Linux (Colab/Playwright) and Windows."""
    env_bin = os.environ.get("CHROME_BIN")
    if env_bin and os.path.exists(env_bin):
        return env_bin

    candidates = [
        "/usr/bin/google-chrome",
        "/usr/bin/chromium",
        "/usr/bin/chromium-browser",
        r"C:\Program Files\Google\Chrome\Application\chrome.exe",
        r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    ]
    for c in candidates:
        if os.path.exists(c):
            return c

    for name in ("google-chrome", "chromium", "chromium-browser"):
        found = shutil.which(name)
        if found:
            return found

    # Check Playwright's downloaded Chromium cache
    pw_root = Path.home() / ".cache" / "ms-playwright"
    if pw_root.exists():
        for exe in sorted(pw_root.glob("chromium-*/chrome-linux*/chrome"), reverse=True):
            if exe.exists():
                return str(exe)
        for exe in sorted(pw_root.glob("chromium_headless_shell-*/chrome-linux*/headless_shell"), reverse=True):
            if exe.exists():
                return str(exe)

    raise FileNotFoundError(
        "No Chrome/Chromium binary found. Set CHROME_BIN or install Playwright chromium."
    )


def find_font():
    """Locate a heavy bold sans-serif font on Windows or Linux/Colab."""
    candidates = [
        str(PROD_DIR / "fonts" / "Montserrat-ExtraBold.ttf"),
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf",
        "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf",
        "/usr/share/fonts/truetype/freefont/FreeSansBold.ttf",
        r"C:\Windows\Fonts\seguibl.ttf",
        r"C:\Windows\Fonts\ariblk.ttf",
    ]
    for c in candidates:
        if os.path.exists(c):
            return ImageFont.truetype(c, 86)
    return ImageFont.load_default()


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
FONT = find_font()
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


def verify_chunk_mp4(mp4_path: Path, expected_frames: int) -> bool:
    """Confirm a checkpoint chunk exists, is non-empty, and decodes the exact frame count."""
    if not mp4_path.exists() or mp4_path.stat().st_size < 1024:
        return False
    cap = cv2.VideoCapture(str(mp4_path))
    if not cap.isOpened():
        cap.release()
        return False
    cnt = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    cap.release()
    return cnt == expected_frames


def write_progress(ckpt_dir: Path, chunks_spec: list, completed_ids: set, backup_dir: Path | None):
    state = {
        "total_frames": TOTAL_FRAMES,
        "total_chunks": len(chunks_spec),
        "completed_chunks": sorted(completed_ids),
        "completed_frames": sum(chunks_spec[i][2] - chunks_spec[i][1] for i in completed_ids),
        "updated_at": time.strftime("%Y-%m-%d %H:%M:%S UTC", time.gmtime()),
    }
    tmp = ckpt_dir / "progress.tmp.json"
    dst = ckpt_dir / "progress.json"
    tmp.write_text(json.dumps(state, indent=2), encoding="utf-8")
    os.replace(tmp, dst)
    if backup_dir is not None:
        backup_dir.mkdir(parents=True, exist_ok=True)
        shutil.copy2(dst, backup_dir / "progress.json")


def sync_chunk_to_backup(chunk_path: Path, backup_dir: Path | None):
    if backup_dir is None:
        return
    backup_dir.mkdir(parents=True, exist_ok=True)
    tmp_dst = backup_dir / (chunk_path.name + ".tmp")
    final_dst = backup_dir / chunk_path.name
    shutil.copy2(chunk_path, tmp_dst)
    os.replace(tmp_dst, final_dst)


def restore_from_backup(ckpt_dir: Path, backup_dir: Path | None, chunks_spec: list):
    """Pull any valid completed chunks from safe backup dir if local ckpt_dir is missing them."""
    if backup_dir is None or not backup_dir.exists():
        return
    for cid, f_start, f_end in chunks_spec:
        name = f"chunk_{cid:03d}.mp4"
        local_p = ckpt_dir / name
        bak_p = backup_dir / name
        expected = f_end - f_start
        if not verify_chunk_mp4(local_p, expected) and verify_chunk_mp4(bak_p, expected):
            print(f"[Restore] Restoring {name} from safe backup -> {local_p}", flush=True)
            tmp = ckpt_dir / (name + ".tmp")
            shutil.copy2(bak_p, tmp)
            os.replace(tmp, local_p)


async def run_render(
    chunk_frames: int = 30,
    n_workers: int = 2,
    ckpt_dir: Path = PROD_DIR / "colab_checkpoints",
    backup_dir: Path | None = None,
    out_mp4: Path = OUT_DIR / "Stickman_Ep1_Steering_Spike_60fps.mp4",
    cpu_mode: bool = True,
    max_chunks: int = 0,
    preview_only: bool = False,
):
    chrome_bin = find_browser()
    print(f"Using browser: {chrome_bin}", flush=True)
    print(f"CPU software WebGL mode: {cpu_mode}", flush=True)

    ckpt_dir.mkdir(parents=True, exist_ok=True)
    chunks_spec = []
    cid = 0
    for f0 in range(0, TOTAL_FRAMES, chunk_frames):
        f1 = min(TOTAL_FRAMES, f0 + chunk_frames)
        chunks_spec.append((cid, f0, f1))
        cid += 1

    restore_from_backup(ckpt_dir, backup_dir, chunks_spec)

    completed_ids = set()
    pending = []
    for c_id, f0, f1 in chunks_spec:
        p = ckpt_dir / f"chunk_{c_id:03d}.mp4"
        if verify_chunk_mp4(p, f1 - f0):
            completed_ids.add(c_id)
        else:
            if p.exists():
                p.unlink(missing_ok=True)
            pending.append((c_id, f0, f1))

    print(
        f"Checkpoints: {len(completed_ids)}/{len(chunks_spec)} chunks already done "
        f"({len(pending)} remaining).",
        flush=True,
    )

    if max_chunks > 0:
        pending = pending[:max_chunks]
        print(f"Capping this run to {len(pending)} chunk(s) (--max-chunks={max_chunks}).", flush=True)

    if preview_only:
        pending = []

    queue = asyncio.Queue()
    for item in pending:
        await queue.put(item)

    worker_count = 1 if preview_only else max(1, min(n_workers, max(1, len(pending))))
    t_start = time.perf_counter()

    ws_slots = {}
    slot_events = {}

    async def fetch_frame(ws, t_sec):
        await ws.send_str(json.dumps({"t": float(t_sec)}))
        msg = await asyncio.wait_for(ws.receive(), timeout=60.0)
        if msg.type == aiohttp.WSMsgType.TEXT:
            raise RuntimeError(f"JS error at t={t_sec:.2f}s: {msg.data}")
        if msg.type != aiohttp.WSMsgType.BINARY:
            raise RuntimeError(f"Unexpected WS type: {msg.type}")
        return raw_rgba_to_bgr(msg.data)

    async def handle_ws(req):
        wid = req.query.get("w", "0")
        ws = web.WebSocketResponse(max_msg_size=32 * 1024 * 1024)
        await ws.prepare(req)
        ready_msg = await asyncio.wait_for(ws.receive(), timeout=45.0)
        ready_data = json.loads(ready_msg.data)
        if "error" in ready_data:
            raise RuntimeError(f"Worker {wid} init error: {ready_data['error']}")
        ws_slots[wid] = ws
        slot_events[wid].set()
        # Keep handler alive until worker signals completion
        await slot_events[f"{wid}_done"].wait()
        return ws

    app = web.Application()
    app.router.add_get("/ws", handle_ws)
    app.router.add_static("/", str(STICK_ROOT))

    runner = web.AppRunner(app)
    await runner.setup()
    site = web.TCPSite(runner, "127.0.0.1", 0)
    await site.start()
    port = site._server.sockets[0].getsockname()[1]

    def spawn_chrome(wid: int, profile_dir: Path):
        flags = [
            chrome_bin,
            "--headless=new",
            "--no-sandbox",
            "--no-first-run",
            "--disable-dev-shm-usage",
            "--disable-gpu-sandbox",
            "--enable-webgl",
            "--ignore-gpu-blocklist",
            f"--user-data-dir={profile_dir}",
            "--window-size=1080,1920",
        ]
        if cpu_mode:
            flags.extend(["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        flags.append(
            f"http://127.0.0.1:{port}/04_Episodes/Ep01_Steering_Wheel_Spike/02_Production/episode1.html?rpc=1&w={wid}"
        )
        return subprocess.Popen(flags, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

    async def worker_loop(wid: int, td: str):
        nonlocal completed_ids
        tag = str(wid)
        prof = Path(td) / f"prof_{wid}"
        proc = None

        async def ensure_browser():
            nonlocal proc
            if tag in ws_slots and not ws_slots[tag].closed:
                return ws_slots[tag]
            if proc is not None:
                try:
                    proc.kill()
                except Exception:
                    pass
            slot_events[tag] = asyncio.Event()
            slot_events[f"{tag}_done"] = asyncio.Event()
            proc = spawn_chrome(wid, prof)
            await asyncio.wait_for(slot_events[tag].wait(), timeout=45.0)
            return ws_slots[tag]

        try:
            if preview_only:
                ws = await ensure_browser()
                times = [2.2, 6.4, 12.2, 18.2, 22.0, 25.8, 27.5, 33.4, 37.4, 41.2, 46.2, 47.0]
                thumbs = []
                for ts in times:
                    fr = await fetch_frame(ws, ts)
                    fr = overlay_caption(fr, ts)
                    cv2.putText(fr, f"{ts:.1f}s", (24, 56), cv2.FONT_HERSHEY_SIMPLEX, 1.3, (255, 230, 120), 3, cv2.LINE_AA)
                    thumbs.append(cv2.resize(fr, (270, 480), interpolation=cv2.INTER_AREA))
                grid = np.vstack([np.hstack(thumbs[0:4]), np.hstack(thumbs[4:8]), np.hstack(thumbs[8:12])])
                grid_path = PROD_DIR / "rendered_preview_grid_ep1.png"
                cv2.imwrite(str(grid_path), grid)
                print(f"Saved preview grid -> {grid_path}", flush=True)
                await ws.send_str(json.dumps({"done": True}))
                slot_events[f"{tag}_done"].set()
                return

            while True:
                try:
                    c_id, f_start, f_end = queue.get_nowait()
                except asyncio.QueueEmpty:
                    break

                chunk_mp4 = ckpt_dir / f"chunk_{c_id:03d}.mp4"
                tmp_mp4 = ckpt_dir / f"chunk_{c_id:03d}.tmp.mp4"
                ff_log = ckpt_dir / f"ffmpeg_chunk_{c_id:03d}.log"

                for attempt in range(2):
                    try:
                        ws = await ensure_browser()
                        cmd = [
                            FFMPEG, "-y",
                            "-f", "rawvideo", "-vcodec", "rawvideo",
                            "-s", f"{W}x{H}", "-pix_fmt", "bgr24", "-r", str(FPS),
                            "-i", "-", "-an",
                            "-c:v", "libx264", "-profile:v", "high", "-level", "4.2",
                            "-g", "60", "-fps_mode", "cfr", "-preset", "fast", "-crf", "18",
                            "-pix_fmt", "yuv420p", str(tmp_mp4),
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
                            ff.stdin.close()
                            ret = ff.wait()
                            if ret != 0:
                                raise RuntimeError(f"FFmpeg failed ({ret}) on chunk {c_id}")

                        if not verify_chunk_mp4(tmp_mp4, f_end - f_start):
                            raise RuntimeError(f"Chunk {c_id} verification failed")
                        os.replace(tmp_mp4, chunk_mp4)
                        sync_chunk_to_backup(chunk_mp4, backup_dir)
                        completed_ids.add(c_id)
                        write_progress(ckpt_dir, chunks_spec, completed_ids, backup_dir)
                        el = time.perf_counter() - t_start
                        done_frames = sum(chunks_spec[i][2] - chunks_spec[i][1] for i in completed_ids)
                        print(
                            f"[Worker {wid}] Saved chunk {c_id:03d}/{len(chunks_spec)-1:03d} "
                            f"({done_frames}/{TOTAL_FRAMES} frames, {el:.1f}s elapsed)",
                            flush=True,
                        )
                        break
                    except Exception as exc:
                        print(f"[Worker {wid}] Chunk {c_id} attempt {attempt+1} error: {exc}", flush=True)
                        tmp_mp4.unlink(missing_ok=True)
                        if tag in ws_slots:
                            ws_slots.pop(tag, None)
                        if attempt == 1:
                            raise
                queue.task_done()

            if tag in ws_slots and not ws_slots[tag].closed:
                await ws_slots[tag].send_str(json.dumps({"done": True}))
            if f"{tag}_done" in slot_events:
                slot_events[f"{tag}_done"].set()
        finally:
            if proc is not None:
                try:
                    proc.kill()
                except Exception:
                    pass

    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as td:
        if preview_only:
            await worker_loop(0, td)
        elif pending:
            await asyncio.gather(*(worker_loop(w, td) for w in range(worker_count)))

    await runner.cleanup()

    if preview_only:
        return

    if len(completed_ids) < len(chunks_spec):
        print(
            f"Partial checkpoint saved ({len(completed_ids)}/{len(chunks_spec)} chunks). "
            "Re-run to resume from the next chunk.",
            flush=True,
        )
        return

    concat_txt = ckpt_dir / "concat_chunks.txt"
    with open(concat_txt, "w", encoding="utf-8") as cf:
        for c_id, _, _ in chunks_spec:
            cf.write(f"file '{(ckpt_dir / f'chunk_{c_id:03d}.mp4').as_posix()}'\n")

    audio_wav = AUDIO_DIR / "final_audio_mix.wav"
    ff_log = ckpt_dir / "ffmpeg_final_mux.log"
    out_mp4.parent.mkdir(parents=True, exist_ok=True)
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

    if backup_dir is not None:
        sync_chunk_to_backup(out_mp4, backup_dir)

    print(
        f"COMPLETE! Rendered Ep1 ({TOTAL_FRAMES} frames, {DURATION_S:.2f}s, "
        f"{time.perf_counter()-t_start:.1f}s) -> {out_mp4}",
        flush=True,
    )


if __name__ == "__main__":
    ap = argparse.ArgumentParser(description="Resumable Colab CPU / Local Renderer for Stickman Ep.1")
    ap.add_argument("--preview", action="store_true", help="Render 12-frame preview grid only")
    ap.add_argument("--chunk-frames", type=int, default=30, help="Frames per checkpoint chunk (default: 30 = 0.5s)")
    ap.add_argument("--workers", type=int, default=2, help="Parallel headless browser workers (default: 2)")
    ap.add_argument("--ckpt-dir", type=Path, default=PROD_DIR / "colab_checkpoints", help="Local checkpoint folder")
    ap.add_argument("--backup-dir", type=Path, default=None, help="Safe backup directory (e.g. Google Drive folder)")
    ap.add_argument("--out", type=Path, default=OUT_DIR / "Stickman_Ep1_Steering_Spike_60fps.mp4")
    ap.add_argument("--no-cpu-gl", action="store_true", help="Allow hardware GPU WebGL instead of SwiftShader CPU")
    ap.add_argument("--max-chunks", type=int, default=0, help="Limit chunks rendered in this invocation (0 = all)")
    args = ap.parse_args()

    asyncio.run(run_render(
        chunk_frames=args.chunk_frames,
        n_workers=args.workers,
        ckpt_dir=args.ckpt_dir,
        backup_dir=args.backup_dir,
        out_mp4=args.out,
        cpu_mode=not args.no_cpu_gl,
        max_chunks=args.max_chunks,
        preview_only=args.preview,
    ))
