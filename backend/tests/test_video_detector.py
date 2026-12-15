import uuid

import pytest

from app.core.database import Base, SessionLocal, engine
from app.core.seed import seed_database
from app.core.species_labels import ensure_species_records, refresh_generated_wildlife_alerts
from app.models import Alert, Detection, Species
from app.services.video_detector import ANIMAL_CLASS_MAP, _animal_metadata_for_class


@pytest.mark.parametrize("class_name", sorted(ANIMAL_CLASS_MAP))
def test_model_classes_are_not_mislabeled_as_specific_species(class_name):
    metadata = _animal_metadata_for_class(class_name)

    assert metadata is not None
    assert metadata["common_name"] == f"{class_name.title()} (model label)"
    assert metadata["scientific_name"] == "Species unresolved by COCO"
    assert metadata["rarity_status"] == "Unverified"


def test_unsupported_hippopotamus_class_is_not_guessed():
    assert _animal_metadata_for_class("hippopotamus") is None


def test_class_lookup_is_case_insensitive():
    assert _animal_metadata_for_class("ELEPHANT") == ANIMAL_CLASS_MAP["elephant"]


def test_existing_model_class_records_are_refreshed():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        species = db.query(Species).filter(Species.id == "sp-elephant").first()
        if species is None:
            species = Species(
                id="sp-elephant",
                common_name="Asian Elephant",
                scientific_name="Elephas maximus",
                category="Mammal",
                rarity_status="Endangered",
                is_verified_baseline=True,
            )
            db.add(species)
        else:
            species.common_name = "Asian Elephant"
            species.scientific_name = "Elephas maximus"
            species.rarity_status = "Endangered"
            species.is_verified_baseline = True
        db.commit()

        ensure_species_records(db)
        db.refresh(species)
        assert species.common_name == "Elephant (model label)"
        assert species.scientific_name == "Species unresolved by COCO"
        assert species.rarity_status == "Unverified"
        assert species.is_verified_baseline is False
    finally:
        db.close()


def test_stale_generated_alert_uses_current_model_label():
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    detection_id = f"test-{uuid.uuid4().hex[:12]}"
    alert_id = f"test-{uuid.uuid4().hex[:12]}"
    image_url = f"/media/frames/{detection_id}.jpg"
    try:
        seed_database(db)
        ensure_species_records(db)
        detection = Detection(
            id=detection_id,
            image_url=image_url,
            species_id="sp-elephant",
            camera_id="CAM-001",
            zone_id="Zone A",
            confidence=0.91,
            is_rare=True,
        )
        db.add(detection)
        db.commit()
        ensure_species_records(db)
        db.refresh(detection)
        assert detection.is_rare is False
        db.add(
            Alert(
                id=alert_id,
                title="Asian Elephant detected in Zone A",
                alert_type="rare_species",
                severity="high",
                zone_id="Zone A",
                camera_id="CAM-001",
                description="YOLO detected Asian Elephant.",
                evidence=f"Annotated frame: {image_url}",
            )
        )
        db.commit()

        refresh_generated_wildlife_alerts(db)
        alert = db.query(Alert).filter(Alert.id == alert_id).one()
        assert alert.title == "Elephant (model label) detected in Zone A"
        assert "not a confirmed species identification" in alert.description
        assert alert.alert_type == "wildlife"
        assert alert.severity == "medium"
    finally:
        db.query(Alert).filter(Alert.id == alert_id).delete()
        db.query(Detection).filter(Detection.id == detection_id).delete()
        db.commit()
        db.close()
