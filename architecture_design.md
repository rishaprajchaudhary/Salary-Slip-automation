# Software Architecture & Database Schema Design

This document provides a comprehensive diagrammatic and structural breakdown of the **Employee Salary Slip Automation System** based on your handwritten design notebook layout, showing how each logical block has been implemented into the final backend architecture.

---

## 📐 1. System Architecture Diagram

Below is the visual and diagrammatic representation of the software architecture, reflecting your notebook design (Admin portal with security layers -> CSV/Excel ingestion -> MySQL Database -> Application Server -> SMTP Engine -> Recipient Inbox):

![System Architecture Design](/Users/risha/.gemini/antigravity-ide/brain/260eafd8-ed82-4c5b-a22a-ef15e8fd9a6a/system_architecture_1780071521378.png)

### Interactive Flowchart Code
```mermaid
flowchart LR
    %% --- ACTORS ---
    Admin["👤 Admin Manager"]
    Employee["✉️ Employee Inbox"]

    %% --- PHASE 1: SECURITY GATEWAY ---
    subgraph Phase1 ["Phase 1: Administrative Gateway"]
        AuthAPI["🔑 POST /api/auth/login/"]
        AESFernet["🛡️ AES-256 Fernet Wrapper"]
        HttpOnly["🔒 HttpOnly Secure Cookie"]
        
        AuthAPI --> AESFernet
        AESFernet --> HttpOnly
    end

    %% --- PHASE 2: PARSE & PREVIEW ---
    subgraph Phase2 ["Phase 2: Ingestion & Parser"]
        UploadAPI["📂 POST /api/payroll/upload-preview/"]
        PandasParser["📊 Pandas CSV/Excel Engine"]
        PreviewUI["💻 Interactive Preview Table"]
        
        UploadAPI --> PandasParser
        PandasParser --> PreviewUI
    end

    %% --- PHASE 3: EXECUTION & JOBS ---
    subgraph Phase3 ["Phase 3: Queue & DB Registry"]
        ProcessAPI["⚙️ POST /api/payroll/process/"]
        MySQL[("🛢️ MySQL 8.4 Database")]
        StatusAPI["📈 GET /api/payroll/status/job_id"]
        
        ProcessAPI --> MySQL
        StatusAPI --> MySQL
    end

    %% --- PHASE 4: ASYNC WORKERS ---
    subgraph Phase4 ["Phase 4: Document Dispatch Pipeline"]
        ThreadPool["⚡ ThreadPoolExecutor Background Task"]
        ReportLab["📄 ReportLab PDF Builder"]
        PyPDF["🔐 PyPDF Password Locker"]
        SMTPEngine["📧 Gmail SMTP Dispatcher"]
        
        ThreadPool --> ReportLab
        ReportLab --> PyPDF
        PyPDF --> SMTPEngine
    end

    %% --- DATA FLOW PATHS ---
    Admin ==>|1. Inputs Password| AuthAPI
    HttpOnly -.->|2. Unlocks Dashboard| PreviewUI
    Admin ==>|3. Uploads Payroll Sheet| UploadAPI
    PreviewUI ==>|4. Confirms Visual Preview| ProcessAPI
    ProcessAPI ==>|5. Triggers Job Run| ThreadPool
    Admin -.->|6. Tracks Progress Bar| StatusAPI
    ThreadPool -.->|7. Upserts Data| MySQL
    SMTPEngine ==>|8. Sends Locked Paycheck PDF| Employee

    %% --- INLINE UNIVERSAL STYLING ---
    style Admin fill:#0F172A,stroke:#0F172A,stroke-width:1px,color:#FFFFFF
    style Employee fill:#0F172A,stroke:#0F172A,stroke-width:1px,color:#FFFFFF
    
    style AuthAPI fill:#FEF2F2,stroke:#EF4444,color:#991B1B
    style AESFernet fill:#FEF2F2,stroke:#EF4444,color:#991B1B
    style HttpOnly fill:#FEF2F2,stroke:#EF4444,color:#991B1B
    
    style UploadAPI fill:#E0F2FE,stroke:#0284C7,color:#0369A1
    style PandasParser fill:#E0F2FE,stroke:#0284C7,color:#0369A1
    style PreviewUI fill:#E0F2FE,stroke:#0284C7,color:#0369A1
    
    style ProcessAPI fill:#F3E8FF,stroke:#9333EA,color:#6B21A8
    style MySQL fill:#ECFDF5,stroke:#10B981,color:#065F46
    style StatusAPI fill:#F3E8FF,stroke:#9333EA,color:#6B21A8
    
    style ThreadPool fill:#FFFBEB,stroke:#D97706,color:#92400E
    style ReportLab fill:#FFFBEB,stroke:#D97706,color:#92400E
    style PyPDF fill:#FFFBEB,stroke:#D97706,color:#92400E
    style SMTPEngine fill:#FFFBEB,stroke:#D97706,color:#92400E

```

---

## 🛢️ 2. Database Schema (ERD)

The database schema is structured to store employee records, monthly payroll records, and background execution queues. The entity relationships are shown below:

