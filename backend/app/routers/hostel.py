from fastapi import APIRouter, Depends, HTTPException
from bson import ObjectId
from datetime import datetime

from app.database import get_db
from app.schemas.resource import ResourceCreate, ResourceFilter
from app.services.allocation_service import get_available_resources
from app.utils.dependencies import get_current_user, serialize_doc, serialize_list

router = APIRouter()


def _require_hostel(user):
    if user["org_type"] != "hostel":
        raise HTTPException(403, "Hostel module only")


@router.post("/rooms", summary="Add hostel room (Warden only)")
async def add_room(data: ResourceCreate, current_user=Depends(get_current_user), db=Depends(get_db)):
    _require_hostel(current_user)
    if current_user["role"] != "warden":
        raise HTTPException(403, "Only warden can manage rooms")
    doc = {
        **data.model_dump(),
        "org_id": current_user["org_id"],
        "org_type": "hostel",
        "resource_type": "room",
        "is_available": True,
        "current_occupancy": 0,
        "created_at": datetime.utcnow(),
    }
    result = await db.resources.insert_one(doc)
    doc["_id"] = result.inserted_id
    return serialize_doc(doc)


@router.get("/rooms", summary="Get all hostel rooms")
async def get_rooms(current_user=Depends(get_current_user), db=Depends(get_db)):
    _require_hostel(current_user)
    rooms = await db.resources.find({"org_id": current_user["org_id"], "org_type": "hostel"}).to_list(200)
    return serialize_list([dict(r) for r in rooms])


@router.post("/rooms/available", summary="Get available rooms by filter")
async def available_rooms(filters: ResourceFilter, current_user=Depends(get_current_user), db=Depends(get_db)):
    _require_hostel(current_user)
    available = await get_available_resources(
        current_user["org_id"], "hostel", filters.model_dump(exclude_none=True), db
    )
    return serialize_list([dict(r) for r in available])


@router.patch("/rooms/{room_id}/occupy", summary="Mark a bed as occupied")
async def occupy_bed(room_id: str, beds: int = 1, current_user=Depends(get_current_user), db=Depends(get_db)):
    _require_hostel(current_user)
    if current_user["role"] != "warden":
        raise HTTPException(403, "Only warden can manage occupancy")
    room = await db.resources.find_one({"_id": ObjectId(room_id), "org_id": current_user["org_id"]})
    if not room:
        raise HTTPException(404, "Room not found")
    new_occ = room["current_occupancy"] + beds
    if new_occ > room["capacity"]:
        raise HTTPException(400, "Exceeds room capacity")
    is_available = new_occ < room["capacity"]
    result = await db.resources.find_one_and_update(
        {"_id": ObjectId(room_id)},
        {"$set": {"current_occupancy": new_occ, "is_available": is_available}},
        return_document=True,
    )
    return serialize_doc(dict(result))


@router.patch("/rooms/{room_id}/vacate", summary="Mark a bed as vacated")
async def vacate_bed(room_id: str, beds: int = 1, current_user=Depends(get_current_user), db=Depends(get_db)):
    _require_hostel(current_user)
    if current_user["role"] != "warden":
        raise HTTPException(403, "Only warden can manage occupancy")
    room = await db.resources.find_one({"_id": ObjectId(room_id), "org_id": current_user["org_id"]})
    if not room:
        raise HTTPException(404, "Room not found")
    new_occ = max(0, room["current_occupancy"] - beds)
    result = await db.resources.find_one_and_update(
        {"_id": ObjectId(room_id)},
        {"$set": {"current_occupancy": new_occ, "is_available": True}},
        return_document=True,
    )
    return serialize_doc(dict(result))


@router.get("/occupancy-summary", summary="Hostel occupancy summary")
async def occupancy_summary(current_user=Depends(get_current_user), db=Depends(get_db)):
    _require_hostel(current_user)
    rooms = await db.resources.find({"org_id": current_user["org_id"], "org_type": "hostel"}).to_list(200)
    total_beds = sum(r["capacity"] for r in rooms)
    occupied = sum(r["current_occupancy"] for r in rooms)
    vacant = total_beds - occupied
    return {
        "total_rooms": len(rooms),
        "total_beds": total_beds,
        "occupied_beds": occupied,
        "vacant_beds": vacant,
        "occupancy_rate": round(occupied / total_beds * 100, 1) if total_beds else 0,
    }
