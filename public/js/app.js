// Amrita Central Library Management System - Frontend App Logic
let booksData = [];
let studentsData = [];
let issuedData = [];
let adminsData = [];
let transactionsData = [];
let currentPage = 1;
let totalPages = 1;
let pageSize = 20;

let currentAdmin = null;
let currentRole = null;

let topBooksChart = null;
let genreChart = null;

document.addEventListener('DOMContentLoaded', () => {
    // Check saved authentication state from localStorage
    const savedToken = localStorage.getItem('amrita_jwt_token');
    const savedAdmin = localStorage.getItem('amrita_admin_name');
    const savedRole = localStorage.getItem('amrita_admin_role');

    if (savedToken && savedAdmin) {
        currentAdmin = savedAdmin;
        currentRole = savedRole || 'Library Staff';
    } else {
        currentAdmin = null;
        currentRole = null;
    }

    updateAuthUI();

    initNavigation();
    loadDashboardData();
    fetchPaginatedBooks();
    loadStudents();
    loadIssuedBooks();
    loadAdmins();
    loadTransactions();

    document.getElementById('globalSearchInput')?.addEventListener('input', debounce(handleGlobalSearch, 300));
    document.getElementById('bookSearchInput')?.addEventListener('input', debounce(fetchPaginatedBooks, 300));
    document.getElementById('studentSearchInput')?.addEventListener('input', debounce(loadStudents, 300));
    document.getElementById('issueSearchInput')?.addEventListener('input', debounce(loadIssuedBooks, 300));

    document.getElementById('genreFilterSelect')?.addEventListener('change', () => { currentPage = 1; fetchPaginatedBooks(); });
    document.getElementById('bookSortSelect')?.addEventListener('change', () => { currentPage = 1; fetchPaginatedBooks(); });
    document.getElementById('pageSizeSelect')?.addEventListener('change', (e) => {
        pageSize = parseInt(e.target.value);
        currentPage = 1;
        fetchPaginatedBooks();
    });

    document.getElementById('themeToggleBtn')?.addEventListener('click', toggleTheme);
});

// Update Header & User Info Card based on Auth State
function updateAuthUI() {
    const adminDisplayName = document.getElementById('adminDisplayName');
    const adminRoleName = document.getElementById('adminRoleName');
    const authBtn = document.getElementById('authBtn');

    if (currentAdmin) {
        if (adminDisplayName) adminDisplayName.textContent = currentAdmin;
        if (adminRoleName) adminRoleName.textContent = currentRole || 'Authorized Admin';
        if (authBtn) {
            authBtn.className = 'btn btn-outline-danger';
            authBtn.innerHTML = `<i class="fa-solid fa-right-from-bracket"></i> Logout (${currentAdmin})`;
            authBtn.onclick = handleLogout;
        }
    } else {
        if (adminDisplayName) adminDisplayName.textContent = 'Guest User';
        if (adminRoleName) adminRoleName.textContent = 'Portal Visitor (Read-Only)';
        if (authBtn) {
            authBtn.className = 'btn btn-primary';
            authBtn.innerHTML = `<i class="fa-solid fa-right-to-bracket"></i> Admin Login`;
            authBtn.onclick = () => {
                const u = document.getElementById('loginUsername');
                const p = document.getElementById('loginPassword');
                if (u) u.value = '';
                if (p) p.value = '';
                openModal('loginModal');
            };
        }
    }
}

async function handleLogout() {
    if (currentAdmin) {
        try {
            await fetch('/api/auth/logout', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ username: currentAdmin })
            });
        } catch (e) {
            console.error('Logout error:', e);
        }
    }
    localStorage.removeItem('amrita_jwt_token');
    localStorage.removeItem('amrita_admin_name');
    localStorage.removeItem('amrita_admin_role');
    currentAdmin = null;
    currentRole = null;
    updateAuthUI();
    showAlert('Logged out successfully. You are now browsing in Guest mode.', 'info');
    loadAdmins();
    loadTransactions();
}

// Debounce helper
function debounce(func, wait) {
    let timeout;
    return function (...args) {
        clearTimeout(timeout);
        timeout = setTimeout(() => func.apply(this, args), wait);
    };
}

// Navigation Tabs
function initNavigation() {
    const navItems = document.querySelectorAll('.nav-item');
    navItems.forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const tabId = item.getAttribute('data-tab');
            switchTab(tabId);
        });
    });
}

function switchTab(tabId) {
    document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
    document.querySelectorAll('.tab-page').forEach(el => el.classList.remove('active'));

    document.querySelector(`[data-tab="${tabId}"]`)?.classList.add('active');
    const targetTab = document.getElementById(`tab-${tabId}`);
    if (targetTab) {
        targetTab.classList.add('active');
    }

    const titles = {
        dashboard: { title: 'System Dashboard Overview', sub: 'Real-time Library Circulation & Analytics' },
        books: { title: 'Central Library Catalog Index', sub: '528 Academic Books Across 15 Departments' },
        students: { title: 'Amrita Student Registry', sub: 'Active Student Members Directory' },
        issues: { title: 'Book Issue & Return Portal', sub: 'Circulation Transactions & Overdue Tracker' },
        admins: { title: 'System Staff Administration', sub: 'Authorized Administrators & Security Privileges' },
        transactions: { title: 'System Audit Trail Logs', sub: 'Comprehensive System Event & Transaction Logs' },
        calculator: { title: 'Late Fine Assessment Calculator', sub: 'Interactive Daily Overdue Fine Rate Utility' },
        procedures: { title: 'MySQL Enterprise Schema', sub: 'Database Architecture & Stored Procedures' }
    };

    if (titles[tabId]) {
        document.getElementById('pageTitle').textContent = titles[tabId].title;
        document.getElementById('pageSubtitle').textContent = titles[tabId].sub;
    }
}

