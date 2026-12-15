from typing import Dict

from sqlalchemy.orm import Session

from app.models import Alert, Detection, Species


ANIMAL_CLASS_MAP: Dict[str, Dict[str, str]] = {
    "elephant": {
        "id": "sp-elephant",
        "common_name": "Elephant (model label)",
        "scientific_name": "Species unresolved by COCO",
        "category": "Mammal",
        "rarity_status": "Unverified",
    },
    "bear": {
        "id": "sp-bear",
        "common_name": "Bear (model label)",
        "scientific_name": "Species unresolved by COCO",
        "category": "Mammal",
        "rarity_status": "Unverified",
    },
    "bird": {
        "id": "sp-bird",
        "common_name": "Bird (model label)",
        "scientific_name": "Species unresolved by COCO",
        "category": "Bird",
        "rarity_status": "Unverified",
    },
    "cat": {
        "id": "sp-cat",
        "common_name": "Cat (model label)",
        "scientific_name": "Species unresolved by COCO",
        "category": "Mammal",
        "rarity_status": "Unverified",
    },
    "dog": {
        "id": "sp-dog",
        "common_name": "Dog (model label)",
        "scientific_name": "Species unresolved by COCO",
        "category": "Mammal",
        "rarity_status": "Unverified",
    },
    "cow": {
        "id": "sp-cow",
        "common_name": "Cow (model label)",
        "scientific_name": "Species unresolved by COCO",
        "category": "Mammal",
        "rarity_status": "Unverified",
    },
    "horse": {
        "id": "sp-horse",
        "common_name": "Horse (model label)",
        "scientific_name": "Species unresolved by COCO",
        "category": "Mammal",
        "rarity_status": "Unverified",
    },
    "sheep": {
        "id": "sp-sheep",
        "common_name": "Sheep (model label)",
        "scientific_name": "Species unresolved by COCO",
        "category": "Mammal",
        "rarity_status": "Unverified",
    },
    "zebra": {
        "id": "sp-zebra",
        "common_name": "Zebra (model label)",
        "scientific_name": "Species unresolved by COCO",
        "category": "Mammal",
        "rarity_status": "Unverified",
    },
    "giraffe": {
        "id": "sp-giraffe",
        "common_name": "Giraffe (model label)",
        "scientific_name": "Species unresolved by COCO",
        "category": "Mammal",
        "rarity_status": "Unverified",
    },
}


def animal_metadata_for_class(class_name: str) -> Dict[str, str] | None:
    """Return metadata only for animal labels supported by the loaded COCO model."""
    return ANIMAL_CLASS_MAP.get(class_name.lower())


def ensure_species_records(db: Session) -> None:
    """Keep stored COCO labels aligned with the model's unresolved classes."""
    model_species_ids = [meta["id"] for meta in ANIMAL_CLASS_MAP.values()]
    for meta in ANIMAL_CLASS_MAP.values():
        existing = db.query(Species).filter(Species.id == meta["id"]).first()
        if not existing:
            db.add(
                Species(
                    id=meta["id"],
                    common_name=meta["common_name"],
                    scientific_name=meta["scientific_name"],
                    category=meta["category"],
                    rarity_status=meta["rarity_status"],
                    is_verified_baseline=False,
                )
            )
        else:
            existing.common_name = meta["common_name"]
            existing.scientific_name = meta["scientific_name"]
            existing.category = meta["category"]
            existing.rarity_status = meta["rarity_status"]
            existing.is_verified_baseline = False
    db.query(Detection).filter(Detection.species_id.in_(model_species_ids)).update(
        {Detection.is_rare: False},
        synchronize_session=False,
    )
    db.commit()


def refresh_generated_wildlife_alerts(db: Session) -> None:
    """Replace stale generated alert labels when their source detection is known."""
    alerts = (
        db.query(Alert)
        .filter(Alert.alert_type.in_(("wildlife", "rare_species")))
        .all()
    )
    for alert in alerts:
        evidence_prefix = "Annotated frame: "
        if not alert.evidence or not alert.evidence.startswith(evidence_prefix):
            continue

        image_url = alert.evidence[len(evidence_prefix):]
        detection = db.query(Detection).filter(Detection.image_url == image_url).first()
        if not detection or not detection.species_rel:
            continue

        species = detection.species_rel
        alert.title = f"{species.common_name} detected in {detection.zone_id}"
        alert.description = (
            f"The model labeled this as {species.common_name} on {detection.camera_id} "
            f"with {round(detection.confidence * 100)}% confidence. This is not a confirmed "
            "species identification; operator verification is required."
        )
        if alert.alert_type == "rare_species" and species.rarity_status == "Unverified":
            alert.alert_type = "wildlife"
            alert.severity = "medium"

    db.commit()
