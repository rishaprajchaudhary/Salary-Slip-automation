import os
import re
import logging
from datetime import datetime, timezone
from concurrent.futures import ThreadPoolExecutor
from django.conf import settings
from django.db import models
from django.core.mail import EmailMessage, get_connection
from payroll.models import Employee, Payroll, PayrollJob, PayrollJobItem
from payroll.pdf_engine import generate_payroll_pdf
from payroll.security import decrypt_text

logger = logging.getLogger(__name__)

# Single ThreadPoolExecutor for lightweight background task dispatching
executor = ThreadPoolExecutor(max_workers=3)

def slugify_filename(text: str) -> str:
    """Helper to convert names/months into safe filesystem names."""
    return re.sub(r'[^a-zA-Z0-9_-]', '_', text)

def process_payroll_record(job_id, record, smtp_password=None):
    """
    Processes a single employee payroll record:
    1. Upserts the Employee details.
    2. Upserts the Payroll table detail.
    3. Creates a granular PayrollJobItem tracking log.
    4. Generates a password-protected PDF.
    5. Dispatches an HTML email with the PDF attached.
    """
    job = PayrollJob.objects.get(pk=job_id)
    
    # Check if a custom admin profile is configured for dynamic SMTP dispatches
    connection = None
    from_email = settings.DEFAULT_FROM_EMAIL
    
    try:
        if job.user and hasattr(job.user, 'profile'):
            profile = job.user.profile
            if profile.sender_email:
                from_email = profile.sender_email
                
                # If a temporary passcode is provided in-session, connect dynamically
                if smtp_password:
                    connection = get_connection(
                        backend='django.core.mail.backends.smtp.EmailBackend',
                        host=profile.smtp_host,
                        port=profile.smtp_port,
                        username=profile.sender_email,
                        password=smtp_password,
                        use_tls=True
                    )
    except Exception as profile_err:
        logger.error("Failed to load custom SMTP profile, falling back to default mailer: %s", str(profile_err))
    
    employee_id = str(record.get('employee_id', '')).strip()
    name = str(record.get('name', '')).strip()
    email = str(record.get('email', '')).strip()
    designation = str(record.get('designation', '')).strip()
    month_year = str(record.get('month_year', '')).strip()
    
    # Initialize Job Item logs
    job_item = PayrollJobItem.objects.create(
        job=job,
        employee_id=employee_id,
        employee_name=name,
        status='PENDING'
    )
    
    try:
        # Validate critical fields
        if not employee_id or not name or not email or not month_year:
            raise ValueError("Missing critical payroll values (ID, Name, Email, or Month/Year).")

        # 1. Upsert Employee records
        birth_year = record.get('birth_year', 1990)
        try:
            birth_year = int(float(birth_year))
        except Exception:
            birth_year = 1990
            
        employee, _ = Employee.objects.update_or_create(
            employee_id=employee_id,
            defaults={
                'name': name,
                'email': email,
                'designation': designation,
                'birth_year': birth_year
            }
        )
        
        # 2. Upsert Payroll Details
        base_salary = float(record.get('base_salary', 0))
        hra = float(record.get('hra', 0))
        allowances = float(record.get('allowances', 0))
        deductions = float(record.get('deductions', 0))
        
        payroll, _ = Payroll.objects.update_or_create(
            employee=employee,
            month_year=month_year,
            defaults={
                'base_salary': base_salary,
                'hra': hra,
                'allowances': allowances,
                'deductions': deductions
            }
        )
        
        # 3. Generate Password Security
        # Password: First 4 characters of name in uppercase + birth year (e.g. JOHN1995)
        clean_name = re.sub(r'[^a-zA-Z]', '', name).upper()
        name_prefix = clean_name[:4] if len(clean_name) >= 4 else clean_name.ljust(4, 'X')
        pdf_password = f"{name_prefix}{birth_year}"
        
        # File paths setup
        month_slug = slugify_filename(month_year)
        emp_slug = slugify_filename(employee_id)
        filename = f"payslip_{emp_slug}_{month_slug}.pdf"
        pdf_dir = os.path.join(settings.MEDIA_ROOT, 'salary_slips')
        os.makedirs(pdf_dir, exist_ok=True)
        pdf_path = os.path.join(pdf_dir, filename)
        
        # Generate the beautiful PDF using the ReportLab+PyPDF utility
        payroll_dict = {
            'employee_id': employee_id,
            'name': name,
            'email': email,
            'designation': designation,
            'base_salary': base_salary,
            'hra': hra,
            'allowances': allowances,
            'deductions': deductions,
            'net_salary': payroll.net_salary,
            'month_year': month_year
        }
        
        generate_payroll_pdf(payroll_dict, pdf_path, password=pdf_password)
        
        # Update path in DB
        # Save relative URL path for ease of media serving
        payroll.pdf_path = f"salary_slips/{filename}"
        payroll.save()
        
        job_item.status = 'PDF_GENERATED'
        job_item.save()
        
        # 4. Dispatch Email with Attachment
        # Responsive, beautiful HTML template
        html_body = f"""
        <!DOCTYPE html>
        <html>
        <head>
            <style>
                body {{ font-family: 'Helvetica Neue', Helvetica, Arial, sans-serif; line-height: 1.6; color: #334155; margin: 0; padding: 0; background-color: #f8fafc; }}
                .container {{ max-width: 600px; margin: 20px auto; background: #ffffff; padding: 30px; border-radius: 8px; border: 1px solid #e2e8f0; }}
                .header {{ border-bottom: 2px solid #0284c7; padding-bottom: 15px; margin-bottom: 20px; }}
                .header h2 {{ color: #0f172a; margin: 0; font-size: 22px; }}
                .greeting {{ font-size: 16px; margin-bottom: 15px; font-weight: bold; color: #1e293b; }}
                .details {{ background: #f1f5f9; padding: 15px; border-radius: 6px; margin-bottom: 20px; font-size: 14px; }}
                .instruction {{ font-size: 14px; background: #fffbeb; border: 1px solid #fef3c7; color: #b45309; padding: 15px; border-radius: 6px; margin-bottom: 20px; }}
                .footer {{ font-size: 12px; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 15px; margin-top: 25px; }}
            </style>
        </head>
        <body>
            <div class="container">
                <div class="header">
                    <h2>Corporate Payroll System</h2>
                </div>
                <div class="greeting">Hello {name},</div>
                <p>Please find attached your salary statement and payslip for the month of <strong>{month_year}</strong>.</p>
                
                <div class="details">
                    <strong>Payslip Overview:</strong><br/>
                    • Net Salary: INR {payroll.net_salary:,.2f}<br/>
                    • Designation: {designation}<br/>
                    • Employee ID: {employee_id}
                </div>
                
                <div class="instruction">
                    <strong>🔒 Password-Protected PDF Attachment:</strong><br/>
                    To open your salary slip PDF, enter your secure password: <strong>[FIRST 4 LETTERS OF YOUR NAME IN UPPERCASE] + [YOUR BIRTH YEAR]</strong>.<br/>
                    <em>Example: If your name is John Doe and you were born in 1995, your password is: <strong>JOHN1995</strong>.</em>
                </div>
                
                <p>If you notice any discrepancies or have questions regarding your compensation statement, please contact the HR and Finance department.</p>
                
                <div class="footer">
                    This is an automated message. Please do not reply directly to this email.<br/>
                    © {datetime.now().year} Company Payroll Operations. All rights reserved.
                </div>
            </div>
        </body>
        </html>
        """
        
        email_msg = EmailMessage(
            subject=f"Payslip & Salary Statement - {month_year} - {name}",
            body=html_body,
            from_email=from_email,
            to=[email],
            connection=connection
        )
        email_msg.content_subtype = "html"
        email_msg.attach_file(pdf_path)
        email_msg.send()
        
        # Success log
        job_item.status = 'EMAIL_SENT'
        job_item.save()
        
        # Real-time counter increments
        PayrollJob.objects.filter(pk=job_id).update(
            processed_records=models.F('processed_records') + 1,
            sent_emails=models.F('sent_emails') + 1
        )
        
    except Exception as e:
        logger.exception("Failed to process payroll record for %s", employee_id)
        job_item.status = 'FAILED'
        job_item.error_message = str(e)
        job_item.save()
        
        # Increment processed records count anyway to track progress accurately
        PayrollJob.objects.filter(pk=job_id).update(
            processed_records=models.F('processed_records') + 1
        )

