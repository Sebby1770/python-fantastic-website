"""Draw the studio's original paper studies using only the standard library.

Each folded sheet is an ellipse in space. A small orthographic renderer tests
the depth at each pixel, so sheets can overlap and weave behind one another.
"""
from __future__ import annotations

from array import array
import math
import random
import struct
import sys
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "static" / "img"
sys.path.insert(0, str(ROOT))

from studio import INK, palette_from_seed  # noqa: E402


def chunk(name: bytes, data: bytes) -> bytes:
    return struct.pack(">I", len(data)) + name + data + struct.pack(">I", zlib.crc32(name + data))


def render(path: str, palette: list[str], shape: int, size: int = 1120) -> None:
    rgb = [bytes.fromhex(color) for color in palette]
    colors = bytearray(3)  # transparent
    for index in range(255):
        n = index * (len(rgb) - 1) / 255
        low, high = rgb[int(n):int(n) + 2]
        colors.extend(round(a + (b - a) * (n % 1)) for a, b in zip(low, high))

    pixels = bytearray(size * size)
    depth = array("f", [-100.0]) * len(pixels)
    count = (100, 70, 95)[shape]
    cos, sin = math.cos, math.sin

    def rotate(x, y, z):
        a, b = ((0.52, -0.57), (0.72, 0.36), (0.28, -0.69))[shape]
        y, z = y * cos(a) - z * sin(a), y * sin(a) + z * cos(a)
        return x * cos(b) - y * sin(b), x * sin(b) + y * cos(b), z

    for sheet in range(count):
        angle = sheet * math.tau / count
        c, s = cos(angle), sin(angle)
        if shape == 0:
            radius = 0.63 + 0.048 * sin(3 * angle)
            w = 0.36 + 0.068 * sin(3 * angle)
            h = 0.40
            twist = angle * 0.5
            height = 0.155 * sin(2 * angle)
        elif shape == 1:
            radius = 0.59
            w, h = 0.47, 0.24
            twist = 1.5 * angle
            height = 0.24 * cos(3 * angle)
        else:
            radius = 0.62 + 0.07 * cos(5 * angle)
            w, h = 0.33, 0.22
            twist = angle
            height = 0.30 * sin(2 * angle)
        cx, cy, cz = rotate(radius * c, radius * s, height)
        # Radial and axial directions tilted into the tangent of the loop.
        lean = 0.52
        rx, ry = cos(lean) * c - sin(lean) * s, sin(lean) * c + cos(lean) * s
        ax, ay, az = rotate(w * rx * cos(twist), w * ry * cos(twist), w * sin(twist))
        bx, by, bz = rotate(-h * rx * sin(twist), -h * ry * sin(twist), h * cos(twist))
        det = ax * by - ay * bx
        if abs(det) < 1e-6:
            continue
        half_x, half_y = math.hypot(ax, bx), math.hypot(ay, by)
        scale = size / 2.24
        x0, y0 = size / 2 + cx * scale, size / 2 + cy * scale
        left = max(0, int(x0 - half_x * scale))
        right = min(size, int(x0 + half_x * scale) + 1)
        light = 0.33 - 0.21 * cy - 0.085 * cx + 0.12 * cz
        for y in range(max(0, int(y0 - half_y * scale)), min(size, int(y0 + half_y * scale) + 1)):
            dy = (y - y0) / scale
            for x in range(left, right):
                dx = (x - x0) / scale
                u = (dx * by - dy * bx) / det
                v = (dy * ax - dx * ay) / det
                r2 = u * u + v * v
                if r2 > 1:
                    continue
                z = cz + u * az + v * bz
                pos = y * size + x
                if z < depth[pos]:
                    continue
                depth[pos] = z
                brightness = light + 0.36 * r2 ** 3 + 0.27 * (z - cz) - 0.2 * dy
                rim = 0.18 * max(0.0, 1 - (1 - r2) * 70)
                pixels[pos] = min(255, max(1, int((brightness + rim) * 255)))

    raw = b"".join(b"\0" + pixels[i:i + size] for i in range(0, len(pixels), size))
    data = chunk(b"IHDR", struct.pack(">IIBBBBB", size, size, 8, 3, 0, 0, 0))
    data += chunk(b"PLTE", bytes(colors)) + chunk(b"tRNS", b"\0")
    data += chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")
    (OUT / path).write_bytes(b"\x89PNG\r\n\x1a\n" + data)


