from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy.orm import Session
from typing import Optional
import io
import csv
import datetime
import json
from app.core.database import get_db
from app.models import Detection, Species, Camera, Zone

router = APIRouter()

@router.get("/export-csv")
def export_csv_report(
    zone_id: Optional[str] = Query(None),
    species_id: Optional[str] = Query(None),
    export_format: str = Query("csv", alias="format", pattern="^(csv|json)$"),
    start_date: Optional[datetime.date] = Query(None),
    end_date: Optional[datetime.date] = Query(None),
    db: Session = Depends(get_db)
):
    if start_date and end_date and start_date > end_date:
        raise HTTPException(status_code=400, detail="start_date must be on or before end_date")

    query = db.query(Detection).order_by(Detection.timestamp.desc())
    if zone_id and zone_id != "all":
        query = query.filter(Detection.zone_id == zone_id)
    if species_id and species_id != "all":
        query = query.filter(Detection.species_id == species_id)

    if start_date:
        query = query.filter(
            Detection.timestamp >= datetime.datetime.combine(start_date, datetime.time.min)
        )
    if end_date:
        query = query.filter(
            Detection.timestamp < datetime.datetime.combine(
                end_date + datetime.timedelta(days=1), datetime.time.min
            )
        )

    detections = query.all()
    records = []
    for detection in detections:
        species = detection.species_rel
        camera = detection.camera_rel
        zone = detection.zone_rel
        records.append({
            "record_id": detection.id,
            "camera_id": detection.camera_id,
            "zone_id": detection.zone_id,
            "zone_name": zone.name if zone else detection.zone_id,
            "species_name": species.common_name if species else "Unknown",
            "scientific_name": species.scientific_name if species else None,
            "confidence": detection.confidence,
            "count": detection.count,
            "behaviour": detection.behaviour,
            "verified": detection.is_verified,
            "rare_flag": detection.is_rare,
            "image_url": detection.image_url,
            "bbox_x": detection.bbox_x,
            "bbox_y": detection.bbox_y,
            "bbox_width": detection.bbox_w,
            "bbox_height": detection.bbox_h,
            "latitude": camera.latitude if camera else None,
            "longitude": camera.longitude if camera else None,
            "timestamp_utc": detection.timestamp.isoformat(),
        })

    if export_format == "json":
        return Response(
            content=json.dumps({
                "generated_at_utc": datetime.datetime.now(datetime.timezone.utc).isoformat(),
                "record_count": len(records),
                "filters": {
                    "zone_id": zone_id or "all",
                    "species_id": species_id or "all",
                    "start_date": start_date.isoformat() if start_date else None,
                    "end_date": end_date.isoformat() if end_date else None,
                },
                "records": records,
            }, indent=2),
            media_type="application/json",
            headers={"Content-Disposition": "attachment; filename=wildwatch_detections_audit.json"},
        )

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow([
        "Record_ID", "Camera_ID", "Zone_ID", "Zone_Name", "Species_Name",
        "Scientific_Name", "Confidence", "Count", "Behaviour", "Verified",
        "Rare_Flag", "Image_URL", "BBox_X", "BBox_Y", "BBox_Width",
        "BBox_Height", "Latitude", "Longitude", "Timestamp_UTC",
    ])

    for record in records:
        writer.writerow([
            record["record_id"], record["camera_id"], record["zone_id"],
            record["zone_name"], record["species_name"], record["scientific_name"] or "",
            f'{record["confidence"]:.4f}', record["count"], record["behaviour"],
            "TRUE" if record["verified"] else "FALSE",
            "TRUE" if record["rare_flag"] else "FALSE", record["image_url"],
            record["bbox_x"], record["bbox_y"], record["bbox_width"],
            record["bbox_height"], record["latitude"], record["longitude"],
            record["timestamp_utc"],
        ])

    csv_data = output.getvalue()
    return Response(
        content=csv_data,
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=wildwatch_detections_audit.csv"}
    )
