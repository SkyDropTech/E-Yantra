import datetime
import math
from sqlalchemy.orm import Session
from app.models import (
    Zone,
    Camera,
    Species,
    ModelVersion,
)


ZONE_CAMERA_CENTERS = {
    "Zone A": (21.76, 79.18),
    "Zone B": (21.75, 79.31),
    "Zone C": (21.62, 79.17),
    "Zone D": (21.62, 79.31),
}
ZONE_CAMERA_STARTS = {"Zone A": 1, "Zone B": 25, "Zone C": 53, "Zone D": 79}
ZONE_CAMERA_NAMES = {
    "Zone A": "North Ridge",
    "Zone B": "Waterhole",
    "Zone C": "Trail",
    "Zone D": "Valley",
}


def _camera_coordinates(zone_id: str, camera_number: int) -> tuple[float, float]:
    center_lat, center_lng = ZONE_CAMERA_CENTERS[zone_id]
    zone_index = camera_number - ZONE_CAMERA_STARTS[zone_id]
    angle = zone_index * 2.399963229728653
    radius = 0.0035 + (zone_index % 6) * 0.0011
    latitude = center_lat + math.sin(angle) * radius
    longitude = center_lng + math.cos(angle) * radius
    return round(latitude, 5), round(longitude, 5)


def migrate_seeded_camera_locations(db: Session) -> None:
    """Move legacy generated camera markers from Pune to the Pench demo region."""
    for camera in db.query(Camera).all():
        if not camera.location_name or " Sector " not in camera.location_name:
            continue
        if not (18.49 <= camera.latitude <= 18.55 and 73.83 <= camera.longitude <= 73.88):
            continue
        try:
            camera_number = int(camera.id.rsplit("-", 1)[1])
            coordinates = _camera_coordinates(camera.zone_id, camera_number)
        except (IndexError, ValueError, KeyError):
            continue

        zone_name = ZONE_CAMERA_NAMES[camera.zone_id]
        zone_index = camera_number - ZONE_CAMERA_STARTS[camera.zone_id] + 1
        camera.latitude, camera.longitude = coordinates
        camera.location_name = f"{camera.zone_id} · {zone_name} · Approximate site {zone_index}"
    db.commit()


def seed_database(db: Session):
    """Populate database with initial baseline data if tables are empty."""
    # 1. Seed Zones
    if db.query(Zone).count() == 0:
        zones_data = [
            ("Zone A", "North Ridge", "Dense mixed deciduous forest area with high herbivore activity and significant canopy cover."),
            ("Zone B", "Waterhole", "Riparian wetland margin with seasonal watering basins, attracting evening mammal clusters."),
            ("Zone C", "Trail", "Transit ridge corridors, boulder outcrops, and natural animal highway routes."),
            ("Zone D", "Valley", "Southern bamboo-rich lowlands with perennial streams and high primate/avian diversity."),
        ]
        for z_id, name, desc in zones_data:
            db.add(Zone(id=z_id, name=name, habitat_description=desc))
        db.commit()

    # 2. Seed Species
    if db.query(Species).count() == 0:
        species_data = [
            ("sp-01", "Chital (Spotted Deer)", "Axis axis", "Mammal", "Common"),
            ("sp-02", "Wild Boar", "Sus scrofa", "Mammal", "Common"),
            ("sp-03", "Monkey (Rhesus Macaque)", "Macaca mulatta", "Mammal", "Common"),
            ("sp-04", "Peacock (Indian Peafowl)", "Pavo cristatus", "Bird", "Common"),
            ("sp-05", "Indian Leopard", "Panthera pardus fusca", "Mammal", "Vulnerable"),
            ("sp-06", "Sambar Deer", "Rusa unicolor", "Mammal", "Vulnerable"),
            ("sp-07", "Sloth Bear", "Melursus ursinus", "Mammal", "Rare"),
            ("sp-08", "Small Indian Civet", "Viverricula indica", "Mammal", "Near Threatened"),
        ]
        for s_id, cname, sname, cat, rarity in species_data:
            db.add(Species(
                id=s_id,
                common_name=cname,
                scientific_name=sname,
                category=cat,
                rarity_status=rarity,
                is_verified_baseline=True
            ))
        db.commit()

    # 3. Seed 108 Cameras
    if db.query(Camera).count() == 0:
        offline_indices = [5, 18, 31, 44, 57, 63, 72, 81, 89, 95, 102, 107]
        maint_indices = [12, 38, 66, 99]

        for i in range(1, 109):
            cam_id = f"CAM-{str(i).zfill(3)}"
            
            # Zone distribution
            if i <= 24:
                zone_id = "Zone A"
            elif i <= 52:
                zone_id = "Zone B"
            elif i <= 78:
                zone_id = "Zone C"
            else:
                zone_id = "Zone D"
            lat, lng = _camera_coordinates(zone_id, i)
            zone_name = ZONE_CAMERA_NAMES[zone_id]
            zone_index = i - ZONE_CAMERA_STARTS[zone_id] + 1
            loc_name = f"{zone_id} · {zone_name} · Approximate site {zone_index}"

            # Status
            if i in offline_indices:
                status = "offline"
                battery = 8
                signal = "None"
                uptime = 71.4
            elif i in maint_indices:
                status = "maintenance"
                battery = 45
                signal = "Moderate"
                uptime = 84.2
            else:
                status = "online"
                battery = max(25, 95 - (i % 45))
                signal = "Moderate" if i % 7 == 0 else "Strong"
                uptime = 98.6

            camera = Camera(
                id=cam_id,
                name=f"Wildlife Trap {cam_id}",
                zone_id=zone_id,
                status=status,
                model="WildlifeCam Pro X" if i % 2 == 0 else "Reconyx HyperFire 2",
                battery_percentage=battery,
                storage_used_gb=280 + (i % 180),
                storage_total_gb=512,
                signal_strength=signal,
                uptime_percentage=uptime,
                latitude=round(lat, 4),
                longitude=round(lng, 4),
                location_name=loc_name,
                thumbnail_url=None,
                last_capture_time=datetime.datetime.now(datetime.timezone.utc) - datetime.timedelta(minutes=(i * 3) % 180)
            )
            db.add(camera)
        db.commit()

    # 4. Seed Model Version
    if db.query(ModelVersion).count() == 0:
        db.add(ModelVersion(
            id="mv-01",
            version_name="YOLOv8-WildWatch-v1.2",
            framework="Ultralytics YOLOv8",
            weights_path="models/yolov8n.pt",
            confidence_floor=0.70,
            is_active=True
        ))
        db.commit()
