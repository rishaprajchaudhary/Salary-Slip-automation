from django.contrib.auth.models import User
from rest_framework import authentication
from rest_framework import exceptions
from payroll.security import decrypt_token

class AESEncryptedCookieAuthentication(authentication.BaseAuthentication):
    """
    Custom DRF Authentication class that secures requests via an HttpOnly cookie.
    It reads the encrypted token, decrypts the AES-256 wrapping, verifies the internal
    cryptographic signature/expiration of the JWT, and returns the authenticated User.
    
    Optionally falls back to the 'Authorization: Bearer <token>' header for developer testing.
    """
    
    def authenticate(self, request):
        token = None
        
        # 1. First priority: Read from HttpOnly cookie (production secure method)
        token = request.COOKIES.get('session_token')
        
        # 2. Second priority fallback: Read from Authorization header
        if not token:
            auth_header = request.headers.get('Authorization')
            if auth_header and auth_header.startswith('Bearer '):
                token = auth_header.split(' ')[1]
        
        # If no token is provided, return None so DRF can prompt permissions
        if not token:
            return None
        
        try:
            # Decrypt AES encryption wrapper and verify JWT signature
            payload = decrypt_token(token)
        except ValueError as e:
            raise exceptions.AuthenticationFailed(str(e))
            
        user_id = payload.get('user_id')
        if not user_id:
            raise exceptions.AuthenticationFailed("Invalid token payload: missing user_id.")
            
        try:
            # Query the user from the database
            user = User.objects.get(pk=user_id)
        except User.DoesNotExist:
            raise exceptions.AuthenticationFailed("Authenticated user does not exist.")
            
        # Check if user is active
        if not user.is_active:
            raise exceptions.AuthenticationFailed("User account is disabled.")
            
        return (user, None)
