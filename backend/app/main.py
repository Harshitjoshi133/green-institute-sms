from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import get_settings
from app.routers import auth, dashboard, fees, leads, payroll, public, staff, students
from app.seed import seed_initial_data
from app.supabase_rest import get_supabase_client


@asynccontextmanager
async def lifespan(_: FastAPI):
    seed_initial_data(get_supabase_client())
    yield


app = FastAPI(title="Green Institute IMS API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=get_settings().cors_origin_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

for r in (
    auth.router,
    staff.router,
    public.router,
    leads.router,
    students.router,
    fees.router,
    fees.overview_router,
    payroll.router,
    dashboard.router,
):
    app.include_router(r)


@app.get("/api/health")
def health():
    return {"status": "ok"}
