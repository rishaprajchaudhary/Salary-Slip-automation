import io
import pandas as pd
from django.contrib.auth import authenticate
from django.shortcuts import get_object_or_404
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from django.contrib.auth.models import User
from payroll.security import generate_user_token, encrypt_text, decrypt_text
from payroll.models import AdminProfile, PayrollJob, PayrollJobItem
from payroll.tasks import start_background_payroll_job

class AdminSignupView(APIView):
    """
    API 0: The Signup & Setup API (The Creator)
    Registers a new administrative user and securely encrypts their SMTP parameters.
    """
    permission_classes = [AllowAny]

    def post(self, request):
        username = request.data.get('username')
        password = request.data.get('password')
        email = request.data.get('email')
        company_name = request.data.get('company_name', '')
        sender_email = request.data.get('sender_email')
        smtp_host = request.data.get('smtp_host', 'smtp.gmail.com')
        smtp_port = request.data.get('smtp_port', 587)
        smtp_password = request.data.get('smtp_password')

        if not username or not password or not email or not sender_email or not smtp_password:
            return Response(
                {"error": "Username, Password, Email, Sender Email, and SMTP Password are required."},
                status=status.HTTP_400_BAD_REQUEST
            )

        if User.objects.filter(username=username).exists():
            return Response(
                {"error": "Username already exists."},
                status=status.HTTP_400_BAD_REQUEST
            )

        try:
            # Create django user
            user = User.objects.create_user(username=username, password=password, email=email)
            
            # Encrypt SMTP password securely using AES-256
            encrypted_password = encrypt_text(smtp_password)
            
            # Instantiate AdminProfile
            AdminProfile.objects.create(
                user=user,
                company_name=company_name,
                sender_email=sender_email,
                smtp_host=smtp_host,
                smtp_port=int(smtp_port),
                encrypted_smtp_password=encrypted_password
            )

            # Generate authentication session token
            token = generate_user_token(user.id, user.username)

            response = Response({
                "detail": "Signup completed successfully. Profile established.",
                "user": user.username,
                "token": token
            }, status=status.HTTP_201_CREATED)

            response.set_cookie(
                'session_token',
                token,
                httponly=True,
                secure=False,
                samesite='Lax',
                max_age=1800
            )
            return response

        except Exception as e:
            return Response(
                {"error": f"Registration failed: {str(e)}"},
                status=status.HTTP_400_BAD_REQUEST
            )

