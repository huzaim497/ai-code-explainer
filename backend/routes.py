
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from sqlalchemy import or_, func
from typing import Optional

from backend.database import get_db
from backend.models import User, Explanation, Feedback
from backend.schemas import RegisterRequest, LoginRequest, FeedbackRequest
from backend.auth import (
    hash_password,
    verify_password,
    create_access_token
)
from backend.dependencies import get_current_user

router = APIRouter()


# REGISTER
@router.post("/api/auth/register")
def register(data: RegisterRequest, db: Session = Depends(get_db)):
    if len(data.password) < 8 or len(data.password) > 72:
        raise HTTPException(
            status_code=400,
            detail="Password must be 8 to 72 characters long"
        )

    existing = db.query(User).filter(
        User.email == data.email
    ).first()

    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")

    user = User(
        name=data.name,
        email=data.email,
        password=hash_password(data.password)
    )

    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token(user.id)

    return {
        "message": "Registration successful",
        "access_token": token,
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "name": user.name,
            "email": user.email
        }
    }


# LOGIN
@router.post("/api/auth/login")
def login(data: LoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(
        User.email == data.email
    ).first()

    if not user or not verify_password(data.password, user.password):
        raise HTTPException(status_code=401, detail="Invalid email or password")

    return {
        "message": "Login successful",
        "access_token": create_access_token(user.id),
        "token_type": "bearer",
        "user": {
            "id": user.id,
            "name": user.name,
            "email": user.email
        }
    }


# USER PROFILE
@router.get("/api/profile")
def profile(user: User = Depends(get_current_user)):
    return {
        "id": user.id,
        "name": user.name,
        "email": user.email
    }


# SEARCH AND HISTORY
@router.get("/api/history")
def history(
    q: Optional[str] = None,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    query = db.query(Explanation).filter(
        Explanation.user_id == user.id
    )

    if q:
        search = f"%{q}%"
        query = query.filter(
            or_(
                Explanation.code.ilike(search),
                Explanation.language.ilike(search),
                Explanation.result.ilike(search)
            )
        )

    records = query.order_by(
        Explanation.created_at.desc()
    ).limit(100).all()

    return [
        {
            "id": item.id,
            "code": item.code,
            "language": item.language,
            "level": item.level,
            "result": item.result,
            "created_at": item.created_at.isoformat()
        }
        for item in records
    ]


# FEEDBACK
@router.post("/api/feedback")
def submit_feedback(
    data: FeedbackRequest,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    if not 1 <= data.rating <= 5:
        raise HTTPException(status_code=400, detail="Rating must be from 1 to 5")

    if not data.message.strip():
        raise HTTPException(status_code=400, detail="Feedback cannot be empty")

    feedback = Feedback(
        message=data.message,
        rating=data.rating,
        user_id=user.id
    )

    db.add(feedback)
    db.commit()

    return {"message": "Feedback submitted successfully"}


# DASHBOARD
@router.get("/api/dashboard")
def dashboard(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user)
):
    total = db.query(func.count(Explanation.id)).filter(
        Explanation.user_id == user.id
    ).scalar()

    feedback_count = db.query(func.count(Feedback.id)).filter(
        Feedback.user_id == user.id
    ).scalar()

    return {
        "user": user.name,
        "total_explanations": total,
        "total_feedback": feedback_count
    }
