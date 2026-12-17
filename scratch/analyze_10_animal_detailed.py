import cv2
import json
import numpy as np

cap = cv2.VideoCapture(r"c:\Users\Pushpender\Downloads\10 animal.mp4")
fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
W = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
H = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))

# The 10 animals in the video:
# 10. Cat (0.0s - 3.2s)
# 9. Horse (3.2s - 6.2s)
# 8. Greyhound Dog (6.2s - 10.6s)
# 7. Moose / Elk (10.6s - 12.2s)
# 6. African Lion (12.2s - 16.8s)
# 5. African Wild Dog (16.8s - 18.4s)
# 4. Springbok Antelope (18.4s - 21.6s)
# 3. Wildebeest (21.6s - 24.5s)
# 2. Cougar / Puma (24.5s - 27.2s)
# 1. Cheetah (27.2s - 30.0s)

scenes = [
    {"index": 1, "species": "Domestic Cat", "scientificName": "Felis catus", "commonName": "#10 Domestic Cat", "speed": "48 km/h", "startTime": 0.0, "endTime": 3.2, "sampleTime": 1.5},
    {"index": 2, "species": "Horse (Quarter Horse)", "scientificName": "Equus caballus", "commonName": "#9 Horse", "speed": "70 km/h", "startTime": 3.2, "endTime": 6.2, "sampleTime": 4.5},
    {"index": 3, "species": "Greyhound Dog", "scientificName": "Canis lupus familiaris", "commonName": "#8 Greyhound", "speed": "74 km/h", "startTime": 6.2, "endTime": 10.6, "sampleTime": 8.0},
    {"index": 4, "species": "Moose (Elk)", "scientificName": "Alces alces", "commonName": "#7 Moose", "speed": "80 km/h", "startTime": 10.6, "endTime": 12.2, "sampleTime": 11.2},
    {"index": 5, "species": "African Lion", "scientificName": "Panthera leo", "commonName": "#6 Lion", "speed": "80 km/h", "startTime": 12.2, "endTime": 16.8, "sampleTime": 14.0},
    {"index": 6, "species": "African Wild Dog", "scientificName": "Lycaon pictus", "commonName": "#5 Wild Dog", "speed": "90 km/h", "startTime": 16.8, "endTime": 18.4, "sampleTime": 17.5},
    {"index": 7, "species": "Springbok Antelope", "scientificName": "Antidorcas marsupialis", "commonName": "#4 Springbok", "speed": "98 km/h", "startTime": 18.4, "endTime": 21.6, "sampleTime": 19.5},
    {"index": 8, "species": "Wildebeest (Gnu)", "scientificName": "Connochaetes taurinus", "commonName": "#3 Wildebeest", "speed": "100 km/h", "startTime": 21.6, "endTime": 24.5, "sampleTime": 23.0},
    {"index": 9, "species": "Cougar (Mountain Lion)", "scientificName": "Puma concolor", "commonName": "#2 Cougar", "speed": "107 km/h", "startTime": 24.5, "endTime": 27.2, "sampleTime": 25.8},
    {"index": 10, "species": "Cheetah", "scientificName": "Acinonyx jubatus", "commonName": "#1 Cheetah", "speed": "120 km/h", "startTime": 27.2, "endTime": 30.0, "sampleTime": 28.5},
]

results = []
for s in scenes:
    cap.set(cv2.CAP_PROP_POS_FRAMES, int(s["sampleTime"] * fps))
    ret, frame = cap.read()
    if not ret:
        continue
    # In portrait 360x640:
    # Top 0-15% has countdown number ("10", "9" etc)
    # Bottom 75-100% has speed text ("70 KM/H" etc)
    # The animal is in the middle section (y: 12% to 85%, x: 10% to 90%)
    # Let's find contour bounding box of the animal
    gray = cv2.cvtColor(frame, cv2.COLOR_BGR2GRAY)
    blurred = cv2.GaussianBlur(gray, (5, 5), 0)
    thresh = cv2.adaptiveThreshold(blurred, 255, cv2.ADAPTIVE_THRESH_GAUSSIAN_C, cv2.THRESH_BINARY_INV, 11, 2)
    
    # Mask out the very top and very bottom text
    mask = thresh.copy()
    mask[:int(H*0.12), :] = 0
    mask[int(H*0.85):, :] = 0
    
    contours, _ = cv2.findContours(mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
    main_contours = [c for c in contours if cv2.contourArea(c) > 200]
    
    if main_contours:
        all_pts = []
        for c in main_contours:
            all_pts.extend(c)
        x, y, w, h = cv2.boundingRect(np.array(all_pts))
        # normalize
        norm_x = round(max(0.05, x / W), 3)
        norm_y = round(max(0.12, y / H), 3)
        norm_w = round(min(0.90, w / W), 3)
        norm_h = round(min(0.75, h / H), 3)
    else:
        norm_x, norm_y, norm_w, norm_h = 0.15, 0.18, 0.70, 0.65

    s["box"] = {"x": norm_x, "y": norm_y, "width": norm_w, "height": norm_h}
    results.append(s)
    print(f"[{s['index']}] {s['commonName']}: {s['startTime']}s-{s['endTime']}s -> box {s['box']}")

cap.release()
print("\nJSON OUTPUT:")
print(json.dumps(results, indent=2))
