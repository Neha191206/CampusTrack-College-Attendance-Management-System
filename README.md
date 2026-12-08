# CampusTrack — College Attendance Management System

> A production-style, full-stack college attendance management web application built with Node.js, Express, PostgreSQL (Neon), and Vanilla JavaScript.

---

## 📋 Table of Contents

1. [Project Overview](#project-overview)
2. [Features by Role](#features-by-role)
3. [Technology Stack](#technology-stack)
4. [Quick Start](#quick-start)
5. [Environment Setup](#environment-setup)
6. [Database Setup](#database-setup)
7. [Running the Application](#running-the-application)
8. [Demo Credentials](#demo-credentials)
9. [Project Structure](#project-structure)
10. [API Documentation](#api-documentation)
11. [Testing](#testing)
12. [Deployment](#deployment)
13. [Troubleshooting](#troubleshooting)
14. [Implemented Features](#implemented-features)

---

## 🎓 Project Overview

CampusTrack is a complete college attendance management system designed for academic institutions. It supports the full attendance workflow from timetable creation through to attendance marking, student monitoring, correction approvals, and institutional analytics.

**College Demo**: Greenfield Institute of Technology

---

## 👥 Features by Role

### System Administrator
- Institution-wide user and department management
- Academic structure (programs, classes, subjects, timetables)
- Attendance policy configuration
- Consolidated reports and audit logs

### Head of Department (HOD)
- Department-level attendance monitoring
- Approval of correction requests and leave requests
- Faculty submission compliance tracking
- Department reports and announcements

### Faculty
- Mark attendance (Present/Absent/Late/Excused)
- Save drafts and submit finalized attendance
- Request corrections after submission
- View student attendance summaries

### Student
- View subject-wise attendance percentages
- Attendance calendar
- Submit leave requests and correction requests
- Download personal attendance reports

### Principal
- Institution-wide analytics and department comparisons
- Consolidated reports

---

## 🛠 Technology Stack

| Layer | Technology |
|-------|-----------|
| Frontend | HTML5, CSS3, Vanilla JavaScript |
| Charts | Chart.js |
| Icons | Lucide Icons |
| Backend | Node.js + Express.js |
| Database | PostgreSQL (Neon cloud) |
| Auth | JWT (access + refresh tokens) |
| Password | bcrypt (12 rounds) |
| Testing | Jest + Supertest |

---

## ⚡ Quick Start

### Prerequisites
- Node.js 18+ ([download](https://nodejs.org))
- A free [Neon](https://neon.tech) PostgreSQL account
- VS Code (recommended)

### 1. Clone / Open the project
```bash
cd c:\Users\nehac\Desktop\campus-track
```

### 2. Install backend dependencies
```bash
cd backend
npm install
```

### 3. Set up environment variables
```bash
copy .env.example .env
```
Edit `.env` and fill in your values (see [Environment Setup](#environment-setup)).

### 4. Set up the database
Run `database/database.sql` in the Neon SQL Editor (see [Database Setup](#database-setup)).

### 5. Start the backend
```bash
npm run dev
```

The server starts on **http://localhost:3000**

### 6. Open the frontend
Open **http://localhost:3000** in your browser — the Express server serves the frontend.

---

## 🔧 Environment Setup

Create `backend/.env` with these values:

```env
NODE_ENV=development
PORT=3000
DATABASE_URL=postgresql://user:password@ep-xxx.us-east-2.aws.neon.tech/campustrack?sslmode=require
JWT_SECRET=change-this-to-a-random-32-char-string-in-production
JWT_REFRESH_SECRET=change-this-to-another-random-32-char-string
JWT_EXPIRY=15m
JWT_REFRESH_EXPIRY=7d
BCRYPT_ROUNDS=12
FRONTEND_URL=http://localhost:3000
CORS_ORIGIN=http://localhost:3000
MAX_FILE_SIZE=5242880
UPLOAD_PATH=./uploads
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX=100
AUTH_RATE_LIMIT_MAX=10
```

### Getting the Neon DATABASE_URL:
1. Sign up at [neon.tech](https://neon.tech)
2. Create a new project → "CampusTrack"
3. Copy the connection string from the dashboard
4. Replace the placeholder in your `.env`

---

## 🗄 Database Setup

1. Open your Neon project dashboard
2. Go to **SQL Editor**
3. Copy the contents of `database/database.sql`
4. Paste and run in the SQL Editor
5. Verify tables were created: run `SELECT tablename FROM pg_tables WHERE schemaname = 'public';`

This creates all tables, indexes, constraints, and demo seed data.

---

## ▶ Running the Application

### Development mode (with auto-restart):
```bash
cd backend
npm run dev
```

### Production mode:
```bash
cd backend
npm start
```

### Health check:
Visit [http://localhost:3000/api/health](http://localhost:3000/api/health)

---

## 🔑 Demo Credentials

> ⚠️ **Development use only. Change all passwords before production deployment.**

| Role | Email | Password | Notes |
|------|-------|----------|-------|
| Admin | admin@campustrack.edu | Admin@123 | Full system access |
| HOD (CS) | hod.cs@campustrack.edu | Pass@1234 | Computer Science dept |
| HOD (EC) | hod.ec@campustrack.edu | Pass@1234 | Electronics dept |
| Faculty 1 | faculty1@campustrack.edu | Pass@1234 | CS faculty |
| Faculty 2 | faculty2@campustrack.edu | Pass@1234 | CS faculty |
| Faculty 3 | faculty3@campustrack.edu | Pass@1234 | EC faculty |
| Faculty 4 | faculty4@campustrack.edu | Pass@1234 | ME faculty |
| Student 1 | student001@campustrack.edu | Pass@1234 | CS-A, above 75% |
| Student 2 | student002@campustrack.edu | Pass@1234 | CS-A, below 75% |
| Student 3 | student003@campustrack.edu | Pass@1234 | CS-A, approaching 75% |
| Principal | principal@campustrack.edu | Pass@1234 | Read-only institution view |

---

## 📁 Project Structure

```
campus-track/
├── frontend/                    # Static frontend
│   ├── index.html               # Entry point (redirects to login)
│   ├── login.html               # Login page
│   ├── forgot-password.html
│   ├── reset-password.html
│   ├── 403.html
│   ├── 404.html
│   ├── dashboards/
│   │   ├── admin.html
│   │   ├── hod.html
│   │   ├── faculty.html
│   │   ├── student.html
│   │   └── principal.html
│   ├── pages/
│   │   ├── admin/               # Admin management pages
│   │   ├── hod/                 # HOD monitoring pages
│   │   ├── faculty/             # Faculty pages
│   │   ├── student/             # Student pages
│   │   └── principal/           # Principal analytics pages
│   ├── css/
│   │   ├── style.css            # Global styles
│   │   ├── dashboard.css        # Layout & dashboard
│   │   ├── components.css       # Reusable components
│   │   ├── auth.css             # Login/auth styles
│   │   └── responsive.css       # Mobile responsive
│   └── js/
│       ├── api.js               # API client
│       ├── auth.js              # Authentication
│       ├── navigation.js        # Sidebar & routing
│       ├── notifications.js     # Notification system
│       ├── utils.js             # Utilities & helpers
│       └── validation.js        # Form validation
├── backend/
│   ├── server.js                # HTTP server entry
│   ├── app.js                   # Express configuration
│   ├── package.json
│   ├── .env.example
│   ├── config/
│   │   └── db.js                # PostgreSQL connection
│   ├── middleware/
│   │   ├── authenticate.js      # JWT verification
│   │   ├── authorize.js         # Role-based access
│   │   ├── validate.js          # Input validation
│   │   ├── errorHandler.js      # Centralized errors
│   │   ├── rateLimiter.js       # Rate limiting
│   │   └── auditLogger.js       # Audit logging
│   ├── routes/                  # Express route definitions
│   ├── controllers/             # Request handlers
│   ├── services/                # Business logic
│   ├── utils/                   # Helper utilities
│   ├── scripts/
│   │   └── seed.js              # Database seeder
│   └── tests/                   # Jest test files
├── database/
│   └── database.sql             # Complete schema + seed data
├── docs/
│   ├── API.md                   # API documentation
│   ├── DATABASE.md              # Database documentation
│   ├── USER_GUIDE.md            # Role-specific user guides
│   └── TESTING.md               # Test documentation
├── .gitignore
└── README.md                    # This file
```

---

## 📡 API Documentation

See [docs/API.md](docs/API.md) for complete API reference.

Base URL: `http://localhost:3000/api`

Key endpoints:
- `POST /api/auth/login` — Authenticate
- `GET /api/auth/me` — Current user
- `GET /api/analytics/dashboard` — Role-specific dashboard data
- `GET /api/attendance/summary` — Attendance summary
- `POST /api/attendance-sessions` — Create attendance session
- `GET /api/notifications` — User notifications
- `GET /api/health` — Health check

---

## 🧪 Testing

```bash
cd backend
npm test
```

Test files:
- `tests/auth.test.js` — Authentication & JWT
- `tests/attendance.test.js` — Attendance logic & calculations
- `tests/authorization.test.js` — Role-based access control

For coverage report:
```bash
npm run test:coverage
```

---

## 🚀 Deployment

### Environment
1. Set `NODE_ENV=production` in `.env`
2. Use a strong random `JWT_SECRET` (minimum 64 characters)
3. Configure `CORS_ORIGIN` to your production domain
4. Enable HTTPS (use nginx or a reverse proxy)

### Neon Database
- Already cloud-hosted — no additional setup needed
- Enable connection pooling in Neon dashboard for production

### Platform options
- **Railway**: Deploy backend with one click, connect your Neon DB
- **Render**: Free tier available for Node.js apps
- **Vercel**: Deploy frontend; backend as serverless functions
- **VPS**: Install Node.js, use PM2 for process management, nginx as reverse proxy

---

## 🔧 Troubleshooting

| Issue | Solution |
|-------|----------|
| `ECONNREFUSED` on port 3000 | Backend not started — run `npm run dev` |
| Database connection error | Check `DATABASE_URL` in `.env`, ensure Neon project is active |
| JWT errors | Check `JWT_SECRET` is set and matches |
| 401 on all requests | Token expired — log out and log in again |
| Tables don't exist | Re-run `database.sql` in Neon SQL Editor |
| CORS errors | Check `CORS_ORIGIN` matches your frontend URL |

---

## ✅ Implemented Features

- [x] JWT authentication with access + refresh tokens
- [x] Role-based access control (5 roles)
- [x] Complete database schema with 28 tables
- [x] Attendance marking (P/A/L/E) with session locking
- [x] Attendance calculations with configurable policy
- [x] Correction request workflow (student → HOD approval)
- [x] Leave request workflow
- [x] In-app notification system
- [x] Announcements system
- [x] Timetable management
- [x] Department/program/class/subject management
- [x] Faculty assignments
- [x] Student enrollment
- [x] Dashboard analytics with Chart.js
- [x] CSV export for reports
- [x] Audit logging
- [x] Rate limiting on auth endpoints
- [x] Attendance shortage/approaching threshold alerts
- [x] Responsive mobile design
- [x] Pagination on all list endpoints

## ⚠️ Optional Integrations (Not Implemented)

- Email notifications (requires SMTP setup — documented in `docs/`)
- SMS notifications (requires Twilio or similar)
- PDF export (CSV available)
- QR code attendance (infrastructure ready, needs device integration)
- Biometric integration (external hardware required)

---

## 📝 License

This is a college project. All fictional data in the seed scripts is for demonstration purposes only.

---

*Built with ❤️ for academic excellence.*
