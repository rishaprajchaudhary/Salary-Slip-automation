from django.urls import path
from payroll.views import (
    AdminSignupView,
    AdminProfileView,
    AdminLoginView,
    PayrollUploadPreviewView,
    PayrollProcessView,
    PayrollStatusView,
    EmployeeDirectoryView,
    PayrollHistoryView
)

urlpatterns = [
    # API 0: Administrative Signup (The Creator)
    path('auth/signup/', AdminSignupView.as_view(), name='admin-signup'),
    
    # API 0.5: Profile Settings (The Manager)
    path('auth/profile/', AdminProfileView.as_view(), name='admin-profile'),

    # API 1: Administrative Login (The Gatekeeper)
    path('auth/login/', AdminLoginView.as_view(), name='admin-login'),
    
    # API 2: Upload CSV/Excel and return preview (The Parser)
    path('payroll/upload-preview/', PayrollUploadPreviewView.as_view(), name='payroll-upload-preview'),
    
    # API 3: Trigger salary processing & email automation (The Trigger)
    path('payroll/process/', PayrollProcessView.as_view(), name='payroll-process'),
    
    # API 4: Retrieve job processing progress and logs (The Progress Checker)
    path('payroll/status/<uuid:job_id>/', PayrollStatusView.as_view(), name='payroll-status'),
    
    # API 5: Fetch active Employee Directory listing
    path('employees/', EmployeeDirectoryView.as_view(), name='employee-directory'),
    
    # API 6: Fetch past payroll job execution logs
    path('history/', PayrollHistoryView.as_view(), name='payroll-history'),
]

