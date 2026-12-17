import cv2
import os

video_path = r"c:\Users\Pushpender\Downloads\10 animal.mp4"
out_dir = r"c:\Users\Pushpender\Downloads\e yantra\E-Yantra\scratch\frames"
os.makedirs(out_dir, exist_ok=True)

cap = cv2.VideoCapture(video_path)
fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
cuts = [0.0, 3.2, 4.6, 6.2, 7.6, 10.6, 12.2, 16.8, 18.4, 20.0, 21.6, 22.8, 25.6, 27.2]

for i, t in enumerate(cuts):
    # take frame slightly after cut
    target_frame = int((t + 0.5) * fps)
    cap.set(cv2.CAP_PROP_POS_FRAMES, target_frame)
    ret, frame = cap.read()
    if ret:
        out_file = os.path.join(out_dir, f"scene_{i+1:02d}_time_{t:.1f}s.jpg")
        cv2.imwrite(out_file, frame)
        print(f"Saved {out_file}")

cap.release()
print("Done extracting scene frames!")