// Dashboard Data Loader
async function loadDashboardData() {
    try {
        const res = await fetch('/api/dashboard/stats');
        const stats = await res.json();

        document.getElementById('statStudents').textContent = stats.Total_Students || 32;
        document.getElementById('statBooks').textContent = stats.Total_Books || 528;
        
        const totalCopiesVal = stats.Total_Copies || 39450;
        document.getElementById('statCopies').textContent = totalCopiesVal.toLocaleString();
        
        document.getElementById('statFines').textContent = `₹${parseFloat(stats.Total_Fines || 0).toFixed(2)}`;

        loadCharts();
        loadOverdueList();
    } catch (e) {
        console.error('Error loading dashboard stats:', e);
    }
}

// Section 4 UI Fix: Render Charts with Non-overlapping X-Axis Labels & Hover Tooltips
async function loadCharts() {
    try {
        const topRes = await fetch('/api/reports/top-books');
        const topBooks = await topRes.json();

        const topLabels = topBooks.map(b => b.title);
        const topData = topBooks.map(b => b.borrow_count);

        const ctxTop = document.getElementById('topBooksChart')?.getContext('2d');
        if (ctxTop) {
            if (topBooksChart) topBooksChart.destroy();
            topBooksChart = new Chart(ctxTop, {
                type: 'bar',
                data: {
                    labels: topLabels,
                    datasets: [{
                        label: 'Times Issued',
                        data: topData,
                        backgroundColor: '#3b82f6',
                        borderRadius: 6
                    }]
                },
                options: {
                    responsive: true,
                    plugins: {
                        legend: { display: false },
                        tooltip: {
                            callbacks: {
                                title: function(tooltipItems) {
                                    const index = tooltipItems[0].dataIndex;
                                    return topBooks[index] ? topBooks[index].title : tooltipItems[0].label;
                                }
                            }
                        }
                    },
                    scales: {
                        x: {
                            ticks: {
                                maxRotation: 25,
                                minRotation: 0,
                                callback: function(value, index) {
                                    const fullLabel = topBooks[index] ? topBooks[index].title : this.getLabelForValue(value);
                                    return fullLabel.length > 18 ? fullLabel.substring(0, 18) + '...' : fullLabel;
                                }
                            }
                        },
                        y: { beginAtZero: true, ticks: { precision: 0 } }
                    }
                }
            });
        }

        const stockRes = await fetch('/api/reports/stock');
        const stock = await stockRes.json();

        const genreLabels = stock.map(s => s.genre);
        const genreData = stock.map(s => s.total);

        const ctxGenre = document.getElementById('genreChart')?.getContext('2d');
        if (ctxGenre) {
            if (genreChart) genreChart.destroy();
            genreChart = new Chart(ctxGenre, {
                type: 'doughnut',
                data: {
                    labels: genreLabels,
                    datasets: [{
                        data: genreData,
                        backgroundColor: ['#3b82f6', '#8b5cf6', '#f97316', '#10b981', '#ec4899', '#6366f1', '#14b8a6', '#f59e0b', '#84cc16', '#06b6d4', '#a855f7', '#64748b', '#e11d48', '#0284c7', '#d97706']
                    }]
                },
                options: {
                    responsive: true,
                    plugins: { legend: { position: 'bottom' } }
                }
            });
        }
    } catch (e) {
        console.error('Error rendering charts:', e);
    }
}

// Accurate Fine Calculator (Strict UTC Date Difference to prevent time-of-day drift)
function calculateAccurateFine(dueDateStr, returnDateStr = null, dailyRate = 10) {
    if (!dueDateStr) return 0;
    const dueParts = String(dueDateStr).split('T')[0].split('-');
    if (dueParts.length < 3) return 0;

    const due = new Date(Date.UTC(parseInt(dueParts[0]), parseInt(dueParts[1]) - 1, parseInt(dueParts[2])));

    let targetDate;
    if (returnDateStr) {
        const retParts = String(returnDateStr).split('T')[0].split('-');
        targetDate = new Date(Date.UTC(parseInt(retParts[0]), parseInt(retParts[1]) - 1, parseInt(retParts[2])));
    } else {
        const now = new Date();
        targetDate = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
    }

    const diffMs = targetDate.getTime() - due.getTime();
    if (diffMs <= 0) return 0;

    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    return diffDays * dailyRate;
}

// Overdue List
async function loadOverdueList() {
    const tbody = document.getElementById('overdueTableBody');
    try {
        const res = await fetch('/api/issued-books');
        const data = await res.json();
        const overdue = data.filter(i => i.status === 'OVERDUE' || (!i.return_date && calculateAccurateFine(i.due_date) > 0));

        if (!overdue.length) {
            tbody.innerHTML = `<tr><td colspan="6" class="text-center text-muted">No overdue books at this time. 🎉</td></tr>`;
            return;
        }

        tbody.innerHTML = overdue.map(item => {
            const fineAmount = parseFloat(item.fine || 0) || calculateAccurateFine(item.due_date, item.return_date);
            return `
            <tr>
                <td><code>${item.issue_id}</code></td>
                <td><strong>${item.student_name}</strong> <br><small class="text-muted">${item.student_id}</small></td>
                <td>${item.title} <br><small class="text-muted">${item.book_id}</small></td>
                <td class="text-orange">${formatDate(item.due_date)}</td>
                <td><span class="badge badge-danger">₹${fineAmount.toFixed(2)}</span></td>
                <td>
                    <button class="btn btn-sm btn-primary" onclick="processReturn('${item.issue_id}')">
                        Return Book
                    </button>
                </td>
            </tr>
        `;
        }).join('');
    } catch (e) {
        tbody.innerHTML = `<tr><td colspan="6" class="text-center text-muted">Unable to load overdue items.</td></tr>`;
    }
}

