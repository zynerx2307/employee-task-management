from sqlalchemy import String, Integer, Boolean
from sqlalchemy.orm import Mapped, mapped_column
from app.database import Base


class Task(Base):
    __tablename__ = "tasks"

    id: Mapped[int] = mapped_column(
        Integer, primary_key=True, index=True
    )

    title: Mapped[str] = mapped_column(
        String(200), nullable=False
    )

    description: Mapped[str | None] = mapped_column(
        String(500), nullable=True
    )

    status: Mapped[str] = mapped_column(
        String(50),
        default="Assigned",
        nullable=False
    )

    # Stores the employee's users.id
    assigned_to: Mapped[int | None] = mapped_column(
        Integer, nullable=True
    )

    failure_reason: Mapped[str | None] = mapped_column(
        String(2000),
        nullable=True
    )


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(
        Integer, primary_key=True, index=True
    )

    employee_id: Mapped[str] = mapped_column(
        String(50), unique=True, nullable=False, index=True
    )

    full_name: Mapped[str] = mapped_column(
        String(150), nullable=False
    )

    email: Mapped[str] = mapped_column(
        String(150), unique=True, nullable=False, index=True
    )

    phone_number: Mapped[str | None] = mapped_column(
        String(20), nullable=True
    )

    department: Mapped[str] = mapped_column(
        String(100), nullable=False
    )

    job_title: Mapped[str] = mapped_column(
        String(100), nullable=False
    )

    hashed_password: Mapped[str] = mapped_column(
        String(255), nullable=False
    )

    role: Mapped[str] = mapped_column(
        String(20), default="Employee", nullable=False
    )

    is_active: Mapped[bool] = mapped_column(
        Boolean, default=True, nullable=False
    )