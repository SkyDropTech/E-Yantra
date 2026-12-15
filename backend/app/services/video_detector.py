import datetime
import glob
import os
import re
import uuid
from pathlib import Path
from typing import Any, Dict, List, Tuple

import cv2
from sqlalchemy.orm import Session
from ultralytics import YOLO

from app.core.config import settings
from app.core.species_labels import ANIMAL_CLASS_MAP, animal_metadata_for_class as _animal_metadata_for_class
from app.core.species_labels import ensure_species_records
from app.models import Alert, Camera, Detection, Observation, Species

DEFAULT_CAMERA_ASSIGNMENTS = [
    ("CAM-017", "Zone A"),
    ("CAM-043", "Zone B"),
    ("CAM-068", "Zone C"),
    ("CAM-029", "Zone D"),
    ("CAM-011", "Zone A"),
    ("CAM-085", "Zone D"),
    ("CAM-052", "Zone B"),
    ("CAM-074", "Zone C"),
]

BACKEND_DIR = Path(__file__).resolve().parents[2]
PROJECT_ROOT = BACKEND_DIR.parent
VIDEOS_DIR = PROJECT_ROOT / "videos"
FRAMES_DIR = BACKEND_DIR / "media" / "frames"


def discover_videos() -> List[Tuple[str, int, str]]:
    """
    Discover .mp4 videos in /videos and optional day-wise subfolders (/videos/day-1, /videos/day-2, ...).
    Returns list of (video_path, day_number, relative_url_path).
    """
    discovered: List[Tuple[str, int, str]] = []

    for entry in sorted(VIDEOS_DIR.iterdir()) if VIDEOS_DIR.exists() else []:
        if entry.is_dir():
            m = re.search(r"(\d+)", entry.name)
            day_num = int(m.group(1)) if m else 1
            for vp in sorted(entry.glob("*.mp4")):
                rel = f"{entry.name}/{vp.name}"
                discovered.append((str(vp), day_num, rel))

    root_videos = sorted(glob.glob(str(VIDEOS_DIR / "*.mp4")))
    for idx, vp in enumerate(root_videos):
        day_num = (idx % 3) + 1
        discovered.append((vp, day_num, os.path.basename(vp)))

    return discovered


def _draw_all_boxes(frame, detections: List[Dict[str, Any]]):
    """
    Draw crisp, pixel-accurate bounding boxes and species+confidence labels
    for ALL detected animals in the frame.
    """
    annotated = frame.copy()
    h, w = annotated.shape[:2]
    scale_ref = max(h, w)
    thickness = max(2, int(round(scale_ref / 450)))
    font_scale = max(0.55, scale_ref / 1600.0)
    font_thickness = max(1, int(round(font_scale * 2)))

    for det in detections:
        x1, y1, x2, y2 = [int(round(v)) for v in det["xyxy"]]
        x1 = max(0, min(w - 1, x1))
        y1 = max(0, min(h - 1, y1))
        x2 = max(0, min(w - 1, x2))
        y2 = max(0, min(h - 1, y2))

        short_name = det["common_name"].split(" (")[0].split(" /")[0]
        label = f"Model: {short_name} {int(round(det['conf'] * 100))}%"

        box_color = (16, 185, 129) if not det["is_rare"] else (245, 158, 11)  # BGR: emerald / amber
        # Note: OpenCV uses BGR
        bgr_color = (129, 185, 16) if not det["is_rare"] else (11, 158, 245)

        cv2.rectangle(annotated, (x1, y1), (x2, y2), bgr_color, thickness)

        (tw, th), baseline = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, font_scale, font_thickness)
        label_y1 = max(0, y1 - th - baseline - 8)
        label_y2 = label_y1 + th + baseline + 8
        label_x2 = min(w, x1 + tw + 12)

        cv2.rectangle(annotated, (x1, label_y1), (label_x2, label_y2), bgr_color, -1)
        cv2.putText(
            annotated,
            label,
            (x1 + 6, label_y2 - baseline - 4),
            cv2.FONT_HERSHEY_SIMPLEX,
            font_scale,
            (255, 255, 255),
            font_thickness,
            cv2.LINE_AA,
        )

    return annotated


def _resize_for_web(img, max_dim: int = 1280):
    ih, iw = img.shape[:2]
    if max(ih, iw) > max_dim:
        scale = max_dim / float(max(ih, iw))
        return cv2.resize(img, (int(iw * scale), int(ih * scale)), interpolation=cv2.INTER_AREA)
    return img


