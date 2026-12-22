
from getpass import getpass

from app.database import SessionLocal
from app.models import User
from app.security import hash_password


def create_first_admin():
    db = SessionLocal()

    try:
        # Prevent creating another initial Admin.
        existing_admin = db.query(User).filter(
            User.role == "Admin"
        ).first()

        if existing_admin:
            print("An Admin account already exists.")
            print("Initial Admin setup is not required.")
            return

        print("\n================================")
        print("   FIRST ADMIN ACCOUNT SETUP")
        print("================================\n")

        employee_id = input("Admin ID: ").strip()
        full_name = input("Full name: ").strip()
        email = input("Email: ").strip().lower()
        phone_number = input("Phone number (optional): ").strip()
        department = input("Department: ").strip()
        job_title = input("Job title: ").strip()

        if not all([
            employee_id,
            full_name,
            email,
            department,
            job_title
        ]):
            print("Required fields cannot be empty.")
            return

        # Check for duplicate employee ID or email.
        duplicate = db.query(User).filter(
            (User.employee_id == employee_id) |
            (User.email == email)
        ).first()

        if duplicate:
            print("Employee ID or email already exists.")
            return

        password = getpass("Admin password: ")
        confirm_password = getpass("Confirm password: ")

        if len(password) < 12:
            print("Password must contain at least 12 characters.")
            return

        if password != confirm_password:
            print("Passwords do not match.")
            return

        admin = User(
            employee_id=employee_id,
            full_name=full_name,
            email=email,
            phone_number=phone_number or None,
            department=department,
            job_title=job_title,
            hashed_password=hash_password(password),
            role="Admin",
            is_active=True
        )

        db.add(admin)
        db.commit()

        print("\nAdmin account created successfully!")
        print(f"Admin ID: {admin.employee_id}")
        print(f"Email: {admin.email}")
        print("Role: Admin")

    except Exception as error:
        db.rollback()
        print(f"\nAdmin setup failed: {error}")

    finally:
        db.close()


if __name__ == "__main__":
    create_first_admin()
