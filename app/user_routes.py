
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import User
from app.schemas import (
    EmployeeCreate,
    EmployeeUpdate,
    EmployeeStatusUpdate,
    UserResponse
)
from app.security import get_current_admin, hash_password


router = APIRouter(
    prefix="/api/v1/users",
    tags=["User Management"]
)


# CREATE EMPLOYEE
@router.post("/", response_model=UserResponse, status_code=201)
def create_employee(
    employee_data: EmployeeCreate,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    existing_user = db.query(User).filter(
        (User.email == employee_data.email) |
        (User.employee_id == employee_data.employee_id)
    ).first()

    if existing_user:
        raise HTTPException(
            status_code=409,
            detail="Email or Employee ID already exists"
        )

    employee = User(
        employee_id=employee_data.employee_id,
        full_name=employee_data.full_name,
        email=employee_data.email.lower(),
        phone_number=employee_data.phone_number,
        department=employee_data.department,
        job_title=employee_data.job_title,
        hashed_password=hash_password(employee_data.password),
        role="Employee",
        is_active=True
    )

    db.add(employee)
    db.commit()
    db.refresh(employee)

    return employee


# LIST ALL EMPLOYEES
@router.get("/", response_model=list[UserResponse])
def get_all_employees(
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    employees = db.query(User).filter(
        User.role == "Employee"
    ).order_by(User.id.desc()).all()

    return employees


# GET ONE EMPLOYEE
@router.get("/{user_id}", response_model=UserResponse)
def get_employee(
    user_id: int,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    employee = db.query(User).filter(
        User.id == user_id,
        User.role == "Employee"
    ).first()

    if not employee:
        raise HTTPException(
            status_code=404,
            detail="Employee not found"
        )

    return employee


# UPDATE EMPLOYEE
@router.put("/{user_id}", response_model=UserResponse)
def update_employee(
    user_id: int,
    employee_data: EmployeeUpdate,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    employee = db.query(User).filter(
        User.id == user_id,
        User.role == "Employee"
    ).first()

    if not employee:
        raise HTTPException(
            status_code=404,
            detail="Employee not found"
        )

    update_data = employee_data.model_dump(exclude_unset=True)

    if "email" in update_data:
        update_data["email"] = update_data["email"].lower()

        duplicate_email = db.query(User).filter(
            User.email == update_data["email"],
            User.id != user_id
        ).first()

        if duplicate_email:
            raise HTTPException(
                status_code=409,
                detail="Email already belongs to another user"
            )

    for field, value in update_data.items():
        setattr(employee, field, value)

    db.commit()
    db.refresh(employee)

    return employee


# ACTIVATE / DEACTIVATE EMPLOYEE
@router.patch("/{user_id}/status", response_model=UserResponse)
def update_employee_status(
    user_id: int,
    status_data: EmployeeStatusUpdate,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    employee = db.query(User).filter(
        User.id == user_id,
        User.role == "Employee"
    ).first()

    if not employee:
        raise HTTPException(
            status_code=404,
            detail="Employee not found"
        )

    employee.is_active = status_data.is_active

    db.commit()
    db.refresh(employee)

    return employee