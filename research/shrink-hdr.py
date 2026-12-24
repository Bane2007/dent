# Halves a Radiance .hdr (RGBE, new-style RLE or flat) with a 2x2 box filter and writes it back RLE-encoded.
# The sky only lights and reflects the scene, so half resolution looks the same and loads much faster.
# Run: python research/shrink-hdr.py public/day.hdr public/day.hdr
import sys, numpy as np
def read(p):
    b = open(p, 'rb').read(); i = b.index(b'\n\n') + 2; j = b.index(b'\n', i); dims = b[i:j].split(); h, w = int(dims[1]), int(dims[3]); i = j + 1
    img = np.zeros((h, w, 4), np.uint8)
    for y in range(h):
        if b[i] == 2 and b[i + 1] == 2:
            i += 4
            for c in range(4):
                x = 0
                while x < w:
                    n = b[i]; i += 1
                    if n > 128: n -= 128; img[y, x:x + n, c] = b[i]; i += 1
                    else: img[y, x:x + n, c] = np.frombuffer(b[i:i + n], np.uint8); i += n
                    x += n
        else: img[y] = np.frombuffer(b[i:i + 4 * w], np.uint8).reshape(w, 4); i += 4 * w
    e = img[..., 3].astype(np.float64); f = np.where(img[..., 3] > 0, np.ldexp(1.0, (e - 136).astype(int)), 0)
    return img[..., :3].astype(np.float64) * f[..., None]
def write(p, rgb):
    h, w, _ = rgb.shape; m = rgb.max(-1); mant, ex = np.frexp(m); s = np.where(m > 1e-32, mant * 256 / np.maximum(m, 1e-32), 0)
    q = np.zeros((h, w, 4), np.uint8); q[..., :3] = np.clip(rgb * s[..., None], 0, 255).astype(np.uint8); q[..., 3] = np.where(m > 1e-32, ex + 128, 0).astype(np.uint8)
    out = bytearray(b'#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n' + f'-Y {h} +X {w}\n'.encode())
    for y in range(h):
        out += bytes([2, 2, w >> 8, w & 255])
        for c in range(4):
            row = q[y, :, c]; x = 0
            while x < w:
                r = 1
                while x + r < w and r < 127 and row[x + r] == row[x]: r += 1
                if r > 2: out += bytes([128 + r, row[x]]); x += r; continue
                k = x
                while k < w and k - x < 128 and not (k + 2 < w and row[k] == row[k + 1] == row[k + 2]): k += 1
                out += bytes([k - x]) + row[x:k].tobytes(); x = k
    open(p, 'wb').write(out)
a = read(sys.argv[1]); h, w, _ = a.shape; a = a[:h // 2 * 2, :w // 2 * 2].reshape(h // 2, 2, w // 2, 2, 3).mean((1, 3)); write(sys.argv[2], a); print('in', w, 'x', h, '-> out', w // 2, 'x', h // 2)
