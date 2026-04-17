from fastapi import APIRouter, Depends, HTTPException
from bson import ObjectId
from datetime import datetime

from app.database import get_db
from app.schemas.resource import ResourceCreate, ResourceFilter
from app.services.allocation_service import get_available_resources
from app.utils.dependencies import get_current_user, serialize_doc, serialize_list

router = APIRouter()


def _require_lodge(user):
    if user["org_type"] != "lodge":
        raise HTTPException(403, "Lodge module only")


@router.post("/rooms", summary="Add lodge room (Manager only)")
async def add_room(data: ResourceCreate, current_user=Depends(get_current_user), db=Depends(get_db)):
    _require_lodge(current_user)
    if current_user["role"] != "manager":
        raise HTTPException(403, "Only manager can add rooms")
    doc = {
        **data.model_dump(),
        "org_id": current_user["org_id"],
        "org_type": "lodge",
        "resource_type": "room",
        "is_available": True,
        "current_occupancy": 0,
        "created_at": datetime.utcnow(),
    }
    result = await db.resources.insert_one(doc)
    doc["_id"] = result.inserted_id
    return serialize_doc(doc)


@router.get("/rooms", summary="Get all lodge rooms")
async def get_rooms(current_user=Depends(get_current_user), db=Depends(get_db)):
    _require_lodge(current_user)
    rooms = await db.resources.find({"org_id": current_user["org_id"], "org_type": "lodge"}).to_list(200)
    return serialize_list([dict(r) for r in rooms])


@router.post("/rooms/filter", summary="Filter available rooms (AC/Non-AC, sharing, food)")
async def filter_rooms(filters: ResourceFilter, current_user=Depends(get_current_user), db=Depends(get_db)):
    _require_lodge(current_user)
    available = await get_available_resources(
        current_user["org_id"], "lodge", filters.model_dump(exclude_none=True), db
    )
    return serialize_list([dict(r) for r in available])


@router.patch("/rooms/{room_id}/allocate", summary="Allocate room to a guest")
async def allocate_room(room_id: str, guest_count: int = 1, current_user=Depends(get_current_user), db=Depends(get_db)):
    _require_lodge(current_user)
    if current_user["role"] != "manager":
        raise HTTPException(403, "Only manager can allocate rooms")
    room = await db.resources.find_one({"_id": ObjectId(room_id), "org_id": current_user["org_id"]})
    if not room:
        raise HTTPException(404, "Room not found")
    if not room["is_available"]:
        raise HTTPException(400, "Room not available")
    new_occ = room["current_occupancy"] + guest_count
    if new_occ > room.get("sharing_type", room["capacity"]):
        raise HTTPException(400, "Exceeds sharing capacity")
    is_available = new_occ < room.get("sharing_type", room["capacity"])
    result = await db.resources.find_one_and_update(
        {"_id": ObjectId(room_id)},
        {"$set": {"current_occupancy": new_occ, "is_available": is_available}},
        return_document=True,
    )
    return serialize_doc(dict(result))


@router.patch("/rooms/{room_id}/release", summary="Release lodge room")
async def release_room(room_id: str, guests: int = 1, current_user=Depends(get_current_user), db=Depends(get_db)):
    _require_lodge(current_user)
    if current_user["role"] != "manager":
        raise HTTPException(403, "Only manager can release rooms")
    room = await db.resources.find_one({"_id": ObjectId(room_id), "org_id": current_user["org_id"]})
    if not room:
        raise HTTPException(404, "Room not found")
    new_occ = max(0, room["current_occupancy"] - guests)
    result = await db.resources.find_one_and_update(
        {"_id": ObjectId(room_id)},
        {"$set": {"current_occupancy": new_occ, "is_available": True}},
        return_document=True,
    )
    return serialize_doc(dict(result))


@router.get("/availability-summary", summary="Lodge availability summary")
async def availability_summary(current_user=Depends(get_current_user), db=Depends(get_db)):
    _require_lodge(current_user)
    rooms = await db.resources.find({"org_id": current_user["org_id"], "org_type": "lodge"}).to_list(200)
    return {
        "total_rooms": len(rooms),
        "available_rooms": sum(1 for r in rooms if r["is_available"]),
        "occupied_rooms": sum(1 for r in rooms if not r["is_available"]),
        "ac_rooms": sum(1 for r in rooms if r.get("room_type") == "ac"),
        "non_ac_rooms": sum(1 for r in rooms if r.get("room_type") == "non_ac"),
        "with_food": sum(1 for r in rooms if r.get("food_option")),
    }
