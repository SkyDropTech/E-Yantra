from PIL import Image, ImageDraw, ImageFont

def render_verification(img_path, boxes, out_path):
    with Image.open(img_path) as im:
        w, h = im.size
        copy = im.copy()
        draw = ImageDraw.Draw(copy)
        for b in boxes:
            x1 = int(b['x'] * w)
            y1 = int(b['y'] * h)
            x2 = int((b['x'] + b['width']) * w)
            y2 = int((b['y'] + b['height']) * h)
            draw.rectangle([x1, y1, x2, y2], outline="#10b981", width=3)
            label = b.get('label', '')
            draw.rectangle([x1, max(0, y1-18), x1 + len(label)*7 + 10, y1], fill="#047857")
            draw.text((x1 + 3, max(0, y1-16)), label, fill="white")
        copy.save(out_path)
        print(f"Verified {out_path}")

render_verification('frontend/public/images/cam_007_tiger_cubs.jpg', [
    { 'label': 'Adult Tigress', 'x': 0.18, 'y': 0.18, 'width': 0.63, 'height': 0.70 },
    { 'label': 'Tiger Cub 1', 'x': 0.49, 'y': 0.40, 'width': 0.15, 'height': 0.32 },
    { 'label': 'Tiger Cub 2', 'x': 0.64, 'y': 0.38, 'width': 0.16, 'height': 0.30 }
], 'scratch/verif_tiger.jpg')

render_verification('frontend/public/images/cam_018_chital_herd.jpg', [
    { 'label': 'Chital Stag', 'x': 0.08, 'y': 0.11, 'width': 0.34, 'height': 0.73 },
    { 'label': 'Chital Fawn', 'x': 0.43, 'y': 0.49, 'width': 0.14, 'height': 0.29 },
    { 'label': 'Chital Doe 1', 'x': 0.54, 'y': 0.34, 'width': 0.21, 'height': 0.37 },
    { 'label': 'Chital Doe 2', 'x': 0.75, 'y': 0.28, 'width': 0.21, 'height': 0.33 }
], 'scratch/verif_chital.jpg')

render_verification('frontend/public/images/cam_042_elephant_family.jpg', [
    { 'label': 'Matriarch Cow', 'x': 0.11, 'y': 0.08, 'width': 0.49, 'height': 0.75 },
    { 'label': 'Elephant Calf', 'x': 0.05, 'y': 0.44, 'width': 0.28, 'height': 0.37 },
    { 'label': 'Escort Bull', 'x': 0.72, 'y': 0.25, 'width': 0.25, 'height': 0.41 }
], 'scratch/verif_elephant.jpg')

render_verification('frontend/public/images/cam_031_multi_species.jpg', [
    { 'label': 'Nilgai Bull', 'x': 0.19, 'y': 0.06, 'width': 0.27, 'height': 0.44 },
    { 'label': 'Indian Porcupine', 'x': 0.03, 'y': 0.44, 'width': 0.24, 'height': 0.34 },
    { 'label': 'Wild Boar', 'x': 0.46, 'y': 0.38, 'width': 0.44, 'height': 0.49 },
    { 'label': 'Indian Peafowl', 'x': 0.60, 'y': 0.07, 'width': 0.31, 'height': 0.33 }
], 'scratch/verif_multi.jpg')
