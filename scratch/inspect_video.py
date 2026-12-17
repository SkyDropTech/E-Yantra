import cv2
import os
import numpy as np

video_path = r"c:\Users\Pushpender\Downloads\10 animal.mp4"
if not os.path.exists(video_path):
    print("Video file not found at:", video_path)
    exit(1)

cap = cv2.VideoCapture(video_path)
fps = cap.get(cv2.CAP_PROP_FPS) or 25.0
total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
duration = total_frames / fps
width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))

print(f"VIDEO INFO: {width}x{height}, FPS={fps:.2f}, Frames={total_frames}, Duration={duration:.2f}s")

# Let's detect scene transitions / cuts by comparing consecutive frame histograms or pixel diffs
scene_cuts = [0.0]
prev_hist = None
frame_idx = 0
step = max(1, int(fps * 0.2)) # sample every 0.2s

while cap.isOpened():
    ret, frame = cap.read()
    if not ret:
        break
    
    if frame_idx % step == 0:
        hsv = cv2.cvtColor(frame, cv2.COLOR_BGR2HSV)
        hist = cv2.calcHist([hsv], [0, 1], None, [30, 32], [0, 180, 0, 256])
        cv2.normalize(hist, hist, alpha=0, beta=1, norm_type=cv2.NORM_MINMAX)
        
        if prev_hist is not None:
            # Bhattacharyya distance / correlation
            score = cv2.compareHist(prev_hist, hist, cv2.HISTCMP_BHATTACHARYYA)
            if score > 0.45: # Significant visual scene cut
                t = round(frame_idx / fps, 2)
                if t - scene_cuts[-1] > 1.0: # at least 1s apart
                    scene_cuts.append(t)
        prev_hist = hist
        
    frame_idx += 1

cap.release()
print("DETECTED SCENE CUTS (seconds):", scene_cuts)
print(f"Total scenes found: {len(scene_cuts)}")