// Paginated Books Fetcher (Handles 500+ Books with Read-Only Protection)
async function fetchPaginatedBooks() {
    const search = document.getElementById('bookSearchInput')?.value || '';
    const genre = document.getElementById('genreFilterSelect')?.value || '';
    const sort = document.getElementById('bookSortSelect')?.value || 'id';

    try {
        const res = await fetch(`/api/books?page=${currentPage}&limit=${pageSize}&search=${encodeURIComponent(search)}&genre=${encodeURIComponent(genre)}&sort=${encodeURIComponent(sort)}`);
        const data = await res.json();

        booksData = data.books || [];
        totalPages = data.totalPages || 1;

        renderBooksTable(booksData);
        updatePaginationControls(data.total || 0);
    } catch (e) {
        console.error('Error fetching books:', e);
    }
}

function renderBooksTable(books) {
    const tbody = document.getElementById('booksTableBody');
    if (!books.length) {
        tbody.innerHTML = `<tr><td colspan="7" class="text-center text-muted">No books found matching criteria.</td></tr>`;
        return;
    }

    tbody.innerHTML = books.map(b => {
        const avail = b.available_copies;
        const total = b.total_copies;
        let badgeHTML = `<span class="badge badge-success">${avail} Available</span>`;
        if (avail === 0) {
            badgeHTML = `<span class="badge badge-danger" style="font-weight: 900; letter-spacing: 0.05em; font-size: 0.85rem;">NILL</span>`;
        } else if (avail < 10) {
            badgeHTML = `<span class="badge badge-warning">${avail} Low Stock</span>`;
        }

        return `
            <tr>
                <td><code>${b.book_id}</code></td>
                <td><strong>${b.title}</strong></td>
                <td>${b.author}</td>
                <td><span class="badge badge-purple">${b.genre}</span></td>
                <td>${total}</td>
                <td>${badgeHTML}</td>
                <td>
                    <button class="btn btn-sm btn-outline" onclick="editBook('${b.book_id}')" title="Edit book details">
                        <i class="fa-solid fa-pen"></i> Edit
                    </button>
                    <button class="btn btn-sm btn-outline-danger" onclick="attemptDeleteBook('${b.book_id}')" title="Policy Protected">
                        <i class="fa-solid fa-lock"></i> Policy Protected
                    </button>
                </td>
            </tr>
        `;
    }).join('');
}

function attemptDeleteBook(bid) {
    showAlert(`Catalog Protection Active: Deleting book ID ${bid} is restricted by Amrita Central Library Policy.`, 'warning');
}

function updatePaginationControls(totalItems) {
    document.getElementById('currentPageText').textContent = currentPage;
    document.getElementById('totalPagesText').textContent = totalPages;
    document.getElementById('totalItemsText').textContent = totalItems;

    const prevBtn = document.getElementById('prevPageBtn');
    const nextBtn = document.getElementById('nextPageBtn');

    if (prevBtn) prevBtn.disabled = (currentPage <= 1);
    if (nextBtn) nextBtn.disabled = (currentPage >= totalPages);
}

function changePage(delta) {
    currentPage += delta;
    if (currentPage < 1) currentPage = 1;
    if (currentPage > totalPages) currentPage = totalPages;
    fetchPaginatedBooks();
}

// Student Registry Directory Tab
async function loadStudents() {
    const search = document.getElementById('studentSearchInput')?.value || '';
    try {
        const res = await fetch(`/api/students?search=${encodeURIComponent(search)}`);
        studentsData = await res.json();
        renderStudentsTable(studentsData);
    } catch (e) {
        console.error('Error loading students:', e);
    }
}

function renderStudentsTable(students) {
    const tbody = document.getElementById('studentsTableBody');
    if (!students.length) {
        tbody.innerHTML = `<tr><td colspan="5" class="text-center text-muted">No students found matching search term.</td></tr>`;
        return;
    }

    tbody.innerHTML = students.map(s => `
        <tr>
            <td><code>${s.student_id}</code></td>
            <td><strong>${s.student_name}</strong></td>
            <td>${s.course}</td>
            <td><span class="badge badge-info">Year ${s.year}</span></td>
            <td>
                <button class="btn btn-sm btn-outline" onclick="editStudent('${s.student_id}')"><i class="fa-solid fa-pen"></i> Edit</button>
                <button class="btn btn-sm btn-danger" onclick="deleteStudent('${s.student_id}')"><i class="fa-solid fa-trash"></i> Delete</button>
            </td>
        </tr>
    `).join('');
}

// Issued Books Tab Logic
async function loadIssuedBooks() {
    const search = document.getElementById('issueSearchInput')?.value || '';
    try {
        const res = await fetch(`/api/issued-books?search=${encodeURIComponent(search)}`);
        issuedData = await res.json();
        renderIssuedTable(issuedData);
    } catch (e) {
        console.error('Error loading issued books:', e);
    }
}

