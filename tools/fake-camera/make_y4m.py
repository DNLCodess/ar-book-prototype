# Usage: python3 -I make_y4m.py out.y4m img0.png img1.png ...
# Sequence per image: 1s blank, 3s image (slowly moving), repeated; 15 fps, 640x480.
import sys
from PIL import Image
W, H, FPS = 640, 480, 15
out = open(sys.argv[1], 'wb')
out.write(f"YUV4MPEG2 W{W} H{H} F{FPS}:1 Ip A1:1 C420\n".encode())
def frame(img):
    y, cb, cr = img.convert('YCbCr').split()
    out.write(b'FRAME\n'); out.write(y.tobytes())
    out.write(cb.resize((W//2, H//2)).tobytes()); out.write(cr.resize((W//2, H//2)).tobytes())
blank = Image.new('RGB', (W, H), (90, 90, 90))
for path in sys.argv[2:]:
    src = Image.open(path).convert('RGB')
    for _ in range(FPS * 1): frame(blank)
    for i in range(FPS * 3):
        bg = Image.new('RGB', (W, H), (60, 55, 50))
        s = 360
        im = src.resize((s, s))
        bg.paste(im, ((W - s)//2 + (i % 10) - 5, (H - s)//2))
        frame(bg)
out.close()
