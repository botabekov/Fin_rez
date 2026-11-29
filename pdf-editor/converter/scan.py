"""Conservative grid reconstruction for ruled tables on OCR pages."""
from PIL import Image, ImageOps


def lines(image, min_length):
    """Find long uninterrupted dark runs, merging nearby scanlines."""
    data = image.tobytes()
    width,height = image.size
    result = []
    for row in range(height):
        pixels = data[row*width:(row+1)*width]
        start = None
        segments = []
        for col,value in enumerate(pixels+b"\xff"):
            if value < 115 and start is None:
                start = col
            if value >= 115 and start is not None:
                if col-start >= min_length:
                    segments.append((start,col))
                start = None
        for left,right in segments:
            if result and row-result[-1][3] <= 3 and abs(left-result[-1][0]) <= 4 and abs(right-result[-1][1]) <= 4:
                result[-1][3] = row
            else:
                result.append([left,right,row,row])
    return [(lo,hi,(start+end)/2) for lo,hi,start,end in result]


def ruler_table(image,bounds,words):
    gray = ImageOps.autocontrast(ImageOps.grayscale(image))
    gray.thumbnail((800,800))
    w,h = gray.size
    if min(w,h) < 100 or len(words) < 4:
        return None
    horizontal = lines(gray,w*.23)
    vertical = lines(gray.transpose(Image.Transpose.TRANSPOSE),h*.075)
    if not 3 <= len(horizontal) <= 70 or not 3 <= len(vertical) <= 60:
        return None
    sx,sy = (bounds[2]-bounds[0])/w,(bounds[3]-bounds[1])/h
    for left,right,_ in horizontal:
        ys = sorted({y for l,r,y in horizontal if abs(left-l) <= 5 and abs(right-r) <= 5})
        if len(ys) < 3 or min(b-a for a,b in zip(ys,ys[1:])) < 5:
            continue
        xs = sorted({col for top,bottom,col in vertical if abs(ys[0]-top) <= 5 and abs(ys[-1]-bottom) <= 5
                     and left-5 <= col <= right+5})
        if len(xs) < 3 or abs(xs[0]-left) > 5 or abs(xs[-1]-right) > 5 or min(b-a for a,b in zip(xs,xs[1:])) < 7:
            continue
        xs,ys = [bounds[0]+x*sx for x in xs],[bounds[1]+y*sy for y in ys]
        cells, used = [], set()
        for r,(y0,y1) in enumerate(zip(ys,ys[1:])):
            for c,(x0,x1) in enumerate(zip(xs,xs[1:])):
                collected = {}
                for i,word in enumerate(words):
                    x,y = word["center"]
                    if x0 <= x < x1 and y0 <= y < y1:
                        collected.setdefault(word["line"],[]).append(word)
                        used.add(i)
                ordered = [sorted(group,key=lambda word:word["center"][0])
                           for group in sorted(collected.values(),key=lambda group:group[0]["center"][1])]
                texts = [" ".join(word["text"] for word in group) for group in ordered]
                confidence = min((word["confidence"] for group in ordered for word in group),default=100)
                cells.append({"row":r,"col":c,"height":1,"width":1,"text":"\n".join(texts),
                              "confidence":confidence,"runs":[[{"text":s,"font":"DejaVu Sans","size":9}] for s in texts]})
        if sum(bool(cell["text"]) for cell in cells) >= 4 and len(used) >= 4:
            return {"type":"table","box":[xs[0],ys[0],xs[-1],ys[-1]],"xs":xs,"ys":ys,"cells":cells},used
    return None
