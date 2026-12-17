import cv2
import os

video_path = r'c:\Users\Pushpender\Downloads\za1hmoh71e22.mp4'
if not os.path.exists(video_path):
    print("File not found")
    exit(1)

cap = cv2.VideoCapture(video_path)
fps = cap.get(cv2.CAP_PROP_FPS)
count = cap.get(cv2.CAP_PROP_FRAME_COUNT)
w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
dur = count / fps if fps > 0 else 0
print(f"File: {w}x{h}, {fps} fps, {count} frames, duration={dur:.2f}s")

# Extract sample frames every few seconds
sample_times = [0.5, 2.0, 5.0, 8.0, 12.0, 16.0, 20.0, 25.0]
out_dir = r"c:\Users\Pushpender\Downloads\e yantra\E-Yantra\scratch\za1h_frames"
os.makedirs(out_dir, exist_ok=True)

for t in sample_times:
    if t < dur:
        frame_idx = int(t * fps)
        cap.set(cv2.CAP_PROP_POS_FRAMES, frame_idx)
        ret, frame = cap.read()
        if ret:
            out_file = os.path.join(out_dir, f"frame_{t:.1f}s.jpg")
            cv2.imwrite(out_file, frame)
            print(f"Saved {out_file}")

cap.release()
