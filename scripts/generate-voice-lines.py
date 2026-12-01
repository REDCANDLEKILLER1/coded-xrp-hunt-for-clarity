#!/usr/bin/env python3
"""Generate the boss-banter voice lines (round 10, 2026-11-29).

Reads the line list dumped from src/game/content/BossBanter.ts
(node scripts dump -> /tmp/voice-lines.json: [{speaker, text}]),
renders each line with ElevenLabs, treats it per speaker, and
writes public/assets/audio/voice/<key>.mp3 plus the runtime
manifest public/assets/audio/voice-manifest.json.

Treatments:
- wingman (RCK, Hades): full CB radio — 300-3200 Hz bandpass,
  light grit, and a squelch burst opening and closing the line.
- xrpman (Harry): cockpit radio — wider band, softer squelch.
- boss (Callum): open channel — clean, low presence lift, a
  touch of room so he sounds big, no squelch.

Idempotent: a line whose treated file already exists is skipped
(no credits spent twice). Delete a file to re-render that line.
Credentials come from the registered ElevenLabs connector; the
key never appears here.
"""
import hashlib, json, os, subprocess, sys, urllib.request

sys.path.insert(0, "/opt/muse/skills/custom-connector-setup/bin")
from dynamic_credentials import add_surrogate_to_request, read_response_body

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
OUT_DIR = os.path.join(ROOT, "public", "assets", "audio", "voice")
MANIFEST = os.path.join(ROOT, "public", "assets", "audio", "voice-manifest.json")
LINES = json.load(open("/tmp/voice-lines.json"))

VOICES = {
    "wingman": ("sDjM9XSE8AEUZ1JYJD0r", {"stability": 0.45, "similarity_boost": 0.8}),   # Hades — RCK's picked voice
    "boss": ("N2lVS1w4EtoT3dr4eOWO", {"stability": 0.4, "similarity_boost": 0.75}),      # Callum — gravelly, unsettling
    "xrpman": ("SOYHLrjzK2X1ezoPC6cr", {"stability": 0.5, "similarity_boost": 0.8}),     # Harry — fierce warrior
}

class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        raise RuntimeError("redirect refused, verify the endpoint")

def tts(voice_id, settings, text, dest):
    payload = json.dumps({
        "text": text,
        "model_id": "eleven_multilingual_v2",
        "voice_settings": settings,
    }).encode()
    req = urllib.request.Request(
        f"https://api.elevenlabs.io/v1/text-to-speech/{voice_id}",
        data=payload, method="POST")
    req.add_header("Content-Type", "application/json")
    req.add_header("Accept", "audio/mpeg")
    add_surrogate_to_request(req, "custom.elevenlabs", allowed_hosts=["api.elevenlabs.io"])
    with urllib.request.build_opener(NoRedirect()).open(req, timeout=120) as r:
        audio = read_response_body(r)
    with open(dest, "wb") as f:
        f.write(audio)

def squelch(dur, gain, path):
    subprocess.run([
        "ffmpeg", "-y", "-f", "lavfi", "-i", "anoisesrc=color=white:duration=%f" % dur,
        "-af", f"bandpass=f=1500:width_type=o:w=1.2,volume={gain},afade=t=in:st=0:d=0.01,afade=t=out:st={max(0, dur-0.02)}:d=0.02",
        "-ar", "44100", "-ac", "1", path], check=True, capture_output=True)

def treat(speaker, raw, dest):
    if speaker == "wingman":
        sq_in, sq_out = "/tmp/sq_in.wav", "/tmp/sq_out.wav"
        squelch(0.09, 0.5, sq_in); squelch(0.07, 0.4, sq_out)
        filt = "highpass=f=300,lowpass=f=3200,acompressor=threshold=-18dB:ratio=3,volume=1.4"
        subprocess.run([
            "ffmpeg", "-y", "-i", sq_in, "-i", raw, "-i", sq_out,
            "-filter_complex", f"[1:a]{filt}[v];[0:a][v][2:a]concat=n=3:v=0:a=1[out]",
            "-map", "[out]", "-ar", "44100", "-ac", "1", "-b:a", "64k", dest],
            check=True, capture_output=True)
    elif speaker == "xrpman":
        sq_in, sq_out = "/tmp/sq_in2.wav", "/tmp/sq_out2.wav"
        squelch(0.06, 0.22, sq_in); squelch(0.05, 0.18, sq_out)
        filt = "highpass=f=200,lowpass=f=5200,volume=1.15"
        subprocess.run([
            "ffmpeg", "-y", "-i", sq_in, "-i", raw, "-i", sq_out,
            "-filter_complex", f"[1:a]{filt}[v];[0:a][v][2:a]concat=n=3:v=0:a=1[out]",
            "-map", "[out]", "-ar", "44100", "-ac", "1", "-b:a", "64k", dest],
            check=True, capture_output=True)
    else:  # boss — open channel, big and clean
        filt = "lowpass=f=7800,equalizer=f=180:width_type=o:w=1.2:g=3,aecho=0.8:0.6:55:0.12,volume=1.1"
        subprocess.run([
            "ffmpeg", "-y", "-i", raw, "-af", filt,
            "-ar", "44100", "-ac", "1", "-b:a", "64k", dest],
            check=True, capture_output=True)

def normalize(path):
    """Loudness-normalize a finished clip in place (round 15
    addendum 2: the raw treated clips measured -22..-31 dB mean —
    too quiet against SFX and music. One loudnorm target for
    every clip keeps old and new lines at a single level; see
    scripts/normalize-voice-clips.py for the library pass.)"""
    tmp = path + ".norm.mp3"
    subprocess.run([
        "ffmpeg", "-y", "-i", path, "-af", "loudnorm=I=-15:TP=-1.5:LRA=11",
        "-ar", "44100", "-ac", "1", "-b:a", "64k", tmp],
        check=True, capture_output=True)
    os.replace(tmp, path)

def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    manifest = {}
    for line in LINES:
        speaker, text = line["speaker"], line["text"]
        key = f"{speaker}-{hashlib.sha1(f'{speaker}|{text}'.encode()).hexdigest()[:10]}"
        dest = os.path.join(OUT_DIR, key + ".mp3")
        manifest[f"{speaker}|{text}"] = f"voice/{key}.mp3"
        if os.path.exists(dest) and os.path.getsize(dest) > 2000:
            print(f"skip {key}")
            continue
        voice_id, settings = VOICES[speaker]
        raw = f"/tmp/voice-raw-{key}.mp3"
        tts(voice_id, settings, text, raw)
        treat(speaker, raw, dest)
        normalize(dest)
        print(f"made {key} ({os.path.getsize(dest)} bytes) :: {text[:50]}")
    with open(MANIFEST, "w") as f:
        json.dump({"version": 1, "lines": manifest}, f, indent=1)
    print(f"manifest: {len(manifest)} lines")

if __name__ == "__main__":
    main()