```mermaid
erDiagram
    Employee ||--o{ Payroll : "has monthly statements"
    PayrollJob ||--o{ PayrollJobItem : "tracks execution log items"
    
    Employee {
        varchar employee_id PK "Primary Key (Unique code)"
        varchar name "Full Name"
        varchar email "Email Address (Unique)"
        varchar designation "Designation / Position"
        int birth_year "Birth Year (For PDF key)"
        datetime created_at "Timestamp of creation"
    }

    Payroll {
        int id PK "Primary Key (Auto-Increment)"
        varchar employee_id FK "Foreign Key -> Employee.employee_id"
        decimal base_salary "Basic Monthly Base Salary"
        decimal hra "House Rent Allowance"
        decimal allowances "Special / Medical Allowances"
        decimal deductions "Allowable Deductions"
        decimal net_salary "Calculated Net take-home salary"
        varchar month_year "Statement Period (e.g., 'May 2026')"
        varchar pdf_path "File location of locked PDF"
        datetime created_at "Timestamp of record entry"
    }

    PayrollJob {
        uuid job_id PK "Primary Key (UUID)"
        varchar status "PENDING | PROCESSING | COMPLETED | FAILED"
        int total_records "Total records to process"
        int processed_records "Completed items count"
        int sent_emails "Successfully dispatched emails"
        text error_message "Fatal job error messages (if failed)"
        datetime created_at "Job start timestamp"
        datetime completed_at "Job completion timestamp"
    }

    PayrollJobItem {
        int id PK "Primary Key (Auto-Increment)"
        uuid job_id FK "Foreign Key -> PayrollJob.job_id"
        varchar employee_id "Target Employee ID"
        varchar employee_name "Target Employee Name"
        varchar status "PENDING | PDF_GENERATED | EMAIL_SENT | FAILED"
        text error_message "Target record error logs (if failed)"
    }
```

---

## 📋 3. Table Schemas & Fields Breakdown

### 1. Table: `payroll_employee`
Stores static employee details.

| Field Name | Data Type | Key | Nullable | Default | Description |
| :--- | :--- | :---: | :---: | :---: | :--- |
| `employee_id` | `VARCHAR(100)` | **PK** | No | *None* | Unique string identifying the employee (e.g. `EMP101`). |
| `name` | `VARCHAR(255)` | | No | *None* | Full name of the employee. |
| `email` | `VARCHAR(254)` | **Unique** | No | *None* | Email address. Fully validated. |
| `designation` | `VARCHAR(255)` | | No | *None* | Job title / position (e.g., Software Engineer). |
| `birth_year` | `INT` | | No | `1990` | Birth year. Combined with name for PDF password. |
| `created_at` | `DATETIME(6)` | | No | `CURRENT_TIMESTAMP` | Internal registration timestamp. |

### 2. Table: `payroll_payroll`
Stores monthly salary breakdown parameters for each statement run.

| Field Name | Data Type | Key | Nullable | Default | Description |
| :--- | :--- | :---: | :---: | :---: | :--- |
| `id` | `BIGINT` | **PK** | No | *Auto-Increment* | Unique internal identifier. |
| `employee_id` | `VARCHAR(100)` | **FK** | No | *None* | Connects to `payroll_employee.employee_id`. |
| `base_salary` | `DECIMAL(12, 2)` | | No | `0.00` | Basic salary. |
| `hra` | `DECIMAL(12, 2)` | | No | `0.00` | House Rent Allowance. |
| `allowances` | `DECIMAL(12, 2)` | | No | `0.00` | Allowances. |
| `deductions` | `DECIMAL(12, 2)` | | No | `0.00` | Monthly deductions. |
| `net_salary` | `DECIMAL(12, 2)` | | No | `0.00` | Net take-home salary = `(base + hra + allowances) - deductions`. |
| `month_year` | `VARCHAR(50)` | | No | *None* | The pay period (e.g., `May 2026`). |
| `pdf_path` | `VARCHAR(500)` | | Yes | `NULL` | Media path where the encrypted PDF is stored. |
| `created_at` | `DATETIME(6)` | | No | `CURRENT_TIMESTAMP` | Compilation timestamp. |

> **Meta Constraint**: A unique composite constraint is set on `('employee_id', 'month_year')` ensuring an employee can only have one statement compiled per calendar month.

### 3. Table: `payroll_payrolljob`
Tracks real-time progress details for asynchronous administrative execution runs.

| Field Name | Data Type | Key | Nullable | Default | Description |
| :--- | :--- | :---: | :---: | :---: | :--- |
| `job_id` | `CHAR(32)` (UUID) | **PK** | No | *None* | Unique job ID generated for the frontend to query progress. |
| `status` | `VARCHAR(50)` | | No | `PENDING` | Current state: `PENDING`, `PROCESSING`, `COMPLETED`, `FAILED`. |
| `total_records` | `INT` | | No | `0` | Total records in this batch upload. |
| `processed_records` | `INT` | | No | `0` | Count of records analyzed so far. |
| `sent_emails` | `INT` | | No | `0` | Count of PDFs generated and emailed successfully. |
| `error_message` | `LONGTEXT` | | Yes | `NULL` | Global crash reports (if any). |
| `created_at` | `DATETIME(6)` | | No | `CURRENT_TIMESTAMP` | Launch timestamp. |
| `completed_at` | `DATETIME(6)` | | Yes | `NULL` | Completion timestamp. |

### 4. Table: `payroll_payrolljobitem`
Failsafe ledger logging status of every single employee statement in a run.

| Field Name | Data Type | Key | Nullable | Default | Description |
| :--- | :--- | :---: | :---: | :---: | :--- |
| `id` | `BIGINT` | **PK** | No | *Auto-Increment* | Unique row tracker. |
| `job_id` | `CHAR(32)` (UUID) | **FK** | No | *None* | Connects to `payroll_payrolljob.job_id`. |
| `employee_id` | `VARCHAR(100)` | | No | *None* | Target employee code. |
| `employee_name` | `VARCHAR(255)` | | No | *None* | Name. |
| `status` | `VARCHAR(50)` | | No | `PENDING` | `PENDING`, `PDF_GENERATED`, `EMAIL_SENT`, `FAILED`. |
| `error_message` | `LONGTEXT` | | Yes | `NULL` | Detailed error stack (e.g. `Invalid email address`) if it failed. |
