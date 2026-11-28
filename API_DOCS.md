# MediMate REST API Documentation

Base URL: `/api`

All protected endpoints require an `Authorization: Bearer <accessToken>` header. Refresh tokens are managed via HTTP-only `medimate_rt` cookies on `/api/auth`.

---

## 1. Authentication (`/api/auth`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register a `patient` or `caregiver` account (`admin` forbidden). |
| `POST` | `/api/auth/login` | Public | Authenticate user, return `accessToken`, set HTTP-only refresh cookie. |
| `POST` | `/api/auth/refresh` | Cookie + Origin | Rotate refresh token and issue a fresh `accessToken`. |
| `POST` | `/api/auth/logout` | Cookie + Origin | Revoke stored refresh token hash and clear cookie. |
| `GET` | `/api/auth/me` | Authenticated | Return current authenticated user profile. |
| `PUT` | `/api/auth/profile` | Authenticated | Update name, phone, avatar, and notification/theme preferences. |
| `PUT` | `/api/auth/password` | Authenticated | Verify current password and hash new password. |
| `POST` | `/api/auth/forgot-password` | Public | Dispatch password reset token (rate-limited). |
| `POST` | `/api/auth/reset-password` | Public | Reset password using valid token. |
| `GET` | `/api/auth/admin-status` | Public | Check whether initial administrator has been claimed. |
| `POST` | `/api/auth/claim-admin` | Public (One-Time) | Initialize the first admin account if none exists. |

---

## 2. Family Members (`/api/family`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/family` | Patient, Caregiver | List accessible family members enriched with medicine, dependency, and adherence counts. |
| `POST` | `/api/family` | Patient only | Add a new family member with optional phone, health & emergency info. |
| `GET` | `/api/family/:id` | Patient, Caregiver | Get member details, assigned medicines, today's doses, and 7-day trend. |
| `PUT` | `/api/family/:id` | Patient only | Update family member profile. |
| `DELETE` | `/api/family/:id` | Patient only | Remove or archive member (`?mode=archive` preserves historical dose logs; default `delete` permanently removes). |

---

## 3. Medicines & Refills (`/api/medicines`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/medicines` | Patient, Caregiver | List medicines with next scheduled dose, dose log count, and stock insights. |
| `POST` | `/api/medicines` | Patient only | Create a prescription for an owned family member. |
| `GET` | `/api/medicines/:id` | Patient, Caregiver | Fetch medicine detail, recent dose logs, and refill history. |
| `PUT` | `/api/medicines/:id` | Patient only | Update prescription details, dose times, or active status. |
| `DELETE` | `/api/medicines/:id` | Patient only | Delete or archive prescription (`?mode=archive` preserves historical dose logs; default `delete` permanently removes). |
| `PATCH` | `/api/medicines/:id/restock` | Patient only | Atomically increment stock and append a `RefillHistory` record. |
| `GET` | `/api/medicines/refill-alerts` | Patient, Caregiver | Compute days-remaining predictions and Green/Yellow/Red refill levels. |
| `GET` | `/api/medicines/history` | Patient, Caregiver | Filterable & paginated dose logs, refill history, and audit logs (`?medicineId=&familyMemberId=&status=&startDate=&endDate=&page=&limit=`). |

---

## 4. Daily Schedule & Dose Logging (`/api/schedule`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/schedule/today` | Patient, Caregiver | Today's dose timeline grouped with live status (`upcoming`, `due`, `taken`, `missed`, `skipped`). |
| `GET` | `/api/schedule` | Patient, Caregiver | Calendar range query (`?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD`). |
| `POST` | `/api/schedule/:id/taken` | Patient only | Atomically log dose as `taken`, deduct `quantityPerDose`, prevent duplicates, and trigger low-stock alerts. |
| `POST` | `/api/schedule/:id/skip` | Patient only | Log dose as `skipped` without deducting stock. |
| `POST` | `/api/schedule/:id/missed` | Patient only | Log eligible past/due dose slot as `missed` and trigger missed-dose notification. |
| `PATCH` | `/api/schedule/logs/:id` | Patient only | Correct an existing dose log status (`taken`/`skipped`/`missed`) with automatic stock refund/deduction and audit trail. |
| `DELETE` | `/api/schedule/:id` | Patient only | Pause/cancel future scheduled doses for a medicine while preserving historical dose logs. |

---

## 5. Analytics (`/api/analytics`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/analytics/overview` | Patient, Caregiver | Dashboard KPIs (including completed/pending/missed today), 4 chart datasets, linked patients (caregiver), and refill alerts. |
| `GET` | `/api/analytics/weekly` | Patient, Caregiver | Adherence metrics (`?startDate=&endDate=&familyMemberId=`). |
| `GET` | `/api/analytics/member/:id` | Patient, Caregiver | 7-day adherence analytics for a specific family member. |

---

## 6. Caregivers (`/api/caregivers`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/caregivers` | Patient, Caregiver | List invitations and active/paused read-only connections. |
| `POST` | `/api/caregivers/invite` | Patient only | Send caregiver invitation to registered caregiver email. |
| `POST` | `/api/caregivers/accept` | Caregiver only | Accept or reject a pending invitation (`{ invitationId, action }`). |
| `PATCH` | `/api/caregivers/:id/status` | Patient only | Pause or resume read-only caregiver connection (`{ status: 'active' | 'paused' }`). |
| `POST` | `/api/caregivers/:id/resend` | Patient only | Resend reminder notification for a pending caregiver invitation. |
| `DELETE` | `/api/caregivers/:id` | Patient only | Revoke caregiver connection or cancel pending invitation. |

---

## 7. Notifications (`/api/notifications`) & Admin (`/api/admin`)

| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/notifications` | Authenticated | List notifications (`?type=` category filter) and unread count. |
| `PATCH` | `/api/notifications/:id/read` | Authenticated | Mark a single notification as read. |
| `PATCH` | `/api/notifications/:id/unread` | Authenticated | Mark a single notification as unread. |
| `PATCH` | `/api/notifications/read-all` | Authenticated | Mark all notifications as read. |
| `DELETE` | `/api/notifications/:id` | Authenticated | Delete a single notification. |
| `DELETE` | `/api/notifications` | Authenticated | Clear all notifications for the current user. |
| `GET` | `/api/admin/dashboard` | Admin only | Platform statistics, 7-day registration trend, role breakdown, and activity feed. |
| `GET` | `/api/admin/users` | Admin only | Paginated user directory (`?role=&status=&search=&page=&limit=`). |
| `GET` | `/api/admin/users/:id` | Admin only | Detailed user summary and account audit history. |
| `PUT` | `/api/admin/users/:id` | Admin only | Update user profile fields and activation state. |
| `PATCH` | `/api/admin/users/:id/role` | Admin only | Controlled role update (`patient`, `caregiver`, `admin`) with self-protection. |
| `PATCH` | `/api/admin/users/:id/status` | Admin only | Activate or deactivate a user account. |
| `GET` | `/api/admin/activity` | Admin only | Retrieve system-wide audit logs. |
