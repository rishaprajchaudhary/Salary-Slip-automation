# Employee Salary Slip Automation System (Task 1 Backend)

A highly secure, high-performance administrative backend pipeline built with **Python & Django** for automating employee salary slip distribution. The system parses uploaded payroll files (CSV/Excel), computes net salaries, generates beautifully-designed structured salary slips as **password-protected PDFs**, and dispatches them directly to employees via **SendGrid's HTTP API (for Render compatibility)** or **Gmail SMTP (for local fallback)** with secure authentication layers.


---

## 🛡️ Security Architecture & System Design

This project implements advanced, industry-grade security measures to neutralize typical web application vulnerabilities:

```mermaid
sequenceDiagram
    autonumber
    actor Admin
    participant Client as Web Frontend / Client
    participant Server as Django API Server
    participant DB as MySQL Database
    participant Worker as Background Task Worker
    participant Dispatcher as Dispatch Service (SendGrid HTTP API / Gmail SMTP)
    participant Employee as Employee Inbox

    Admin->>Client: Input Credentials (Username, Password)
    Client->>Server: POST /api/auth/login/
    Note over Server: Authenticates User & Generates JWT<br/>Wraps JWT in AES-256 (Fernet) Encryption
    Server-->>Client: Returns 200 OK + Sets HttpOnly, Secure, SameSite=Lax Cookie
    
    Admin->>Client: Upload CSV/Excel Sheet
    Client->>Server: POST /api/payroll/upload-preview/ (Sends Token Cookie)
    Note over Server: Decrypts Cookie -> Parses file via Pandas<br/>Calculates Net Salary & returns preview
    Server-->>Client: Returns 200 OK with preview JSON
    
    Admin->>Client: Click "Confirm & Process"
    Client->>Server: POST /api/payroll/process/ (Sends confirmed payload)
    Note over Server: Creates PENDING job in DB<br/>Launches ThreadPool background execution
    Server-->>Client: Returns 202 Accepted + Unique Job ID (non-blocking)
    
    loop Real-time Progress Tracking
        Client->>Server: GET /api/payroll/status/<job_id>/
        Server->>DB: Query job progress metrics
        Server-->>Client: Returns completed vs total counts & failed logs
    end

    Note over Worker: Runs concurrently in background
    Worker->>DB: Upserts Employee & Payroll records
    Note over Worker: Generates gorgeous ReportLab PDF<br/>Encrypts PDF via PyPDF with password:<br/>[First 4 letters of Name] + [Birth Year]
    Worker->>Dispatcher: Dispatches custom HTML email with PDF attached (via SendGrid HTTPS API / SMTP)
    Dispatcher-->>Employee: Receives locked salary slip payslip
```


### Key Security Implementations:

1. **Double-Layer Authentication Shield**:
   - Standard JWT tokens are Base64 encoded and readable by anyone who intercepts them. 
   - This backend **encrypts the signed JWT string using AES-256 (Fernet)** with the server's private secret key. The token is entirely opaque and illegible.
   - The encrypted token is stored inside an **`HttpOnly`**, **`Secure`**, and **`SameSite=Lax`** cookie. This prevents XSS script-based token theft, isolates token access from JavaScript, and defends against CSRF attacks.

2. **Password-Protected Payslips**:
   - Generated PDFs are protected using robust **PDF 128-bit AES encryption** (via `pypdf`).
   - The password is dynamically constructed as: **`[FIRST 4 LETTERS OF NAME IN UPPERCASE] + [BIRTH YEAR]`** (e.g., Jane Doe born in 1993 translates to `JANE1993`), securing data at rest.

3. **Multi-Channel Email Dispatch with SendGrid HTTP API**:
   - Traditional SMTP on Port 587 is blocked by default on modern cloud platforms (like Render Free Tier) to prevent spam abuse.
   - We utilize **SendGrid's HTTP Web API over secure HTTPS (Port 443)** for production dispatches, successfully bypassing outbound firewall limitations while maintaining fully encrypted TLS mail transmission.

4. **4-Layer Email Trust Model (Phishing Prevention)**:
   - To build absolute employee trust and prevent salary notifications from looking like phishing scams:
     1. *Dynamic Visual Branding*: The "From" header is formatted dynamically based on the HR manager's organization (e.g., `"Acme Corp Payroll Desk" <payroll.system.dispatch123@gmail.com>`).
     2. *In-Mail Identity Proof*: The HTML email body features a secure verification banner containing the HR Manager's full name and verified company email address.
     3. *Smart Reply-To Routing*: When an employee hits "Reply", the email client automatically routes the message directly back to the verified personal inbox of their specific HR Administrator instead of the centralized system sender.
     4. *Contextual PDF Naming*: Attachments are named clearly and professionally (e.g., `Payslip_John_Doe_May_2026.pdf`) rather than generic system hashes.

5. **SQL Injection (SQLi) Protection**:
   - All dataset parsing and writing utilizes **Django ORM's parameterized query engine**. Spreadsheet values parsed by Pandas are passed safely as variables into the upsert system, completely neutralizing raw SQL injection exploits.

