# SPO Recruitment: Verified Student Portal

This is the Verified Student Portal application built for the Students' Placement Office (SPO), IIT Kanpur Web Team Recruitment Task.

The portal enables students to log in and submit college activities/achievements under specific domains (`GnS`, `AnC`, `SnT`, `MnC`) with proof links. Assigned domain admins verify requests in their domain, and the master admin can manage domain admins and override records.

---

## Technical Stack
- **Frontend**: Next.js (TypeScript, Tailwind CSS)
- **Backend**: Go (Structured Modular Architecture)
- **Database**: PostgreSQL (Consolidated into exactly 2 tables)
- **Configuration**: Viper (YAML settings)

---

## Database Architecture
The database consists of exactly two PostgreSQL tables:
1. `users`: Stores login credentials, role assignments, and domain associations.
2. `achievements`: Stores student achievements, descriptions, verification statuses (`pending`, `approved`, `rejected`), remarks, and reviewer metadata.

---

## Directory Structure
```
web_exec/
├── backend/
│   ├── main/
│   │   ├── main.go          # Main server entrypoint
│   │   └── router.go        # Router aggregation
│   ├── auth/
│   │   ├── handlers.go      # Session handling & authentication
│   │   └── router.go        # Auth endpoints routes
│   ├── connections/
│   │   ├── db.go            # PostgreSQL connection & seed logic
│   │   └── router.go        # Health status route
│   ├── achievements/
│   │   ├── handlers.go      # Core business logic handlers
│   │   └── router.go        # Verification API routes
│   ├── go.mod               # Go dependencies
│   └── secret.yml           # Database credentials (configurable)
├── frontend/
│   ├── src/
│   │   ├── app/
│   │   │   ├── page.tsx     # Session management and dashboard routing
│   │   │   └── layout.tsx
│   │   └── components/
│   │       ├── AuthForm.tsx # Login / Signup UI
│   │       ├── StudentDashboard.tsx
│   │       ├── DomainAdminDashboard.tsx
│   │       └── MasterAdminDashboard.tsx
│   └── package.json
└── DESIGN.md                # Answers to recruitment design questions
```

---

## Default Preseeded Test Accounts
Upon initial backend launch, the system automatically seeds default test accounts for immediate verification:

| Username | Password | Role | Domain Scope |
| :--- | :--- | :--- | :--- |
| **`student1`** | `password` | Student | Personal submissions |
| **`student2`** | `password` | Student | Personal submissions |
| **`gns_admin`** | `password` | Domain Admin | Games & Sports (GnS) |
| **`anc_admin`** | `password` | Domain Admin | Academics & Career (AnC) |
| **`snt_admin`** | `password` | Domain Admin | Science & Technology (SnT) |
| **`mnc_admin`** | `password` | Domain Admin | Media & Culture (MnC) |
| **`master_admin`** | `password` | Master Admin | Global override / Admin creation |

---

## Run and Setup Instructions

### 1. Prerequisite: PostgreSQL Setup
Ensure you have a PostgreSQL server running. Create a database named `student_portal` (or adjust the name in `secret.yml`).

### 2. Configure Database Connection
Open `backend/secret.yml` and adjust the PostgreSQL host, port, user, and password to match your setup:
```yaml
database:
  host: localhost
  port: 5432
  user: postgres
  password: your_postgres_password
  dbname: student_portal
  sslmode: disable

server:
  port: 8080
```

### 3. Run Backend (Go)
Navigate to the `backend` folder and run the Go server:
```bash
cd backend
go run main/main.go main/router.go
```
The server will start listening on `http://localhost:8080` and auto-migrate tables and seed test accounts.

### 4. Run Frontend (Next.js)
Navigate to the `frontend` folder, install dependencies, and start the Next.js development server:
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:3000` in your web browser.