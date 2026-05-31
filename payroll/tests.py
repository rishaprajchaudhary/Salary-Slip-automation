import os
import shutil
import tempfile
import uuid
import time
from datetime import datetime, timezone
from django.contrib.auth.models import User
from django.test import TestCase
from django.urls import reverse
from django.conf import settings
from rest_framework import status
from rest_framework.test import APITransactionTestCase
from pypdf import PdfReader

from payroll.security import encrypt_token, decrypt_token, generate_user_token, encrypt_text, decrypt_text
from payroll.auth import AESEncryptedCookieAuthentication
from payroll.models import Employee, Payroll, PayrollJob, PayrollJobItem, AdminProfile
from payroll.pdf_engine import generate_payroll_pdf, number_to_words
from payroll.tasks import process_payroll_record, start_background_payroll_job

class TokenSecurityTests(TestCase):
    """
    Verifies that the double-layer security (JWT signature + AES Fernet wrapper)
    works correctly.
    """
    def test_encryption_and_decryption_success(self):
        payload = {'user_id': 42, 'username': 'admin_test'}
        encrypted = encrypt_token(payload)
        
        # Opaque check: Should not be plaintext or simple base64 JWT JSON structure
        self.assertNotIn("admin_test", encrypted)
        
        decrypted = decrypt_token(encrypted)
        self.assertEqual(decrypted['user_id'], 42)
        self.assertEqual(decrypted['username'], 'admin_test')

    def test_decryption_failure_on_tampering(self):
        payload = {'user_id': 1}
        encrypted = encrypt_token(payload)
        
        # Tamper the encrypted token string
        tampered = encrypted[:-5] + "AAAAA"
        
        with self.assertRaises(ValueError):
            decrypt_token(tampered)

class PDFGenerationTests(TestCase):
    """
    Tests professional PDF generation, calculation logic, and PyPDF encryption wrapper.
    """
    def setUp(self):
        self.temp_dir = tempfile.mkdtemp()
        self.output_path = os.path.join(self.temp_dir, "test_payslip.pdf")
        
        self.payroll_data = {
            'employee_id': 'EMP007',
            'name': 'James Bond',
            'email': 'bond@mi6.gov',
            'designation': 'Secret Agent',
            'base_salary': 100000,
            'hra': 30000,
            'allowances': 20000,
            'deductions': 15000,
            'net_salary': 135000,
            'month_year': 'May 2026'
        }

    def tearDown(self):
        shutil.rmtree(self.temp_dir)

    def test_number_to_words_conversion(self):
        self.assertEqual(number_to_words(135000), "One Hundred and Thirty Five Thousand Only")
        self.assertEqual(number_to_words(0), "Zero")

    def test_pdf_generation_without_password(self):
        generate_payroll_pdf(self.payroll_data, self.output_path, password=None)
        self.assertTrue(os.path.exists(self.output_path))
        
        # Confirm PDF can be read without password
        reader = PdfReader(self.output_path)
        self.assertEqual(len(reader.pages), 1)

    def test_pdf_generation_with_password_protection(self):
        password = "BOND1990"
        generate_payroll_pdf(self.payroll_data, self.output_path, password=password)
        self.assertTrue(os.path.exists(self.output_path))
        
        reader = PdfReader(self.output_path)
        
        # Verification that it is password-locked
        self.assertTrue(reader.is_encrypted)
        
        # Try unlocking with correct password
        unlocked = reader.decrypt(password)
        self.assertTrue(unlocked > 0)
        self.assertEqual(len(reader.pages), 1)

