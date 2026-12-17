from PIL import Image, ImageDraw

def check_boxes(img_path, boxes, out_path):
    with Image.open(img_path) as im:
        w, h = im.size
        im_draw = im.copy()
        draw = ImageDraw.Draw(im_draw)
        for b in boxes:
            x1 = b['x'] * w
            y1 = b['y'] * h
            x2 = (b['x'] + b['width']) * w
            y2 = (b['y'] + b['height']) * h
            draw.rectangle([x1, y1, x2, y2], outline="lime", width=3)
        im_draw.save(out_path)
        print(f"Saved {out_path} ({w}x{h})")

# Test CAM-007 Tiger cubs
tiger_boxes = [
    { 'label': 'Tigress', 'x': 0.04, 'y': 0.52, 'width': 0.22, 'height': 0.38 },
    { 'label': 'Cub 1', 'x': 0.24, 'y': 0.65, 'width': 0.1, 'height': 0.2 },
    { 'label': 'Cub 2', 'x': 0.32, 'y': 0.64, 'width': 0.1, 'height': 0.22 }
]
check_boxes('frontend/public/images/cam_007_tiger_cubs.jpg', tiger_boxes, 'scratch/test_cam007.jpg')

# Test CAM-018 Chital herd
chital_boxes = [
    { 'label': 'Stag', 'x': 0.02, 'y': 0.05, 'width': 0.2, 'height': 0.4 },
    { 'label': 'Fawn', 'x': 0.21, 'y': 0.24, 'width': 0.09, 'height': 0.18 },
    { 'label': 'Doe 1', 'x': 0.26, 'y': 0.18, 'width': 0.15, 'height': 0.24 },
    { 'label': 'Doe 2', 'x': 0.38, 'y': 0.14, 'width': 0.11, 'height': 0.25 }
]
check_boxes('frontend/public/images/cam_018_chital_herd.jpg', chital_boxes, 'scratch/test_cam018.jpg')

# Test CAM-042 Elephant family
elephant_boxes = [
    { 'label': 'Matriarch Cow', 'x': 0.53, 'y': 0.05, 'width': 0.26, 'height': 0.38 },
    { 'label': 'Calf', 'x': 0.52, 'y': 0.22, 'width': 0.15, 'height': 0.2 },
    { 'label': 'Bull', 'x': 0.85, 'y': 0.12, 'width': 0.14, 'height': 0.28 }
]
check_boxes('frontend/public/images/cam_042_elephant_family.jpg', elephant_boxes, 'scratch/test_cam042.jpg')
