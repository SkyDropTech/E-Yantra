from typing import Dict, List


def _box_iou(a: Dict[str, float], b: Dict[str, float]) -> float:
    ax1, ay1 = a["x"], a["y"]
    ax2, ay2 = ax1 + a["width"], ay1 + a["height"]
    bx1, by1 = b["x"], b["y"]
    bx2, by2 = bx1 + b["width"], by1 + b["height"]

    ix1, iy1 = max(ax1, bx1), max(ay1, by1)
    ix2, iy2 = min(ax2, bx2), min(ay2, by2)
    inter = max(0.0, ix2 - ix1) * max(0.0, iy2 - iy1)
    if inter <= 0.0:
        return 0.0
    area_a = max(1e-6, a["width"] * a["height"])
    area_b = max(1e-6, b["width"] * b["height"])
    return inter / (area_a + area_b - inter)


class MultiAnimalTracker:
    """
    Lightweight offline IoU + centroid multi-object tracker.
    Assigns persistent track IDs across sampled video frames without external C extensions.
    """

    def __init__(self, max_missed: int = 3, min_iou: float = 0.20):
        self.next_track_id = 1
        self.max_missed = max_missed
        self.min_iou = min_iou
        self.tracks: Dict[int, Dict] = {}

    def update(self, detections: List[Dict]) -> List[Dict]:
        """
        detections: list of dicts with keys species, scientificName, confidence, boundingBox
        Returns same list enriched with trackId and tracked label.
        """
        for tid in list(self.tracks.keys()):
            self.tracks[tid]["missed"] += 1
            if self.tracks[tid]["missed"] > self.max_missed:
                del self.tracks[tid]

        used_tracks = set()
        enriched = []

        for det in detections:
            best_tid = None
            best_score = 0.0
            det_box = det["boundingBox"]
            det_sp = det["species"]

            for tid, tr in self.tracks.items():
                if tid in used_tracks or tr["species"] != det_sp:
                    continue
                iou = _box_iou(det_box, tr["box"])
                # Also reward close centroids when animals move quickly between 0.5s samples
                cx_a = det_box["x"] + det_box["width"] / 2.0
                cy_a = det_box["y"] + det_box["height"] / 2.0
                cx_b = tr["box"]["x"] + tr["box"]["width"] / 2.0
                cy_b = tr["box"]["y"] + tr["box"]["height"] / 2.0
                dist = ((cx_a - cx_b) ** 2 + (cy_a - cy_b) ** 2) ** 0.5
                score = max(iou, max(0.0, 0.35 - dist))
                if (iou >= self.min_iou or dist < 0.22) and score > best_score:
                    best_score = score
                    best_tid = tid

            if best_tid is None:
                best_tid = self.next_track_id
                self.next_track_id += 1

            self.tracks[best_tid] = {
                "species": det_sp,
                "box": det_box,
                "missed": 0,
            }
            used_tracks.add(best_tid)

            item = dict(det)
            item["trackId"] = best_tid
            item["label"] = f"{det_sp} (Track #{best_tid})"
            enriched.append(item)

        return enriched

