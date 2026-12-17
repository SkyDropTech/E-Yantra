import re

with open('frontend/src/data/mockData.ts', encoding='utf-8') as f:
    text = f.read()

# Find RECENT_DETECTIONS section
start = text.find('export const RECENT_DETECTIONS: Detection[] = [')
end = text.find('export const POPULAR_SPECIES', start)
section = text[start:end]

blocks = section.split("id: 'det-")
for b in blocks[1:12]:
    det_id = 'det-' + b[:3]
    species_m = re.search(r"species:\s*'([^']+)'", b)
    img_m = re.search(r"image:\s*'([^']+)'", b)
    box_m = re.search(r"boundingBox:\s*(\{[^}]+\})", b)
    species = species_m.group(1) if species_m else 'Unknown'
    img = img_m.group(1) if img_m else 'No img'
    box = box_m.group(1).replace('\n', ' ') if box_m else 'No box'
    print(f"{det_id}: {species:30} | {img:35} | {box}")
