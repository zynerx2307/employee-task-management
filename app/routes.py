from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app.models import Task, User
from app.schemas import (
    TaskCreate,
    TaskUpdate,
    TaskResponse,
    EmployeeStatusUpdate,
)
from app.security import get_current_user, get_current_admin

router = APIRouter(prefix="/api/v1/tasks", tags=["Tasks"])


# --------------------------------------------------
# CREATE TASK - ADMIN ONLY
# --------------------------------------------------

@router.post("/", response_model=TaskResponse)
def create_task(
    task: TaskCreate,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    employee = db.query(User).filter(
        User.id == task.assigned_to,
        User.role == "Employee",
        User.is_active == True
    ).first()

    if not employee:
        raise HTTPException(
            status_code=400,
            detail="Assigned employee does not exist or is inactive"
        )

    new_task = Task(
        title=task.title,
        description=task.description,
        assigned_to=employee.id,
        status="Assigned"
    )

    db.add(new_task)
    db.commit()
    db.refresh(new_task)

    return new_task


# --------------------------------------------------
# GET ALL TASKS - ADMIN ONLY
# --------------------------------------------------

@router.get("/", response_model=list[TaskResponse])
def get_tasks(
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    return db.query(Task).all()


# --------------------------------------------------
# GET MY TASKS - EMPLOYEE ONLY
# --------------------------------------------------

@router.get("/my", response_model=list[TaskResponse])
def get_my_tasks(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role != "Employee":
        raise HTTPException(
            status_code=403,
            detail="Employee access required"
        )

    return db.query(Task).filter(
        Task.assigned_to == current_user.id
    ).all()


# --------------------------------------------------
# EMPLOYEE UPDATES TASK STATUS
# --------------------------------------------------

@router.patch(
    "/{task_id}/employee-status",
    response_model=TaskResponse
)
def update_employee_task_status(
    task_id: int,
    update_data: EmployeeStatusUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user)
):
    if current_user.role != "Employee":
        raise HTTPException(
            status_code=403,
            detail="Employee access required"
        )

    task = db.query(Task).filter(
        Task.id == task_id,
        Task.assigned_to == current_user.id
    ).first()

    if not task:
        raise HTTPException(
            status_code=404,
            detail="Task not found or not assigned to you"
        )

    new_status = update_data.status
    failure_reason = update_data.failure_reason

    if task.status == "Assigned" and new_status == "In Progress":
        task.status = "In Progress"
        task.failure_reason = None

    elif task.status == "In Progress" and new_status == "Completed":
        task.status = "Completed"
        task.failure_reason = None

    elif task.status == "In Progress" and new_status == "Failed":
        if not failure_reason or not failure_reason.strip():
            raise HTTPException(
                status_code=400,
                detail="Failure reason is mandatory"
            )

        if len(failure_reason) > 2000:
            raise HTTPException(
                status_code=400,
                detail="Failure reason cannot exceed 2000 characters"
            )

        task.status = "Failed"
        task.failure_reason = failure_reason.strip()

    else:
        raise HTTPException(
            status_code=400,
            detail="Invalid task status transition"
        )

    db.commit()
    db.refresh(task)

    return task


# --------------------------------------------------
# GET TASK BY ID - ADMIN ONLY
# --------------------------------------------------

@router.get("/{task_id}", response_model=TaskResponse)
def get_task(
    task_id: int,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    task = db.query(Task).filter(
        Task.id == task_id
    ).first()

    if not task:
        raise HTTPException(
            status_code=404,
            detail="Task not found"
        )

    return task


# --------------------------------------------------
# UPDATE TASK DETAILS - ADMIN ONLY
# --------------------------------------------------

@router.put("/{task_id}", response_model=TaskResponse)
def update_task(
    task_id: int,
    updated_task: TaskUpdate,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    task = db.query(Task).filter(
        Task.id == task_id
    ).first()

    if not task:
        raise HTTPException(
            status_code=404,
            detail="Task not found"
        )

    update_data = updated_task.model_dump(exclude_unset=True)

    if "assigned_to" in update_data:
        employee = db.query(User).filter(
            User.id == update_data["assigned_to"],
            User.role == "Employee",
            User.is_active == True
        ).first()

        if not employee:
            raise HTTPException(
                status_code=400,
                detail="Assigned employee does not exist or is inactive"
            )

        update_data["assigned_to"] = employee.id

    for key, value in update_data.items():
        setattr(task, key, value)

    db.commit()
    db.refresh(task)

    return task


# --------------------------------------------------
# DELETE TASK - ADMIN ONLY
# --------------------------------------------------

@router.delete("/{task_id}")
def delete_task(
    task_id: int,
    db: Session = Depends(get_db),
    current_admin: User = Depends(get_current_admin)
):
    task = db.query(Task).filter(
        Task.id == task_id
    ).first()

    if not task:
        raise HTTPException(
            status_code=404,
            detail="Task not found"
        )

    db.delete(task)
    db.commit()

    return {"message": "Task deleted successfully"}