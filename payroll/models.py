import uuid
from django.db import models
from django.contrib.auth.models import User

class AdminProfile(models.Model):
    """
    Stores custom, encrypted SMTP settings for each admin user.
    """
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name='profile')
    company_name = models.CharField(max_length=255, blank=True)
    sender_email = models.EmailField()
    smtp_host = models.CharField(max_length=255, default='smtp.gmail.com')
    smtp_port = models.IntegerField(default=587)
    encrypted_smtp_password = models.TextField(help_text="AES-256 encrypted SMTP password/app key.")
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"Profile for {self.user.username} ({self.company_name})"

class Employee(models.Model):
    """
    Represents an employee in the system.
    """
    employee_id = models.CharField(max_length=100, unique=True, primary_key=True)
    name = models.CharField(max_length=255)
    email = models.EmailField(unique=True)
    designation = models.CharField(max_length=255)
    birth_year = models.IntegerField(default=1990, help_text="Used for PDF password protection.")
    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.name} ({self.employee_id})"

class Payroll(models.Model):
    """
    Represents the monthly salary details of an employee.
    """
    employee = models.ForeignKey(Employee, on_delete=models.CASCADE, related_name='payrolls')
    base_salary = models.DecimalField(max_digits=12, decimal_places=2)
    hra = models.DecimalField(max_digits=12, decimal_places=2)
    allowances = models.DecimalField(max_digits=12, decimal_places=2)
    deductions = models.DecimalField(max_digits=12, decimal_places=2)
    net_salary = models.DecimalField(max_digits=12, decimal_places=2)
    month_year = models.CharField(max_length=50, help_text="e.g. May 2026")
    pdf_path = models.CharField(max_length=500, blank=True, null=True, help_text="Path to generated password-protected PDF.")
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('employee', 'month_year')

    def save(self, *args, **kwargs):
        # Dynamically calculate net salary on save
        self.net_salary = (self.base_salary + self.hra + self.allowances) - self.deductions
        super().save(*args, **kwargs)

    def __str__(self):
        return f"Payroll {self.month_year} - {self.employee.name}"

class PayrollJob(models.Model):
    """
    Metadata for tracking background processing runs of salary slip dispatching.
    """
    STATUS_CHOICES = [
        ('PENDING', 'Pending'),
        ('PROCESSING', 'Processing'),
        ('COMPLETED', 'Completed'),
        ('FAILED', 'Failed')
    ]
    
    job_id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    user = models.ForeignKey(User, on_delete=models.SET_NULL, blank=True, null=True, related_name='payroll_jobs')
    status = models.CharField(max_length=50, choices=STATUS_CHOICES, default='PENDING')
    total_records = models.IntegerField(default=0)
    processed_records = models.IntegerField(default=0)
    sent_emails = models.IntegerField(default=0)
    error_message = models.TextField(blank=True, null=True)
    created_at = models.DateTimeField(auto_now_add=True)
    completed_at = models.DateTimeField(blank=True, null=True)

    def __str__(self):
        return f"Job {self.job_id} ({self.status})"

class PayrollJobItem(models.Model):
    """
    Granular processing log for each record inside a background PayrollJob.
    """
    STATUS_CHOICES = [
        ('PENDING', 'Pending'),
        ('PDF_GENERATED', 'PDF Generated'),
        ('EMAIL_SENT', 'Email Sent'),
        ('FAILED', 'Failed')
    ]
    
    job = models.ForeignKey(PayrollJob, on_delete=models.CASCADE, related_name='items')
    employee_id = models.CharField(max_length=100)
    employee_name = models.CharField(max_length=255)
    status = models.CharField(max_length=50, choices=STATUS_CHOICES, default='PENDING')
    error_message = models.TextField(blank=True, null=True)

    def __str__(self):
        return f"Item {self.employee_id} - Job {self.job.job_id} ({self.status})"
