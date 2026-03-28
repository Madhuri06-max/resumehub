from pymongo import MongoClient
from dotenv import load_dotenv
import os

load_dotenv()
uri = os.getenv("MONGO_URI")
print("Connecting with URI:", uri[:40], "...")  # shows first 40 chars only

try:
    client = MongoClient(uri, serverSelectionTimeoutMS=5000)
    client.admin.command("ping")
    print("Connected successfully!")
except Exception as e:
    print("Failed:", e)