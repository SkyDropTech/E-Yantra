from PIL import Image, ImageDraw

def test_animal_thumb(img_name, box, out_name):
    p = f"frontend/public/images/animals/{img_name}"
    with Image.open(p) as im:
        w, h = im.size
        copy = im.copy()
        draw = ImageDraw.Draw(copy)
        x1 = int(box['x'] * w)
        y1 = int(box['y'] * h)
        x2 = int((box['x'] + box['width']) * w)
        y2 = int((box['y'] + box['height']) * h)
        draw.rectangle([x1, y1, x2, y2], outline="#10b981", width=2)
        copy.save(f"scratch/{out_name}")
        print(f"Saved scratch/{out_name} ({w}x{h})")

test_animal_thumb('bengal_tiger.jpg', { 'x': 0.08, 'y': 0.08, 'width': 0.84, 'height': 0.84 }, 'thumb_tiger.jpg')
test_animal_thumb('indian_leopard.jpg', { 'x': 0.06, 'y': 0.10, 'width': 0.88, 'height': 0.80 }, 'thumb_leopard.jpg')
test_animal_thumb('asian_elephant.jpg', { 'x': 0.08, 'y': 0.06, 'width': 0.84, 'height': 0.88 }, 'thumb_elephant.jpg')
test_animal_thumb('nilgai.jpg', { 'x': 0.10, 'y': 0.08, 'width': 0.80, 'height': 0.84 }, 'thumb_nilgai.jpg')
test_animal_thumb('sloth_bear.jpg', { 'x': 0.10, 'y': 0.12, 'width': 0.80, 'height': 0.78 }, 'thumb_bear.jpg')
test_animal_thumb('chital_deer.jpg', { 'x': 0.10, 'y': 0.06, 'width': 0.80, 'height': 0.88 }, 'thumb_chital.jpg')
