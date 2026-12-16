# Smart Library Management System (SLMS) 📚
### Professional DBMS Mini Project & Full-Stack Web Application
**Author:** NAGARAMPALLI SARVAN KUMAR  
**Database:** MySQL Server 8.0+ / SmartLibraryDB  
**Tech Stack:** Node.js, Express.js, MySQL (mysql2 driver), HTML5, CSS3 Glassmorphism, JavaScript, Chart.js  
**Live Demo:** [dbms-mini-two.vercel.app](https://dbms-mini-two.vercel.app/)

---

## 🌟 Overview

The **Smart Library Management System (SLMS)** is a complete full-stack database management system project. It bridges a modern web interface with a robust MySQL database architecture featuring **30+ Stored Procedures**, automated fine calculation, transaction audit logs, and real-time dashboard analytics.

---

## 📁 Project Structure

```
dbms mini/
├── server.js               # Node.js + Express backend with MySQL & Stored Procedure integration
├── package.json            # Project configuration & npm dependencies
├── .env                    # Database & Server environment configuration
├── .env.example            # Environment template
├── slms.sql                # Complete MySQL Database Script (Tables, Procedures, Triggers & Sample Data)
├── public/                 # Web Application Frontend
│   ├── index.html          # Professional Dashboard & Management Portal UI
│   ├── css/
│   │   └── style.css       # Next-gen Glassmorphism & Modern Styling
│   └── js/
│       └── app.js          # REST API integration, reactive UI & Chart.js analytics
└── README.md               # Step-by-step VS Code setup & Viva presentation guide
```

---

## 🚀 Quick Start Guide (Running in VS Code)

### Step 1: Open Project in VS Code
1. Open **Visual Studio Code**.
2. Go to `File` ➔ `Open Folder...` and select `dbms mini`.
3. Open the integrated terminal (`Ctrl + ~` or `Terminal` ➔ `New Terminal`).

### Step 2: Install Dependencies
In the VS Code terminal, run:
```bash
npm install
```

### Step 3: Run the Application
In the terminal, run:
```bash
npm start
```

Or for development auto-reload mode:
```bash
npm run dev
```

### Step 4: Open in Browser
Open your browser and navigate to:
👉 **`http://localhost:3000`**

> ⚡ **Zero-Setup Mode**: If you haven't set up MySQL Server yet, the application automatically runs using its built-in simulated DBMS engine, so you can test all features **immediately** in VS Code!

---

## 🗄️ Setting Up Real MySQL Database (Optional / For Final Viva)

To connect the application to your local MySQL Server instance:

### Step 1: Execute `slms.sql` in MySQL
Using **MySQL Workbench**:
1. Open MySQL Workbench and connect to your MySQL Server.
2. Click `File` ➔ `Open SQL Script...`
3. Select `slms.sql` from your project folder.
4. Click the ⚡ **Execute (Lightning Bolt)** icon to create `SmartLibraryDB` tables, procedures, and seed data.

Or using **MySQL Command Line Client**:
```sql
mysql -u root -p < slms.sql
```

### Step 2: Update `.env` File
Open `.env` in VS Code and set your MySQL password and details:
```env
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=SmartLibraryDB
DB_PORT=3306
PORT=3000
```

Restart your server (`Ctrl + C` then `npm start`), and the badge will display **`MySQL Connected: SmartLibraryDB`**!

---

## 📊 MySQL Stored Procedures Implemented

| Category | Stored Procedure Name | Description |
| :--- | :--- | :--- |
| **Admin** | `check_admin_login(name, pass)` | Validates admin credentials |
| **Admin** | `add_admin(name, pass)` | Registers new administrator |
| **Students** | `add_student(name, course, year)` | Registers a student |
| **Students** | `view_students()` | Lists all registered students |
| **Students** | `search_student(keyword)` | Searches student by name or course |
| **Students** | `update_student(...)` / `delete_student(id)` | Updates or removes student record |
| **Books** | `add_book(title, author, genre, total)` | Adds new book title to inventory |
| **Books** | `view_books()` | Returns book catalog |
| **Books** | `search_book_by_title(keyword)` | Instant search by title |
| **Books** | `search_book_by_author(keyword)` | Instant search by author |
| **Issue/Return** | `issue_book(student_id, book_id)` | Checks availability, sets due date (+15 days), updates stock, logs transaction |
| **Issue/Return** | `return_book(issue_id)` | Calculates fine (₹10/day), updates return date, restores stock |
| **Issue/Return** | `renew_book(issue_id)` | Extends due date (+7 days) |
| **Analytics** | `system_summary()` | Returns Total Students, Total Books, Active Issues, Total Fines |
| **Analytics** | `top_borrowed_books()` | Retrieves top 5 most popular books |
| **Analytics** | `overdue_books()` | Lists all overdue books with calculated fine estimates |
| **Audit** | `view_transactions()` | Audits system actions with timestamps |

---

## 🎯 Key Features

- 💎 **Modern Glassmorphism UI**: High-contrast Dark/Light theme toggle with smooth CSS animations.
- ⚡ **Real-Time Interactive Dashboard**: Visual analytics with Chart.js showing top borrowed books and genre breakdown.
- 🔍 **Instant Search & Filtering**: Instant search across titles, authors, and student names.
- 💰 **Automated Late Fine System**: ₹10/day late fee calculation powered by MySQL `DATEDIFF()` logic.
- 📜 **Full Transaction Audit Trail**: Every add, delete, issue, and return action is logged into the `transactions` table.

---

## 🎓 Mini Project Presentation & Viva Tips

1. **Demonstrate Dashboard Statistics**: Highlight `system_summary()` procedure call updating the stat cards.
2. **Demonstrate Book Issue & Return Workflow**:
   - Issue a book to a student. Notice available copies decrement from 6 to 5.
   - Show how the transaction appears in the **Audit Transactions** tab.
3. **Show SQL Code**:
   - Open `slms.sql` in VS Code to explain `DELIMITER //`, stored procedure parameters, and triggers.
