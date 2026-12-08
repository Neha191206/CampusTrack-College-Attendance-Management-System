# CampusTrack API Documentation

Base URL: `http://localhost:3000/api`

All protected endpoints require:
```
Authorization: Bearer <access_token>
```

## Response Format

### Success
```json
{
  "success": true,
  "message": "Operation successful",
  "data": { ... }
}
```

### Paginated Success
```json
{
  "success": true,
  "message": "Records retrieved",
  "data": [...],
  "pagination": {
    "total": 100,
    "page": 1,
    "limit": 20,
    "totalPages": 5
  }
}
```

### Error
```json
{
  "success": false,
  "message": "Error description",
  "errors": ["field-level errors if applicable"]
}
```

---

## Auth Endpoints (`/api/auth`)

### POST /api/auth/login
Authenticate a user.

**Body:**
```json
{
  "email": "admin@campustrack.edu",
  "password": "Admin@123"
}
```

**Response (200):**
```json
{
  "success": true,
  "message": "Login successful",
  "data": {
    "accessToken": "eyJhbGci...",
    "user": {
      "id": "uuid",
      "email": "admin@campustrack.edu",
      "firstName": "System",
      "lastName": "Administrator",
      "role": "admin",
      "departmentId": null
    }
  }
}
```

**Errors:** 401 (invalid credentials), 403 (account inactive), 429 (rate limited)

---

### POST /api/auth/logout
Logout current user. Invalidates refresh token.

**Auth:** Required  
**Response (200):** `{ "success": true, "message": "Logged out successfully" }`

---

### POST /api/auth/refresh
Get new access token using refresh token (sent as httpOnly cookie).

**Response (200):** `{ "success": true, "data": { "accessToken": "..." } }`

---

### POST /api/auth/forgot-password
Request password reset link.

**Body:** `{ "email": "user@campustrack.edu" }`  
**Response (200):** Generic success (does not reveal if email exists)

---

### POST /api/auth/reset-password
Reset password using token from email.

**Body:**
```json
{
  "token": "reset-token-from-email",
  "password": "NewPassword@123"
}
```

---

### GET /api/auth/me
Get current authenticated user's profile.

