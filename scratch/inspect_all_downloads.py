import cv2
import os

downloads = r"c:\Users\Pushpender\Downloads"
videos = [
    "10 animal.mp4",
    "multi ani video.mp4",
    "multi animal in 1 frame.mp4",
    "cat.mp4",
    "snake.mp4",
    "ant.mp4"
]

for v in videos:
    vpath = os.path.join(downloads, v)
    if not os.path.exists(vpath):
        continue
    cap = cv2.VideoCapture(vpath)
    fps = cap.get(cv2.CAP_PROP_FPS) or 25.0
    frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    dur = frames / fps
    w = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH))
    h = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    print(f"=== {v} ===")
    print(f"Resolution: {w}x{h}, FPS: {fps:.2f}, Frames: {frames}, Duration: {dur:.2f}s")
    
    # Save a sample frame from middle
    mid_frame = int(frames / 2)
    cap.set(cv2.CAP_PROP_POS_FRAMES, mid_frame)
    ret, frame = cap.read()
    if ret:
        sanitized = v.replace(" ", "_").replace(".mp4", "")
        out = os.path.join(r"c:\Users\Pushpender\Downloads\e yantra\E-Yantra\scratch\frames", f"sample_{sanitized}.jpg")
        cv2.imwrite(out, frame)
        print(f"Saved sample: {out}")
    cap.release()