class PayrollAPITests(APITransactionTestCase):
    """
    Integration tests covering all 4 core Django endpoints.
    Uses SQLite database back-end in test mode automatically.
    """
    def setUp(self):
        # Create standard administrative user
        self.admin_user = User.objects.create_superuser(
            username='admin_boss',
            email='boss@company.com',
            password='secure_admin_pass'
        )
        self.login_url = reverse('admin-login')
        self.upload_url = reverse('payroll-upload-preview')
        self.process_url = reverse('payroll-process')

    def get_authenticated_client(self):
        token = generate_user_token(self.admin_user.id, self.admin_user.username)
        self.client.cookies['session_token'] = token
        return token

    def test_admin_login_api_success(self):
        data = {
            'username': 'admin_boss',
            'password': 'secure_admin_pass'
        }
        response = self.client.post(self.login_url, data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("token", response.data)
        
        # Verify HttpOnly cookie was set
        self.assertIn('session_token', response.cookies)
        cookie = response.cookies['session_token']
        self.assertTrue(cookie['httponly'])
        self.assertEqual(cookie['samesite'], 'Lax')

    def test_admin_login_api_failure(self):
        data = {
            'username': 'admin_boss',
            'password': 'wrong_password'
        }
        response = self.client.post(self.login_url, data, format='json')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertNotIn('session_token', response.cookies)

    def test_access_blocked_without_auth(self):
        response = self.client.post(self.upload_url, {})
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_csv_upload_preview_api_success(self):
        self.get_authenticated_client()
        
        # Build mock CSV file content
        csv_content = (
            "Employee ID,Name,Email,Designation,Base Salary,HRA,Allowances,Deductions,Month/Year,Birth Year\n"
            "EMP101,Alice Smith,alice@company.com,Lead Designer,70000,21000,14000,6000,May 2026,1992"
        )
        
        csv_file = io.BytesIO(csv_content.encode('utf-8'))
        csv_file.name = 'payroll.csv'
        
        response = self.client.post(self.upload_url, {'file': csv_file}, format='multipart')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['total_records'], 1)
        
        record = response.data['records'][0]
        self.assertEqual(record['employee_id'], 'EMP101')
        self.assertEqual(record['name'], 'Alice Smith')
        self.assertEqual(record['net_salary'], 99000.0) # (70000 + 21000 + 14000) - 6000

    def test_xlsx_upload_preview_missing_columns(self):
        self.get_authenticated_client()
        
        # Build CSV file lacking critical columns
        bad_csv = "Name,Email,Base Salary\nAlice Smith,alice@company.com,70000"
        csv_file = io.BytesIO(bad_csv.encode('utf-8'))
        csv_file.name = 'payroll_bad.csv'
        
        response = self.client.post(self.upload_url, {'file': csv_file}, format='multipart')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("missing_columns", response.data)

    def test_process_and_status_pipeline(self):
        self.get_authenticated_client()
        
        # Mock payload confirmed by admin
        payload_records = [
            {
                "employee_id": "EMP202",
                "name": "Charlie Brown",
                "email": "charlie@peanuts.com",
                "designation": "Manager",
                "base_salary": 90000,
                "hra": 27000,
                "allowances": 18000,
                "deductions": 7000,
                "month_year": "May 2026",
                "birth_year": 1991
            }
        ]
        
        # Trigger Execution API
        response = self.client.post(self.process_url, {"records": payload_records}, format='json')
        self.assertEqual(response.status_code, status.HTTP_202_ACCEPTED)
        self.assertEqual(response.data['status'], 'processing')
        
        job_id = response.data['job_id']
        self.assertTrue(uuid.UUID(job_id))
        
        # Verify job is created in db
        job = PayrollJob.objects.get(pk=job_id)
        self.assertEqual(job.total_records, 1)
        
        # Wait up to 3 seconds for background thread to run (usually instant)
        timeout = 3
        while timeout > 0:
            job.refresh_from_db()
            if job.status in ['COMPLETED', 'FAILED']:
                break
            time.sleep(0.5)
            timeout -= 0.5
            
        self.assertEqual(job.status, 'COMPLETED')
        self.assertEqual(job.processed_records, 1)
        self.assertEqual(job.sent_emails, 1)
        
        # Query Status API
        status_url = reverse('payroll-status', kwargs={'job_id': job_id})
        status_response = self.client.get(status_url)
        
        self.assertEqual(status_response.status_code, status.HTTP_200_OK)
        self.assertEqual(status_response.data['status'], 'COMPLETED')
        self.assertEqual(status_response.data['progress_percentage'], 100.0)
        self.assertEqual(status_response.data['summary']['success_count'], 1)
        
        # Verify employee is upserted
        emp = Employee.objects.get(employee_id='EMP202')
        self.assertEqual(emp.name, "Charlie Brown")
        self.assertEqual(emp.birth_year, 1991)
        
        # Verify payroll object
        pay = Payroll.objects.get(employee=emp, month_year="May 2026")
        self.assertEqual(pay.net_salary, 128000.0) # (90000 + 27000 + 18000) - 7000
        
        # Verify PDF exists on media path
        pdf_full_path = os.path.join(settings.MEDIA_ROOT, pay.pdf_path)
        self.assertTrue(os.path.exists(pdf_full_path))
        
        # Verify PDF is encrypted with secure password: CHAR1991 (CHARLIE stripped, capitalized first 4 + birth_year)
        reader = PdfReader(pdf_full_path)
        self.assertTrue(reader.is_encrypted)
        self.assertTrue(reader.decrypt("CHAR1991") > 0)
        
        # Cleanup generated media slip file
        try:
            os.remove(pdf_full_path)
        except Exception:
            pass

