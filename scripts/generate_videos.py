"""
Generate two seamless 6-second 30fps HD motion-graphics loop videos for
Esperanza Club Workshops:
  1. public/videos/video-editing-loop.mp4
  2. public/videos/ai-prompting-loop.mp4
Uses Pillow + NumPy piped directly into FFmpeg (H.264, yuv420p, faststart).
All animations are strictly periodic over t in [0, 1) for mathematically
seamless looping.
"""
import math
import os
import subprocess
import numpy as np
from PIL import Image, ImageDraw, ImageFont

W, H = 960, 540
FPS = 30
SECONDS = 6
TOTAL_FRAMES = FPS * SECONDS

# Esperanza Club Palette
BG_DARK = (30, 10, 15)
BG_MID = (64, 21, 29)
BG_LIGHT = (92, 33, 43)
ROSE = (212, 109, 119)
ROSE_BRIGHT = (232, 140, 149)
ROSE_DIM = (130, 56, 66)
IVORY = (245, 238, 232)
IVORY_DIM = (186, 168, 162)
PANEL = (40, 14, 20)
PANEL_BORDER = (118, 48, 59)


def get_font(size: int, bold: bool = False):
    candidates = [
        "C:/Windows/Fonts/consolab.ttf" if bold else "C:/Windows/Fonts/consola.ttf",
        "C:/Windows/Fonts/segoeuib.ttf" if bold else "C:/Windows/Fonts/segoeui.ttf",
        "C:/Windows/Fonts/arialbd.ttf" if bold else "C:/Windows/Fonts/arial.ttf",
    ]
    for path in candidates:
        if os.path.exists(path):
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


FONT_SM = get_font(13, False)
FONT_MD = get_font(16, True)
FONT_LG = get_font(26, True)
FONT_XL = get_font(40, True)


def make_radial_bg(phase: float, tint_shift: float = 0.0) -> Image.Image:
    y, x = np.mgrid[0:H, 0:W].astype(np.float32)
    nx = x / W
    ny = y / H

    cx1 = 0.25 + 0.12 * math.cos(phase * 2 * math.pi)
    cy1 = 0.30 + 0.10 * math.sin(phase * 2 * math.pi)
    cx2 = 0.78 + 0.10 * math.sin(phase * 2 * math.pi + 1.2)
    cy2 = 0.72 + 0.12 * math.cos(phase * 2 * math.pi + 0.8)

    d1 = np.exp(-((nx - cx1) ** 2 + (ny - cy1) ** 2) * 5.2)
    d2 = np.exp(-((nx - cx2) ** 2 + (ny - cy2) ** 2) * 4.5)

    r = BG_DARK[0] + d1 * (BG_LIGHT[0] - BG_DARK[0] + 35 * tint_shift) + d2 * 62
    g = BG_DARK[1] + d1 * (BG_LIGHT[1] - BG_DARK[1]) + d2 * 22
    b = BG_DARK[2] + d1 * (BG_LIGHT[2] - BG_DARK[2]) + d2 * 28

    arr = np.stack([
        np.clip(r, 0, 255),
        np.clip(g, 0, 255),
        np.clip(b, 0, 255),
    ], axis=-1).astype(np.uint8)
    return Image.fromarray(arr, mode="RGB")


