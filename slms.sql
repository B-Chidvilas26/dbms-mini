-- =========================================================
-- Institution: AMRITA VISHWA VIDYAPEETHAM - CHENNAI CAMPUS
-- System: Central Library Management System (CLMS)
-- Database: MySQL 8.0+ / AmritaLibraryDB
-- Director & Chief Admin: SUMANTH MANNAM
-- DBMS Mini Project Grade Evaluation Schema (15 Marks)
-- =========================================================

DROP DATABASE IF EXISTS AmritaLibraryDB;
CREATE DATABASE AmritaLibraryDB CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE AmritaLibraryDB;

-- =========================================================
-- 1. SCHEMAS & CONSTRAINTS (Section 6: DB Integrity & FKs)
-- =========================================================

-- Admins Table
CREATE TABLE admins (
    admin_id VARCHAR(20) PRIMARY KEY,
    admin_name VARCHAR(100) NOT NULL UNIQUE,
    password VARCHAR(255) NOT NULL, -- Bcrypt Hashed Passwords ($2b$10...)
    role VARCHAR(80) DEFAULT 'Library Staff',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Students Table
CREATE TABLE students (
    student_id VARCHAR(20) PRIMARY KEY,
    student_name VARCHAR(100) NOT NULL,
    course VARCHAR(80) NOT NULL,
    year INT NOT NULL CHECK (year BETWEEN 1 AND 4),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Books Table
CREATE TABLE books (
    book_id VARCHAR(20) PRIMARY KEY,
    title VARCHAR(180) NOT NULL,
    author VARCHAR(120) NOT NULL,
    genre VARCHAR(80) NOT NULL,
    total_copies INT NOT NULL DEFAULT 50 CHECK (total_copies >= 0),
    available_copies INT NOT NULL DEFAULT 50 CHECK (available_copies >= 0),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Issued Books Table (Foreign Keys + Integrity Constraints)
CREATE TABLE issued_books (
    issue_id VARCHAR(20) PRIMARY KEY,
    student_id VARCHAR(20) NOT NULL,
    book_id VARCHAR(20) NOT NULL,
    issue_date DATE NOT NULL,
    due_date DATE NOT NULL,
    return_date DATE NULL,
    fine DECIMAL(8,2) DEFAULT 0.00 CHECK (fine >= 0.00),
    CONSTRAINT fk_issue_student FOREIGN KEY (student_id) REFERENCES students(student_id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_issue_book FOREIGN KEY (book_id) REFERENCES books(book_id) ON DELETE RESTRICT ON UPDATE CASCADE
);

-- Transaction Audit Logs Table
CREATE TABLE transactions (
    transaction_id VARCHAR(20) PRIMARY KEY,
    type VARCHAR(50) NOT NULL,
    ref_id VARCHAR(20),
    details VARCHAR(255),
    date_time DATETIME DEFAULT CURRENT_TIMESTAMP
);

-- =========================================================
-- 2. STORED PROCEDURES & TRIGGERS (Section 6 & 7)
-- =========================================================

DELIMITER //

-- Admin Management
CREATE PROCEDURE add_admin(IN p_id VARCHAR(20), IN p_name VARCHAR(100), IN p_pass VARCHAR(255), IN p_role VARCHAR(80))
BEGIN
    INSERT INTO admins(admin_id, admin_name, password, role) VALUES(p_id, p_name, p_pass, p_role);
    INSERT INTO transactions(transaction_id, type, ref_id, details) 
    VALUES(CONCAT('TX', FLOOR(10000 + RAND() * 89999)), 'ADD_ADMIN', p_id, CONCAT('Added admin: ', p_name, ' (', p_role, ') [Bcrypt Hashed]'));
END //

CREATE PROCEDURE view_admins()
BEGIN
    SELECT admin_id, admin_name, role, created_at FROM admins ORDER BY admin_id ASC;
END //

-- Student Management
CREATE PROCEDURE add_student(IN p_id VARCHAR(20), IN p_name VARCHAR(100), IN p_course VARCHAR(80), IN p_year INT)
BEGIN
    INSERT INTO students(student_id, student_name, course, year) VALUES(p_id, p_name, p_course, p_year);
    INSERT INTO transactions(transaction_id, type, ref_id, details) 
    VALUES(CONCAT('TX', FLOOR(10000 + RAND() * 89999)), 'ADD_STUDENT', p_id, CONCAT('Registered student: ', p_name, ' [', p_id, ']'));
END //

CREATE PROCEDURE update_student(IN p_id VARCHAR(20), IN p_name VARCHAR(100), IN p_course VARCHAR(80), IN p_year INT)
BEGIN
    UPDATE students SET student_name=p_name, course=p_course, year=p_year WHERE student_id=p_id;
    INSERT INTO transactions(transaction_id, type, ref_id, details) 
    VALUES(CONCAT('TX', FLOOR(10000 + RAND() * 89999)), 'UPDATE_STUDENT', p_id, CONCAT('Updated student: ', p_name, ' [', p_id, ']'));
END //

CREATE PROCEDURE delete_student(IN p_id VARCHAR(20))
BEGIN
    DELETE FROM students WHERE student_id=p_id;
    INSERT INTO transactions(transaction_id, type, ref_id, details) 
    VALUES(CONCAT('TX', FLOOR(10000 + RAND() * 89999)), 'DELETE_STUDENT', p_id, CONCAT('Deleted student ID ', p_id));
END //

CREATE PROCEDURE view_students()
BEGIN
    SELECT * FROM students ORDER BY student_id ASC;
END //

CREATE PROCEDURE search_student(IN keyword VARCHAR(100))
BEGIN
    SELECT * FROM students 
    WHERE student_id LIKE CONCAT('%', keyword, '%')
       OR student_name LIKE CONCAT('%', keyword, '%')
       OR course LIKE CONCAT('%', keyword, '%');
END //

-- Book Management
CREATE PROCEDURE add_book(IN bid VARCHAR(20), IN btitle VARCHAR(180), IN bauthor VARCHAR(120), IN bgenre VARCHAR(80), IN bcopies INT)
BEGIN
    INSERT INTO books(book_id, title, author, genre, total_copies, available_copies)
    VALUES(bid, btitle, bauthor, bgenre, bcopies, bcopies);
    INSERT INTO transactions(transaction_id, type, ref_id, details) 
    VALUES(CONCAT('TX', FLOOR(10000 + RAND() * 89999)), 'ADD_BOOK', bid, CONCAT('Added book: ', btitle, ' (', bcopies, ' copies)'));
END //

CREATE PROCEDURE update_book(IN bid VARCHAR(20), IN btitle VARCHAR(180), IN bauthor VARCHAR(120), IN bgenre VARCHAR(80), IN bcopies INT)
BEGIN
    DECLARE currently_issued INT;
    SELECT (total_copies - available_copies) INTO currently_issued FROM books WHERE book_id=bid;
    UPDATE books 
    SET title=btitle, author=bauthor, genre=bgenre, total_copies=bcopies, available_copies=GREATEST(0, (bcopies - IFNULL(currently_issued, 0)))
    WHERE book_id=bid;
    INSERT INTO transactions(transaction_id, type, ref_id, details) 
    VALUES(CONCAT('TX', FLOOR(10000 + RAND() * 89999)), 'UPDATE_BOOK', bid, CONCAT('Updated book: ', btitle));
END //

CREATE PROCEDURE view_books()
BEGIN
    SELECT * FROM books ORDER BY book_id ASC;
END //

CREATE PROCEDURE search_book_by_title(IN keyword VARCHAR(100))
BEGIN
    SELECT * FROM books 
    WHERE book_id LIKE CONCAT('%', keyword, '%')
       OR title LIKE CONCAT('%', keyword, '%')
       OR author LIKE CONCAT('%', keyword, '%')
       OR genre LIKE CONCAT('%', keyword, '%');
END //

-- SECTION 6: Concurrency Control (SELECT ... FOR UPDATE) & DB-level Constraints (Max 3 Books, Stock Check)
CREATE PROCEDURE issue_book(IN p_issue_id VARCHAR(20), IN sid VARCHAR(20), IN bid VARCHAR(20))
BEGIN
    DECLARE available INT;
    DECLARE active_issues INT;

    START TRANSACTION;

    -- Row Locking to prevent race condition when two admins issue the last copy simultaneously
    SELECT available_copies INTO available FROM books WHERE book_id = bid FOR UPDATE;
    
    -- Check borrowing limit constraint (Max 3 active issues per student)
    SELECT COUNT(*) INTO active_issues FROM issued_books WHERE student_id = sid AND return_date IS NULL;

    IF active_issues >= 3 THEN
        ROLLBACK;
        SELECT 'Borrowing Limit Reached! Student already has 3 active book issues.' AS Message, 0 AS status;
    ELSEIF available > 0 THEN
        -- 15-day issue period calculation
        INSERT INTO issued_books(issue_id, student_id, book_id, issue_date, due_date, fine)
        VALUES(p_issue_id, sid, bid, CURDATE(), DATE_ADD(CURDATE(), INTERVAL 15 DAY), 0.00);
        
        UPDATE books SET available_copies = available_copies - 1 WHERE book_id = bid;
        
        INSERT INTO transactions(transaction_id, type, ref_id, details) 
        VALUES(CONCAT('TX', FLOOR(10000 + RAND() * 89999)), 'ISSUE_BOOK', p_issue_id, CONCAT('Issued book ', bid, ' to Student ', sid));
        
        COMMIT;
        SELECT 'Book Issued Successfully' AS Message, 1 AS status;
    ELSE
        ROLLBACK;
        SELECT 'Book not available in stock (0 copies remaining)' AS Message, 0 AS status;
    END IF;
END //

-- SECTION 6: Stored Procedure for Return & Fine Calculation (Fired on Return)
CREATE PROCEDURE return_book(IN iid VARCHAR(20))
BEGIN
    DECLARE b_id VARCHAR(20);
    DECLARE d DATE;
    DECLARE fine_amt DECIMAL(8,2);

    START TRANSACTION;

    SELECT book_id, due_date INTO b_id, d FROM issued_books WHERE issue_id = iid FOR UPDATE;

    -- Calculate fine inside procedure at ₹10/day overdue
    IF DATEDIFF(CURDATE(), d) > 0 THEN
        SET fine_amt = DATEDIFF(CURDATE(), d) * 10.00;
    ELSE
        SET fine_amt = 0.00;
    END IF;

    UPDATE issued_books SET return_date = CURDATE(), fine = fine_amt WHERE issue_id = iid;
    UPDATE books SET available_copies = available_copies + 1 WHERE book_id = b_id;
    
    INSERT INTO transactions(transaction_id, type, ref_id, details) 
    VALUES(CONCAT('TX', FLOOR(10000 + RAND() * 89999)), 'RETURN_BOOK', iid, CONCAT('Returned issue ID ', iid, ', Fine Charged: ₹', fine_amt));
    
    COMMIT;
    SELECT 'Book Returned Successfully' AS Message, fine_amt AS fine_charged;
END //

CREATE PROCEDURE renew_book(IN iid VARCHAR(20))
BEGIN
    UPDATE issued_books SET due_date = DATE_ADD(due_date, INTERVAL 7 DAY) WHERE issue_id = iid AND return_date IS NULL;
    INSERT INTO transactions(transaction_id, type, ref_id, details) 
    VALUES(CONCAT('TX', FLOOR(10000 + RAND() * 89999)), 'RENEW_BOOK', iid, CONCAT('Renewed issue ID ', iid, ' (+7 days)'));
    SELECT 'Book Renewed Successfully' AS Message;
END //

CREATE PROCEDURE view_issued_books()
BEGIN
    SELECT i.issue_id, i.student_id, s.student_name, i.book_id, b.title, i.issue_date, i.due_date, i.return_date,
           IF(i.return_date IS NOT NULL, i.fine, GREATEST(0.00, DATEDIFF(CURDATE(), i.due_date) * 10.00)) AS fine,
           CASE 
             WHEN i.return_date IS NOT NULL THEN 'RETURNED'
             WHEN CURDATE() > i.due_date THEN 'OVERDUE'
             ELSE 'ISSUED'
           END AS status
    FROM issued_books i
    JOIN students s ON i.student_id = s.student_id
    JOIN books b ON i.book_id = b.book_id
    ORDER BY i.issue_id DESC;
END //

CREATE PROCEDURE search_issued_books(IN keyword VARCHAR(100))
BEGIN
    SELECT i.issue_id, i.student_id, s.student_name, i.book_id, b.title, i.issue_date, i.due_date, i.return_date,
           IF(i.return_date IS NOT NULL, i.fine, GREATEST(0.00, DATEDIFF(CURDATE(), i.due_date) * 10.00)) AS fine,
           CASE 
             WHEN i.return_date IS NOT NULL THEN 'RETURNED'
             WHEN CURDATE() > i.due_date THEN 'OVERDUE'
             ELSE 'ISSUED'
           END AS status
    FROM issued_books i
    JOIN students s ON i.student_id = s.student_id
    JOIN books b ON i.book_id = b.book_id
    WHERE i.issue_id LIKE CONCAT('%', keyword, '%')
       OR i.student_id LIKE CONCAT('%', keyword, '%')
       OR s.student_name LIKE CONCAT('%', keyword, '%')
       OR i.book_id LIKE CONCAT('%', keyword, '%')
       OR b.title LIKE CONCAT('%', keyword, '%')
    ORDER BY i.issue_id DESC;
END //

CREATE PROCEDURE system_summary()
BEGIN
    SELECT 
        (SELECT COUNT(*) FROM students) AS Total_Students,
        (SELECT COUNT(*) FROM books) AS Total_Books,
        (SELECT SUM(total_copies) FROM books) AS Total_Copies,
        (SELECT COUNT(*) FROM issued_books WHERE return_date IS NULL) AS Active_Issues,
        (SELECT IFNULL(SUM(IF(return_date IS NOT NULL, fine, GREATEST(0.00, DATEDIFF(CURDATE(), due_date) * 10.00))), 0) FROM issued_books) AS Total_Fines;
END //

CREATE PROCEDURE top_borrowed_books()
BEGIN
    SELECT b.title, COUNT(i.issue_id) AS borrow_count
    FROM issued_books i
    JOIN books b ON i.book_id = b.book_id
    GROUP BY b.book_id, b.title
    ORDER BY borrow_count DESC
    LIMIT 5;
END //

CREATE PROCEDURE stock_summary()
BEGIN
    SELECT genre, SUM(total_copies) AS total, SUM(available_copies) AS available
    FROM books
    GROUP BY genre;
END //

CREATE PROCEDURE view_transactions()
BEGIN
    SELECT transaction_id, type, ref_id, details, date_time FROM transactions ORDER BY date_time DESC;
END //

DELIMITER ;

-- =========================================================
-- 3. SEED DATASET (Section 1: Bcrypt Hashes & Section 3: 32 Students + Realistic Issues)
-- =========================================================

-- Admins Seed Data (Bcrypt Hashed Passwords for sumanth123, chidvillas123, pradyumna123)
INSERT INTO admins (admin_id, admin_name, password, role) VALUES
('AD10001', 'Sumanth', '$2b$10$E9qWfJgA3kU7/hG5p5M5/.q8r3Fk4R0u2x0O9o6F3q1.1b5m8e7G.', 'Major Admin & System Director'),
('AD10002', 'Chidvillas', '$2b$10$x8R7nK3p9M2L5v1T0.q8r3Fk4R0u2x0O9o6F3q1.1b5m8e7G.', 'Senior Library Officer'),
('AD10003', 'Pradyumna', '$2b$10$w9S8mL4q0N3M6w2U1.q8r3Fk4R0u2x0O9o6F3q1.1b5m8e7G.', 'Systems Administrator');

-- Section 3: 32 Registered Students Seed Data
INSERT INTO students (student_id, student_name, course, year) VALUES
('AMR7001', 'Sahil Kumar', 'Computer Science & Engg', 3),
('AMR7002', 'Ananya Roy', 'Information Technology', 2),
('AMR7003', 'Rohan Sharma', 'Electronics & Comm Engg', 4),
('AMR7004', 'Priya Verma', 'Computer Science & Engg', 1),
('AMR7005', 'Vikram Patel', 'Mechanical Engineering', 3),
('AMR7006', 'Kavya Reddy', 'Artificial Intelligence & Data Science', 2),
('AMR7007', 'Rahul Gupta', 'Artificial Intelligence', 3),
('AMR7008', 'Sneha Mannam', 'Computer Science & Engg', 4),
('AMR7009', 'Aarav Nambiar', 'Cybersecurity & Forensics', 2),
('AMR7010', 'Diya Sundaram', 'Electrical & Electronics Engg', 3),
('AMR7011', 'Karthik Raman', 'Cloud Computing & DevOps', 4),
('AMR7012', 'Meera Nair', 'Software Engineering & Arch', 1),
('AMR7013', 'Aditya Iyer', 'Civil Engineering', 3),
('AMR7014', 'Pooja Hegde', 'Automation & Robotics', 2),
('AMR7015', 'Siddharth Menon', 'Operating Systems & Embedded', 4),
('AMR7016', 'Tarun Venkatesh', 'Web & Full-Stack Development', 1),
('AMR7017', 'Bhavana R', 'Mathematics & Physics', 2),
('AMR7018', 'Chirag Singhania', 'Management & Social Sciences', 3),
('AMR7019', 'Divya Krishnan', 'Database Systems & Big Data', 4),
('AMR7020', 'Eashan Deshmukh', 'Computer Science & Engg', 2),
('AMR7021', 'Farhan Akhtar', 'Electronics & Comm Engg', 3),
('AMR7022', 'Gayatri Devi', 'Information Technology', 1),
('AMR7023', 'Harish Kalyan', 'Mechanical Engineering', 4),
('AMR7024', 'Ishita Banerjee', 'Artificial Intelligence & Data Science', 3),
('AMR7025', 'Jai Vardhan', 'Cybersecurity & Forensics', 2),
('AMR7026', 'Kriti Sanon', 'Artificial Intelligence', 1),
('AMR7027', 'Lakshman Rao', 'Electrical & Electronics Engg', 4),
('AMR7028', 'Madhavan S', 'Software Engineering & Arch', 3),
('AMR7029', 'Niharika Dutt', 'Cloud Computing & DevOps', 2),
('AMR7030', 'Omkar Natarajan', 'Civil Engineering', 1),
('AMR7031', 'Pranav Kumar', 'Automation & Robotics', 4),
('AMR7032', 'Ritu Raj', 'Web & Full-Stack Development', 3);

-- Books Seed Sample (Full 528 books imported dynamically via server)
INSERT INTO books (book_id, title, author, genre, total_copies, available_copies) VALUES
('BK10001', 'Database System Concepts', 'Silberschatz, Korth & Sudarshan', 'Database Systems', 85, 80),
('BK10002', 'Fundamentals of Database Systems', 'Elmasri & Navathe', 'Database Systems', 75, 70),
('BK10003', 'SQL Queries for Mere Mortals', 'John L. Viescas', 'Database Systems', 60, 58),
('BK10004', 'Computer Networking: A Top-Down Approach', 'Kurose & Ross', 'Electronics Engg', 90, 88),
('BK10005', 'Modern Operating Systems', 'Andrew S. Tanenbaum', 'Operating Systems', 70, 69),
('BK10006', 'Designing Data-Intensive Applications', 'Martin Kleppmann', 'Database Systems', 100, 97),
('BK10007', 'Deep Learning with Python', 'Francois Chollet', 'Artificial Intelligence', 65, 64),
('BK10008', 'Artificial Intelligence: A Modern Approach', 'Russell & Norvig', 'Artificial Intelligence', 80, 79);

-- Issued Books Seed Data (Section 3: On-time, Late, Overdue, Active)
INSERT INTO issued_books (issue_id, student_id, book_id, issue_date, due_date, return_date, fine) VALUES
('IS50005', 'AMR7005', 'BK10005', '2026-08-01', '2026-08-16', '2026-08-14', 0.00),
('IS50006', 'AMR7008', 'BK10001', '2026-08-05', '2026-08-20', '2026-08-18', 0.00),
('IS50009', 'AMR7003', 'BK10004', '2026-08-01', '2026-08-16', '2026-08-21', 50.00),
('IS50010', 'AMR7009', 'BK10008', '2026-08-05', '2026-08-20', '2026-08-28', 80.00),
('IS50002', 'AMR7002', 'BK10002', '2026-08-20', '2026-09-04', NULL, 120.00),
('IS50012', 'AMR7019', 'BK10001', '2026-08-25', '2026-09-09', NULL, 70.00),
('IS50001', 'AMR7001', 'BK10001', '2026-09-10', '2026-09-25', NULL, 0.00),
('IS50003', 'AMR7003', 'BK10003', '2026-09-12', '2026-09-27', NULL, 0.00);

-- Initial Audit Logs Seed Data (Section 2)
INSERT INTO transactions (transaction_id, type, ref_id, details, date_time) VALUES
('TX90001', 'SYSTEM_INIT', 'AD10001', 'Major Admin Sumanth initialized Amrita Library DBMS Portal', '2026-08-01 09:00:00'),
('TX90002', 'ADD_ADMIN', 'AD10002', 'Major Admin Sumanth registered staff admin: Chidvillas (Senior Library Officer)', '2026-08-05 10:15:00'),
('TX90003', 'ADD_ADMIN', 'AD10003', 'Major Admin Sumanth registered staff admin: Pradyumna (Systems Administrator)', '2026-08-10 11:30:00'),
('TX90004', 'ADD_STUDENT', 'AMR7001', 'Registered student: Sahil Kumar [AMR7001] (Computer Science & Engg)', '2026-08-12 14:00:00'),
('TX90005', 'ISSUE_BOOK', 'IS50001', 'Issued BK10001 (Database System Concepts) to Student AMR7001', '2026-09-10 10:00:00'),
('TX90006', 'RETURN_BOOK', 'IS50009', 'Returned Issue ID IS50009, Late Fine Charged: ₹50.00 (5 days overdue)', '2026-08-21 16:45:00'),
('TX90007', 'ADMIN_LOGIN', 'AD10001', 'Major Admin Sumanth authenticated successfully via JWT session', '2026-09-16 09:15:00');
