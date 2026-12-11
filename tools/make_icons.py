#!/usr/bin/env python3
"""МММ PWA · генератор PNG-иконок (только стандартная библиотека Python).
Запуск:  python tools/make_icons.py  ->  icons/icon-192.png, icon-512.png,
maskable-512.png, apple-touch-icon.png"""
import math, os, struct, zlib

NAVY = (7, 13, 30)      # --color-bg-base
GOLD = (197, 160, 89)   # --color-primary-500
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'icons')
M = [(156, 362), (156, 150), (256, 300), (356, 150), (356, 362)]  # буква «М», сетка 512

def render(size, maskable=False):
    s = size / 512.0
    k = 0.78 if maskable else 1.0                     # safe-zone maskable (центральные 80%)
    pts = [((x - 256) * k + 256, (y - 256) * k + 256) for x, y in M]
    half = 17.0 * k                                   # полуширина штриха
    segs = []
    for i in range(4):
        ax, ay = pts[i]; bx, by = pts[i + 1]
        dx, dy = bx - ax, by - ay
        segs.append((ax, ay, dx, dy, dx * dx + dy * dy,
                     min(ax, bx) - half - 1, max(ax, bx) + half + 1,
                     min(ay, by) - half - 1, max(ay, by) + half + 1))
    lim = (half + 0.5) ** 2
    rows = []
    for y in range(size):
        row = bytearray([0]); py = (y + 0.5) / s
        cheb_y = abs(py - 255.5)
        for x in range(size):
            px = (x + 0.5) / s
            a = 0.0
            for ax, ay, dx, dy, l2, x0, x1, y0, y1 in segs:
                if px < x0 or px > x1 or py < y0 or py > y1:
                    continue
                t = ((px - ax) * dx + (py - ay) * dy) / l2
                t = 0.0 if t < 0 else (1.0 if t > 1 else t)
                d2 = (px - ax - t * dx) ** 2 + (py - ay - t * dy) ** 2
                if d2 < lim:
                    aa = min(1.0, half + 0.5 - math.sqrt(d2))
                    if aa > a: a = aa
            if not maskable:                          # золотая рамка (any-purpose)
                edge = abs(max(abs(px - 255.5), cheb_y) - 213.5)
                if edge < 1.5:
                    aa = 1.5 - edge
                    if aa > a: a = min(1.0, aa)
            r = round(NAVY[0] + (GOLD[0] - NAVY[0]) * a)
            g = round(NAVY[1] + (GOLD[1] - NAVY[1]) * a)
            b = round(NAVY[2] + (GOLD[2] - NAVY[2]) * a)
            row += bytes((r, g, b))
        rows.append(bytes(row))
    return b''.join(rows)

def png(size, raw):
    def chunk(tag, data):
        c = tag + data
        return struct.pack('>I', len(data)) + c + struct.pack('>I', zlib.crc32(c))
    ihdr = struct.pack('>IIBBBBB', size, size, 8, 2, 0, 0, 0)
    return (b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', ihdr)
            + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b''))

os.makedirs(OUT, exist_ok=True)
for name, size, mask in [('icon-192.png', 192, False), ('icon-512.png', 512, False),
                         ('maskable-512.png', 512, True), ('apple-touch-icon.png', 180, False)]:
    data = png(size, render(size, mask))
    with open(os.path.join(OUT, name), 'wb') as f:
        f.write(data)
    print('icons/%s: %dx%d, %d байт' % (name, size, size, len(data)))