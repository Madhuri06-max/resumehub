from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from pymongo import MongoClient
from bson import ObjectId
import os
from dotenv import load_dotenv

load_dotenv()

app = FastAPI(title="ResumeHub API", version="2.0")

# ── CORS (allow all origins for local development) ──────────────────────────
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── MongoDB connection ───────────────────────────────────────────────────────
MONGO_URI       = os.getenv("MONGO_URI", "mongodb://localhost:27017")
DB_NAME         = os.getenv("DB_NAME", "resumehub")
COLLECTION_NAME = os.getenv("COLLECTION_NAME", "resumes")

client     = MongoClient(MONGO_URI)
db         = client[DB_NAME]
collection = db[COLLECTION_NAME]


# ── Health check ─────────────────────────────────────────────────────────────
@app.get("/")
def home():
    return {"message": "ResumeHub backend is running ", "version": "2.0"}


# ── POST /add-resume ─────────────────────────────────────────────────────────
# Accepts a JSON body with student details and inserts into MongoDB.
@app.post("/add-resume")
def add_resume(data: dict):
    # Prevent duplicate emails
    existing = collection.find_one({"email": data.get("email")})
    if existing:
        raise HTTPException(
            status_code=409,
            detail="A resume with this email already exists."
        )
    collection.insert_one(data)
    return {"message": "Resume added successfully"}


# ── GET /resumes ─────────────────────────────────────────────────────────────
# Returns all resumes, with optional query-param filters:
#   ?name=john  ?skill=python  ?branch=cse  ?year=2026
@app.get("/resumes")
def get_resumes(
    name:   str = Query(default=None, description="Filter by name (partial match)"),
    skill:  str = Query(default=None, description="Filter by skill (partial match)"),
    branch: str = Query(default=None, description="Filter by branch (partial match)"),
    year:   str = Query(default=None, description="Filter by passing year (exact)"),
):
    query = {}

    if name:
        query["name"] = {"$regex": name, "$options": "i"}

    if branch:
        query["branch"] = {"$regex": branch, "$options": "i"}

    if year:
        query["year"] = year

    if skill:
        query["skills"] = {"$elemMatch": {"$regex": skill, "$options": "i"}}

    resumes = list(collection.find(query, {"_id": 0}))
    return resumes


# ── DELETE /resume/{email} ────────────────────────────────────────────────────
# Deletes a resume identified by the student's email address.
@app.delete("/resume/{email}")
def delete_resume(email: str):
    result = collection.delete_one({"email": email})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Resume not found")
    return {"message": f"Resume for {email} deleted successfully"}


# ── GET /resume/{email} ───────────────────────────────────────────────────────
# Fetch a single resume by email (useful for student view).
@app.get("/resume/{email}")
def get_resume(email: str):
    resume = collection.find_one({"email": email}, {"_id": 0})
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    return resume
