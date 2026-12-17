import cv2
import os

video_path = r'c:\Users\Pushpender\Downloads\za1hmoh71e22.mp4'
cap = cv2.VideoCapture(video_path)
fps = cap.get(cv2.CAP_PROP_FPS)
dur = cap.get(cv2.CAP_PROP_FRAME_COUNT) / fps

out_dir = r"c:\Users\Pushpender\Downloads\e yantra\E-Yantra\scratch\za1h_frames"
# Extract every 5 seconds up to 90s
for t in range(0, int(dur), 5):
    frame_idx = int(t * fps)
    cap.set(cv2.CAP_PROP_POS_FRAMES, frame_idx)
    ret, frame = cap.read()
    if ret:
        out_file = os.path.join(out_dir, f"frame_{t:02d}s.jpg")
        cv2.imwrite(out_file, frame)

cap.release()
print(f"Extracted frames up to {int(dur)}s")
