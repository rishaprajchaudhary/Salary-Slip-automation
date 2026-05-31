import base64
import hashlib
from datetime import datetime, timedelta, timezone
from django.conf import settings
import jwt
from cryptography.fernet import Fernet

def get_fernet_key() -> bytes:
    """
    Derives a consistent 32-byte URL-safe base64-encoded key from Django's SECRET_KEY
    to use with Fernet symmetric encryption.
    """
    # Hash the SECRET_KEY to get a robust 32-byte digest
    secret_bytes = settings.SECRET_KEY.encode('utf-8')
    key_digest = hashlib.sha256(secret_bytes).digest()
    # Fernet requires a base64 urlsafe encoded key
    return base64.urlsafe_b64encode(key_digest)

def get_fernet() -> Fernet:
    """Returns a Fernet instance configured with the derived key."""
    return Fernet(get_fernet_key())

def encrypt_token(payload: dict) -> str:
    """
    1. Encodes the payload into a standard JWT.
    2. Encrypts the JWT string using AES-256 (Fernet) to make it opaque/confidential.
    """
    # Generate standard JWT token signed with SECRET_KEY
    # HS256 ensures cryptographic integrity
    jwt_token = jwt.encode(payload, settings.SECRET_KEY, algorithm='HS256')
    
    # Encrypt the JWT token using Fernet AES wrapper
    fernet = get_fernet()
    encrypted_bytes = fernet.encrypt(jwt_token.encode('utf-8'))
    
    return encrypted_bytes.decode('utf-8')

def decrypt_token(encrypted_token: str) -> dict:
    """
    1. Decrypts the AES wrapper using Fernet to recover the raw JWT string.
    2. Decodes and verifies the cryptographic signature and expiration of the JWT.
    """
    try:
        fernet = get_fernet()
        decrypted_bytes = fernet.decrypt(encrypted_token.encode('utf-8'))
        jwt_token = decrypted_bytes.decode('utf-8')
        
        # Decode and verify inner JWT signature
        payload = jwt.decode(jwt_token, settings.SECRET_KEY, algorithms=['HS256'])
        return payload
    except Exception as e:
        # Catch cryptography.fernet.InvalidToken, jwt.ExpiredSignatureError, jwt.InvalidTokenError, etc.
        raise ValueError("Invalid or expired authentication token.") from e

def generate_user_token(user_id: int, username: str, expiry_minutes: int = 30) -> str:
    """
    Generates a secure, AES-encrypted JWT token for a user.
    """
    now = datetime.now(timezone.utc)
    payload = {
        'user_id': user_id,
        'username': username,
        'iat': now,
        'exp': now + timedelta(minutes=expiry_minutes)
    }
    return encrypt_token(payload)

def encrypt_text(plain_text: str) -> str:
    """
    Encrypts any plain text (e.g., SMTP password) using AES-256 Fernet symmetric cryptography.
    """
    if not plain_text:
        return ""
    fernet = get_fernet()
    return fernet.encrypt(plain_text.encode('utf-8')).decode('utf-8')

def decrypt_text(encrypted_text: str) -> str:
    """
    Decrypts an AES-256 encrypted text using Fernet.
    """
    if not encrypted_text:
        return ""
    fernet = get_fernet()
    return fernet.decrypt(encrypted_text.encode('utf-8')).decode('utf-8')