def run_payroll_job(job_id, payroll_data_list, smtp_password=None):
    """
    Executes the overall job execution flow inside a background thread.
    Updates the main PayrollJob status at start and completion.
    """
    try:
        job = PayrollJob.objects.get(pk=job_id)
        job.status = 'PROCESSING'
        job.save()
        
        # Iterate over records and run them
        for record in payroll_data_list:
            process_payroll_record(job_id, record, smtp_password=smtp_password)
            
        # Re-fetch final statistics
        job.refresh_from_db()
        job.status = 'COMPLETED'
        job.completed_at = datetime.now(timezone.utc)
        job.save()
        
    except Exception as e:
        logger.exception("Fatal crash in background job run %s", job_id)
        try:
            job = PayrollJob.objects.get(pk=job_id)
            job.status = 'FAILED'
            job.error_message = f"Job processing encountered a fatal crash: {str(e)}"
            job.completed_at = datetime.now(timezone.utc)
            job.save()
        except Exception:
            pass

def start_background_payroll_job(job_id, payroll_data_list, smtp_password=None):
    """
    Schedules the job execution as a background thread task.
    Returns immediately, leaving workers in the ThreadPool to do the processing.
    """
    executor.submit(run_payroll_job, job_id, payroll_data_list, smtp_password=smtp_password)
