"""Cut-out helper for pipeline/lib/library.mjs (runs in library/.venv-cutout). Prints one JSON line.

  cut <src> <out.png>            RGBA cut-out trimmed to content: keeps an existing alpha channel, keys a
                                 green screen, otherwise removes the background with rembg (isnet-general-use)
  flat <src> <out.jpg> <width>   flattened image scaled to <width> (backgrounds, textures)
  frame-stats <video>            {green, keyHex, bw} from a few frames of a clip
  sheet <out.jpg> <cols> <label=path>...   labelled contact sheet on a checkerboard (review)
"""
import json
import subprocess
import sys

import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = 200_000_000


def stats(rgb, alpha=None):
    """Share of saturated pixels (bw = mostly greyscale) on the visible part."""
    a = np.asarray(rgb.convert("RGB"), dtype=np.float32) / 255
    mx, mn = a.max(-1), a.min(-1)
    sat = (mx - mn) / np.maximum(mx, 1e-3)
    mask = np.ones(sat.shape, bool) if alpha is None else np.asarray(alpha) > 128
    if not mask.any():
        return {"bw": True, "colour": 0.0}
    colour = float((sat[mask] > 0.22).mean())
    return {"bw": colour < 0.04, "colour": round(colour, 3)}


def look(rgba):
    """'drawing' for flat-colour art (icons, line art, cartoons), 'photo' for photographic cut-outs: drawings put
    most visible pixels into a handful of colours and have almost no fine tonal variation."""
    a = np.asarray(rgba.convert("RGBA").resize((160, round(160 * rgba.height / max(1, rgba.width))) or 1), dtype=np.int16)
    vis = a[..., 3] > 200
    if vis.sum() < 50:
        return "drawing"
    q = (a[..., :3][vis] // 24).astype(np.int32)
    keys = q[:, 0] * 10000 + q[:, 1] * 100 + q[:, 2]
    _, counts = np.unique(keys, return_counts=True)
    top = np.sort(counts)[::-1][:6].sum() / counts.sum()
    g = a[..., :3].mean(-1)
    dx = np.abs(np.diff(g, axis=1))[vis[:, 1:] & vis[:, :-1]]
    fine = float(((dx > 2) & (dx < 25)).mean()) if dx.size else 0
    sparse = vis.mean() < 0.15  # outline art: thin strokes over mostly empty space
    return "drawing" if sparse or (top > 0.72 and fine < 0.35) else "photo"


def green_share(rgb):
    a = np.asarray(rgb.convert("RGB"), dtype=np.int16)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    m = (g > 90) & (g > r + 40) & (g > b + 40)
    return float(m.mean()), m


def key_green(img):
    """Chroma key with despill: alpha from how much green dominates, then pull green out of the edges."""
    a = np.asarray(img.convert("RGB"), dtype=np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    dom = g - np.maximum(r, b)
    alpha = np.clip(1 - (dom - 25) / 45, 0, 1)
    g2 = np.minimum(g, np.maximum(r, b) + 8)  # despill
    out = np.dstack([r, g2, b, alpha * 255]).astype(np.uint8)
    return Image.fromarray(out, "RGBA")


_SESSION = None


def rembg_cut(img):
    global _SESSION
    from rembg import new_session, remove

    if _SESSION is None:
        _SESSION = new_session("isnet-general-use")
    return remove(img.convert("RGB"), session=_SESSION, post_process_mask=True)


def trim(img, pad=6):
    bbox = img.getchannel("A").point(lambda v: 255 if v > 12 else 0).getbbox()
    if not bbox:
        return img
    x0, y0, x1, y1 = bbox
    return img.crop((max(0, x0 - pad), max(0, y0 - pad), min(img.width, x1 + pad), min(img.height, y1 + pad)))


def cmd_cut(src, out, mode="auto"):
    img = Image.open(src)
    img.load()
    method = None
    if img.mode in ("RGBA", "LA", "P") and "A" in img.convert("RGBA").getbands():
        rgba = img.convert("RGBA")
        if (np.asarray(rgba.getchannel("A")) < 250).mean() > 0.05:
            method = "alpha"
    if method is None:
        share, _ = green_share(img)
        if share > 0.25:
            rgba, method = key_green(img), "green"
        elif mode == "keep":
            rgba, method = img.convert("RGBA"), "none"
        else:
            rgba, method = rembg_cut(img), "rembg"
    rgba = trim(rgba)
    if max(rgba.size) > 1600:
        rgba.thumbnail((1600, 1600), Image.LANCZOS)
    rgba.save(out, optimize=True)
    cover = float((np.asarray(rgba.getchannel("A")) > 128).mean())
    print(json.dumps({"w": rgba.width, "h": rgba.height, "alpha": True, "method": method, "cover": round(cover, 3), "look": look(rgba), **stats(rgba, rgba.getchannel("A"))}))


def cmd_look(src):
    print(json.dumps({"look": look(Image.open(src))}))


def cmd_flat(src, out, width):
    img = Image.open(src).convert("RGB")
    width = int(width)
    if img.width > width:
        img = img.resize((width, round(img.height * width / img.width)), Image.LANCZOS)
    img.save(out, quality=88)
    print(json.dumps({"w": img.width, "h": img.height, "alpha": False, **stats(img)}))


def cmd_frame_stats(video):
    dur = float(subprocess.run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", video], capture_output=True, text=True).stdout or 1)
    greens, keys, bws = [], [], []
    for t in (0.2, 0.5, 0.8):
        raw = subprocess.run(["ffmpeg", "-v", "error", "-ss", str(dur * t), "-i", video, "-frames:v", "1", "-vf", "scale=160:-2", "-f", "image2pipe", "-vcodec", "png", "-"], capture_output=True).stdout
        if not raw:
            continue
        import io

        img = Image.open(io.BytesIO(raw)).convert("RGB")
        share, m = green_share(img)
        greens.append(share)
        if m.any():
            keys.append(np.asarray(img)[m].mean(0))
        bws.append(stats(img)["bw"])
    key = np.mean(keys, 0) if keys else np.array([0, 255, 0])
    print(json.dumps({"green": round(float(np.mean(greens or [0])), 3), "keyHex": "0x%02x%02x%02x" % tuple(int(v) for v in key), "bw": all(bws) if bws else False}))


def cmd_sheet(out, cols, *items):
    from PIL import ImageDraw

    cols, cell = int(cols), 220
    rows = (len(items) + cols - 1) // cols
    sheet = Image.new("RGB", (cols * cell, rows * (cell + 18)), (40, 40, 40))
    d = ImageDraw.Draw(sheet)
    for i, it in enumerate(items):
        label, f = it.split("=", 1)
        x, y = (i % cols) * cell, (i // cols) * (cell + 18)
        bg = Image.new("RGB", (cell - 6, cell - 6), (230, 230, 230))
        cd = ImageDraw.Draw(bg)
        for cy in range(0, cell, 16):
            for cx in range(0, cell, 16):
                if (cx // 16 + cy // 16) % 2:
                    cd.rectangle([cx, cy, cx + 15, cy + 15], fill=(200, 200, 200))
        try:
            im = Image.open(f).convert("RGBA")
            im.thumbnail((cell - 10, cell - 10))
            bg.paste(im, ((bg.width - im.width) // 2, (bg.height - im.height) // 2), im)
        except Exception as e:  # noqa: BLE001
            cd.text((6, 6), str(e)[:40], fill=(200, 0, 0))
        sheet.paste(bg, (x + 3, y + 3))
        d.text((x + 4, y + cell - 2), label[:34], fill=(255, 255, 255))
    sheet.save(out, quality=85)
    print(json.dumps({"out": out, "n": len(items)}))


def serve():
    """JSON lines in ([cmd, *args]) → the command's JSON line out (or {"error"}), one per request."""
    import contextlib
    import io

    for line in sys.stdin:
        try:
            cmd, *args = json.loads(line)
            buf = io.StringIO()
            with contextlib.redirect_stdout(buf):
                COMMANDS[cmd](*args)
            out = buf.getvalue().strip().split("\n")[-1]
        except Exception as e:  # noqa: BLE001
            out = json.dumps({"error": f"{type(e).__name__}: {e}"})
        sys.stdout.write(out + "\n")
        sys.stdout.flush()


COMMANDS = {}

if __name__ == "__main__":
    COMMANDS.update({"sheet": cmd_sheet, "cut": cmd_cut, "flat": cmd_flat, "frame-stats": cmd_frame_stats, "look": cmd_look})
    cmd, *args = sys.argv[1:]
    if cmd == "serve":
        serve()
        sys.exit(0)
    COMMANDS[cmd](*args)
