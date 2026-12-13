from __future__ import annotations

import re
from typing import Literal, Optional
from pydantic import BaseModel, Field, field_validator

EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


class NotificationPreferences(BaseModel):
    research_completed: bool = True
    clarification_needed: bool = True
    weekly_digest: bool = False


class UserProfile(BaseModel):
    user_id: str = "usr_kavya"
    full_name: str = Field(default="Kavya", min_length=1, max_length=100)
    email: str = Field(default="kavya@talentmarketscout.ai", min_length=5, max_length=160)
    job_title: str = Field(default="AI Research Analyst", min_length=1, max_length=100)
    organization: str = Field(default="Talent Market Scout", max_length=120)
    account_status: Literal["Active", "Suspended"] = "Active"
    preferred_currency: Literal["INR", "USD", "GBP", "EUR", "AUD", "CAD", "SGD"] = "INR"
    default_location: str = Field(default="Bengaluru, India", max_length=120)
    notification_preferences: NotificationPreferences = Field(default_factory=NotificationPreferences)
    created_at: str
    last_login: str


class StoredUserAccount(BaseModel):
    user_id: str
    password_hash: str
    profile: UserProfile


class UserProfileUpdate(BaseModel):
    full_name: str = Field(..., min_length=1, max_length=100)
    email: str = Field(..., min_length=5, max_length=160)
    job_title: str = Field(..., min_length=1, max_length=100)
    organization: str = Field(default="", max_length=120)
    preferred_currency: Literal["INR", "USD", "GBP", "EUR", "AUD", "CAD", "SGD"] = "INR"
    default_location: str = Field(default="", max_length=120)
    notification_preferences: NotificationPreferences = Field(default_factory=NotificationPreferences)

    @field_validator("full_name", "email", "job_title", "organization", "default_location", mode="before")
    @classmethod
    def strip_strings(cls, value: object) -> str:
        if value is None:
            return ""
        return str(value).strip()

    @field_validator("email")
    @classmethod
    def validate_email_format(cls, value: str) -> str:
        if not EMAIL_PATTERN.match(value):
            raise ValueError("Please provide a valid email address.")
        return value.lower()


class RegisterRequest(BaseModel):
    full_name: str = Field(..., min_length=1, max_length=100)
    email: str = Field(..., min_length=5, max_length=160)
    password: str = Field(..., min_length=8, max_length=128)
    job_title: str = Field(default="Talent Acquisition Lead", min_length=1, max_length=100)
    organization: str = Field(default="", max_length=120)
    preferred_currency: Literal["INR", "USD", "GBP", "EUR", "AUD", "CAD", "SGD"] = "INR"
    default_location: str = Field(default="Bengaluru, India", max_length=120)

    @field_validator("full_name", "email", "job_title", "organization", "default_location", mode="before")
    @classmethod
    def strip_register_strings(cls, value: object) -> str:
        if value is None:
            return ""
        return str(value).strip()

    @field_validator("email")
    @classmethod
    def validate_register_email(cls, value: str) -> str:
        if not EMAIL_PATTERN.match(value):
            raise ValueError("Please provide a valid email address.")
        return value.lower()


class LoginRequest(BaseModel):
    email: str = Field(..., min_length=3, max_length=160)
    password: str = Field(..., min_length=1, max_length=128)

    @field_validator("email", mode="before")
    @classmethod
    def normalize_email(cls, value: object) -> str:
        if value is None:
            return ""
        return str(value).strip().lower()


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(..., min_length=1, max_length=128)
    new_password: str = Field(..., min_length=8, max_length=128)


class LogoutRequest(BaseModel):
    session_token: Optional[str] = None


class AuthSessionResponse(BaseModel):
    authenticated: bool
    session_token: Optional[str] = None
    profile: Optional[UserProfile] = None
