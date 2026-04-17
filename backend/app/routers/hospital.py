"""
Hospital resource management with advanced features:
- Predictive demand analysis
- Bundle booking (multi-resource)
- Reputation/no-show tracking
- Proximity-aware allocation
"""
from fastapi import APIRouter, Depends, HTTPException, Query
from bson import ObjectId
from datetime import datetime

from app.database import get_db
from app.schemas.resource import ResourceCreate, ResourceFilter
from app.services.allocation_service import get_available_resources, predict_demand
from app.utils.dependencies import get_current_user, serialize_doc, serialize_list

router = APIRouter()


def _require_hospital(user):
    if user["org_type"] != "hospital":
        raise HTTPException(403, "Hospital module only")


@router.post("/resources", summary="Add hospital resource (Admin only)")
async def add_resource(data: ResourceCreate, current_user=Depends(get_current_user), db=Depends(get_db)):
    _require_hospital(current_user)
    if current_user["role"] != "admin":
        raise HTTPException(403, "Only admin can add resources")
    doc = {
        **data.model_dump(),
        "org_id": current_user["org_id"],
        "org_type": "hospital",
        "is_available": True,
        "current_occupancy": 0,
        "created_at": datetime.utcnow(),
    }
    result = await db.resources.insert_one(doc)
    doc["_id"] = result.inserted_id
    return serialize_doc(doc)


@router.get("/resources", summary="Get all hospital resources")
async def get_resources(
    resource_type: str = Query(None),
    department: str = Query(None),
    current_user=Depends(get_current_user),
    db=Depends(get_db),
):
    _require_hospital(current_user)
    query = {"org_id": current_user["org_id"], "org_type": "hospital"}
    if resource_type:
        query["resource_type"] = resource_type
    if department:
        query["department"] = department
    resources = await db.resources.find(query).to_list(500)
    return serialize_list([dict(r) for r in resources])


@router.post("/resources/available", summary="Find available resources by filter")
async def available_resources(filters: ResourceFilter, current_user=Depends(get_current_user), db=Depends(get_db)):
    _require_hospital(current_user)
    available = await get_available_resources(
        current_user["org_id"], "hospital", filters.model_dump(exclude_none=True), db
    )
    return serialize_list([dict(r) for r in available])


@router.get("/demand-forecast", summary="Predictive demand analysis by resource type")
async def demand_forecast(
    resource_type: str = Query("ward"),
    current_user=Depends(get_current_user),
    db=Depends(get_db),
):
    _require_hospital(current_user)
    forecast = await predict_demand(str(current_user["org_id"]), resource_type, db)
    return {"resource_type": resource_type, "demand_by_day": forecast}


@router.get("/reputation-report", summary="Staff/doctor reputation scores (Admin only)")
async def reputation_report(current_user=Depends(get_current_user), db=Depends(get_db)):
    _require_hospital(current_user)
    if current_user["role"] != "admin":
        raise HTTPException(403, "Admin only")
    cursor = db.users.find({"org_id": current_user["org_id"]}).sort("reputation_score", 1)
    users = await cursor.to_list(200)
    return serialize_list([{
        "id": str(u["_id"]),
        "username": u["username"],
        "role": u["role"],
        "reputation_score": u.get("reputation_score", 5.0),
        "no_show_count": u.get("no_show_count", 0),
    } for u in users])


@router.post("/bundle-booking", summary="Multi-resource bundle booking")
async def bundle_booking(
    resource_ids: list[str],
    purpose: str,
    date: str,
    time_start: str,
    time_end: str,
    current_user=Depends(get_current_user),
    db=Depends(get_db),
):
    _require_hospital(current_user)
    from app.services.booking_service import create_booking
    from bson import ObjectId as ObjId

    bundle_id = ObjId()
    bookings = []
    for rid in resource_ids:
        data = {
            "resource_type": None,
            "required_capacity": 1,
            "date": date,
            "time_slot": {"start": time_start, "end": time_end},
            "purpose": purpose,
            "priority": "high",
            "justification": f"Bundle booking {bundle_id}",
            "required_facilities": [],
            "bundle_resources": resource_ids,
        }
        booking = await create_booking(current_user, data, db)
        await db.bookings.update_one({"_id": booking["_id"]}, {"$set": {"bundle_id": bundle_id, "resource_id": ObjId(rid)}})
        bookings.append(booking)
    return {"bundle_id": str(bundle_id), "bookings_created": len(bookings)}


@router.get("/proximity-resources", summary="Proximity-aware resource list (by department)")
async def proximity_resources(
    department: str = Query(...),
    resource_type: str = Query("ward"),
    current_user=Depends(get_current_user),
    db=Depends(get_db),
):
    _require_hospital(current_user)
    # Proximity: prefer same department, then same floor, then others
    same_dept = await db.resources.find({
        "org_id": current_user["org_id"],
        "org_type": "hospital",
        "resource_type": resource_type,
        "department": department,
        "is_available": True,
    }).to_list(50)
    other = await db.resources.find({
        "org_id": current_user["org_id"],
        "org_type": "hospital",
        "resource_type": resource_type,
        "department": {"$ne": department},
        "is_available": True,
    }).to_list(50)
    return {
        "same_department": serialize_list([dict(r) for r in same_dept]),
        "other_departments": serialize_list([dict(r) for r in other]),
    }