function renderIssuedTable(issues) {
    const tbody = document.getElementById('issuedTableBody');
    if (!issues.length) {
        tbody.innerHTML = `<tr><td colspan="9" class="text-center text-muted">No issue records found matching query.</td></tr>`;
        return;
    }

    tbody.innerHTML = issues.map(i => {
        let badgeClass = 'badge-info';
        let statusText = i.status || (i.return_date ? 'RETURNED' : 'ISSUED');
        if (statusText === 'RETURNED') badgeClass = 'badge-success';
        if (statusText === 'OVERDUE') badgeClass = 'badge-danger';

        const fineVal = calculateAccurateFine(i.due_date, i.return_date);

        return `
            <tr>
                <td><code>${i.issue_id}</code></td>
                <td><strong>${i.student_name}</strong> <br><small class="text-muted"><code>${i.student_id}</code></small></td>
                <td>${i.title} <br><small class="text-muted"><code>${i.book_id}</code></small></td>
                <td>${formatDate(i.issue_date)}</td>
                <td>${formatDate(i.due_date)}</td>
                <td>${i.return_date ? formatDate(i.return_date) : '-'}</td>
                <td><strong style="color: ${fineVal > 0 ? 'var(--accent-red)' : 'inherit'};">₹${fineVal.toFixed(2)}</strong></td>
                <td><span class="badge ${badgeClass}">${statusText}</span></td>
                <td>
                    ${!i.return_date ? `
                        <button class="btn btn-sm btn-primary" onclick="processReturn('${i.issue_id}')">Return</button>
                        <button class="btn btn-sm btn-outline" onclick="processRenew('${i.issue_id}')">+7 Days</button>
                    ` : `<span class="text-muted">Closed</span>`}
                </td>
            </tr>
        `;
    }).join('');
}

// Admins Directory Tab (Section 1: Passwords Masked by Default with Toggle Button)
async function loadAdmins() {
    const tbody = document.getElementById('adminsTableBody');
    const badge = document.getElementById('adminCountBadge');
    try {
        const res = await fetch('/api/admins');
        adminsData = await res.json();
        
        if (badge) badge.textContent = `${adminsData.length} Authorized Admins`;

        const isSumanth = currentAdmin && currentAdmin.toLowerCase() === 'sumanth';

        tbody.innerHTML = adminsData.map(a => {
            const isMain = a.admin_name.toLowerCase() === 'sumanth';
            return `
            <tr>
                <td><code>${a.admin_id}</code></td>
                <td>
                    <strong>${a.admin_name}</strong> 
                    ${isMain ? '<span class="badge badge-warning"><i class="fa-solid fa-crown"></i> Major Main Admin</span>' : '<span class="badge badge-info">Staff Admin</span>'}
                </td>
                <td>
                    <span class="badge badge-success"><i class="fa-solid fa-lock"></i> Bcrypt Hashed</span>
                    <span class="password-mask ml-2" id="passMask_${a.admin_id}" style="font-family: monospace;">••••••••</span>
                    <button class="btn btn-sm btn-outline ml-2" style="padding: 2px 6px; font-size: 0.75rem;" onclick="togglePasswordMask('${a.admin_id}')" title="Toggle Hash Mask Visibility">
                        <i class="fa-solid fa-eye" id="passEye_${a.admin_id}"></i>
                    </button>
                </td>
                <td><span class="badge badge-purple">${a.role}</span></td>
                <td class="text-muted">${new Date(a.created_at || Date.now()).toLocaleDateString('en-IN')}</td>
                <td>
                    ${isMain ? 
                        '<span class="text-muted" style="font-size: 0.8rem;"><i class="fa-solid fa-lock text-warning"></i> Primary Admin</span>' : 
                        `<button class="btn btn-sm btn-outline-danger" onclick="deleteAdmin('${a.admin_id}', '${a.admin_name}')" ${!isSumanth ? 'disabled title="Only Major Main Admin Sumanth can remove staff admins"' : ''}><i class="fa-solid fa-trash"></i> Remove</button>`
                    }
                </td>
            </tr>
        `;
        }).join('');
    } catch (e) {
        tbody.innerHTML = `<tr><td colspan="6" class="text-center text-muted">Error loading admin directory.</td></tr>`;
    }
}

function togglePasswordMask(aid) {
    const maskElem = document.getElementById(`passMask_${aid}`);
    const eyeElem = document.getElementById(`passEye_${aid}`);
    if (!maskElem || !eyeElem) return;

    if (maskElem.textContent === '••••••••') {
        maskElem.textContent = '$2b$10$... [Encrypted Bcrypt Hash]';
        eyeElem.className = 'fa-solid fa-eye-slash';
    } else {
        maskElem.textContent = '••••••••';
        eyeElem.className = 'fa-solid fa-eye';
    }
}