def render_video_editing_frame(frame_idx: int) -> bytes:
    t = frame_idx / TOTAL_FRAMES
    ang = t * 2 * math.pi
    img = make_radial_bg(t, tint_shift=0.2)
    draw = ImageDraw.Draw(img, "RGBA")

    # Subtle technical grid
    for gx in range(0, W, 48):
        draw.line([(gx, 0), (gx, H)], fill=(245, 238, 232, 12), width=1)
    for gy in range(0, H, 48):
        draw.line([(0, gy), (W, gy)], fill=(245, 238, 232, 12), width=1)

    # Top NLE viewport frame
    vp_x0, vp_y0, vp_x1, vp_y1 = 44, 34, W - 44, 294
    draw.rounded_rectangle([vp_x0, vp_y0, vp_x1, vp_y1], radius=14, fill=(24, 8, 12, 215), outline=(212, 109, 119, 110), width=2)

    # Left preview monitor (cinematic 16:9 frame with animated color grading & camera reticle)
    mon_x0, mon_y0, mon_x1, mon_y1 = 64, 54, 594, 274
    draw.rounded_rectangle([mon_x0, mon_y0, mon_x1, mon_y1], radius=10, fill=(36, 12, 18, 255), outline=(245, 238, 232, 45), width=1)

    # Animated cinematic bands & light sweep inside monitor
    sweep_x = mon_x0 + int(((t * 1.0) % 1.0) * (mon_x1 - mon_x0))
    for i in range(6):
        bx = mon_x0 + 24 + i * 82 + int(math.sin(ang + i * 0.9) * 14)
        bh = 44 + int(34 * abs(math.sin(ang * 2 + i * 0.7)))
        by = (mon_y0 + mon_y1) // 2 - bh // 2
        col = ROSE if i % 2 == 0 else IVORY
        alpha = 190 if i % 2 == 0 else 145
        draw.rounded_rectangle([bx, by, bx + 54, by + bh], radius=6, fill=(col[0], col[1], col[2], alpha))

    # Diagonal light sweep
    draw.polygon([
        (sweep_x - 30, mon_y0),
        (sweep_x + 12, mon_y0),
        (sweep_x - 45, mon_y1),
        (sweep_x - 85, mon_y1),
    ], fill=(245, 238, 232, 26))

    # Rule-of-thirds viewfinder & crop corners
    for cx, cy, dx, dy in [
        (mon_x0 + 16, mon_y0 + 16, 18, 18),
        (mon_x1 - 16, mon_y0 + 16, -18, 18),
        (mon_x0 + 16, mon_y1 - 16, 18, -18),
        (mon_x1 - 16, mon_y1 - 16, -18, -18),
    ]:
        draw.line([(cx, cy), (cx + dx, cy)], fill=(245, 238, 232, 190), width=2)
        draw.line([(cx, cy), (cx, cy + dy)], fill=(245, 238, 232, 190), width=2)

    # REC indicator & timecode
    rec_alpha = 240 if math.sin(ang * 4) > -0.2 else 80
    draw.ellipse([mon_x0 + 28, mon_y0 + 24, mon_x0 + 38, mon_y0 + 34], fill=(235, 87, 99, rec_alpha))
    secs = int(t * 6)
    fnum = frame_idx % FPS
    tc = f"00:01:{secs:02d}:{fnum:02d}"
    draw.text((mon_x0 + 48, mon_y0 + 21), f"REC  {tc}", font=FONT_SM, fill=IVORY)
    draw.text((mon_x1 - 110, mon_y0 + 21), "24FPS  4K", font=FONT_SM, fill=ROSE_BRIGHT)

    # Right Color Wheels & RGB Scope panel
    sc_x0, sc_y0, sc_x1, sc_y1 = 614, 54, W - 64, 274
    draw.rounded_rectangle([sc_x0, sc_y0, sc_x1, sc_y1], radius=10, fill=(32, 11, 16, 235), outline=(212, 109, 119, 65), width=1)
    draw.text((sc_x0 + 16, sc_y0 + 12), "COLOR & LUMETRI", font=FONT_SM, fill=IVORY_DIM)

    # 3 animated color grading rings
    wheel_y = sc_y0 + 78
    for idx, label in enumerate(["LIFT", "GAMMA", "GAIN"]):
        wx = sc_x0 + 52 + idx * 88
        r_ring = 30
        draw.ellipse([wx - r_ring, wheel_y - r_ring, wx + r_ring, wheel_y + r_ring], outline=(245, 238, 232, 70), width=2)
        draw.ellipse([wx - r_ring + 6, wheel_y - r_ring + 6, wx + r_ring - 6, wheel_y + r_ring - 6], outline=(212, 109, 119, 130), width=2)
        px = wx + int(math.cos(ang * (idx + 1) + idx) * 12)
        py = wheel_y + int(math.sin(ang * (idx + 1) + idx) * 12)
        draw.line([(wx, wheel_y), (px, py)], fill=ROSE_BRIGHT, width=2)
        draw.ellipse([px - 4, py - 4, px + 4, py + 4], fill=IVORY)
        draw.text((wx - 18, wheel_y + 36), label, font=FONT_SM, fill=IVORY_DIM)

    # Live Waveform Scope bars
    wave_y = sc_y1 - 22
    for b_idx in range(36):
        bx = sc_x0 + 18 + b_idx * 7
        bh = int(12 + 34 * (0.5 + 0.5 * math.sin(ang * 2 + b_idx * 0.35)) * (0.6 + 0.4 * math.cos(ang - b_idx * 0.2)))
        col = ROSE_BRIGHT if b_idx % 3 == 0 else IVORY
        draw.rectangle([bx, wave_y - bh, bx + 4, wave_y], fill=(col[0], col[1], col[2], 185))

    # Bottom Multi-Track Timeline
    tl_x0, tl_y0, tl_x1, tl_y1 = 44, 314, W - 44, H - 30
    draw.rounded_rectangle([tl_x0, tl_y0, tl_x1, tl_y1], radius=14, fill=(24, 8, 12, 230), outline=(212, 109, 119, 110), width=2)

    # Ruler ticks
    ruler_y = tl_y0 + 26
    draw.line([(tl_x0 + 70, ruler_y), (tl_x1 - 20, ruler_y)], fill=(245, 238, 232, 60), width=1)
    for tx in range(tl_x0 + 70, tl_x1 - 20, 26):
        tall = 8 if (tx - tl_x0) % 78 == 0 else 4
        draw.line([(tx, ruler_y - tall), (tx, ruler_y)], fill=(245, 238, 232, 100), width=1)

    # Tracks V2, V1, A1, A2
    tracks = [
        ("V2", [(80, 220, ROSE), (260, 470, ROSE_BRIGHT), (510, 740, ROSE)]),
        ("V1", [(10, 310, IVORY), (322, 590, ROSE), (602, 775, IVORY)]),
        ("A1", [(30, 410, ROSE_DIM), (425, 760, ROSE_DIM)]),
        ("FX", [(120, 280, IVORY_DIM), (390, 560, ROSE_BRIGHT), (610, 720, IVORY_DIM)]),
    ]
    track_w = (tl_x1 - 20) - (tl_x0 + 74)
    scroll_px = int(t * track_w)
    for ti, (tlabel, clips) in enumerate(tracks):
        ty = tl_y0 + 38 + ti * 38
        draw.text((tl_x0 + 18, ty + 7), tlabel, font=FONT_SM, fill=IVORY_DIM)
        draw.line([(tl_x0 + 68, ty + 32), (tl_x1 - 20, ty + 32)], fill=(245, 238, 232, 20), width=1)
        for c0, c1, col in clips:
            # Seamless wrap clips subtly breathing
            shift = int(math.sin(ang + ti) * 8)
            x0 = max(tl_x0 + 74, tl_x0 + 74 + c0 + shift)
            x1 = min(tl_x1 - 24, tl_x0 + 74 + c1 + shift)
            if x1 > x0 + 10:
                draw.rounded_rectangle([x0, ty + 2, x1, ty + 28], radius=5, fill=(col[0], col[1], col[2], 195), outline=(245, 238, 232, 95), width=1)
                # Audio waveform inside A1
                if tlabel == "A1":
                    for wx in range(x0 + 6, x1 - 6, 5):
                        wh = int(3 + 8 * abs(math.sin(wx * 0.11 + ang * 2)))
                        mid = ty + 15
                        draw.line([(wx, mid - wh), (wx, mid + wh)], fill=(245, 238, 232, 165), width=2)
                # Keyframe diamonds on FX
                elif tlabel == "FX":
                    for kx in (x0 + 18, (x0 + x1) // 2, x1 - 18):
                        ky = ty + 15
                        draw.polygon([(kx, ky - 5), (kx + 5, ky), (kx, ky + 5), (kx - 5, ky)], fill=IVORY)

    # Moving Playhead (loops cleanly from left to right)
    playhead_x = tl_x0 + 74 + int(t * (track_w - 4))
    draw.line([(playhead_x, tl_y0 + 10), (playhead_x, tl_y1 - 8)], fill=IVORY, width=2)
    draw.polygon([
        (playhead_x - 8, tl_y0 + 8),
        (playhead_x + 8, tl_y0 + 8),
        (playhead_x, tl_y0 + 20),
    ], fill=ROSE_BRIGHT)

    return img.tobytes()


def render_ai_prompting_frame(frame_idx: int) -> bytes:
    t = frame_idx / TOTAL_FRAMES
    ang = t * 2 * math.pi
    img = make_radial_bg(t, tint_shift=-0.15)
    draw = ImageDraw.Draw(img, "RGBA")

    # Subtle dot matrix background
    for gx in range(24, W, 32):
        for gy in range(24, H, 32):
            draw.ellipse([gx - 1, gy - 1, gx + 1, gy + 1], fill=(245, 238, 232, 26))

    # Left Prompt Terminal Card
    px0, py0, px1, py1 = 44, 42, 470, H - 42
    draw.rounded_rectangle([px0, py0, px1, py1], radius=16, fill=(24, 8, 12, 228), outline=(212, 109, 119, 120), width=2)

    # Window header bar
    draw.line([(px0, py0 + 40), (px1, py0 + 40)], fill=(245, 238, 232, 32), width=1)
    for di, dcol in enumerate([(212, 109, 119, 220), (245, 238, 232, 140), (140, 75, 85, 160)]):
        draw.ellipse([px0 + 18 + di * 18, py0 + 15, px0 + 28 + di * 18, py0 + 25], fill=dcol)
    draw.text((px0 + 82, py0 + 13), "PROMPT STUDIO // SYSTEM", font=FONT_SM, fill=IVORY_DIM)

    # Animated structured prompt lines with smooth cyclic typing cursor
    prompt_lines = [
        ("ROLE", "Creative Director & Visual Architect"),
        ("TASK", "Synthesize cinematic storyboard"),
        ("STYLE", "Burgundy noir, crisp geometric light"),
        ("CONSTRAINTS", "Exact pacing, 24fps, high contrast"),
        ("OUTPUT", "Structured JSON + shot list"),
    ]
    # Periodic reveal progress (0 -> 1 -> hold -> reset smoothly with fade)
    cycle = (t * 1.0) % 1.0
    total_chars = sum(len(v) for _, v in prompt_lines)
    typed_chars = int(min(1.0, cycle * 1.45) * total_chars)
    fade_alpha = 255 if cycle < 0.88 else int(255 * max(0.0, (1.0 - cycle) / 0.12))

    y_cur = py0 + 62
    chars_left = typed_chars
    for idx, (tag, body) in enumerate(prompt_lines):
        # Pill tag
        draw.rounded_rectangle([px0 + 20, y_cur, px0 + 122, y_cur + 24], radius=6, fill=(212, 109, 119, int(fade_alpha * 0.28)), outline=(212, 109, 119, int(fade_alpha * 0.7)), width=1)
        draw.text((px0 + 30, y_cur + 5), tag, font=FONT_SM, fill=(245, 238, 232, fade_alpha))

        show_n = min(len(body), max(0, chars_left))
        chars_left -= len(body)
        shown = body[:show_n]
        draw.text((px0 + 22, y_cur + 32), f"> {shown}", font=FONT_SM, fill=(245, 238, 232, fade_alpha))
        if 0 <= chars_left + len(body) <= len(body) and show_n < len(body):
            cx = px0 + 36 + show_n * 7.8
            draw.rectangle([cx, y_cur + 32, cx + 8, y_cur + 47], fill=(232, 140, 149, 235))
        y_cur += 74

    # Bottom token meters inside terminal
    draw.text((px0 + 22, py1 - 52), "TOKENS: 1,024   TEMP: 0.35   PRECISION: HIGH", font=FONT_SM, fill=ROSE_BRIGHT)
    bar_w = px1 - px0 - 44
    fill_w = int(bar_w * (0.25 + 0.70 * (0.5 - 0.5 * math.cos(ang))))
    draw.rounded_rectangle([px0 + 22, py1 - 28, px1 - 22, py1 - 18], radius=5, fill=(245, 238, 232, 30))
    draw.rounded_rectangle([px0 + 22, py1 - 28, px0 + 22 + fill_w, py1 - 18], radius=5, fill=ROSE_BRIGHT)

    # Right Neural Graph & Synthesis Canvas
    gx0, gy0, gx1, gy1 = 496, 42, W - 44, H - 42
    draw.rounded_rectangle([gx0, gy0, gx1, gy1], radius=16, fill=(24, 8, 12, 222), outline=(212, 109, 119, 120), width=2)
    draw.text((gx0 + 22, gy0 + 18), "NEURAL LATENT GRAPH", font=FONT_SM, fill=IVORY_DIM)

    # 3-layer animated neural network with pulsing signals
    cx_center = (gx0 + gx1) // 2
    cy_center = (gy0 + gy1) // 2 + 10
    layers = [
        [(gx0 + 62, gy0 + 110 + i * 74) for i in range(4)],
        [(cx_center, gy0 + 92 + i * 62) for i in range(5)],
        [(gx1 - 62, gy0 + 132 + i * 86) for i in range(3)],
    ]

    # Edges with traveling pulse packets
    edge_idx = 0
    for li in range(len(layers) - 1):
        for p1 in layers[li]:
            for p2 in layers[li + 1]:
                edge_idx += 1
                pulse_t = (t * 2 + edge_idx * 0.13) % 1.0
                draw.line([p1, p2], fill=(245, 238, 232, 32), width=1)
                # Signal dot traveling along edge
                sx = p1[0] + (p2[0] - p1[0]) * pulse_t
                sy = p1[1] + (p2[1] - p1[1]) * pulse_t
                draw.ellipse([sx - 3, sy - 3, sx + 3, sy + 3], fill=(232, 140, 149, 215))

    # Nodes with periodic activation glow
    for li, layer in enumerate(layers):
        for ni, (nx, ny) in enumerate(layer):
            act = 0.5 + 0.5 * math.sin(ang * 2 - li * 1.1 + ni * 0.8)
            rad = int(10 + act * 5)
            draw.ellipse([nx - rad - 6, ny - rad - 6, nx + rad + 6, ny + rad + 6], fill=(212, 109, 119, int(55 * act)))
            fill_c = IVORY if act > 0.65 else ROSE
            draw.ellipse([nx - rad, ny - rad, nx + rad, ny + rad], fill=fill_c, outline=IVORY, width=2)

    # Orbital ring accent around center node
    orbit_r = 128
    ox = cx_center + int(math.cos(ang) * orbit_r)
    oy = cy_center + int(math.sin(ang) * orbit_r * 0.62)
    draw.ellipse([cx_center - orbit_r, cy_center - int(orbit_r * 0.62), cx_center + orbit_r, cy_center + int(orbit_r * 0.62)], outline=(245, 238, 232, 36), width=1)
    draw.ellipse([ox - 5, oy - 5, ox + 5, oy + 5], fill=IVORY)

    # Bottom status line
    draw.text((gx0 + 22, gy1 - 34), "VECTOR ALIGNMENT: 99.4%   CONVERGED", font=FONT_SM, fill=IVORY_DIM)

    return img.tobytes()


def encode_video(output_path: str, renderer):
    cmd = [
        "ffmpeg", "-y",
        "-f", "rawvideo",
        "-vcodec", "rawvideo",
        "-pix_fmt", "rgb24",
        "-s", f"{W}x{H}",
        "-r", str(FPS),
        "-i", "-",
        "-an",
        "-vcodec", "libx264",
        "-preset", "medium",
        "-crf", "21",
        "-pix_fmt", "yuv420p",
        "-movflags", "+faststart",
        output_path,
    ]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
    assert proc.stdin is not None
    for i in range(TOTAL_FRAMES):
        proc.stdin.write(renderer(i))
    proc.stdin.close()
    _, err = proc.communicate()
    if proc.returncode != 0:
        raise RuntimeError(f"FFmpeg failed for {output_path}: {err.decode(errors='ignore')}")
    size_kb = os.path.getsize(output_path) // 1024
    print(f"Generated {output_path} ({size_kb} KB)")


if __name__ == "__main__":
    os.makedirs("public/videos", exist_ok=True)
    encode_video("public/videos/video-editing-loop.mp4", render_video_editing_frame)
    encode_video("public/videos/ai-prompting-loop.mp4", render_ai_prompting_frame)
