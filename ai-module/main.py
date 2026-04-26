from typing import Dict, Literal

from fastapi import FastAPI
from pydantic import BaseModel, Field

app = FastAPI(title="ZeroBite AI Module", version="1.0.0")


class EligibilityInput(BaseModel):
    income: float = Field(..., ge=0)
    dependents: int = Field(..., ge=0)
    employment_status: str
    location: Dict[str, float]
    claim_history: int = Field(default=0, ge=0)


class EligibilityOutput(BaseModel):
    status: Literal["Eligible", "Limited Access", "Not Eligible"]
    score: int


@app.get("/health")
def health():
    return {"ok": True}


@app.post("/eligibility/check", response_model=EligibilityOutput)
def check_eligibility(payload: EligibilityInput):
    score = 0
    if payload.income < 3000000:
        score += 35
    elif payload.income < 5000000:
        score += 20

    if payload.dependents > 2:
        score += 30
    elif payload.dependents > 0:
        score += 15

    employment = payload.employment_status.lower()
    if "unemployed" in employment:
        score += 25
    elif "part" in employment:
        score += 15

    if payload.claim_history > 30:
        score -= 25
    elif payload.claim_history > 10:
        score -= 10

    if score >= 60:
        return {"status": "Eligible", "score": score}
    if score >= 35:
        return {"status": "Limited Access", "score": score}
    return {"status": "Not Eligible", "score": score}