**Auth:** Required  
**Response (200):**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "email": "...",
    "role": "student",
    "studentId": "uuid",
    "departmentId": "uuid",
    ...
  }
}
```

---

### PATCH /api/auth/change-password
Change authenticated user's password.

**Auth:** Required  
**Body:**
```json
{
  "currentPassword": "OldPass@123",
  "newPassword": "NewPass@123"
}
```

---

## Health Check

### GET /api/health
Check system health.

**Response (200):**
```json
{
  "status": "healthy",
  "database": "connected",
  "uptime": 3600,
  "version": "1.0.0",
  "timestamp": "2024-10-19T10:00:00.000Z"
}
```

---

## Users (`/api/users`) — Admin Only

### GET /api/users
List all users with pagination and filters.

**Auth:** Admin  
**Query Params:**
- `page` (default: 1)
- `limit` (default: 20)
- `role` (admin|hod|faculty|student|principal)
- `search` (search by name or email)
- `isActive` (true|false)
- `departmentId`

---

### POST /api/users
Create a new user account.

**Auth:** Admin  
**Body:**
```json
{
  "email": "newuser@campustrack.edu",
  "firstName": "John",
  "lastName": "Doe",
  "role": "faculty",
  "password": "TempPass@123",
  "departmentId": "uuid"
}
```

---

### PATCH /api/users/:id/toggle-active
Activate or deactivate a user account.

**Auth:** Admin

---

### PATCH /api/users/:id/reset-password
Admin resets a user's password.

**Auth:** Admin  
**Body:** `{ "newPassword": "TempPass@123" }`

---

## Students (`/api/students`)

### GET /api/students
List students.

**Auth:** Admin, HOD (filtered to dept), Faculty (filtered to assigned classes)  
**Query Params:** `departmentId`, `classId`, `semesterId`, `search`, `page`, `limit`

---

### GET /api/students/:id/attendance
Get student's attendance summary across all subjects.

**Auth:** Admin, HOD (same dept), Faculty (assigned subject), Student (own only)  
**Query Params:** `semesterId`, `academicYearId`

**Response:**
```json
{
  "data": {
    "student": { "id": "...", "name": "..." },
    "subjects": [
      {
        "subjectId": "...",
        "subjectName": "Data Structures",
        "totalConducted": 45,
        "totalPresent": 38,
        "totalLate": 2,
        "totalExcused": 1,
        "totalAbsent": 5,
        "countedAttended": 40,
        "countedTotal": 44,
        "percentage": 90.91,
        "status": "safe",
        "policy": { "lateCountsAsPresent": true, "excusedExcluded": true }
      }
    ],
    "overall": {
      "percentage": 87.5,
      "status": "safe"
    }
  }
}
```

---

### GET /api/students/:id/attendance-calendar
Get calendar data for attendance visualization.

**Auth:** Admin, HOD (same dept), Student (own only)  
**Query Params:** `month` (YYYY-MM), `semesterId`

**Response:**
```json
{
  "data": {
    "month": "2024-10",
    "days": [
      {
        "date": "2024-10-07",
        "sessions": [
          { "subject": "Data Structures", "status": "present", "time": "09:00" }
        ],
        "summary": "present"
      }
    ]
  }
}
```

---

## Attendance Sessions (`/api/attendance-sessions`)

### POST /api/attendance-sessions
Create a new attendance session.

**Auth:** Faculty (must be assigned to the class-subject)  
**Body:**
```json
{
  "classSubjectId": "uuid",
  "sessionDate": "2024-10-19",
  "startTime": "09:00",
  "endTime": "10:00",
  "timetableSlotId": "uuid",
  "remarks": "Optional remarks"
}
```

**Errors:** 409 (session already exists for this slot+date)

---

### POST /api/attendance-sessions/:id/submit
Finalize and lock an attendance session.

**Auth:** Faculty (session owner)  
**Effect:** Sets status to 'submitted', updates present/absent counts, sends notifications for shortage students.

---

### POST /api/attendance-sessions/:id/records
Save attendance records for a session.

**Auth:** Faculty (session owner)  
**Body:**
```json
{
  "records": [
    { "studentId": "uuid", "status": "present", "remarks": "" },
    { "studentId": "uuid", "status": "absent", "remarks": "Called sick" }
  ]
}
```

---

## Attendance (`/api/attendance`)

### GET /api/attendance/summary
Role-based attendance summary.

**Auth:** Required  
**Query Params:** `semesterId`, `academicYearId`, `departmentId`, `classId`, `subjectId`

---

### GET /api/attendance/shortage
Students below the attendance threshold.

**Auth:** Admin, HOD (dept), Faculty (assigned), Principal  
**Query Params:** `departmentId`, `classId`, `semesterId`, `threshold` (default: 75)

---

## Correction Requests (`/api/correction-requests`)

### POST /api/correction-requests
Student submits a correction request.

**Auth:** Student  
**Body:**
```json
{
  "sessionId": "uuid",
  "currentStatus": "absent",
  "requestedStatus": "present",
  "reason": "I was present but my name was not called",
  "supportingDocumentUrl": "optional"
}
```

---

### PATCH /api/correction-requests/:id/approve
HOD or Admin approves the request.

**Auth:** HOD (same dept), Admin  
**Body:** `{ "reviewRemarks": "Verified with faculty" }`  
**Effect:** Updates attendance record, logs audit, notifies student.

---

### PATCH /api/correction-requests/:id/reject
Reject a correction request.

**Auth:** HOD (same dept), Admin  
**Body:** `{ "reviewRemarks": "No supporting evidence provided" }`

---

## Analytics (`/api/analytics`)

### GET /api/analytics/dashboard
Role-specific dashboard data.

**Auth:** Required  
**Response:** Varies by role. Always includes:
```json
{
  "data": {
    "role": "admin",
    "stats": {
      "totalStudents": 250,
      "totalFaculty": 30,
      "totalDepartments": 5,
      "sessionsToday": 12,
      "sessionSubmittedToday": 8,
      "studentsBelow75": 23,
      "pendingCorrections": 5,
      "pendingLeaves": 3
    },
    "charts": {
      "departmentAttendance": [...],
      "attendanceTrend": [...],
      "statusDistribution": [...]
    }
  }
}
```

---

### GET /api/analytics/trends
Attendance trend over time.

**Auth:** Admin, HOD, Principal  
**Query Params:** `period` (weekly|monthly), `departmentId`, `classId`, `weeks` (1-52)

---

## Reports (`/api/reports`)

### GET /api/reports/student/:studentId
Individual student attendance report.

**Auth:** Admin, HOD (same dept), Faculty (assigned), Student (own)  
**Query Params:** `semesterId`, `academicYearId`, `format` (json|csv)

---

### GET /api/reports/export/csv
Export any report as CSV.

**Auth:** Based on report type  
**Query Params:** `reportType`, `departmentId`, `classId`, `semesterId`, `startDate`, `endDate`

**Response:** CSV file download

---

## Notifications (`/api/notifications`)

### GET /api/notifications
Get current user's notifications.

**Auth:** Required  
**Query Params:** `page`, `limit`, `isRead` (true|false)

---

### GET /api/notifications/unread-count
Get count of unread notifications.

**Auth:** Required  
**Response:** `{ "data": { "count": 3 } }`

---

### PATCH /api/notifications/read-all
Mark all notifications as read.

**Auth:** Required

---

## Rate Limits

| Endpoint Group | Window | Max Requests |
|---------------|--------|-------------|
| POST /api/auth/login | 15 minutes | 10 |
| POST /api/auth/forgot-password | 15 minutes | 5 |
| General API | 15 minutes | 100 |

---

## HTTP Status Codes

| Code | Meaning |
|------|---------|
| 200 | Success |
| 201 | Created |
| 400 | Bad Request / Validation Error |
| 401 | Unauthenticated (no/invalid token) |
| 403 | Forbidden (wrong role or resource) |
| 404 | Not Found |
| 409 | Conflict (duplicate record) |
| 422 | Unprocessable Entity |
| 429 | Too Many Requests |
| 500 | Internal Server Error |
