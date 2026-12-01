# TransVance ERP

**Tagline:** *Transport Smarter. Settle Faster.*  
**Type:** Goods Transport Management ERP (MERN Stack: MongoDB, Mongoose, Express.js, React.js, Vite, Material UI)

---

## Implemented in Phase 1

- **Project Structure & Configuration:** Clean `client/` (React + Vite + MUI + Recharts + React Hook Form + Zod) and `server/` (Express + Mongoose + JWT + bcrypt + Zod + Helmet + Rate Limiting) setup.
- **MongoDB Database & Demo Seed:** Complete Mongoose schemas (`User`, `TransportPerson`, `Vehicle`, `Trip`, `Advance`, `AdvanceAllocation`, `Payment`, `AuditLog`, `Notification`, `TripStatusHistory`, `CompanySetting`) using `Decimal128` for monetary fields and optional transaction support.
- **Authentication & Role-Based Access Control (RBAC):**
  - JWT authentication (`POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `PUT /api/auth/profile`, `PUT /api/auth/change-password`)
  - Backend-enforced roles: `Admin`, `Operations`, `Accounts`
  - Protected routes & Admin-only User Management (`GET/POST/PUT/PATCH /api/users`)
- **Responsive ERP Layout:**
  - Collapsible desktop sidebar + mobile drawer with all 11 ERP modules
  - Topbar with TransVance logo, global MongoDB search, notification alerts popover, role badge, user profile menu, Light/Dark theme toggle, and logout
- **Live MongoDB Dashboard:**
  - Date range filters (`All Time`, `This Month`, `Last 3 Months`, `Last 6 Months`, Custom From/To)
  - 10 KPI cards, 5 Recharts visualizations, and 5 data tables backed by MongoDB
- **Company Settings & Audit Trail:** Company ERP settings (`GET/PUT /api/settings`) and recent audit trail (`GET /api/settings/audit-logs`).

---

## Local Setup & Run Instructions

### 1. Prerequisites
- **Node.js** v18+ (tested on v26.8.2)
- **MongoDB** running locally (`mongodb://127.0.0.1:27017/transvance_erp`) or a MongoDB Atlas connection string

### 2. Backend Setup (`server/`)
```bash
cd server
npm install
# Edit server/.env if you are using MongoDB Atlas or a custom port/secret
npm run seed    # Seeds demo users, 10 persons, 15 vehicles, 30 trips, advances, payments, alerts
npm run dev     # Starts Express API on http://localhost:5000
```

### 3. Frontend Setup (`client/`)
```bash
cd client
npm install
npm run dev     # Starts Vite dev server on http://localhost:5173
```

### 4. Demo Login Credentials (Seeded in MongoDB)
| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@transvance.in` | `Password@123` |
| **Operations** | `ops@transvance.in` | `Password@123` |
| **Accounts** | `accounts@transvance.in` | `Password@123` |
