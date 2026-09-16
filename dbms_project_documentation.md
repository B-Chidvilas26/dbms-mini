# 🏛️ AMRITA VISHWA VIDYAPEETHAM - CHENNAI CAMPUS
## Central Library Management System (CLMS) — DBMS Evaluation Documentation
**Course Code / Evaluation**: DBMS Mini-Project (15 Marks)  
**System Director & Chief Admin**: SUMANTH MANNAM  
**Database Architecture**: MySQL 8.0+ / `AmritaLibraryDB`

---

## 1. 📐 Entity-Relationship (ER) Diagram

The diagram below depicts the database schema entities (`Admin`, `Student`, `Book`, `IssueRecord`, `AuditLog`), their attributes, primary keys (`PK`), foreign keys (`FK`), and relationship cardinalities:

```mermaid
erDiagram
    ADMIN {
        string admin_id PK "7-Char ID (AD10001)"
        string admin_name UK "Unique Username"
        string password "Bcrypt Hashed ($2b$10...)"
        string role "Designation Role"
        timestamp created_at "Registration Timestamp"
    }

    STUDENT {
        string student_id PK "7-Char Roll ID (AMR7001)"
        string student_name "Full Name"
        string course "Branch / Department"
        int year "Academic Year (1-4)"
        timestamp created_at "Enrollment Timestamp"
    }

    BOOK {
        string book_id PK "7-Char Accession ID (BK10001)"
        string title "Book Title"
        string author "Author Name(s)"
        string genre "Department / Category"
        int total_copies "Total Stock Copies"
        int available_copies "Available Stock Copies"
        timestamp created_at "Catalog Entry Date"
    }

    ISSUERECORD {
        string issue_id PK "7-Char Issue ID (IS50001)"
        string student_id FK "Ref Students.student_id"
        string book_id FK "Ref Books.book_id"
        date issue_date "Date Issued"
        date due_date "15-Day Return Due Date"
        date return_date "Actual Return Date"
        decimal fine "Late Fine Charged (₹10/day)"
    }

    AUDITLOG {
        string transaction_id PK "7-Char Tx ID (TX90001)"
        string type "Transaction Event Type"
        string ref_id "Referenced Entity ID"
        string details "Context & Event Description"
        datetime date_time "Audit Timestamp"
    }

    STUDENT ||--o{ ISSUERECORD : "borrows (1:N)"
    BOOK ||--o{ ISSUERECORD : "is_issued_in (1:N)"
    ADMIN ||--o{ AUDITLOG : "triggers_audit (1:N)"
```

---

## 2. 📑 Database Normalization Justification (Up to 3NF)

### First Normal Form (1NF) — Atomicity & Primary Keys
- **Criteria**: Every column contains atomic (indivisible) values, and no repeating groups exist.
- **Justification**:
  - `students`, `books`, `admins`, `issued_books`, and `transactions` tables contain scalar values only.
  - Multi-valued attributes such as multiple book authors are stored as single composite strings or can be normalized further into an author junction table.
  - Every table possesses a unique 7-character primary key (`student_id`, `book_id`, `admin_id`, `issue_id`, `transaction_id`).

### Second Normal Form (2NF) — Full Functional Dependency
- **Criteria**: Table is in 1NF and all non-key attributes are fully functionally dependent on the primary key (no partial dependencies).
- **Justification**:
  - All tables use single-attribute primary keys (7-character alphanumeric IDs).
  - Therefore, partial dependency on a composite key is structurally impossible.
  - Functional Dependencies ($FD$):
    - `student_id` $\rightarrow$ `{student_name, course, year, created_at}`
    - `book_id` $\rightarrow$ `{title, author, genre, total_copies, available_copies}`
    - `admin_id` $\rightarrow$ `{admin_name, password, role, created_at}`
    - `issue_id` $\rightarrow$ `{student_id, book_id, issue_date, due_date, return_date, fine}`

### Third Normal Form (3NF) — Elimination of Transitive Dependencies
- **Criteria**: Table is in 2NF and no non-key attribute depends transitively on another non-key attribute ($X \rightarrow Y$ implies $X$ is a superkey or $Y$ is a prime attribute).
- **Justification**:
  - In `issued_books`, student details (e.g. `student_name`) and book details (e.g. `title`, `author`) are NOT stored directly. Only foreign keys `student_id` and `book_id` are stored.
  - Joining tables via foreign keys avoids transitive dependencies such as `issue_id` $\rightarrow$ `student_id` $\rightarrow$ `student_name`.
  - Fine calculation (`fine`) is computed dynamically based on `due_date` and `return_date`/`CURDATE()` via stored procedures, maintaining strict 3NF database design.

---

## 3. ⚙️ MySQL Stored Procedures & Triggers Inventory