def _detect_day_anomalies(db: Session, detections: List[Detection]) -> int:
    """Flag sharp day-over-day drops in zone activity."""
    zone_day_counts: Dict[str, Dict[str, int]] = {}
    for d in detections:
        day_key = d.timestamp.strftime("%Y-%m-%d")
        zone_day_counts.setdefault(d.zone_id, {})
        zone_day_counts[d.zone_id][day_key] = zone_day_counts[d.zone_id].get(day_key, 0) + d.count

    alerts_added = 0
    for zone_id, day_map in zone_day_counts.items():
        if len(day_map) < 2:
            continue
        sorted_days = sorted(day_map.keys())
        prev_day = sorted_days[-2]
        curr_day = sorted_days[-1]
        prev_count = day_map[prev_day]
        curr_count = day_map[curr_day]

        if prev_count >= 4 and curr_count <= prev_count * 0.4:
            drop_pct = round(((prev_count - curr_count) / prev_count) * 100)
            db.add(
                Alert(
                    id=f"alt-{uuid.uuid4().hex[:8]}",
                    title=f"Activity Drop Anomaly in {zone_id} (-{drop_pct}%)",
                    alert_type="anomaly",
                    severity="high",
                    zone_id=zone_id,
                    camera_id=None,
                    description=(
                        f"{zone_id} recorded {curr_count} animal detections on {curr_day}, "
                        f"down {drop_pct}% from {prev_count} on {prev_day}."
                    ),
                    evidence=f"Day-wise baseline comparison: {prev_day} ({prev_count}) -> {curr_day} ({curr_count})",
                    status="pending",
                )
            )
            alerts_added += 1

    return alerts_added


