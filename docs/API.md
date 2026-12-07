# TANDEM REST API Documentation (Phase 1)

Interactive OpenAPI / Swagger UI is available at `http://127.0.0.1:8000/api/docs` when the backend server is running.

Authentication uses **HttpOnly, SameSite=Lax JWT cookies** (`tandem_access_token`). Programmatic API clients may also supply `Authorization: Bearer <token>`.

---

## Authentication (Module 01)

### `POST /api/auth/register`
Creates a new user account.
- **Request Body:** `{ full_name, username, email, password, confirm_password }`
- **Responses:**
  - `201 Created`: `{ message, user }`
  - `409 Conflict`: Email or username already exists
  - `422 Unprocessable Entity`: Validation failure (email format, password complexity, mismatch)

### `POST /api/auth/login`
Authenticates by email or username and sets the HttpOnly JWT cookie.
- **Request Body:** `{ identifier, password, remember_me }`
- **Responses:**
  - `200 OK`: `{ message, user }` + `Set-Cookie`
  - `401 Unauthorized`: Invalid credentials
  - `403 Forbidden`: Inactive account

### `POST /api/auth/logout`
Revokes the active JWT (`jti`) in `revoked_tokens` and deletes the HttpOnly cookie.
- **Responses:**
  - `200 OK`: `{ message: "Logged out successfully." }`

### `GET /api/auth/me`
Returns the authenticated user's profile (never exposes `password_hash`).
- **Responses:**
  - `200 OK`: `UserResponse`
  - `401 Unauthorized`: Missing, invalid, expired, or revoked token

---

## Dataset Management (Module 02)

### `POST /api/datasets/upload`
Uploads a `.csv` file (`multipart/form-data`, field `file`), validates structure and size (default max 100 MB), stores it with a server-generated UUID filename, and performs preliminary schema-agnostic inspection.
- **Responses:**
  - `201 Created`: `{ message, dataset }`
  - `400 Bad Request`: Invalid extension, binary signature, empty file, missing/duplicate headers, or malformed CSV rows
  - `413 Content Too Large`: Exceeds configured `MAX_UPLOAD_SIZE_MB`

### `GET /api/datasets`
Returns paginated datasets owned by the current user.
- **Query Params:** `search`, `status` (`valid` | `warning`), `date_from` (`YYYY-MM-DD`), `date_to` (`YYYY-MM-DD`), `page` (default `1`), `page_size` (default `10`, max `100`), `sort_by`, `sort_order` (`asc` | `desc`)
- **Responses:** `200 OK`: `{ items, total, page, page_size, total_pages }`

### `GET /api/datasets/{dataset_id}`
Returns full preliminary inspection details for an owned dataset.
- **Responses:**
  - `200 OK`: `DatasetDetailResponse`
  - `403 Forbidden`: Dataset belongs to another user
  - `404 Not Found`: Dataset does not exist

### `GET /api/datasets/{dataset_id}/preview`
Streams paginated rows from disk without loading large files into memory.
- **Query Params:** `page` (default `1`), `page_size` (default `20`, max `100`)
- **Responses:** `200 OK`: `DatasetPreviewResponse`

### `GET /api/datasets/{dataset_id}/download`
Downloads the original unmodified CSV file with ownership and path-traversal checks.
- **Responses:** `200 OK` (`text/csv` attachment)

### `DELETE /api/datasets/{dataset_id}`
Deletes both database metadata and the stored CSV file for an owned dataset.
- **Responses:** `200 OK`: `{ message }`

---

## Dashboard

### `GET /api/dashboard/summary`
Returns real database-backed aggregate dataset metrics and the latest uploaded dataset for the current user.

### `GET /api/dashboard/recent-activity`
Returns paginated audit trail entries (`limit`, `offset`) for the current user.