class AdminProfileView(APIView):
    """
    API 0.5: Profile Settings View (The Manager)
    Allows logged-in admins to view or update their custom SMTP configurations.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request):
        profile = getattr(request.user, 'profile', None)
        if not profile:
            return Response({"error": "Admin profile not found."}, status=status.HTTP_404_NOT_FOUND)
        
        return Response({
            "company_name": profile.company_name,
            "sender_email": profile.sender_email,
            "smtp_host": profile.smtp_host,
            "smtp_port": profile.smtp_port,
            "has_password": bool(profile.encrypted_smtp_password)
        }, status=status.HTTP_200_OK)

    def put(self, request):
        profile = getattr(request.user, 'profile', None)
        if not profile:
            return Response({"error": "Admin profile not found."}, status=status.HTTP_404_NOT_FOUND)

        company_name = request.data.get('company_name')
        sender_email = request.data.get('sender_email')
        smtp_host = request.data.get('smtp_host')
        smtp_port = request.data.get('smtp_port')
        smtp_password = request.data.get('smtp_password')

        if not sender_email:
            return Response({"error": "Sender email is required."}, status=status.HTTP_400_BAD_REQUEST)

        try:
            profile.company_name = company_name if company_name is not None else profile.company_name
            profile.sender_email = sender_email
            profile.smtp_host = smtp_host if smtp_host else profile.smtp_host
            profile.smtp_port = int(smtp_port) if smtp_port else profile.smtp_port
            
            if smtp_password:
                profile.encrypted_smtp_password = encrypt_text(smtp_password)
                
            profile.save()
            return Response({"detail": "SMTP Profile updated successfully."}, status=status.HTTP_200_OK)
        except Exception as e:
            return Response({"error": f"Failed to update profile: {str(e)}"}, status=status.HTTP_400_BAD_REQUEST)

class AdminLoginView(APIView):
    """
    API 1: The Authentication API (The Gatekeeper)
    Accepts admin credentials, generates a cryptographically signed JWT token,
    encrypts the JWT using AES-256 Fernet, and sets it in an HttpOnly, Secure, SameSite=Lax cookie.
    
    Also returns the token in the response JSON payload for API client flexibility (e.g. testing).
    """
    permission_classes = [AllowAny]
    
    def post(self, request):
        username = request.data.get('username')
        password = request.data.get('password')
        
        if not username or not password:
            return Response(
                {"error": "Both username and password are required."}, 
                status=status.HTTP_400_BAD_REQUEST
            )
            
        user = authenticate(username=username, password=password)
        
        if user is not None:
            if not user.is_active:
                return Response(
                    {"error": "Account is disabled."}, 
                    status=status.HTTP_403_FORBIDDEN
                )
                
            # Generate the secure, AES-encrypted JWT token
            token = generate_user_token(user.id, user.username)
            
            response = Response({
                "detail": "Authentication successful. Welcome, Admin.",
                "user": user.username,
                "token": token # Optional fallback in JSON for curl/testing
            }, status=status.HTTP_200_OK)
            
            # Set the HttpOnly Secure Lax Cookie
            response.set_cookie(
                'session_token',
                token,
                httponly=True,
                secure=False,  # Allow False in local dev; force True over HTTPS in production
                samesite='Lax',
                max_age=1800   # 30-minute lifespan
            )
            
            return response
        else:
            return Response(
                {"error": "Invalid administrative credentials."}, 
                status=status.HTTP_401_UNAUTHORIZED
            )

class PayrollUploadPreviewView(APIView):
    """
    API 2: The Upload & Preview API (The Parser)
    Accepts an uploaded Excel or CSV file. Standardizes and validates columns,
    parses rows, calculates net salaries on the fly, and returns a clean
    JSON list preview without saving records to the database.
    """
    permission_classes = [IsAuthenticated]
    
    def post(self, request):
        uploaded_file = request.FILES.get('file')
        
        if not uploaded_file:
            return Response(
                {"error": "No file uploaded. Please send a CSV or Excel file under the 'file' key."}, 
                status=status.HTTP_400_BAD_REQUEST
            )
            
        filename = uploaded_file.name
        try:
            # 1. Parse based on file extension
            if filename.endswith('.csv'):
                df = pd.read_csv(uploaded_file)
            elif filename.endswith(('.xls', '.xlsx')):
                df = pd.read_excel(uploaded_file)
            else:
                return Response(
                    {"error": "Unsupported file format. Only CSV and Excel (.xls, .xlsx) files are supported."}, 
                    status=status.HTTP_400_BAD_REQUEST
                )
        except Exception as e:
            return Response(
                {"error": f"Failed to parse file: {str(e)}"}, 
                status=status.HTTP_400_BAD_REQUEST
            )
            
        # 2. Standardize column headers (lower-casing, strip spaces, replace spacers)
        original_columns = df.columns.tolist()
        standardized_mapping = {}
        for col in original_columns:
            clean = str(col).strip().lower()
            clean = clean.replace(' ', '_').replace('-', '_').replace('/', '_')
            standardized_mapping[col] = clean
            
        df = df.rename(columns=standardized_mapping)
        
        # Check required columns
        required_cols = [
            'employee_id', 'name', 'email', 'designation', 
            'base_salary', 'hra', 'allowances', 'deductions', 'month_year'
        ]
        
        missing_cols = [col for col in required_cols if col not in df.columns]
        if missing_cols:
            # Provide descriptive helper mapping of the standardized keys we expected
            return Response({
                "error": f"Missing required columns in the sheet.",
                "missing_columns": missing_cols,
                "found_columns": df.columns.tolist(),
                "tip": "Ensure your file contains: Employee ID, Name, Email, Designation, Base Salary, HRA, Allowances, Deductions, and Month/Year."
            }, status=status.HTTP_400_BAD_REQUEST)
            
        # 3. Clean and prepare rows
        df = df.fillna({
            'hra': 0, 'allowances': 0, 'deductions': 0, 'designation': 'Staff', 'birth_year': 1990
        })
        
        preview_data = []
        for idx, row in df.iterrows():
            try:
                emp_id = str(row['employee_id']).strip()
                name = str(row['name']).strip()
                email = str(row['email']).strip()
                designation = str(row['designation']).strip()
                month_year = str(row['month_year']).strip()
                
                # Coerce numeric values safely
                base = float(row['base_salary'])
                hra = float(row['hra'])
                allowances = float(row['allowances'])
                deductions = float(row['deductions'])
                
                # Check for birth year (optional field, defaults to 1990)
                birth_year = row.get('birth_year', 1990)
                try:
                    birth_year = int(float(birth_year))
                except Exception:
                    birth_year = 1990
                
                # Calculate Net Salary
                # {Net Salary} = ({Base Salary} + {HRA} + {Allowances}) - {Deductions}
                net_salary = (base + hra + allowances) - deductions
                
                preview_data.append({
                    "employee_id": emp_id,
                    "name": name,
                    "email": email,
                    "designation": designation,
                    "base_salary": base,
                    "hra": hra,
                    "allowances": allowances,
                    "deductions": deductions,
                    "net_salary": net_salary,
                    "month_year": month_year,
                    "birth_year": birth_year
                })
            except Exception as row_error:
                return Response(
                    {"error": f"Invalid format in row {idx + 2}: {str(row_error)}"}, 
                    status=status.HTTP_400_BAD_REQUEST
                )
                
        return Response({
            "total_records": len(preview_data),
            "records": preview_data
        }, status=status.HTTP_200_OK)

class PayrollProcessView(APIView):
    """
    API 3: The Execution API (The Trigger)
    Accepts the confirmed JSON list from the preview screen. Saves the metadata
    run to the database, initiates a background processing job via the ThreadPool,
    and immediately returns a success status with a unique job_id.
    """
    permission_classes = [IsAuthenticated]
    
    def post(self, request):
        payroll_records = request.data.get('records')
        
        if not payroll_records or not isinstance(payroll_records, list):
            return Response(
                {"error": "Invalid request body. Expected a JSON object with a 'records' array list."}, 
                status=status.HTTP_400_BAD_REQUEST
            )
            
        total_records = len(payroll_records)
        if total_records == 0:
            return Response(
                {"error": "Records list cannot be empty."}, 
                status=status.HTTP_400_BAD_REQUEST
            )
            
        # Create persistent Job tracking metadata record
        job = PayrollJob.objects.create(
            status='PENDING',
            total_records=total_records,
            user=request.user
        )
        
        # Schedule the heavy PDF & Email generation worker in a separate background thread
        start_background_payroll_job(job.job_id, payroll_records)
        
        return Response({
            "status": "processing",
            "job_id": str(job.job_id),
            "total_records": total_records,
            "message": "Background payroll generation and dispatching pipeline successfully scheduled."
        }, status=status.HTTP_202_ACCEPTED)

class PayrollStatusView(APIView):
    """
    API 4: The Status API (The Progress Checker)
    Accepts a job_id and queries the database for active progress stats.
    Returns completed vs total counts along with a list of failures to support
    admin dashboard progress indicators.
    """
    permission_classes = [IsAuthenticated]
    
    def get(self, request, job_id):
        job = get_object_or_404(PayrollJob, pk=job_id)
        
        # Calculate real-time percentage progress
        progress_pct = 0.0
        if job.total_records > 0:
            progress_pct = round((job.processed_records / job.total_records) * 100, 2)
            
        # Fetch status detail of individual records
        items = PayrollJobItem.objects.filter(job=job)
        success_items = items.filter(status='EMAIL_SENT').values('employee_id', 'employee_name')
        failed_items = items.filter(status='FAILED').values('employee_id', 'employee_name', 'error_message')
        
        return Response({
            "job_id": str(job.job_id),
            "status": job.status,
            "total_records": job.total_records,
            "processed_records": job.processed_records,
            "sent_emails": job.sent_emails,
            "progress_percentage": progress_pct,
            "error_message": job.error_message,
            "created_at": job.created_at,
            "completed_at": job.completed_at,
            "summary": {
                "success_count": success_items.count(),
                "failed_count": failed_items.count(),
                "failed_details": list(failed_items)
            }
        }, status=status.HTTP_200_OK)

class EmployeeDirectoryView(APIView):
    """
    API 5: Employee Directory View
    Exposes listing details of all employees currently upserted in the system.
    """
    permission_classes = [IsAuthenticated]
    
    def get(self, request):
        from payroll.models import Employee
        employees = Employee.objects.all().order_by('name')
        data = []
        for emp in employees:
            data.append({
                'employee_id': emp.employee_id,
                'name': emp.name,
                'email': emp.email,
                'designation': emp.designation,
                'birth_year': emp.birth_year,
                'created_at': emp.created_at
            })
        return Response(data, status=status.HTTP_200_OK)

class PayrollHistoryView(APIView):
    """
    API 6: Payroll History View
    Exposes status metadata profiles of all past payroll processing runs.
    """
    permission_classes = [IsAuthenticated]
    
    def get(self, request):
        jobs = PayrollJob.objects.all().order_by('-created_at')
        data = []
        for job in jobs:
            data.append({
                'job_id': str(job.job_id),
                'status': job.status,
                'total_records': job.total_records,
                'processed_records': job.processed_records,
                'sent_emails': job.sent_emails,
                'created_at': job.created_at,
                'completed_at': job.completed_at
            })
        return Response(data, status=status.HTTP_200_OK)

