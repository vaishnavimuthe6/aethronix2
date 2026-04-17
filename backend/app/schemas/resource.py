from pydantic import BaseModel
from typing import Optional, List
from datetime import datetime


class ResourceCreate(BaseModel):
    block: Optional[str] = None
    room_id: str
    resource_type: str
    capacity: int
    facilities: Optional[List[str]] = []
    room_type: Optional[str] = None       # ac | non_ac
    sharing_type: Optional[int] = None    # 2 | 3 | 4
    food_option: Optional[bool] = None
    features: Optional[List[str]] = []
    floor: Optional[int] = None
    department: Optional[str] = None      # hospital


class ResourceResponse(BaseModel):
    id: str
    org_id: str
    org_type: str
    block: Optional[str] = None
    room_id: str
    resource_type: str
    capacity: int
    facilities: List[str] = []
    room_type: Optional[str] = None
    sharing_type: Optional[int] = None
    food_option: Optional[bool] = None
    features: List[str] = []
    floor: Optional[int] = None
    department: Optional[str] = None
    is_available: bool
    current_occupancy: int
    created_at: datetime


class ResourceFilter(BaseModel):
    resource_type: Optional[str] = None
    min_capacity: Optional[int] = None
    facilities: Optional[List[str]] = []
    block: Optional[str] = None
    room_type: Optional[str] = None
    sharing_type: Optional[int] = None
    food_option: Optional[bool] = None
    features: Optional[List[str]] = []
    department: Optional[str] = None
    date: Optional[str] = None
    time_start: Optional[str] = None
    time_end: Optional[str] = None