def process_all_videos(
    db: Session,
    conf_threshold: float = settings.DEFAULT_CONFIDENCE_FLOOR,
    clear_existing: bool = True,
) -> Dict[str, Any]:
    """
    Scan /videos (including day-wise subfolders), run YOLOv8s, select the single
    highest-accuracy frame per unique video (no duplicate video entries), draw bounding
    boxes for ALL animals detected in that frame, and store 1 clean Detection per video.
    """
    FRAMES_DIR.mkdir(parents=True, exist_ok=True)
    ensure_species_records(db)

    video_entries = discover_videos()
    if not video_entries:
        return {"videos_processed": 0, "detections_created": 0, "message": "No .mp4 videos found in /videos"}

    if clear_existing:
        db.query(Detection).delete()
        db.query(Observation).delete()
        db.query(Alert).delete()
        db.commit()

    preferred_weights = BACKEND_DIR / "models" / "yolov8s.pt"
    fallback_weights = BACKEND_DIR / settings.MODEL_WEIGHTS_PATH
    weights_to_load = str(preferred_weights if preferred_weights.exists() else "yolov8s.pt")
    try:
        model = YOLO(weights_to_load)
    except Exception:
        weights_to_load = str(fallback_weights if fallback_weights.exists() else "yolov8n.pt")
        model = YOLO(weights_to_load)

    max_day = max(d for _, d, _ in video_entries)
    now = datetime.datetime.now(datetime.timezone.utc)

    created_detections: List[Detection] = []
    camera_thumbs: Dict[str, str] = {}
    video_summaries: List[Dict[str, Any]] = []

    for idx, (v_path, day_num, rel_path) in enumerate(video_entries):
        v_name = os.path.basename(v_path)
        v_stem = Path(v_path).stem
        cam_id, zone_id = DEFAULT_CAMERA_ASSIGNMENTS[idx % len(DEFAULT_CAMERA_ASSIGNMENTS)]

        cap = cv2.VideoCapture(v_path)
        if not cap.isOpened():
            continue

        fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
        width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)) or 1920
        height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT)) or 1080
        step = max(1, int(round(fps / 2.0)))

        best_frame_data: Dict[str, Any] | None = None
        first_frame = None
        frame_idx = 0

        while True:
            grabbed = cap.grab()
            if not grabbed:
                break

            if frame_idx % step == 0:
                ret, frame = cap.retrieve()
                if not ret or frame is None:
                    frame_idx += 1
                    continue

                if first_frame is None:
                    first_frame = frame.copy()

                results = model.predict(
                    frame,
                    conf=conf_threshold,
                    iou=0.55,
                    imgsz=960,
                    verbose=False,
                )

                frame_animals: List[Dict[str, Any]] = []
                if results and results[0].boxes is not None and len(results[0].boxes) > 0:
                    boxes = results[0].boxes
                    for b_i in range(len(boxes)):
                        cls_idx = int(boxes.cls[b_i].item())
                        cls_name = model.names[cls_idx]
                        sp_meta = _animal_metadata_for_class(cls_name)
                        if sp_meta is None:
                            continue

                        conf = float(boxes.conf[b_i].item())
                        x1, y1, x2, y2 = boxes.xyxy[b_i].tolist()
                        frame_animals.append({
                            "cls_name": cls_name,
                            "sp_meta": sp_meta,
                            "common_name": sp_meta["common_name"],
                            "is_rare": sp_meta["rarity_status"] in ("Rare", "Vulnerable"),
                            "conf": conf,
                            "xyxy": (x1, y1, x2, y2),
                        })

                if frame_animals:
                    top_animal = max(frame_animals, key=lambda a: a["conf"])
                    # Prioritize high accuracy while capturing frames where all animals are visible
                    score = top_animal["conf"] + min(0.15, 0.03 * len(frame_animals))
                    if best_frame_data is None or score > best_frame_data["score"]:
                        best_frame_data = {
                            "score": score,
                            "top_animal": top_animal,
                            "animals": frame_animals,
                            "frame": frame.copy(),
                            "timestamp_sec": frame_idx / fps,
                        }

            frame_idx += 1

        cap.release()

        if best_frame_data is None:
            continue

        annotated_img = _draw_all_boxes(best_frame_data["frame"], best_frame_data["animals"])
        annotated_img = _resize_for_web(annotated_img, max_dim=1280)

        frame_filename = f"{v_stem}_best.jpg"
        frame_path = FRAMES_DIR / frame_filename
        cv2.imwrite(str(frame_path), annotated_img, [cv2.IMWRITE_JPEG_QUALITY, 90])

        image_url = f"/media/frames/{frame_filename}"
        camera_thumbs[cam_id] = image_url

        top = best_frame_data["top_animal"]
        sp_meta = top["sp_meta"]
        x1, y1, x2, y2 = top["xyxy"]
        norm_x = max(0.0, min(1.0, x1 / width))
        norm_y = max(0.0, min(1.0, y1 / height))
        norm_w = max(0.01, min(1.0 - norm_x, (x2 - x1) / width))
        norm_h = max(0.01, min(1.0 - norm_y, (y2 - y1) / height))

        day_offset = max_day - day_num
        det_ts = now - datetime.timedelta(
            days=day_offset,
            hours=(idx % 6),
            minutes=int(best_frame_data["timestamp_sec"]),
        )

        animal_count = len(best_frame_data["animals"])
        det = Detection(
            id=f"det-{uuid.uuid4().hex[:8]}",
            image_url=image_url,
            species_id=sp_meta["id"],
            camera_id=cam_id,
            zone_id=zone_id,
            confidence=round(top["conf"], 4),
            count=animal_count,
            behaviour=f"{animal_count} detected in frame" if animal_count > 1 else "Sighted in video",
            bbox_x=round(norm_x, 4),
            bbox_y=round(norm_y, 4),
            bbox_w=round(norm_w, 4),
            bbox_h=round(norm_h, 4),
            is_verified=False,
            is_rare=top["is_rare"],
            timestamp=det_ts,
        )
        db.add(det)
        created_detections.append(det)

        video_summaries.append({
            "video": v_name,
            "day": f"Day {day_num}",
            "camera_id": cam_id,
            "zone_id": zone_id,
            "duration_sec": round(total_frames / fps, 1) if fps else 0,
            "primary_species": sp_meta["common_name"],
            "highest_confidence": round(top["conf"], 4),
            "animals_in_frame": animal_count,
            "image_url": image_url,
            "video_url": f"/videos/{rel_path}",
        })

    real_thumbs = list(camera_thumbs.values())
    if real_thumbs:
        all_cameras = db.query(Camera).all()
        for i, cam in enumerate(all_cameras):
            cam.thumbnail_url = camera_thumbs.get(cam.id, real_thumbs[i % len(real_thumbs)])
            if cam.id in camera_thumbs:
                cam.last_capture_time = now

    for d in created_detections:
        if not d.is_rare:
            continue
        sp = db.query(Species).filter(Species.id == d.species_id).first()
        sp_name = sp.common_name if sp else d.species_id
        db.add(
            Alert(
                id=f"alt-{uuid.uuid4().hex[:8]}",
                title=f"{sp_name} detected in {d.zone_id}",
                alert_type="rare_species" if sp and sp.rarity_status == "Rare" else "wildlife",
                severity="high" if sp and sp.rarity_status == "Rare" else "medium",
                zone_id=d.zone_id,
                camera_id=d.camera_id,
                description=f"YOLOv8s detected {sp_name} on {d.camera_id} with {round(d.confidence * 100)}% confidence.",
                evidence=f"Annotated frame: {d.image_url}",
                status="pending",
            )
        )

    anomalies_flagged = _detect_day_anomalies(db, created_detections)
    db.commit()

    return {
        "model_used": os.path.basename(weights_to_load),
        "videos_processed": len(video_entries),
        "detections_created": len(created_detections),
        "anomalies_flagged": anomalies_flagged,
        "videos": video_summaries,
    }
