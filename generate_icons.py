#!/usr/bin/env python3
"""Generate dependency-free PNG icons for the PWA."""

from __future__ import annotations

import math
import struct
import zlib
from pathlib import Path


ROOT = Path(__file__).resolve().parent
OUTPUT_DIR = ROOT / "assets"
SCALE = 2


def clamp(value: float, low: float = 0, high: float = 255) -> int:
    return round(max(low, min(high, value)))


def mix(base: tuple[float, float, float], color: tuple[float, float, float], amount: float):
    amount = max(0.0, min(1.0, amount))
    return tuple(base[index] * (1 - amount) + color[index] * amount for index in range(3))


def rounded_box_sdf(x: float, y: float, half_size: float, radius: float) -> float:
    qx = abs(x) - half_size + radius
    qy = abs(y) - half_size + radius
    outside = math.hypot(max(qx, 0), max(qy, 0))
    inside = min(max(qx, qy), 0)
    return outside + inside - radius


def pixel(x: float, y: float) -> tuple[int, int, int, int]:
    diagonal = (x + y) / 2
    color = (
        8 + 12 * diagonal,
        25 + 4 * diagonal,
        47 + 26 * diagonal,
    )

    cyan_glow = math.exp(-(((x - 0.21) ** 2 + (y - 0.16) ** 2) / 0.055))
    violet_glow = math.exp(-(((x - 0.82) ** 2 + (y - 0.83) ** 2) / 0.085))
    blue_glow = math.exp(-(((x - 0.52) ** 2 + (y - 0.5) ** 2) / 0.19))
    color = mix(color, (48, 225, 247), cyan_glow * 0.78)
    color = mix(color, (156, 67, 241), violet_glow * 0.72)
    color = mix(color, (50, 99, 221), blue_glow * 0.34)

    dx = x - 0.5
    dy = y - 0.5
    angle = math.radians(45)
    rx = dx * math.cos(angle) - dy * math.sin(angle)
    ry = dx * math.sin(angle) + dy * math.cos(angle)
    diamond = rounded_box_sdf(rx, ry, 0.195, 0.052)

    symbol_glow = math.exp(-((abs(diamond) / 0.042) ** 2))
    color = mix(color, (111, 203, 255), symbol_glow * 0.18)

    border = max(0.0, 1 - abs(diamond) / 0.011)
    if border:
        color = mix(color, (240, 251, 255), border * 0.92)

    center_distance = math.hypot(dx, dy)
    orb_glow = math.exp(-((center_distance / 0.12) ** 2))
    color = mix(color, (117, 223, 255), orb_glow * 0.23)
    if center_distance < 0.052:
        edge = min(1.0, (0.052 - center_distance) / 0.012)
        color = mix(color, (247, 253, 255), 0.72 + edge * 0.28)

    edge_distance = min(x, y, 1 - x, 1 - y)
    vignette = max(0.0, 1 - edge_distance / 0.24)
    color = mix(color, (3, 10, 22), vignette * 0.34)

    highlight = math.exp(-(((x - 0.29) ** 2 + (y - 0.1) ** 2) / 0.018))
    color = mix(color, (255, 255, 255), highlight * 0.16)
    return clamp(color[0]), clamp(color[1]), clamp(color[2]), 255


def png_chunk(chunk_type: bytes, data: bytes) -> bytes:
    payload = chunk_type + data
    return struct.pack(">I", len(data)) + payload + struct.pack(">I", zlib.crc32(payload))


def render_icon(size: int) -> bytes:
    render_size = size * SCALE
    source = []

    for py in range(render_size):
        row = []
        for px in range(render_size):
            row.append(pixel((px + 0.5) / render_size, (py + 0.5) / render_size))
        source.append(row)

    raw = bytearray()
    for y in range(size):
        raw.append(0)
        for x in range(size):
            samples = [
                source[y * SCALE + sy][x * SCALE + sx]
                for sy in range(SCALE)
                for sx in range(SCALE)
            ]
            for channel in range(4):
                raw.append(sum(sample[channel] for sample in samples) // len(samples))

    header = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)
    return (
        b"\x89PNG\r\n\x1a\n"
        + png_chunk(b"IHDR", header)
        + png_chunk(b"IDAT", zlib.compress(bytes(raw), 9))
        + png_chunk(b"IEND", b"")
    )


def main() -> None:
    OUTPUT_DIR.mkdir(exist_ok=True)
    for size in (180, 192, 512):
        target = OUTPUT_DIR / f"icon-{size}.png"
        target.write_bytes(render_icon(size))
        print(f"generated {target.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
