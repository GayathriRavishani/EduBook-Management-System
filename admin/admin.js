class AdminPanel {
    constructor() {
        this.currentSection = 'teachers';
        this.isLoggedIn = false;
        this.teachers = [];
        this.students = [];
        this.subjects = [];
        this.api = {
            admin: '../backend/api/admin.php',
            students: '../backend/api/students.php',
            subjects: '../backend/api/subjects.php'
        };
        this.initializeApp();
    }

    async apiGet(url) {
        const res = await fetch(url, { headers: { 'Content-Type': 'application/json' } });
        return res.json();
    }

    async apiPost(url, body) {
        const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        return res.json();
    }

    initializeApp() {
        this.loadMockData();
        this.bindEvents();
        this.checkAdminSession();
    }

    async loadMockData() {
        try {
            const [teachersRes, studentsRes, subjectsRes] = await Promise.all([
                this.apiGet(`${this.api.admin}?action=all_teachers`),
                this.apiGet(`${this.api.students}?action=list`),
                this.apiGet(`${this.api.subjects}?action=list`)
            ]);
            this.teachers = (teachersRes.data?.teachers || []).map(t => ({
                id: t.id,
                fullName: t.full_name,
                email: t.email,
                approved: !!t.approved,
                createdAt: t.created_at
            }));
            this.students = studentsRes.data?.students || [];
            this.subjects = subjectsRes.data?.subjects || [];
        } catch (e) {
            this.teachers = [];
            this.students = [];
            this.subjects = [];
        }
    }

    bindEvents() {
        const loginForm = document.getElementById('admin-login-form');
        if (loginForm) {
            loginForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.handleLogin();
            });
        }

        document.querySelectorAll('.admin-nav .nav-link').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const section = link.dataset.section;
                if (section) {
                    this.navigateToSection(section);
                }
            });
        });

        const logoutBtn = document.getElementById('admin-logout');
        if (logoutBtn) {
            logoutBtn.addEventListener('click', (e) => {
                e.preventDefault();
                this.logout();
            });
        }

        const settingsForm = document.getElementById('settings-form');
        if (settingsForm) {
            settingsForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.saveSettings();
            });
        }
    }

    checkAdminSession() {
        const adminSession = localStorage.getItem('adminSession');
        if (adminSession) {
            this.isLoggedIn = true;
            this.showDashboard();
            this.loadTeachers();
            this.updateStatistics();
        }
    }

    handleLogin() {
        const username = document.getElementById('admin-username').value;
        const password = document.getElementById('admin-password').value;

        if (username === 'admin' && password === 'admin123') {
            this.isLoggedIn = true;
            localStorage.setItem('adminSession', 'true');
            this.showDashboard();
            this.loadTeachers();
            this.updateStatistics();
            this.showMessage('Login successful!', 'success');
        } else {
            this.showMessage('Invalid credentials', 'error');
        }
    }

    showDashboard() {
        document.getElementById('admin-login').style.display = 'none';
        document.getElementById('admin-dashboard').style.display = 'flex';
    }

    hideDashboard() {
        document.getElementById('admin-login').style.display = 'flex';
        document.getElementById('admin-dashboard').style.display = 'none';
    }

    navigateToSection(section) {
        document.querySelectorAll('.admin-nav .nav-item').forEach(item => {
            item.classList.remove('active');
        });
        document.querySelector(`[data-section="${section}"]`).parentElement.classList.add('active');

        document.querySelectorAll('.admin-section').forEach(sec => {
            sec.classList.remove('active');
        });
        document.getElementById(`${section}-section`).classList.add('active');

        const titles = { teachers: 'Teacher Approvals', overview: 'System Overview', settings: 'Settings' };
        document.getElementById('admin-page-title').textContent = titles[section] || 'Admin Panel';

        this.currentSection = section;

        switch (section) {
            case 'teachers':
                this.loadTeachers();
                break;
            case 'overview':
                this.loadOverview();
                break;
            case 'settings':
                this.loadSettings();
                break;
        }
    }

    async loadTeachers() {
        try {
            const [pendingRes, allRes] = await Promise.all([
                this.apiGet(`${this.api.admin}?action=pending_teachers`),
                this.apiGet(`${this.api.admin}?action=all_teachers`)
            ]);
            const all = allRes.data?.teachers || [];
            const pending = pendingRes.data?.teachers || [];
            this.teachers = all.map(t => ({ id: t.id, fullName: t.full_name, email: t.email, approved: !!t.approved, createdAt: t.created_at }));
            const pendingTeachers = pending.map(t => ({ id: t.id, fullName: t.full_name, email: t.email, approved: false, createdAt: t.created_at }));

            document.getElementById('pending-count').textContent = pendingTeachers.length;
            document.getElementById('pending-teachers-count').textContent = pendingTeachers.length;
            document.getElementById('approved-teachers-count').textContent = this.teachers.filter(t => t.approved).length;

            const pendingContainer = document.getElementById('pending-teachers');
            const approvedContainer = document.getElementById('approved-teachers');
            pendingContainer.innerHTML = '';
            approvedContainer.innerHTML = '';

            if (pendingTeachers.length === 0) {
                pendingContainer.innerHTML = '<p style="color: #64748b; text-align: center; padding: 20px;">No pending approvals</p>';
            } else {
                pendingTeachers.forEach(teacher => {
                    const card = this.createTeacherCard(teacher, false);
                    pendingContainer.appendChild(card);
                });
            }

            const approvedTeachers = this.teachers.filter(t => t.approved);
            if (approvedTeachers.length === 0) {
                approvedContainer.innerHTML = '<p style="color: #64748b; text-align: center; padding: 20px;">No approved teachers</p>';
            } else {
                approvedTeachers.forEach(teacher => {
                    const card = this.createTeacherCard(teacher, true);
                    approvedContainer.appendChild(card);
                });
            }
        } catch (e) {
            this.showMessage('Failed to load teachers', 'error');
        }
    }

    createTeacherCard(teacher, isApproved) {
        const card = document.createElement('div');
        card.className = 'teacher-card';

        const formattedDate = new Date(teacher.createdAt).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });

        card.innerHTML = `
            <div class="teacher-info">
                <div class="teacher-name">${teacher.fullName}</div>
                <div class="teacher-email">${teacher.email}</div>
                <div class="teacher-date">Registered: ${formattedDate}</div>
            </div>
            <div class="teacher-actions">
                ${isApproved ? 
                    '<span class="approved-badge">Approved</span>' :
                    `<button class="btn-approve" onclick="admin.approveTeacher(${teacher.id})">Approve</button>
                     <button class="btn-reject" onclick="admin.rejectTeacher(${teacher.id})">Reject</button>`
                }
            </div>
        `;

        return card;
    }

    async approveTeacher(teacherId) {
        const res = await this.apiPost(`${this.api.admin}?action=approve`, { id: teacherId });
        if (res.success) {
            this.showMessage('Teacher approved successfully!', 'success');
            this.loadTeachers();
        } else {
            this.showMessage(res.message || 'Failed to approve teacher', 'error');
        }
    }

    async rejectTeacher(teacherId) {
        if (confirm('Are you sure you want to reject this teacher? This action cannot be undone.')) {
            const res = await this.apiPost(`${this.api.admin}?action=reject`, { id: teacherId });
            if (res.success) {
                this.showMessage('Teacher rejected and removed.', 'warning');
                this.loadTeachers();
            } else {
                this.showMessage(res.message || 'Failed to reject teacher', 'error');
            }
        }
    }

    loadOverview() {
        this.updateStatistics();
        this.loadSystemLogs();
    }

    async updateStatistics() {
        try {
            const statsRes = await this.apiGet(`${this.api.admin}?action=stats`);
            const data = statsRes.data || {};
            document.getElementById('total-teachers').textContent = data.total_teachers ?? 0;
            document.getElementById('overview-total-students').textContent = data.total_students ?? 0;
            document.getElementById('overview-total-subjects').textContent = data.total_subjects ?? 0;
        } catch (e) {
            // fallback: counts from arrays if present
            document.getElementById('total-teachers').textContent = this.teachers.filter(t => t.approved).length;
            document.getElementById('overview-total-students').textContent = this.students.length;
            document.getElementById('overview-total-subjects').textContent = this.subjects.length;
        }
    }

    loadSystemLogs() {
        const logsContainer = document.getElementById('system-logs');
        const logs = JSON.parse(localStorage.getItem('systemLogs')) || [];
        logsContainer.innerHTML = '';
        if (logs.length === 0) {
            logsContainer.innerHTML = '<p style="color: #64748b; text-align: center; padding: 20px;">No recent activity</p>';
        } else {
            logs.slice(-10).reverse().forEach(log => {
                const logItem = document.createElement('div');
                logItem.className = 'log-item';
                const logTime = new Date(log.timestamp).toLocaleString();
                logItem.innerHTML = `
                    <div class="log-message">${log.message}</div>
                    <div class="log-time">${logTime}</div>
                `;
                logsContainer.appendChild(logItem);
            });
        }
    }

    logActivity(message) {
        const logs = JSON.parse(localStorage.getItem('systemLogs')) || [];
        logs.push({ message, timestamp: new Date().toISOString() });
        if (logs.length > 100) {
            logs.splice(0, logs.length - 100);
        }
        localStorage.setItem('systemLogs', JSON.stringify(logs));
    }

    loadSettings() {
        const settings = JSON.parse(localStorage.getItem('adminSettings')) || {
            schoolName: '',
            adminEmail: '',
            academicYear: '',
            autoApprove: false
        };

        document.getElementById('school-name').value = settings.schoolName;
        document.getElementById('admin-email').value = settings.adminEmail;
        document.getElementById('academic-year').value = settings.academicYear;
        document.getElementById('auto-approve').checked = settings.autoApprove;
    }

    saveSettings() {
        const settings = {
            schoolName: document.getElementById('school-name').value,
            adminEmail: document.getElementById('admin-email').value,
            academicYear: document.getElementById('academic-year').value,
            autoApprove: document.getElementById('auto-approve').checked
        };
        localStorage.setItem('adminSettings', JSON.stringify(settings));
        this.showMessage('Settings saved successfully!', 'success');
        this.logActivity('Updated system settings');
    }

    logout() {
        if (confirm('Are you sure you want to logout?')) {
            this.isLoggedIn = false;
            localStorage.removeItem('adminSession');
            this.hideDashboard();
            document.getElementById('admin-login-form').reset();
            this.showMessage('Logged out successfully', 'success');
        }
    }

    showMessage(message, type) {
        const existingMessage = document.querySelector('.admin-message');
        if (existingMessage) { existingMessage.remove(); }
        const messageDiv = document.createElement('div');
        messageDiv.className = `admin-message ${type}`;
        messageDiv.textContent = message;
        messageDiv.style.cssText = `
            position: fixed; top: 20px; right: 20px; padding: 16px 24px; border-radius: 8px; color: white; font-weight: 500; z-index: 1001; animation: slideInRight 0.3s ease; max-width: 300px; word-wrap: break-word;`;
        switch (type) { case 'success': messageDiv.style.backgroundColor = '#10b981'; break; case 'error': messageDiv.style.backgroundColor = '#ef4444'; break; case 'warning': messageDiv.style.backgroundColor = '#f59e0b'; break; default: messageDiv.style.backgroundColor = '#6b7280'; }
        document.body.appendChild(messageDiv);
        setTimeout(() => { messageDiv.style.animation = 'slideOutRight 0.3s ease'; setTimeout(() => { if (messageDiv.parentNode) messageDiv.remove(); }, 300); }, 3000);
    }
}

// Add additional CSS for admin messages
const adminStyle = document.createElement('style');
adminStyle.textContent = `
    @keyframes slideInRight { from { transform: translateX(100%); opacity: 0; } to { transform: translateX(0); opacity: 1; } }
    @keyframes slideOutRight { from { transform: translateX(0); opacity: 1; } to { transform: translateX(100%); opacity: 0; } }
`;
document.head.appendChild(adminStyle);

// Initialize admin panel
let admin;
document.addEventListener('DOMContentLoaded', () => {
    admin = new AdminPanel();
});
