# DESIGN.md - Verified Student Portal Architecture

This document answers the design questions for the Student Placement Office (SPO) recruitment task.

---

### 1. How did you design the database for users, domains, verification requests, and verified records?

To meet the constraint of keeping **exactly 2 tables** in the PostgreSQL database, we consolidated the database models as follows:

1. **`users` Table (Login and Profile Info)**:
   - Stores account information, credentials, and access control scopes.
   - Column schema:
     - `id` (SERIAL PRIMARY KEY)
     - `username` (VARCHAR(50) UNIQUE)
     - `password_hash` (TEXT): Hashed using bcrypt.
     - `role` (VARCHAR(20)): Restricts access to `'student'`, `'domain_admin'`, or `'master_admin'`.
     - `domain` (VARCHAR(10) NULL): If the role is `'domain_admin'`, this column stores their assigned domain (e.g., `'GnS'`, `'AnC'`, `'SnT'`, `'MnC'`). For other roles, this is null.
     - `created_at` (TIMESTAMP)

2. **`achievements` Table (Achievements, Requests, and Verified Records)**:
   - Serves as both the request log and the source of truth for verified achievements.
   - A separate "verified records" table is unnecessary because verification state can be modeled via statuses.
   - Column schema:
     - `id` (SERIAL PRIMARY KEY)
     - `student_id` (INT REFERENCES users(id)): Links the record to the student user.
     - `title` (VARCHAR(150))
     - `domain` (VARCHAR(10)): `'GnS'`, `'AnC'`, `'SnT'`, or `'MnC'`.
     - `description` (TEXT)
     - `date` (DATE): Date of achievement.
     - `proof_link` (TEXT): Verification URL.
     - `status` (VARCHAR(20)): Defaulting to `'pending'`, transitioning to `'approved'` or `'rejected'` upon review.
     - `remarks` (TEXT): Feedback/review remarks left by the reviewer.
     - `reviewed_by` (INT REFERENCES users(id)): Tracks the admin/master who reviewed the record.
     - `reviewed_at` (TIMESTAMP)
     - `created_at` (TIMESTAMP)

This 2-table schema fully encapsulates the business logic, reduces database joins, enforces referential integrity via foreign keys, and fits the constraints perfectly.

---

### 2. How do you ensure a domain admin can verify only their assigned domain?

We enforce this through multi-tiered backend security checks, rather than relying on frontend routing checks:

1. **Session Authentication Check**:
   - The Go backend verifies the `Authorization: Bearer <token>` header or `session_token` cookie to map the request to an active in-memory session.
   - The session returns the user's role and domain.

2. **Domain Match Validation on Review**:
   - When a review submission is sent to `PUT /api/achievements/verify?id=<id>`, the backend:
     - Fetches the achievement record from the database by ID.
     - Identifies the domain admin's assigned domain from their active session.
     - If the admin's role is `domain_admin` and the record's domain does not match the admin's assigned domain, the server rejects the request with a `403 Forbidden` response.
     - If the user's role is `master_admin`, the domain mismatch validation is skipped, allowing global overriding approvals.

---

### 3. How do you generate the student verified card from the stored data?

- **Student Verified Card**:
  - Generated dynamically on the client side.
  - The frontend issues a `GET /api/achievements/verified-card?student_id=<id>` request.
  - The Go backend queries the database:
    `SELECT * FROM achievements WHERE student_id = ? AND status = 'approved' ORDER BY date DESC`
  - The frontend receives only approved achievements and renders a component styled to look like an official physical card (using a clean structure with Tailwind CSS, border styling, and an official watermark stamp).
