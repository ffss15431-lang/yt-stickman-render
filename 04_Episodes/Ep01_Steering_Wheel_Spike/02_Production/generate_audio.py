import asyncio
import json
import os
import subprocess
import wave
import edge_tts
import imageio_ffmpeg
import numpy as np
from scipy import signal

PROD_DIR = os.path.dirname(os.path.abspath(__file__))
EP_DIR = os.path.dirname(PROD_DIR)
AUDIO_DIR = os.path.join(PROD_DIR, "audio")
os.makedirs(AUDIO_DIR, exist_ok=True)
FFMPEG = imageio_ffmpeg.get_ffmpeg_exe()
SR = 44100

LINES = [
    # Beat 1 (Cold Paradox Hook)
    {"id": "b1_1", "beat": 1, "gap_after": 0.10, "voice": "en-US-AndrewMultilingualNeural", "rate": "+12%", "pitch": "+0Hz",
     "text": "If engineers bolted a razor-sharp steel spike straight onto your steering wheel,"},
    {"id": "b1_2", "beat": 1, "gap_after": 0.22, "voice": "en-US-AndrewMultilingualNeural", "rate": "+10%", "pitch": "+0Hz",
     "text": "car crashes wouldn't go up. They would practically vanish."},

    # Beat 2 (Inciting Attempt)
    {"id": "b2_1", "beat": 2, "gap_after": 0.12, "voice": "en-US-AndrewMultilingualNeural", "rate": "+14%", "pitch": "+0Hz",
     "text": "For decades, automakers made cars safer than ever—adding seatbelts, padded airbags, and crumple zones."},
    {"id": "b2_2", "beat": 2, "gap_after": 0.20, "voice": "en-US-AndrewMultilingualNeural", "rate": "+12%", "pitch": "+0Hz",
     "text": "Everyone expected reckless driving to drop. Instead, something strange happened."},

    # Beat 3 (Escalation & Crowd Reaction)
    {"id": "b3_1", "beat": 3, "gap_after": 0.10, "voice": "en-US-AndrewMultilingualNeural", "rate": "+14%", "pitch": "+0Hz",
     "text": "Wrapped inside a steel pillow, drivers stopped feeling scared."},
    {"id": "b3_2", "beat": 3, "gap_after": 0.22, "voice": "en-US-AndrewMultilingualNeural", "rate": "+15%", "pitch": "+0Hz",
     "text": "They started texting, tailgating, and slamming the gas—trading your extra safety straight for reckless speed."},

    # Beat 4 (The Hidden Twist)
    {"id": "b4_1", "beat": 4, "gap_after": 0.12, "voice": "en-US-AndrewMultilingualNeural", "rate": "+12%", "pitch": "+0Hz",
     "text": "Economist Gordon Tullock suggested a dark thought experiment:"},
    {"id": "b4_2", "beat": 4, "gap_after": 0.18, "voice": "en-US-AndrewMultilingualNeural", "rate": "+11%", "pitch": "-2Hz",
     "text": "rip out the airbag, and aim a blade straight at the driver's heart."},
    {"id": "b4_3", "beat": 4, "gap_after": 0.22, "voice": "en-US-AndrewMultilingualNeural", "rate": "+12%", "pitch": "+0Hz",
     "text": "Suddenly, nobody speeds. Every turn feels like carrying nitroglycerin."},

    # Beat 5 (Razor Payoff)
    {"id": "b5_1", "beat": 5, "gap_after": 0.35, "voice": "en-US-AndrewMultilingualNeural", "rate": "+12%", "pitch": "+0Hz",
     "text": "Your brain hates danger less than it hates feeling unprotected—which means the safest car on Earth might just be the one that terrifies you to drive."},
]


async def synth_line(line):
    mp3_p = os.path.join(AUDIO_DIR, f"{line['id']}.mp3")
    raw_wav = os.path.join(AUDIO_DIR, f"{line['id']}_raw.wav")
    trim_wav = os.path.join(AUDIO_DIR, f"{line['id']}.wav")

    comm = edge_tts.Communicate(
        line["text"], line["voice"], rate=line["rate"], pitch=line["pitch"], boundary="WordBoundary"
    )
    words = []
    with open(mp3_p, "wb") as fp:
        async for chunk in comm.stream():
            if chunk["type"] == "audio":
                fp.write(chunk["data"])
            elif chunk["type"] == "WordBoundary":
                words.append({
                    "word": chunk["text"],
                    "offset_s": chunk["offset"] / 1e7,
                    "dur_s": chunk["duration"] / 1e7,
                })

    subprocess.run([FFMPEG, "-y", "-i", mp3_p, "-ac", "1", "-ar", str(SR), raw_wav], check=True, capture_output=True)
    subprocess.run([
        FFMPEG, "-y", "-i", raw_wav,
        "-af", "silenceremove=start_periods=1:start_silence=0.02:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_silence=0.04:start_threshold=-45dB,areverse",
        trim_wav,
    ], check=True, capture_output=True)

    with wave.open(trim_wav, "rb") as w:
        pcm = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32768.0

    dur_s = len(pcm) / SR
    lead_shift = max(0.0, words[0]["offset_s"] - 0.02) if words else 0.0
    for w_item in words:
        w_item["offset_s"] = max(0.0, w_item["offset_s"] - lead_shift)

    for tmp in (mp3_p, raw_wav):
        if os.path.exists(tmp):
            os.remove(tmp)
    return pcm, dur_s, words