def poster(path: str, seed: str) -> None:
    """Render three print textures using the same colors as their Studio Lab links."""
    width, height = 900, 675
    rgb = [bytes.fromhex(c[1:]) for c in palette_from_seed(seed)] + [bytes.fromhex(INK[1:])]

    # Each print uses at most four ink ramps. Index those ramps directly
    # so every pixel occupies one byte, including the seeded print grain.
    ramps = {
        "northline": [(4, 4), (3, 4), (2, 5), (0, 5)],
        "meridian": [(0, 2), (3, 4), (0, 1)],
        "cobalt-room": [(5, 2), (2, 3)],
    }[seed]
    colors = bytearray()
    for i, j in ramps:
        for index in range(64):
            t = index / 63
            colors.extend(round(a + t * (b - a)) for a, b in zip(rgb[i], rgb[j]))

    def blend(i, j, t):
        return ramps.index((i, j)) * 64 + min(63, max(0, round(63 * t + noise)))

    rng = random.Random(26)
    data = bytearray()
    # Irregular contours stay fixed across scanlines.
    hills = [[level - 0.16 * x / width + 0.065 * math.sin(x / 130 + n * 0.8)
              + 0.025 * math.cos(x / 56 + n) + 0.006 * math.sin(x / 14 + n * 4)
              + 0.004 * math.sin(x * 0.18) + rng.uniform(-0.004, 0.004)
              for x in range(width)] for n, level in enumerate([0.41, 0.53, 0.66, 0.8, 0.97])]
    for row in range(height):
        data.append(0)
        y = row / height
        for col in range(width):
            x = col / width
            noise = rng.gauss(0, 2.8)
            if seed == "northline":
                color = blend(4, 4, 0)
                if math.hypot(x - 0.32, (y - 0.23) * 0.75) < 0.1:
                    color = blend(3, 4, 0.38)
                for i, line in enumerate(hills):
                    if y > line[col]:
                        color = blend(2 if i == 0 else 0, 5, 0.31 + 0.12 * i - (y - line[col]) * 0.87)
            elif seed == "meridian":
                a, b = x - 0.5, (y - 0.5) * 0.75
                dist = math.hypot(a - 0.4 * b, b)
                phase = 45 * dist + math.atan2(b, a) * 2
                band = (phase % math.tau) / math.tau
                color = blend(0, 2, band ** 1.5)
                if dist > 0.38:
                    color = blend(3, 4, y)
                elif dist < 0.21:
                    color = blend(0, 1, 0.5 * band)
            else:
                beam = abs(x - 0.36 - 0.26 * y) / (0.05 + y * 0.5)
                strength = max(0, 1 - beam) ** 2
                glow = 1 - min(1, math.hypot(x - 0.72, (y - 0.93) * 2) * 1.8)
                color = blend(5, 2, strength + glow)
                if strength + glow > 1:
                    color = blend(2, 3, strength + glow - 1)
            data.append(color)

    header = struct.pack(">IIBBBBB", width, height, 8, 3, 0, 0, 0)
    body = chunk(b"IHDR", header) + chunk(b"PLTE", bytes(colors))
    body += chunk(b"IDAT", zlib.compress(data, 9)) + chunk(b"IEND", b"")
    (OUT / path).write_bytes(b"\x89PNG\r\n\x1a\n" + body)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    poster("work-northline.png", "northline")
    poster("work-meridian.png", "meridian")
    poster("work-cobalt.png", "cobalt-room")
    render("hero.png", ["440e02", "a61b03", "f3390b", "ff682d", "ffbd83"], 0)
    render("helix.png", ["090c35", "132595", "365df0", "78b6ff", "c3daff"], 1)
    render("ripple.png", ["092617", "074c3c", "138773", "73c39b", "d5ef97"], 2)


if __name__ == "__main__":
    main()
