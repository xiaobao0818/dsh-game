
import json, sys
from PIL import Image
before_title = Image.open(sys.argv[1]).convert('RGB')
after_title = Image.open(sys.argv[2]).convert('RGB')
before_play = Image.open(sys.argv[3]).convert('RGB')
after_play = Image.open(sys.argv[4]).convert('RGB')
def mean(img, box):
    im = img.crop(box)
    px = list(im.getdata())
    n = len(px)
    return [round(sum(p[i] for p in px)/n, 1) for i in range(3)]
# 标题主按钮区域（设计 1280x720：按钮中心 y≈0.6H）
W, H = before_title.size
btn = (int(W*0.34), int(H*0.53), int(W*0.66), int(H*0.67))
# 战斗网格区域（单位在第一排）
play_box = (int(W*0.08), int(H*0.38), int(W*0.55), int(H*0.66))
def diff_ratio(a, b, box):
    ia, ib = a.crop(box), b.crop(box)
    pa, pb = list(ia.getdata()), list(ib.getdata())
    changed = sum(1 for x, y in zip(pa, pb) if abs(x[0]-y[0])+abs(x[1]-y[1])+abs(x[2]-y[2]) > 24)
    return changed/max(1, len(pa))
out = {
  'title_button_before': mean(before_title, btn),
  'title_button_after': mean(after_title, btn),
  'title_button_delta': [round(mean(after_title, btn)[i]-mean(before_title, btn)[i],1) for i in range(3)],
  'title_pixel_diff_ratio': round(diff_ratio(before_title, after_title, (0,0,W,H)), 4),
  'play_pixel_diff_ratio': round(diff_ratio(before_play, after_play, play_box), 4),
  'size': [W,H],
}
print(json.dumps(out))