6. **Non-Blocking Asynchronous Workers & High-Capacity File Ingestion**:
   - Standard upload pipelines block the web server, leading to HTTP request timeouts (e.g. Render's 30-second gateway timeout) when parsing large sheets with hundreds or thousands of rows.
   - We eliminate this by instantly parsing raw files via high-speed **Pandas dataframes**, saving a `PENDING` job, and returning a non-blocking `202 Accepted` response to the client within milliseconds.
   - The actual PDF compilation (via ReportLab), password locking (via PyPDF), and email dispatches (via SendGrid HTTP API) are offloaded to an asynchronous **Python `ThreadPoolExecutor` worker queue**.
   - The UI remains completely responsive, streaming live progress logs from the database, while the worker gracefully recovers and logs failures at the individual row level (`PayrollJobItem`) without halting the entire run.



---

## 🛠️ Technical Stack & Dependencies

- **Core Framework**: Python 3.13 & Django 6.0
- **REST Engine**: Django REST Framework (DRF)
- **Database Backend**: MySQL 8.4 (via `mysqlclient`)
- **Data Engineering**: `pandas` & `openpyxl` (for high-speed CSV/Excel parsing)
- **Document Compiling**: `reportlab` (for beautiful corporate PDF canvas structure)
- **PDF Security**: `pypdf` (for PDF password locking and encryption)
- **Cryptographic Wrapping**: `cryptography` (for AES-256 Fernet symmetric wrapping) & `pyjwt` (for standard token structure)

---

## 🚀 Local Installation & Setup

Follow these clean engineering steps to configure the backend on your machine:

### 1. Prerequisites
- **Python**: Installed and added to environment variables PATH (Python 3.8+ supported).
- **MySQL 8.4**: Installed and running on your system.

### 2. Clone and Setup Environment
Open your terminal in the project directory and initialize a Python Virtual Environment:

```bash
# Create a virtual environment
python -m venv .venv

# Activate the virtual environment
# On Windows PowerShell:
.venv\Scripts\Activate.ps1
# On macOS/Linux:
source .venv/bin/activate

# Install all compiled dependencies
pip install django djangorestframework pandas openpyxl reportlab pypdf cryptography pyjwt mysqlclient
```

### 3. Database Initialization (MySQL)
Connect to your local MySQL 8.4 server (e.g., using MySQL Command Line, Workbench, XAMPP, or phpMyAdmin) and create the project database:

```sql
CREATE DATABASE payroll_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

### 4. Environment Variables Configuration
Duplicate the `.env.example` file and name it `.env` in the root workspace folder:

```bash
cp .env.example .env
```

Open the `.env` file and input your local MySQL connection credentials and email configuration. 

The backend supports **Dual-Mode Email Dispatch**:
1. **Production Mode (SendGrid HTTP API)**: Used when `SENDGRID_API_KEY` is provided. Bypasses Render's outbound SMTP blocks by communicating over secure HTTPS (port 443).
2. **Local Fallback Mode (Gmail SMTP)**: Used when `SENDGRID_API_KEY` is omitted, falling back to traditional SMTP.

```ini
# Django settings
DEBUG=True
SECRET_KEY=django-insecure-s^l77#8(%5&mt%cuw8ghtc71&ajv23fx**!p*gef4k=1^z@^%j

# MySQL Database configuration
DB_NAME=payroll_db
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_HOST=127.0.0.1
DB_PORT=3306

# --- Production Mode: SendGrid HTTP API (Bypasses Render SMTP Blocks) ---
SENDGRID_API_KEY=your_sendgrid_api_key_here
DEFAULT_FROM_EMAIL=payroll.system.dispatch123@gmail.com

# --- Local Fallback Mode: SMTP Configuration (Comment out if using SendGrid) ---
# EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend
# EMAIL_HOST=smtp.gmail.com
# EMAIL_PORT=587
# EMAIL_USE_TLS=True
# EMAIL_HOST_USER=your_corporate_email@gmail.com
# EMAIL_HOST_PASSWORD=your_gmail_app_password
```

### 5. Apply Migrations & Create Administrator
Run migrations to generate all MySQL database tables, then instantiate a superuser admin to access the dashboard APIs:

```bash
# Execute database migrations
python manage.py migrate

# Create the administrative user
python manage.py createsuperuser
```

### 6. Boot the Application
Fire up the Django local development server:

```bash
python manage.py runserver
```
The server will boot successfully at `http://127.0.0.1:8000/`.

---

## 🧪 Running Automated Test Suite

A highly-thorough test suite has been designed testing token AES encryption, cookie middleware authenticators, ReportLab canvas compiling, PDF security password locking, file parser standardizations, and background task progress queues. All tests run seamlessly against your local or test MySQL database.

To run the full suite:
```bash
python manage.py test
```

---

## 📐 API Blueprint & Endpoint Specifications

All endpoint interactions require an active `session_token` cookie or `Authorization: Bearer <token>` header, with the exception of the authentication portal.

### 1. Administrative Login (The Gatekeeper)
- **Endpoint**: `POST /api/auth/login/`
- **Permissions**: `AllowAny`
- **Request Body**:
  ```json
  {
    "username": "admin_boss",
    "password": "secure_admin_pass"
  }
  ```
- **Response (200 OK)**:
  Sets an `HttpOnly` secure cookie `session_token` in the browser header.
  ```json
  {
    "detail": "Authentication successful. Welcome, Admin.",
    "user": "admin_boss",
    "token": "gAAAAABmT..."
  }
  ```

### 2. Upload & Parse File (The Parser)
- **Endpoint**: `POST /api/payroll/upload-preview/`
- **Permissions**: `IsAuthenticated` (Admin cookie required)
- **Request Headers**: `Content-Type: multipart/form-data`
- **Form Data**:
  - `file`: (Upload `sample_payroll.csv` or `sample_payroll.xlsx`)
- **Response (200 OK)**:
  Returns parsed, standardized headers with calculated net salaries. Does not save to database yet.
  ```json
  {
    "total_records": 3,
    "records": [
      {
        "employee_id": "EMP001",
        "name": "John Doe",
        "email": "john.doe@company.com",
        "designation": "Software Engineer",
        "base_salary": 60000.0,
        "hra": 18000.0,
        "allowances": 12000.0,
        "deductions": 5000.0,
        "net_salary": 85000.0,
        "month_year": "May 2026",
        "birth_year": 1995
      }
    ]
  }
  ```

### 3. Trigger Automation (The Trigger)
- **Endpoint**: `POST /api/payroll/process/`
- **Permissions**: `IsAuthenticated` (Admin cookie required)
- **Request Body**:
  Takes the confirmed JSON list from the preview screen.
  ```json
  {
    "records": [
      {
        "employee_id": "EMP001",
        "name": "John Doe",
        "email": "john.doe@company.com",
        "designation": "Software Engineer",
        "base_salary": 60000.0,
        "hra": 18000.0,
        "allowances": 12000.0,
        "deductions": 5000.0,
        "month_year": "May 2026",
        "birth_year": 1995
      }
    ]
  }
  ```
- **Response (202 Accepted)**:
  Instantly schedules task threads and returns metadata.
  ```json
  {
    "status": "processing",
    "job_id": "8afc4d16-cb17-4ef8-8255-460d3c01bf22",
    "total_records": 1,
    "message": "Background payroll generation and dispatching pipeline successfully scheduled."
  }
  ```

### 4. Progress Checker (The Status API)
- **Endpoint**: `GET /api/payroll/status/<job_id>/`
- **Permissions**: `IsAuthenticated` (Admin cookie required)
- **Response (200 OK)**:
  Returns real-time progress calculations and failed logs for admin monitoring.
  ```json
  {
    "job_id": "8afc4d16-cb17-4ef8-8255-460d3c01bf22",
    "status": "COMPLETED",
    "total_records": 1,
    "processed_records": 1,
    "sent_emails": 1,
    "progress_percentage": 100.0,
    "error_message": null,
    "created_at": "2026-05-29T16:00:00Z",
    "completed_at": "2026-05-29T16:00:04Z",
    "summary": {
      "success_count": 1,
      "failed_count": 0,
      "failed_details": []
    }
  }

---

## 💻 Frontend Dashboard & Ingestion Interface

To interface with our robust APIs, we built a production-grade, state-of-the-art Single Page administrative dashboard inside the `frontend/` directory using **React.js (v19), Vite (v8), and Tailwind CSS v4**.

### 🌟 Premium UX & Design Elements:
1. **Interactive Drag-and-Drop Dropzone**: Allows administrators to seamlessly drop spreadsheet files directly from their desktop. Custom JavaScript triggers optimistic validation checking size limit (<10MB) and file format strictly before sending to Django.
2. **Tabular Verification Grid & Inline Edits**: Previews data records before committing. High-contrast color-coded warning badges (yellow) and error badges (red) alert you to negative deductions, invalid emails, or missing fields. Administrators can double-click cells (e.g. designation or numeric columns) to perform **inline edits with net salaries recomputing instantly in real-time**!
3. **Live Streaming Progress Monitor**: Renders automatic progress bars, sent/failed task counters, and a **scrolling logs console** displaying status updates from the background thread worker as dispatches occur.
4. **Operations Directory & Audit Log**: Explores upserted employee profiles in a search index directory, and views past run statistics in a historical audit log.

### 🚀 Local Frontend Installation & Setup:
1. Make sure Node.js (v18+) is installed.
2. Navigate to the `frontend/` directory in a new terminal window:
   ```bash
   cd frontend
   ```
3. Install all npm modules:
   ```bash
   npm install
   ```
4. Fire up the Vite local dev server:
   ```bash
   npm run dev
   ```
   The local Vite server will launch successfully at `http://localhost:3000/`.
5. Open your browser to `http://localhost:3000/` and sign in with the admin credentials you created via the Django superuser.

### 📦 Production Build Compilation:
To compile optimized static assets with the native Tailwind CSS v4 compiler:
```bash
npm run build
```
This builds standard HTML/CSS/JS files into `frontend/dist/` in just **~500ms**, ready for free-tier hosting on Render, Vercel, or Netlify.
  ```
