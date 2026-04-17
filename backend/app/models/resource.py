"""
MongoDB collection: resources
Covers all org types with org_type discriminator.
"""

RESOURCE_SCHEMA = {
    "_id": "ObjectId",
    "org_id": "ObjectId",
    "org_type": "college|hostel|lodge|hospital",

    # College fields
    "block": "str",
    "room_id": "str",
    "resource_type": "classroom|lab|seminar_hall|room|bed|ward|icu|ot|consultation",
    "capacity": "int",
    "facilities": ["projector", "computers", "ac", "whiteboard", "audio_system"],

    # Hostel / Lodge fields
    "room_type": "ac|non_ac",
    "sharing_type": "int (2|3|4)",
    "food_option": "bool",
    "features": ["balcony", "ventilation", "attached_bathroom"],

    # Hospital fields
    "department": "str",
    "floor": "int",

    # Status
    "is_available": "bool",
    "current_occupancy": "int",
    "created_at": "datetime",
}
