from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func
from sqlalchemy.orm import Session
from typing import List
from app.core.database import get_db
from app.models import Species, Detection
from app.schemas import SpeciesResponse

router = APIRouter()


@router.get("", response_model=List[SpeciesResponse])
def get_species(db: Session = Depends(get_db)):
    species_list = db.query(Species).all()
    agg_rows = (
        db.query(
            Detection.species_id,
            func.count(Detection.id),
            func.max(Detection.timestamp),
        )
        .group_by(Detection.species_id)
        .all()
    )
    agg_map = {sp_id: (cnt, max_ts) for sp_id, cnt, max_ts in agg_rows}

    results = []
    for sp in species_list:
        count, latest_ts = agg_map.get(sp.id, (0, None))
        est_unique = max(1, int(count * 0.18)) if count > 0 else 0
        results.append(
            SpeciesResponse(
                id=sp.id,
                common_name=sp.common_name,
                scientific_name=sp.scientific_name,
                category=sp.category,
                rarity_status=sp.rarity_status,
                total_detections=count,
                estimated_unique=est_unique,
                last_sighting_time=latest_ts,
            )
        )
    return results


@router.get("/{species_id}", response_model=SpeciesResponse)
def get_single_species(species_id: str, db: Session = Depends(get_db)):
    sp = db.query(Species).filter(Species.id == species_id).first()
    if not sp:
        raise HTTPException(status_code=404, detail="Species not found")
    count = db.query(Detection).filter(Detection.species_id == sp.id).count()
    latest = (
        db.query(func.max(Detection.timestamp))
        .filter(Detection.species_id == sp.id)
        .scalar()
    )
    est_unique = max(1, int(count * 0.18)) if count > 0 else 0
    return SpeciesResponse(
        id=sp.id,
        common_name=sp.common_name,
        scientific_name=sp.scientific_name,
        category=sp.category,
        rarity_status=sp.rarity_status,
        total_detections=count,
        estimated_unique=est_unique,
        last_sighting_time=latest,
    )