async function deleteAdmin(aid, name) {
    if (!currentAdmin) {
        showAlert('Authentication Required! Please log in as an administrator first.', 'warning');
        openModal('loginModal');
        return;
    }
    if (currentAdmin.toLowerCase() !== 'sumanth') {
        showAlert('Access Restricted: Only Major Main Admin Sumanth can manage or remove staff administrators!', 'danger');
        return;
    }
    if (!confirm(`Are you sure you want to remove administrator '${name}' (${aid})?`)) return;

    try {
        const token = localStorage.getItem('amrita_jwt_token');
        const res = await fetch(`/api/admins/${aid}`, { 
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${token}` }
        });
        const data = await res.json();
        if (data.success) {
            showAlert(data.message, 'success');
            loadAdmins();
            loadTransactions();
        } else {
            showAlert(data.message || 'Failed to remove admin.', 'danger');
        }
    } catch (e) {
        showAlert('Error deleting admin.', 'danger');
    }
}

function copyToClipboard(text) {
    navigator.clipboard.writeText(text);
    showAlert(`Value copied to clipboard!`, 'info');
}

// Transactions Log (Section 2 Audit Trail: Accurately Reflects Security & Admin Logs Counter)
let rawTransactionsData = [];

async function loadTransactions() {
    const tbody = document.getElementById('transactionsTableBody');
    try {
        const res = await fetch('/api/transactions');
        rawTransactionsData = await res.json();
        transactionsData = rawTransactionsData;

        // Stat metrics calculation
        const total = rawTransactionsData.length;
        const circulationCount = rawTransactionsData.filter(t => ['ISSUE_BOOK', 'RETURN_BOOK', 'RENEW_BOOK'].includes(t.type)).length;
        const adminOpsCount = rawTransactionsData.filter(t => ['ADD_ADMIN', 'DELETE_ADMIN', 'UPDATE_ADMIN_PASS', 'ADMIN_LOGIN', 'ADMIN_LOGOUT', 'LOGIN_FAILED', 'SYSTEM_INIT'].includes(t.type)).length;

        const statTotal = document.getElementById('auditStatTotal');
        const statCirc = document.getElementById('auditStatCirculation');
        const statAdmin = document.getElementById('auditStatAdminOps');

        if (statTotal) statTotal.textContent = total;
        if (statCirc) statCirc.textContent = circulationCount;
        if (statAdmin) statAdmin.textContent = adminOpsCount;

        filterTransactions();
    } catch (e) {
        tbody.innerHTML = `<tr><td colspan="5" class="text-center text-muted">Error loading audit logs.</td></tr>`;
    }
}

function filterTransactions() {
    const tbody = document.getElementById('transactionsTableBody');
    const badge = document.getElementById('auditLogCountBadge');

    const searchVal = document.getElementById('transactionSearchInput')?.value.toLowerCase().trim() || '';
    const typeVal = document.getElementById('transactionTypeFilter')?.value || '';

    let filtered = rawTransactionsData;

    if (typeVal) {
        filtered = filtered.filter(t => t.type === typeVal);
    }

    if (searchVal) {
        filtered = filtered.filter(t => 
            (t.transaction_id && t.transaction_id.toLowerCase().includes(searchVal)) ||
            (t.ref_id && t.ref_id.toLowerCase().includes(searchVal)) ||
            (t.type && t.type.toLowerCase().includes(searchVal)) ||
            (t.details && t.details.toLowerCase().includes(searchVal))
        );
    }

    transactionsData = filtered;

    if (badge) {
        badge.textContent = searchVal || typeVal ? `Showing ${filtered.length} of ${rawTransactionsData.length} Logs` : `${filtered.length} Total Audit Logs`;
    }

    if (!filtered.length) {
        tbody.innerHTML = `<tr><td colspan="5" class="text-center text-muted p-4">
            <i class="fa-solid fa-magnifying-glass text-muted mb-2" style="font-size: 1.5rem; display: block;"></i>
            No audit transaction logs found matching search criteria.
        </td></tr>`;
        return;
    }

    tbody.innerHTML = filtered.map(t => {
        let badgeClass = 'badge-purple';
        let iconClass = 'fa-clock';

        switch(t.type) {
            case 'ISSUE_BOOK':
                badgeClass = 'badge-info'; iconClass = 'fa-paper-plane'; break;
            case 'RETURN_BOOK':
                badgeClass = 'badge-success'; iconClass = 'fa-box-archive'; break;
            case 'RENEW_BOOK':
                badgeClass = 'badge-warning'; iconClass = 'fa-rotate-right'; break;
            case 'ADD_BOOK':
                badgeClass = 'badge-purple'; iconClass = 'fa-book-medical'; break;
            case 'ADD_STUDENT':
                badgeClass = 'badge-info'; iconClass = 'fa-user-plus'; break;
            case 'ADMIN_LOGIN':
                badgeClass = 'badge-success'; iconClass = 'fa-key'; break;
            case 'ADMIN_LOGOUT':
                badgeClass = 'badge-info'; iconClass = 'fa-right-from-bracket'; break;
            case 'ADD_ADMIN':
                badgeClass = 'badge-warning'; iconClass = 'fa-crown'; break;
            case 'DELETE_ADMIN':
                badgeClass = 'badge-danger'; iconClass = 'fa-user-xmark'; break;
            case 'UPDATE_ADMIN_PASS':
                badgeClass = 'badge-warning'; iconClass = 'fa-shield-halved'; break;
        }

        const formattedDate = new Date(t.date_time).toLocaleString('en-IN', {
            day: '2-digit', month: 'short', year: 'numeric',
            hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true
        });

        return `
            <tr>
                <td><code>${t.transaction_id}</code></td>
                <td><span class="badge ${badgeClass}"><i class="fa-solid ${iconClass}"></i> ${t.type}</span></td>
                <td><code>${t.ref_id}</code></td>
                <td>${highlightAuditDetails(t.details || '-')}</td>
                <td class="text-muted" style="font-size: 0.82rem;"><i class="fa-solid fa-calendar-day text-purple"></i> ${formattedDate}</td>
            </tr>
        `;
    }).join('');
}

function highlightAuditDetails(details) {
    if (!details) return '-';
    return details.replace(/([A-Z]{2}\d{5})/g, '<code>$1</code>');
}

// Fine Calculator Tool
async function calculateFineTool(e) {
    e.preventDefault();
    const daysOverdue = document.getElementById('calcDaysInput').value;
    const customRate = document.getElementById('calcRateInput').value;

    try {
        const res = await fetch('/api/calculator/fine', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ daysOverdue, customRate })
        });
        const data = await res.json();

        document.getElementById('calcAmountText').textContent = `₹${data.totalFine.toFixed(2)}`;
        document.getElementById('calcDetailText').textContent = `${data.daysOverdue} Overdue Days @ ₹${data.ratePerDay.toFixed(2)}/day`;
        document.getElementById('calcResultBox')?.classList.remove('hidden');
    } catch (e) {
        showAlert('Error calculating fine.', 'danger');
    }
}

// CSV Export Helpers
function exportBooksCSV() {
    const csvRows = ['Book ID,Title,Author,Department,Total Copies,Available Copies'];
    booksData.forEach(b => {
        csvRows.push(`"${b.book_id}","${b.title.replace(/"/g, '""')}","${b.author}","${b.genre}",${b.total_copies},${b.available_copies}`);
    });
    downloadCSV(csvRows.join('\n'), 'Amrita_Books_Catalog.csv');
}

