from pydantic import BaseModel, ConfigDict, EmailStr


class TaskCreate(BaseModel):
    title: str
    description: str | None = None
    assigned_to: str


class TaskUpdate(BaseModel):
    title: str | None = None
    description: str | None = None
    assigned_to: str | None = None


class TaskResponse(BaseModel):
    id: int
    title: str
    description: str | None = None
    status: str
    assigned_to: str
    failure_reason: str | None = None

    model_config = ConfigDict(from_attributes=True)

class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"

class UserResponse(BaseModel):
    id: int
    employee_id: str
    full_name: str
    email: str
    phone_number: str | None
    department: str
    job_title: str
    role: str
    is_active: bool

    model_config = ConfigDict(from_attributes=True)


from pydantic import BaseModel, ConfigDict, Field


class EmployeeCreate(BaseModel):
    employee_id: str = Field(min_length=2, max_length=50)
    full_name: str = Field(min_length=2, max_length=150)
    email: str
    phone_number: str | None = None
    department: str
    job_title: str
    password: str = Field(min_length=12)


class EmployeeUpdate(BaseModel):
    full_name: str | None = None
    email: str | None = None
    phone_number: str | None = None
    department: str | None = None
    job_title: str | None = None


class EmployeeStatusUpdate(BaseModel):
    is_active: bool
    
    