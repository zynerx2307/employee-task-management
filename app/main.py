from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.database import engine, Base
from app import models
from app.routes import router
from app.auth_routes import router as auth_router
from app.user_routes import router as user_router


Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="Employee Task Management",
    version="2.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "https://frontend-moinxx00-dev.apps.rm1.0a51.p1.openshiftapps.com",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(router)
app.include_router(auth_router)
app.include_router(user_router)


@app.get("/")
def home():
    return {"message": "Welcome to Employee Task Management System"}


@app.get("/health")
def health():
    return {"status": "healthy"}