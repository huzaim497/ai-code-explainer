
import traceback
import json

from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from pydantic import BaseModel
from sqlalchemy.orm import Session

from backend.ai_service import explain_code
from backend.database import engine, Base, get_db
from backend import models
from backend.routes import router
from backend.auth import get_user_id_from_token


app = FastAPI(
    title="AI Code Explainer API",
    description="AI-based source code explanation backend",
    version="2.0.1"
)

Base.metadata.create_all(bind=engine)
app.include_router(router)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://127.0.0.1:5500",
        "http://localhost:5500",
        "http://127.0.0.1:5501",
        "http://localhost:5501",
        "https://ai-code-explainer-huzaim497.vercel.app",
        "https://ai-code-explainer-six-ivory.vercel.app"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

security = HTTPBearer(auto_error=False)


class ExplainRequest(BaseModel):
    code: str
    language: str
    level: str


@app.get("/health")
def health_check():
    return {
        "status": "running",
        "message": "AI Code Explainer backend is working"
    }


@app.post("/api/explain")
def explain(
    request: ExplainRequest,
    db: Session = Depends(get_db),
    credentials: HTTPAuthorizationCredentials = Depends(security)
):
    if not request.code.strip():
        raise HTTPException(
            status_code=400,
            detail="Source code cannot be empty."
        )

    if len(request.code) > 15000:
        raise HTTPException(
            status_code=400,
            detail="Source code is too long."
        )

    allowed_languages = [
        "Python", "Java", "JavaScript", "C", "C++"
    ]

    if request.language not in allowed_languages:
        raise HTTPException(
            status_code=400,
            detail="Unsupported programming language."
        )

    if request.level not in ["Beginner", "Advanced"]:
        raise HTTPException(
            status_code=400,
            detail="Invalid explanation level."
        )

    try:
        result = explain_code(
            code=request.code,
            language=request.language,
            level=request.level
        )

        user_id = None

        if credentials:
            try:
                user_id = get_user_id_from_token(
                    credentials.credentials
                )
            except Exception:
                user_id = None

        if user_id is not None:
            user = db.query(models.User).filter(
                models.User.id == user_id
            ).first()

            if user:
                record = models.Explanation(
                    code=request.code,
                    language=request.language,
                    level=request.level,
                    result=json.dumps(result),
                    user_id=user.id
                )

                db.add(record)
                db.commit()

        return result

    except HTTPException:
        raise

    except Exception as error:
        db.rollback()
        traceback.print_exc()

        raise HTTPException(
            status_code=500,
            detail=f"AI explanation failed: {str(error)}"
        )