| Stored Procedure / Function Name | Type | Description |
| :--- | :--- | :--- |
| `add_admin` | Procedure | Registers a new library administrator with bcrypt password hash and logs an `ADD_ADMIN` audit event. |
| `view_admins` | Procedure | Retrieves active admin staff directory excluding raw password hashes. |
| `add_student` | Procedure | Registers a new student record and logs an `ADD_STUDENT` audit event. |
| `update_student` | Procedure | Updates student course and academic year details with audit logging. |
| `delete_student` | Procedure | Removes a student record (cascading issue cleanup via foreign keys). |
| `view_students` | Procedure | Fetches all registered students sorted by Student Roll ID. |
| `search_student` | Procedure | Searches student directory by Roll ID, Full Name, or Course branch keyword. |
| `add_book` | Procedure | Inserts new book catalog title and updates total/available copies. |
| `update_book` | Procedure | Updates book title, author, department genre, and total stock copies. |
| `view_books` | Procedure | Retrieves complete central library book catalog (528 titles). |
| `search_book_by_title` | Procedure | Filters catalog books by Title, Author, Accession ID, or Department. |
| **`issue_book`** | Procedure | Executes transactional book issuance with **`SELECT ... FOR UPDATE` row locking**, max 3-book limit enforcement, 15-day due date calculation, and stock decrement. |
| **`return_book`** | Procedure | Processes book returns, calculates late fine inside stored procedure using `DATEDIFF(CURDATE(), due_date) * 10.00`, increments stock, and logs audit event. |
| `renew_book` | Procedure | Extends active issue due date by +7 days for eligible student issues. |
| `view_issued_books` | Procedure | Retrieves circulation registry with dynamic `DATEDIFF` fine calculation and computed status (`ISSUED`, `OVERDUE`, `RETURNED`). |
| `search_issued_books` | Procedure | Keyword search across issued records by Issue ID, Roll ID, Book ID, or Student Name. |
| `system_summary` | Procedure | Aggregates system metrics (Total Students, Total Books, Total Copies, Active Issues, Total Fines Collected). |
| `top_borrowed_books` | Procedure | `GROUP BY` aggregate returning top 5 most borrowed book titles across all departments. |
| `stock_summary` | Procedure | `GROUP BY` summary of total vs available stock copies per department genre. |
| `view_transactions` | Procedure | Returns real-time system audit logs sorted by timestamp descending. |

---

## 4. 🧪 3 Complex SQL Queries for Live DBMS Demonstration

### Query 1: Multi-Table `JOIN` with Status & Dynamic Fine Calculation
*Retrieves all active and overdue book issues, joining `issued_books`, `students`, and `books` tables with calculated overdue days and fine amounts.*

```sql
SELECT 
    i.issue_id AS 'Issue ID',
    s.student_id AS 'Student Roll ID',
    s.student_name AS 'Student Name',
    s.course AS 'Branch / Course',
    b.book_id AS 'Book Accession ID',
    b.title AS 'Book Title',
    i.issue_date AS 'Issue Date',
    i.due_date AS 'Due Date',
    DATEDIFF(CURDATE(), i.due_date) AS 'Days Overdue',
    IF(CURDATE() > i.due_date, DATEDIFF(CURDATE(), i.due_date) * 10.00, 0.00) AS 'Accurate Fine (₹)'
FROM issued_books i
INNER JOIN students s ON i.student_id = s.student_id
INNER JOIN books b ON i.book_id = b.book_id
WHERE i.return_date IS NULL AND CURDATE() > i.due_date
ORDER BY 'Accurate Fine (₹)' DESC;
```

---

### Query 2: `GROUP BY` Aggregate Query — Departmental Book Demand & Circulation Summary
*Aggregates circulation statistics per department genre to identify high-demand academic disciplines.*

```sql
SELECT 
    b.genre AS 'Department / Genre',
    COUNT(DISTINCT b.book_id) AS 'Total Unique Titles',
    SUM(b.total_copies) AS 'Total Stock Copies',
    COUNT(i.issue_id) AS 'Total Issue Transactions',
    SUM(IF(i.return_date IS NULL, 1, 0)) AS 'Currently Borrowed Copies',
    ROUND((COUNT(i.issue_id) / SUM(b.total_copies)) * 100, 2) AS 'Circulation Utilization Rate (%)'
FROM books b
LEFT JOIN issued_books i ON b.book_id = i.book_id
GROUP BY b.genre
HAVING COUNT(i.issue_id) >= 0
ORDER BY Total_Issue_Transactions DESC;
```

---

### Query 3: Stored Procedure Call & Concurrency Row Locking Verification
*Invokes stored procedures for transactional book issuance and return with row locking verification.*

```sql
-- 1. Demonstrate Transactional Book Return Procedure (Fires fine calculation automatically)
CALL return_book('IS50002');

-- 2. Demonstrate Transactional Book Issue Procedure with SELECT ... FOR UPDATE Row Locking
CALL issue_book('IS50099', 'AMR7001', 'BK10001');

-- 3. Execute System Overview Aggregation
CALL system_summary();
```
