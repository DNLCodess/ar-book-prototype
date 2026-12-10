# Like make_y4m.py but shows each target with a perspective tilt (page seen at ~40 degrees).
import sys
from PIL import Image
W, H, FPS = 640, 480, 15
out = open(sys.argv[1], 'wb')
out.write(f"YUV4MPEG2 W{W} H{H} F{FPS}:1 Ip A1:1 C420\n".encode())
def frame(img):
    y, cb, cr = img.convert('YCbCr').split()
    out.write(b'FRAME\n'); out.write(y.tobytes()); out.write(cb.resize((W//2, H//2)).tobytes()); out.write(cr.resize((W//2, H//2)).tobytes())
def coeffs(dst, src):
    A = []; B = []
    for (x, y), (X, Y) in zip(dst, src):
        A += [[x, y, 1, 0, 0, 0, -X*x, -X*y], [0, 0, 0, x, y, 1, -Y*x, -Y*y]]; B += [X, Y]
    n = 8; M = [row[:] + [b] for row, b in zip(A, B)]
    for i in range(n):
        p = max(range(i, n), key=lambda r: abs(M[r][i])); M[i], M[p] = M[p], M[i]
        for r in range(n):
            if r != i:
                f = M[r][i] / M[i][i]; M[r] = [a - f * b for a, b in zip(M[r], M[i])]
    return [M[i][n] / M[i][i] for i in range(n)]
blank = Image.new('RGB', (W, H), (90, 90, 90))
for path in sys.argv[2:]:
    src = Image.open(path).convert('RGB').resize((600, 600)); S = 600
    dst = [(200, 120), (440, 120), (560, 440), (80, 440)]  # far edge narrower: phone tilted over the page
    c = coeffs(dst, [(0, 0), (S, 0), (S, S), (0, S)])
    warped = src.transform((W, H), Image.PERSPECTIVE, c, Image.BILINEAR, fillcolor=(60, 55, 50))
    for _ in range(FPS): frame(blank)
    for _ in range(FPS * 3): frame(warped)
out.close()