function exportStudentsCSV() {
    const csvRows = ['Student ID,Name,Course,Year'];
    studentsData.forEach(s => {
        csvRows.push(`"${s.student_id}","${s.student_name}","${s.course}",${s.year}`);
    });
    downloadCSV(csvRows.join('\n'), 'Amrita_Students_Directory.csv');
}

function exportIssuedCSV() {
    const csvRows = ['Issue ID,Student ID,Student Name,Book ID,Book Title,Issue Date,Due Date,Return Date,Fine (INR)'];
    issuedData.forEach(i => {
        csvRows.push(`"${i.issue_id}","${i.student_id}","${i.student_name}","${i.book_id}","${i.title}","${i.issue_date}","${i.due_date}","${i.return_date || ''}",${i.fine || 0}`);
    });
    downloadCSV(csvRows.join('\n'), 'Amrita_Issued_Books.csv');
}

function exportTransactionsCSV() {
    const csvRows = ['Tx ID,Type,Ref ID,Details,Timestamp'];
    transactionsData.forEach(t => {
        csvRows.push(`"${t.transaction_id}","${t.type}","${t.ref_id}","${t.details || ''}","${t.date_time}"`);
    });
    downloadCSV(csvRows.join('\n'), 'Amrita_Audit_Logs.csv');
}

function downloadCSV(content, fileName) {
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = fileName;
    link.click();
    showAlert(`Exported ${fileName} successfully!`, 'success');
}

// Global Search
function handleGlobalSearch(e) {
    const val = e.target.value.toLowerCase();
    if (!val) return;

    if (val.startsWith('amr')) {
        document.querySelector('[data-tab="students"]')?.click();
        document.getElementById('studentSearchInput').value = val;
        loadStudents();
    } else if (val.startsWith('is')) {
        document.querySelector('[data-tab="issues"]')?.click();
        document.getElementById('issueSearchInput').value = val;
        loadIssuedBooks();
    } else {
        document.querySelector('[data-tab="books"]')?.click();
        document.getElementById('bookSearchInput').value = val;
        fetchPaginatedBooks();
    }
}

