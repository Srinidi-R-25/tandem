# TANDEM Database Documentation (Phase 1)

TANDEM uses **SQLite** with **SQLAlchemy 2.x ORM**. Foreign key constraints are enabled on every SQLite connection via `PRAGMA foreign_keys=ON`. Tables are initialized safely on startup via `Base.metadata.create_all(bind=engine)` without dropping or resetting existing tables.

---

## Entity-Relationship Overview

- One **User** owns many **Datasets** (`1:N`, cascade delete).
- One **User** has many **ActivityLogs** (`1:N`, cascade delete).
- One **User** can have many **RevokedTokens** (`1:N`, cascade delete) created upon logout until token expiration.

---

## Tables

### 1. `users`
Stores registered analyst accounts. Plain-text passwords are never stored.

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `INTEGER` | `PRIMARY KEY`, indexed | Auto-increment user ID |
| `full_name` | `VARCHAR(120)` | `NOT NULL` | Display name |
| `username` | `VARCHAR(50)` | `UNIQUE`, `NOT NULL`, indexed | Case-insensitive uniqueness enforced in service layer |
| `email` | `VARCHAR(255)` | `UNIQUE`, `NOT NULL`, indexed | Normalized lowercase email |
| `password_hash` | `VARCHAR(255)` | `NOT NULL` | Salted bcrypt hash |
| `is_active` | `BOOLEAN` | `NOT NULL`, default `True` | Account activation flag |
| `created_at` | `DATETIME(TZ)` | `NOT NULL` | UTC creation timestamp |
| `updated_at` | `DATETIME(TZ)` | `NOT NULL` | UTC last-updated timestamp |

### 2. `datasets`
Stores preliminary inspection metadata and ownership references for uploaded CSV files.

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `INTEGER` | `PRIMARY KEY`, indexed | Dataset ID |
| `user_id` | `INTEGER` | `FOREIGN KEY (users.id) ON DELETE CASCADE`, `NOT NULL`, indexed | Strict owner reference |
| `original_filename` | `VARCHAR(255)` | `NOT NULL`, indexed | Sanitized original filename |
| `stored_filename` | `VARCHAR(255)` | `UNIQUE`, `NOT NULL` | Server-generated UUID `.csv` filename |
| `file_path` | `VARCHAR(500)` | `NOT NULL` | Relative path inside `UPLOAD_DIR` (never exposed via API) |
| `file_size` | `BIGINT` | `NOT NULL` | Size in bytes |
| `total_records` | `INTEGER` | `NOT NULL`, default `0` | Number of data rows |
| `total_columns` | `INTEGER` | `NOT NULL`, default `0` | Number of CSV columns |
| `column_names` | `JSON` | `NOT NULL` | Ordered list of original column headers |
| `missing_values` | `JSON` | `NOT NULL` | Map `{column_name: missing_count}` |
| `duplicate_count` | `INTEGER` | `NOT NULL`, default `0` | Exact duplicate row count |
| `validation_status` | `VARCHAR(32)` | `NOT NULL`, indexed | `valid` or `warning` |
| `validation_message` | `TEXT` | `NOT NULL` | Human-readable inspection summary |
| `column_types` | `JSON` | `NOT NULL` | Inferred type per column (`integer`, `float`, `boolean`, `datetime`, `categorical/string`, `empty`) |
| `numeric_stats` | `JSON` | `NOT NULL` | Per-numeric-column `{count, missing_count, non_finite_count, min, max, mean, std}` |
| `label_candidates` | `JSON` | `NOT NULL` | Preliminary candidate target columns detected by name |
| `created_at` | `DATETIME(TZ)` | `NOT NULL`, indexed | UTC upload timestamp |
| `updated_at` | `DATETIME(TZ)` | `NOT NULL` | UTC last-updated timestamp |

Indexes:
- `ix_datasets_user_created (user_id, created_at)`
- `ix_datasets_user_status (user_id, validation_status)`

### 3. `activity_logs`
Records authentication and dataset lifecycle actions per user.

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `INTEGER` | `PRIMARY KEY`, indexed | Log entry ID |
| `user_id` | `INTEGER` | `FOREIGN KEY (users.id) ON DELETE CASCADE`, `NOT NULL`, indexed | Acting user |
| `action` | `VARCHAR(64)` | `NOT NULL`, indexed | e.g., `USER_REGISTERED`, `USER_LOGIN`, `USER_LOGOUT`, `DATASET_UPLOADED`, `DATASET_DOWNLOADED`, `DATASET_DELETED` |
| `description` | `TEXT` | `NOT NULL` | Sanitized event summary |
| `created_at` | `DATETIME(TZ)` | `NOT NULL`, indexed | UTC event timestamp |

Index:
- `ix_activity_user_created (user_id, created_at)`

### 4. `revoked_tokens`
Supports immediate server-side JWT session invalidation on logout.

| Column | Type | Constraints | Notes |
| --- | --- | --- | --- |
| `id` | `INTEGER` | `PRIMARY KEY`, indexed | Revocation ID |
| `jti` | `VARCHAR(64)` | `UNIQUE`, `NOT NULL`, indexed | JWT unique identifier |
| `user_id` | `INTEGER` | `FOREIGN KEY (users.id) ON DELETE CASCADE`, `NOT NULL`, indexed | Token owner |
| `expires_at` | `DATETIME(TZ)` | `NOT NULL` | Token expiration timestamp (used for cleanup) |
| `revoked_at` | `DATETIME(TZ)` | `NOT NULL` | UTC revocation timestamp |
