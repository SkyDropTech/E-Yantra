import re

with open('frontend/src/data/mockData.ts', encoding='utf-8') as f:
    text = f.read()

matches = re.findall(r'id:\s*[\'\"](CAM-\d+)[\'\"].*?zone:\s*[\'\"]([^\'\"]+)[\'\"].*?lat:\s*([-\d\.]+).*?lng:\s*([-\d\.]+)', text, re.DOTALL)
zone_coords = {}
for cid, zone, lat, lng in matches:
    if zone not in zone_coords:
        zone_coords[zone] = []
    zone_coords[zone].append((float(lat), float(lng)))

print("ZONE_COORDINATES: Record<string, { lat: number; lng: number }> = {")
for z in sorted(zone_coords.keys()):
    coords = zone_coords[z]
    avg_lat = sum(c[0] for c in coords) / len(coords)
    avg_lng = sum(c[1] for c in coords) / len(coords)
    print(f"  '{z}': {{ lat: {avg_lat:.4f}, lng: {avg_lng:.4f} }},")
print("};")