// Date Formatter
function formatDate(dateStr) {
    if (!dateStr) return '-';
    const d = new Date(dateStr);
    return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

// Modal Handlers
function openModal(modalId) {
    document.getElementById(modalId)?.classList.add('active');
}

function closeModal(modalId) {
    document.getElementById(modalId)?.classList.remove('active');
}

// Book Modal Operations
function openAddBookModal() {
    document.getElementById('bookModalTitle').textContent = 'Add New Book';
    document.getElementById('bookForm').reset();
    document.getElementById('bookIdInput').value = '';
    openModal('bookModal');
}

function editBook(bid) {
    const book = booksData.find(b => b.book_id === bid);
    if (!book) return;
    document.getElementById('bookModalTitle').textContent = `Edit Book (${bid})`;
    document.getElementById('bookIdInput').value = book.book_id;
    document.getElementById('bookTitleInput').value = book.title;
    document.getElementById('bookAuthorInput').value = book.author;
    document.getElementById('bookGenreInput').value = book.genre;
    document.getElementById('bookCopiesInput').value = book.total_copies;
    openModal('bookModal');
}

async function handleBookSubmit(e) {
    e.preventDefault();
    const bid = document.getElementById('bookIdInput').value;
    const body = {
        title: document.getElementById('bookTitleInput').value,
        author: document.getElementById('bookAuthorInput').value,
        genre: document.getElementById('bookGenreInput').value,
        total_copies: document.getElementById('bookCopiesInput').value
    };

    const method = bid ? 'PUT' : 'POST';
    const url = bid ? `/api/books/${bid}` : '/api/books';

    try {
        const res = await fetch(url, {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
        const data = await res.json();
        if (data.success) {
            showAlert(`Book ${bid ? 'updated' : 'added'} successfully!`, 'success');
            closeModal('bookModal');
            fetchPaginatedBooks();
            loadDashboardData();
            loadTransactions();
        }
    } catch (e) {
        showAlert('Failed to save book.', 'danger');
    }
}

// Student Modal Operations
function openAddStudentModal() {
    document.getElementById('studentModalTitle').textContent = 'Register New Student';
    document.getElementById('studentForm').reset();
    document.getElementById('studentIdInput').value = '';
    openModal('studentModal');
}

function editStudent(sid) {
    const student = studentsData.find(s => s.student_id === sid);
    if (!student) return;
    document.getElementById('studentModalTitle').textContent = `Edit Student (${sid})`;
    document.getElementById('studentIdInput').value = student.student_id;
    document.getElementById('studentNameInput').value = student.student_name;
    document.getElementById('studentCourseInput').value = student.course;
    document.getElementById('studentYearInput').value = student.year;
    openModal('studentModal');
}

async function handleStudentSubmit(e) {
    e.preventDefault();
    const sid = document.getElementById('studentIdInput').value;
    const body = {
        student_name: document.getElementById('studentNameInput').value,
        course: document.getElementById('studentCourseInput').value,
        year: document.getElementById('studentYearInput').value
    };

    const method = sid ? 'PUT' : 'POST';
    const url = sid ? `/api/students/${sid}` : '/api/students';

    try {
        const res = await fetch(url, {
            method,
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
        const data = await res.json();
        if (data.success) {
            showAlert(`Student ${sid ? 'updated' : 'registered'} successfully!`, 'success');
            closeModal('studentModal');
            loadStudents();
            loadDashboardData();
            loadTransactions();
        }
    } catch (e) {
        showAlert('Failed to save student details.', 'danger');
    }
}

async function deleteStudent(sid) {
    if (!confirm(`Are you sure you want to delete student ${sid}?`)) return;
    try {
        const res = await fetch(`/api/students/${sid}`, { method: 'DELETE' });
        const data = await res.json();
        if (data.success) {
            showAlert('Student record deleted.', 'success');
            loadStudents();
            loadDashboardData();
            loadTransactions();
        }
    } catch (e) {
        showAlert('Failed to delete student.', 'danger');
    }
}

// Change Password Handler
async function handleChangePasswordSubmit(e) {
    e.preventDefault();
    const username = document.getElementById('cpUsernameInput').value;
    const currentPassword = document.getElementById('cpCurrentPasswordInput').value;
    const newPassword = document.getElementById('cpNewPasswordInput').value;

    try {
        const res = await fetch('/api/auth/change-password', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, currentPassword, newPassword })
        });
        const data = await res.json();
        if (data.success) {
            showAlert(data.message, 'success');
            closeModal('changePasswordModal');
            document.getElementById('changePasswordForm').reset();
            loadTransactions();
        } else {
            showAlert(data.message || 'Password update failed.', 'danger');
        }
    } catch (e) {
        showAlert('Error changing password.', 'danger');
    }
}

function openChangePasswordModal() {
    if (!currentAdmin) {
        showAlert('Authentication Required! Please click Admin Login to authenticate first.', 'warning');
        openModal('loginModal');
        return;
    }
    const userField = document.getElementById('cpUsernameInput');
    if (userField) userField.value = currentAdmin;
    openModal('changePasswordModal');
}

// Add Admin Modal (Major Admin: Sumanth)
function openAddAdminModal() {
    if (!currentAdmin) {
        showAlert('Authentication Required! Please click Admin Login to authenticate first.', 'warning');
        openModal('loginModal');
        return;
    }
    if (currentAdmin.toLowerCase() !== 'sumanth') {
        showAlert('Access Restricted (RBAC 403): Only Major Admin Sumanth can add new administrators!', 'danger');
        return;
    }
    document.getElementById('adminForm').reset();
    openModal('adminModal');
}

async function handleAdminSubmit(e) {
    e.preventDefault();
    const body = {
        admin_name: document.getElementById('adminUsernameInput').value,
        password: document.getElementById('adminPasswordInput').value,
        role: document.getElementById('adminRoleInput').value
    };

    try {
        const token = localStorage.getItem('amrita_jwt_token');
        const res = await fetch('/api/admins', {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify(body)
        });
        const data = await res.json();
        if (data.success) {
            showAlert(data.message || `Administrator ${data.admin.admin_name} added successfully!`, 'success');
            closeModal('adminModal');
            loadAdmins();
            loadTransactions();
        } else {
            showAlert(data.message || 'Failed to add administrator.', 'danger');
        }
    } catch (e) {
        showAlert('Failed to add administrator.', 'danger');
    }
}

// Issue Book Operations
let issueStudentsCache = [];
let issueBooksCache = [];

async function openIssueModal() {
    document.getElementById('issueForm').reset();
    document.getElementById('issueStudentSearchInput').value = '';
    document.getElementById('issueBookSearchInput').value = '';

    if (!studentsData.length) await loadStudents();
    issueStudentsCache = studentsData;

    try {
        const res = await fetch('/api/books?limit=600');
        const bData = await res.json();
        issueBooksCache = (bData.books || []).filter(b => b.available_copies > 0);
    } catch(e) {
        console.error('Error fetching issue books:', e);
        issueBooksCache = [];
    }

    renderIssueStudentOptions(issueStudentsCache, '');
    renderIssueBookOptions(issueBooksCache, '');

    openModal('issueModal');
}

function renderIssueStudentOptions(students, query = '') {
    const select = document.getElementById('issueStudentSelect');
    const matchCount = document.getElementById('issueStudentMatchCount');

    if (!students.length) {
        select.innerHTML = '<option value="">No matching students found</option>';
        if (matchCount) matchCount.textContent = query ? '0 matches found' : '';
        return;
    }

    select.innerHTML = '<option value="">Select a student (' + students.length + ' available)...</option>' +
        students.map(s => `<option value="${s.student_id}">${s.student_name} (${s.student_id} - ${s.course})</option>`).join('');

    if (matchCount) {
        matchCount.textContent = query ? `Showing ${students.length} matching student(s)` : `Total ${students.length} registered students`;
    }
}

function renderIssueBookOptions(books, query = '') {
    const select = document.getElementById('issueBookSelect');
    const matchCount = document.getElementById('issueBookMatchCount');

    if (!books.length) {
        select.innerHTML = '<option value="">No matching available books found</option>';
        if (matchCount) matchCount.textContent = query ? '0 matches found' : '';
        return;
    }

    select.innerHTML = '<option value="">Select an available book (' + books.length + ' available)...</option>' +
        books.map(b => `<option value="${b.book_id}">${b.title} (${b.book_id} - ${b.available_copies} avail)</option>`).join('');

    if (matchCount) {
        matchCount.textContent = query ? `Showing ${books.length} matching book(s)` : `Total ${books.length} titles in stock`;
    }
}

function filterIssueStudentDropdown(query) {
    const q = query.toLowerCase().trim();
    if (!q) {
        renderIssueStudentOptions(issueStudentsCache, '');
        return;
    }
    const filtered = issueStudentsCache.filter(s => 
        s.student_id.toLowerCase().includes(q) || 
        s.student_name.toLowerCase().includes(q) || 
        (s.course && s.course.toLowerCase().includes(q))
    );
    renderIssueStudentOptions(filtered, query);
    
    const select = document.getElementById('issueStudentSelect');
    if (filtered.length > 0) {
        select.selectedIndex = 1;
    }
}

function filterIssueBookDropdown(query) {
    const q = query.toLowerCase().trim();
    if (!q) {
        renderIssueBookOptions(issueBooksCache, '');
        return;
    }
    const filtered = issueBooksCache.filter(b => 
        b.book_id.toLowerCase().includes(q) || 
        b.title.toLowerCase().includes(q) || 
        (b.author && b.author.toLowerCase().includes(q)) ||
        (b.genre && b.genre.toLowerCase().includes(q))
    );
    renderIssueBookOptions(filtered, query);

    const select = document.getElementById('issueBookSelect');
    if (filtered.length > 0) {
        select.selectedIndex = 1;
    }
}

function onIssueStudentSelectChange(selectElem) {
    const val = selectElem.value;
    if (val) {
        const found = issueStudentsCache.find(s => s.student_id === val);
        if (found) {
            document.getElementById('issueStudentSearchInput').value = `${found.student_id} - ${found.student_name}`;
        }
    }
}

function onIssueBookSelectChange(selectElem) {
    const val = selectElem.value;
    if (val) {
        const found = issueBooksCache.find(b => b.book_id === val);
        if (found) {
            document.getElementById('issueBookSearchInput').value = `${found.book_id} - ${found.title}`;
        }
    }
}

async function handleIssueSubmit(e) {
    e.preventDefault();
    const student_id = document.getElementById('issueStudentSelect').value;
    const book_id = document.getElementById('issueBookSelect').value;

    try {
        const res = await fetch('/api/issue', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ student_id, book_id })
        });
        const data = await res.json();
        if (data.success) {
            showAlert(data.message, 'success');
            closeModal('issueModal');
            loadIssuedBooks();
            fetchPaginatedBooks();
            loadDashboardData();
            loadTransactions();
        } else {
            showAlert(data.message, 'danger');
        }
    } catch (e) {
        showAlert('Error issuing book.', 'danger');
    }
}