def butter_lpf(x, cutoff):
    b, a = signal.butter(2, min(0.95, cutoff / (SR * 0.5)), btype="low")
    return signal.filtfilt(b, a, x)


def butter_bpf(x, low, high):
    b, a = signal.butter(2, [max(0.01, low / (SR * 0.5)), min(0.95, high / (SR * 0.5))], btype="band")
    return signal.filtfilt(b, a, x)


def add_at(mix, snd, t_sec, gain=1.0):
    i0 = int(round(t_sec * SR))
    if i0 >= len(mix):
        return
    s0 = max(0, -i0)
    d0 = max(0, i0)
    n = min(len(snd) - s0, len(mix) - d0)
    if n > 0:
        mix[d0:d0 + n] += snd[s0:s0 + n] * gain


def make_kick(dur=0.22):
    t = np.arange(int(dur * SR)) / SR
    f = 46.0 + 115.0 * np.exp(-26.0 * t)
    ph = 2.0 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.exp(-11.0 * t)


def make_tick(dur=0.08):
    rng = np.random.default_rng(11)
    t = np.arange(int(dur * SR)) / SR
    n = rng.normal(0, 1, len(t))
    return butter_bpf(n, 2200, 6500) * np.exp(-52.0 * t)


def make_pluck(freq, dur=0.45):
    t = np.arange(int(dur * SR)) / SR
    wave_s = (np.sin(2 * np.pi * freq * t) + 0.35 * np.sin(4 * np.pi * freq * t) + 0.14 * np.sin(6 * np.pi * freq * t))
    return butter_lpf(wave_s, 1400) * np.exp(-5.5 * t) * 0.55


def make_whoosh(dur=0.24):
    rng = np.random.default_rng(3)
    t = np.arange(int(dur * SR)) / SR
    n = butter_bpf(rng.normal(0, 1, len(t)), 350, 2200)
    env = np.sin(np.pi * t / dur) ** 1.5
    return n * env * 0.45


def make_sweat_pop(dur=0.14):
    t = np.arange(int(dur * SR)) / SR
    f = 420.0 + 620.0 * (t / dur)
    ph = 2.0 * np.pi * np.cumsum(f) / SR
    return np.sin(ph) * np.sin(np.pi * t / dur) * 0.55


def make_metal_clink(dur=0.26):
    t = np.arange(int(dur * SR)) / SR
    s = np.sin(2 * np.pi * 1180 * t) + 0.6 * np.sin(2 * np.pi * 2410 * t) + 0.4 * np.sin(2 * np.pi * 3650 * t)
    return s * np.exp(-18.0 * t) * 0.35


