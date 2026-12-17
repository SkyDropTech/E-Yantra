from PIL import Image, ImageDraw

with Image.open('frontend/public/images/cam_007_tiger_cubs.jpg') as im:
    w, h = im.size
    copy = im.copy()
    draw = ImageDraw.Draw(copy)
    boxes = [
        { 'label': 'Adult Tigress', 'x': 0.08, 'y': 0.17, 'width': 0.36, 'height': 0.71 },
        { 'label': 'Tiger Cub 1', 'x': 0.48, 'y': 0.39, 'width': 0.15, 'height': 0.33 },
        { 'label': 'Tiger Cub 2', 'x': 0.63, 'y': 0.37, 'width': 0.16, 'height': 0.31 }
    ]
    for b in boxes:
        x1 = int(b['x'] * w)
        y1 = int(b['y'] * h)
        x2 = int((b['x'] + b['width']) * w)
        y2 = int((b['y'] + b['height']) * h)
        draw.rectangle([x1, y1, x2, y2], outline="#10b981", width=3)
        label = b.get('label', '')
        draw.rectangle([x1, max(0, y1-18), x1 + len(label)*7 + 10, y1], fill="#047857")
        draw.text((x1 + 3, max(0, y1-16)), label, fill="white")
    copy.save('scratch/verif_tiger2.jpg')
    print("Saved scratch/verif_tiger2.jpg")
