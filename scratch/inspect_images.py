import os
from PIL import Image

image_dir = 'frontend/public/images'
for root, _, files in os.walk(image_dir):
    for f in sorted(files):
        if f.lower().endswith(('.jpg', '.jpeg', '.png')):
            p = os.path.join(root, f)
            try:
                with Image.open(p) as img:
                    rel = os.path.relpath(p, 'frontend/public').replace('\\', '/')
                    print(f"{rel:40} | size: {img.size[0]}x{img.size[1]} | mode: {img.mode}")
            except Exception as e:
                print(f"Error {p}: {e}")
