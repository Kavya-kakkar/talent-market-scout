from __future__ import annotations

import hashlib
import hmac
import secrets
import uuid
from datetime import datetime, timedelta, timezone
from typing import Any, Optional

import jwt

PBKDF2_ITERATIONS = 120_000


def hash_password(password: str) -> str:
    salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt.encode("utf-8"),
        PBKDF2_ITERATIONS,
    ).hex()
    return f"pbkdf2_sha256${salt}${digest}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        scheme, salt, expected_digest = stored_hash.split("$", 2)
    except ValueError:
        return False
    if scheme != "pbkdf2_sha256":
        return False
    actual_digest = hashlib.pbkdf2_hmac(
        "sha256",
        password.encode("utf-8"),
        salt.encode("utf-8"),
        PBKDF2_ITERATIONS,
    ).hex()
    return hmac.compare_digest(actual_digest, expected_digest)


def create_access_token(
    user_id: str,
    email: str,
    secret_key: str,
    ttl_hours: int = 24,
) -> tuple[str, str]:
    now = datetime.now(timezone.utc)
    jti = f"jti_{uuid.uuid4().hex}"
    payload = {
        "sub": user_id,
        "email": email,
        "jti": jti,
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(hours=ttl_hours)).timestamp()),
    }
    token = jwt.encode(payload, secret_key, algorithm="HS256")
    return token, jti


def decode_access_token(
    token: str,
    secret_key: str,
    verify_exp: bool = True,
) -> Optional[dict[str, Any]]:
    if not token or not secret_key:
        return None
    try:
        return jwt.decode(
            token,
            secret_key,
            algorithms=["HS256"],
            options={"verify_exp": verify_exp},
        )
    except jwt.PyJWTError:
        return None