class MultiTenantSMTPSecurityTests(APITransactionTestCase):
    """
    Tests secure user registration (API 0), SMTP password encryption, 
    custom SMTP settings retrieval, and profile updates (API 0.5).
    """
    def test_admin_signup_and_encryption_success(self):
        signup_url = reverse('admin-signup')
        payload = {
            'username': 'smtp_admin',
            'password': 'securepassword123',
            'email': 'smtp_admin@example.com',
            'company_name': 'Acme Corp',
            'sender_email': 'hr@acmecorp.com',
            'smtp_host': 'smtp.gmail.com',
            'smtp_port': 587,
            'smtp_password': 'supersecretkey123'
        }
        
        response = self.client.post(signup_url, payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['user'], 'smtp_admin')
        
        # Verify database structures
        user = User.objects.get(username='smtp_admin')
        profile = user.profile
        self.assertEqual(profile.company_name, 'Acme Corp')
        self.assertEqual(profile.sender_email, 'hr@acmecorp.com')
        
        # Verify SMTP Password is encrypted securely (not stored as plaintext in DB)
        self.assertNotEqual(profile.encrypted_smtp_password, 'supersecretkey123')
        
        # Verify AES decryption successfully recovers SMTP password
        decrypted = decrypt_text(profile.encrypted_smtp_password)
        self.assertEqual(decrypted, 'supersecretkey123')

    def test_signup_missing_fields_fails(self):
        signup_url = reverse('admin-signup')
        payload = {
            'username': 'incomplete_admin',
            'password': 'somepassword'
        }
        response = self.client.post(signup_url, payload, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_get_and_put_profile_settings(self):
        # Create standard user and profile
        user = User.objects.create_user(username='profile_admin', password='pass123', email='profile@example.com')
        AdminProfile.objects.create(
            user=user,
            company_name='Beta LLC',
            sender_email='hr@beta.com',
            encrypted_smtp_password=encrypt_text('oldpass123')
        )
        
        # Authenticate and set cookie
        token = generate_user_token(user.id, user.username)
        self.client.cookies['session_token'] = token
        
        # 1. Test GET /api/auth/profile/
        profile_url = reverse('admin-profile')
        get_response = self.client.get(profile_url)
        self.assertEqual(get_response.status_code, status.HTTP_200_OK)
        self.assertEqual(get_response.data['company_name'], 'Beta LLC')
        self.assertEqual(get_response.data['sender_email'], 'hr@beta.com')
        self.assertTrue(get_response.data['has_password'])
        
        # 2. Test PUT /api/auth/profile/ (Update settings)
        put_payload = {
            'company_name': 'Omega Group',
            'sender_email': 'finance@omega.com',
            'smtp_host': 'smtp.mailgun.org',
            'smtp_port': '465',
            'smtp_password': 'newsecretkey987'
        }
        put_response = self.client.put(profile_url, put_payload, format='json')
        self.assertEqual(put_response.status_code, status.HTTP_200_OK)
        
        # Verify updates persist and password is encrypted
        user.refresh_from_db()
        updated_profile = user.profile
        self.assertEqual(updated_profile.company_name, 'Omega Group')
        self.assertEqual(updated_profile.sender_email, 'finance@omega.com')
        self.assertEqual(updated_profile.smtp_host, 'smtp.mailgun.org')
        self.assertEqual(updated_profile.smtp_port, 465)
        
        decrypted_new_pass = decrypt_text(updated_profile.encrypted_smtp_password)
        self.assertEqual(decrypted_new_pass, 'newsecretkey987')

# Quick mock byte handler
import io