async def main():
    full_voice = []
    all_words = []
    beat_starts = {}
    cur_t = 0.0

    for ln in LINES:
        pcm, dur_s, words = await synth_line(ln)
        if ln["beat"] not in beat_starts:
            beat_starts[ln["beat"]] = cur_t
        for w in words:
            all_words.append({
                "word": w["word"],
                "beat": ln["beat"],
                "start_s": round(cur_t + w["offset_s"], 4),
                "end_s": round(cur_t + w["offset_s"] + max(0.12, w["dur_s"]), 4),
            })
        full_voice.append(pcm)
        cur_t += dur_s
        gap = ln["gap_after"]
        full_voice.append(np.zeros(int(round(gap * SR)), dtype=np.float32))
        cur_t += gap

    voice_pcm = np.concatenate(full_voice)
    total_s = len(voice_pcm) / SR
    voice_wav = os.path.join(AUDIO_DIR, "voiceover_full.wav")
    with wave.open(voice_wav, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(np.clip(voice_pcm * 32767.0, -32767, 32767).astype(np.int16).tobytes())

    manifest = {
        "total_duration_s": round(total_s, 4),
        "beat_starts": {str(k): round(v, 4) for k, v in beat_starts.items()},
        "words": all_words,
    }
    with open(os.path.join(AUDIO_DIR, "voice_manifest.json"), "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)

    # Procedural Cinematic Tension / Curiosity Score + Foley
    n_samples = len(voice_pcm)
    t_arr = np.arange(n_samples) / SR
    music_l = np.zeros(n_samples, dtype=np.float32)
    music_r = np.zeros(n_samples, dtype=np.float32)

    # Sub-bass dark pad (D1=36.7Hz, D2=73.4Hz, A2=110Hz -> shifts Bb2 in Beat 4 twist!)
    pad_d = 0.20 * np.sin(2 * np.pi * 73.42 * t_arr) + 0.14 * np.sin(2 * np.pi * 110.0 * t_arr)
    fade = np.minimum(1.0, t_arr / 0.6) * np.minimum(1.0, (total_s - t_arr) / 1.2)
    music_l += pad_d * fade
    music_r += pad_d * fade

    bpm = 116.0
    step = 60.0 / bpm / 2.0  # eighth note (~0.2586s)
    # Dark intrigue pluck progression (D minor -> C -> Bb -> A)
    notes_hook = [146.83, 220.00, 174.61, 220.00, 146.83, 261.63, 196.00, 220.00]
    notes_twist = [116.54, 174.61, 233.08, 174.61, 130.81, 196.00, 261.63, 196.00]
    kick = make_kick()
    tick = make_tick()
    step_idx = 0
    ts = 0.0
    b4_t = beat_starts.get(4, 34.0)
    b5_t = beat_starts.get(5, 50.0)
    while ts < total_s - 0.8:
        if step_idx % 2 == 0 and ts < b5_t - 0.5:
            add_at(music_l, kick, ts, 0.36)
            add_at(music_r, kick, ts, 0.36)
        if step_idx % 2 == 1 and ts < b5_t - 0.5:
            add_at(music_l, tick, ts, 0.22)
            add_at(music_r, tick, ts, 0.28)
        prog = notes_twist if ts >= b4_t else notes_hook
        if step_idx % 2 == 0 and ts < b5_t + 0.6:
            pl = make_pluck(prog[(step_idx // 2) % len(prog)])
            pan = 0.35 if (step_idx % 4 == 0) else 0.65
            add_at(music_l, pl, ts, 0.42 * (1.0 - pan * 0.4))
            add_at(music_r, pl, ts, 0.42 * (0.6 + pan * 0.4))
        ts += step
        step_idx += 1

    # Foley hits: metal clink on open + swooshes on beat starts + sweat pop on payoff!
    whoosh = make_whoosh()
    pop = make_sweat_pop()
    clink = make_metal_clink()
    add_at(music_l, clink, 0.08, 0.7)
    add_at(music_r, clink, 0.08, 0.7)
    for b_num, bt in beat_starts.items():
        if b_num > 1 and bt > 0.2:
            add_at(music_l, whoosh, bt - 0.12, 0.75)
            add_at(music_r, whoosh, bt - 0.12, 0.75)
    add_at(music_l, pop, beat_starts.get(5, total_s - 5.0) + 0.6, 0.75)
    add_at(music_r, pop, beat_starts.get(5, total_s - 5.0) + 0.6, 0.75)

    # Smooth sidechain speech ducking behind crisp voiceover
    win = int(0.18 * SR)
    env = np.convolve(np.abs(voice_pcm), np.ones(win, dtype=np.float32) / win, mode="same")
    duck = 0.48 - 0.26 * np.clip(env / (np.percentile(env, 95) + 1e-6), 0.0, 1.0)
    mix_l = voice_pcm * 0.96 + music_l * duck
    mix_r = voice_pcm * 0.96 + music_r * duck
    stereo = np.stack([mix_l, mix_r], axis=1)
    stereo = np.clip(stereo * 32767.0, -32767, 32767).astype(np.int16)

    raw_mix = os.path.join(AUDIO_DIR, "_mix_raw.wav")
    final_mix = os.path.join(AUDIO_DIR, "final_audio_mix.wav")
    with wave.open(raw_mix, "wb") as w:
        w.setnchannels(2)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(stereo.tobytes())

    subprocess.run([
        FFMPEG, "-y", "-i", raw_mix,
        "-af", "loudnorm=I=-14:TP=-1.5:LRA=9",
        final_mix,
    ], check=True, capture_output=True)
    os.remove(raw_mix)
    print(f"Built Stickman Ep.1 Audio ({total_s:.2f}s, beats={beat_starts}, words={len(all_words)}) -> {final_mix}")


if __name__ == "__main__":
    asyncio.run(main())