// Return Book
async function processReturn(issue_id) {
    try {
        const res = await fetch('/api/return', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ issue_id })
        });
        const data = await res.json();
        if (data.success) {
            showAlert(`${data.message}`, 'success');
            loadIssuedBooks();
            fetchPaginatedBooks();
            loadDashboardData();
            loadTransactions();
        }
    } catch (e) {
        showAlert('Error processing return.', 'danger');
    }
}

// Renew Book
async function processRenew(issue_id) {
    try {
        const res = await fetch('/api/renew', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ issue_id })
        });
        const data = await res.json();
        if (data.success) {
            showAlert('Book due date renewed by +7 days.', 'success');
            loadIssuedBooks();
            loadTransactions();
        }
    } catch (e) {
        showAlert('Error renewing book.', 'danger');
    }
}

// Dedicated Login Modal Handler (Bcrypt & JWT Auth)
document.getElementById('authBtn')?.addEventListener('click', () => {
    if (!currentAdmin) {
        document.getElementById('loginUsername').value = '';
        document.getElementById('loginPassword').value = '';
        openModal('loginModal');
    }
});

async function handleLoginSubmit(e) {
    e.preventDefault();
    const username = document.getElementById('loginUsername').value.trim();
    const password = document.getElementById('loginPassword').value;

    if (!username || !password) {
        showAlert('Please enter both admin username and password.', 'warning');
        return;
    }

    try {
        const res = await fetch('/api/auth/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username, password })
        });
        const data = await res.json();
        if (data.success) {
            currentAdmin = `${data.admin_name}`;
            currentRole = data.role || 'Library Staff';
            if (data.token) {
                localStorage.setItem('amrita_jwt_token', data.token);
            }
            localStorage.setItem('amrita_admin_name', currentAdmin);
            localStorage.setItem('amrita_admin_role', currentRole);

            updateAuthUI();
            showAlert(`Welcome, ${data.admin_name}! Authenticated as ${currentRole} via JWT session.`, 'success');
            closeModal('loginModal');
            document.getElementById('loginForm').reset();
            loadAdmins();
            loadTransactions();
        } else {
            showAlert(data.message || 'Invalid credentials. Please enter valid admin credentials.', 'danger');
        }
    } catch (e) {
        showAlert('Authentication failed. Check server connection.', 'danger');
    }
}

// Theme Toggle
function toggleTheme() {
    const currentTheme = document.documentElement.getAttribute('data-theme');
    const newTheme = currentTheme === 'light' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', newTheme);
    const icon = document.querySelector('#themeToggleBtn i');
    if (icon) {
        icon.className = newTheme === 'light' ? 'fa-solid fa-sun' : 'fa-solid fa-moon';
    }
}

// Alert Notification System
function showAlert(message, type = 'info') {
    const banner = document.getElementById('alertBanner');
    const msg = document.getElementById('alertMessage');
    if (!banner || !msg) return;

    msg.textContent = message;
    banner.className = `alert alert-${type} active`;
    setTimeout(() => closeAlert(), 4500);
}

function closeAlert() {
    document.getElementById('alertBanner')?.classList.remove('active');
}
