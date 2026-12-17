from PIL import Image, ImageDraw

def test_single(img_path, out_path):
    with Image.open(img_path) as im:
        w, h = im.size
        print(f"Loaded {img_path}: {w}x{h}")
        im.save(out_path)

test_single('frontend/public/images/cam_031_multi_species.jpg', 'scratch/raw_cam031.jpg')
test_single('frontend/public/images/blackbuck_herd.jpg', 'scratch/raw_blackbuck.jpg')
test_single('frontend/public/images/asiatic_lion.jpg', 'scratch/raw_lion.jpg')
test_single('frontend/public/images/one_horned_rhino.jpg', 'scratch/raw_rhino.jpg')
