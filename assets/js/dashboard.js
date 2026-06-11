class SchoolDashboard {
    constructor() {
        this.currentSection = 'dashboard';
        this.currentTeacher = null;
        this.students = [];
        this.subjects = [];
        this.grades = [];
        this.marks = [];
        this.enrollments = [];
        this.marksFiltersApplied = false;
        this.analyticsFiltersApplied = false;
        this.api = {
            students: 'backend/api/students.php',
            subjects: 'backend/api/subjects.php',
            enrollments: 'backend/api/enrollments.php',
            marks: 'backend/api/marks.php',
            admin: 'backend/api/admin.php'
        };
        
        this.initializeApp();
    }

    async apiGet(url) {
        return Utils.apiGet(url);
    }

    async apiPost(url, data) {
        return Utils.apiPost(url, data);
    }

    async initializeApp() {
        this.checkAuthentication();
        this.bindEvents();
        this.updateTeacherInfo();
        this.initializeTimeDisplay();
        
        // Load data first, then initialize dashboard
        await this.initializeMockData();
        
        // Route-based initial load
        const params = new URLSearchParams(window.location.search);
        const page = params.get('page');
        if (page) {
            this.navigateToSection(page);
        } else {
            this.loadDashboard();
        }

        // Handle back/forward navigation
        window.addEventListener('popstate', (event) => {
            const statePage = event.state?.page || new URLSearchParams(window.location.search).get('page') || 'dashboard';
            this.navigateToSection(statePage);
        });
    }

    checkAuthentication() {
        // Trust server-side session gate in dashboard.php to avoid client-side loops
        try {
            // Use teacher data from PHP session if available
            if (window.teacherData) {
                this.currentTeacher = {
                    id: window.teacherData.id,
                    fullName: window.teacherData.name,
                    email: window.teacherData.email
                };
            } else {
                // Fallback to localStorage or default
        const teacherData = localStorage.getItem('currentTeacher');
                this.currentTeacher = teacherData ? JSON.parse(teacherData) : { fullName: 'Teacher' };
            }
        } catch (e) {
            this.currentTeacher = { fullName: 'Teacher' };
        }
    }

    async initializeMockData() {
        try {
            const [studentsRes, subjectsRes, enrollmentsRes, marksRes] = await Promise.all([
                this.apiGet(`${this.api.students}?action=list`),
                this.apiGet(`${this.api.subjects}?action=list`),
                this.apiGet(`${this.api.enrollments}?action=list`),
                this.apiGet(`${this.api.marks}?action=list`)
            ]);
            this.students = (studentsRes.data?.students || []).map(s => ({ id: s.id, name: s.name, grade: s.grade, gender: s.gender, age: s.age, email: s.email, totalMarks: s.total_marks ?? 0 }));
            this.subjects = subjectsRes.data?.subjects || [];
            this.enrollments = (enrollmentsRes.data?.enrollments || []).map(e => ({ id: e.id, studentId: e.student_id, subjectId: e.subject_id, enrolledAt: e.enrolled_at }));
            this.marks = (marksRes.data?.marks || []).map(m => ({ id: m.id, studentId: m.student_id, subjectId: m.subject_id, marks: m.marks, grade: m.grade_letter, year: m.year, term: m.term }));
        } catch (e) {
            console.error('Failed to load initial data', e);
            this.students = [];
            this.subjects = [];
            this.enrollments = [];
            this.marks = [];
        }
    }

    bindEvents() {
        // Navigation events
        document.querySelectorAll('.nav-link').forEach(link => {
            link.addEventListener('click', (e) => {
                e.preventDefault();
                const section = link.dataset.section;
                if (section) {
                    this.navigateToSection(section);
                    const url = new URL(window.location);
                    url.searchParams.set('page', section);
                    window.history.pushState({ page: section }, '', url);
                }
            });
        });

        // Logout event
        document.getElementById('logout-btn').addEventListener('click', (e) => {
            e.preventDefault();
            this.logout();
        });

        // Modal events
        this.bindModalEvents();
        
        // Student management events
        this.bindStudentEvents();
        
        // Subject management events
        this.bindSubjectEvents();
        
        // Settings events
        this.bindSettingsEvents();
    }

    bindSettingsEvents() {
        const profileForm = document.getElementById('profile-form');
        if (profileForm) {
            profileForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.updateProfile();
            });
        }
    }

    loadSettings() {
        // Populate the profile form with current teacher data
        if (this.currentTeacher) {
            const profileName = document.getElementById('profile-name');
            const profileEmail = document.getElementById('profile-email');
            
            if (profileName) profileName.value = this.currentTeacher.fullName;
            if (profileEmail) profileEmail.value = this.currentTeacher.email;
        }
    }

    updateProfile() {
        const fullName = document.getElementById('profile-name').value.trim();
        const email = document.getElementById('profile-email').value.trim();

        if (!fullName || !email) {
            this.showMessage('Please fill in all fields', 'error');
            return;
        }

        this.apiPost('backend/api/auth.php?action=update_profile', {
            full_name: fullName,
            email: email
        })
        .then(res => {
            if (res.success) {
                this.showMessage('Profile updated successfully!', 'success');
                // Update the displayed teacher info
                this.currentTeacher.fullName = fullName;
                this.currentTeacher.email = email;
                this.updateTeacherInfo();
            } else {
                this.showMessage(res.message || 'Failed to update profile', 'error');
            }
        })
        .catch(err => {
            this.showMessage('Network error updating profile', 'error');
            console.error('Profile update error:', err);
        });
    }

    bindModalEvents() {
        const modal = document.getElementById('student-modal');
        const closeBtn = modal.querySelector('.close');
        const cancelBtn = document.getElementById('cancel-btn');

        closeBtn.addEventListener('click', () => {
            this.closeModal('student-modal');
        });

        cancelBtn.addEventListener('click', () => {
            this.closeModal('student-modal');
        });

        window.addEventListener('click', (e) => {
            if (e.target === modal) {
                this.closeModal('student-modal');
            }
        });
    }

    bindStudentEvents() {
        const addStudentBtn = document.getElementById('add-student-btn');
        const studentForm = document.getElementById('student-form');

        if (addStudentBtn) {
            addStudentBtn.addEventListener('click', () => {
                this.openAddStudentModal();
            });
        }

        if (studentForm) {
            studentForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.saveStudent();
            });
        }

        // Bind search and filter events
        this.bindStudentSearchEvents();
    }

    bindStudentSearchEvents() {
        const searchForm = document.getElementById('student-search-form');
        const searchInput = document.getElementById('student-search');
        const clearSearchBtn = document.getElementById('clear-search');
        const resetSearchBtn = document.getElementById('reset-student-search');

        if (searchForm) {
            searchForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.handleStudentSearchSubmit();
            });
        }

        if (searchInput) {
            // Show/hide clear button as user types
            searchInput.addEventListener('input', (e) => {
                this.toggleClearButton();
            });
        }

        if (clearSearchBtn) {
            clearSearchBtn.addEventListener('click', () => {
                this.clearStudentSearch();
            });
        }

        if (resetSearchBtn) {
            resetSearchBtn.addEventListener('click', () => {
                this.resetStudentSearch();
            });
        }
    }

    handleStudentSearchSubmit() {
        const searchTerm = document.getElementById('student-search')?.value.toLowerCase() || '';
        const gradeFilter = document.getElementById('student-grade-filter')?.value || '';
        const genderFilter = document.getElementById('student-gender-filter')?.value || '';

        // Show loading state
        this.showSearchLoadingState('student');

        // Simulate API call (replace with actual API call later)
        const searchData = {
            search: searchTerm,
            grade: gradeFilter,
            gender: genderFilter,
            timestamp: new Date().toISOString()
        };

        console.log('Student search data that would be sent to database:', searchData);

        // Simulate async operation
        setTimeout(() => {
            this.performStudentSearch(searchTerm, gradeFilter, genderFilter);
            this.hideSearchLoadingState('student');
            this.showMessage('Student search completed!', 'success');
        }, 800);
    }

    showSearchLoadingState(section) {
        const submitBtn = document.querySelector(`#${section === 'student' ? 'student-search-form' : 'grade-search-form'} button[type="submit"]`);
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.innerHTML = '<span>⏳</span> Searching...';
        }
    }

    hideSearchLoadingState(section) {
        const submitBtn = document.querySelector(`#${section === 'student' ? 'student-search-form' : 'grade-search-form'} button[type="submit"]`);
        if (submitBtn) {
            submitBtn.disabled = false;
            if (section === 'student') {
                submitBtn.innerHTML = '<span>🔍</span> Search Students';
            } else {
                submitBtn.innerHTML = '<span>🎯</span> Find Students';
            }
        }
    }

    performStudentSearch(searchTerm, gradeFilter, genderFilter) {
        let filteredStudents = this.students;

        // Apply text search
        if (searchTerm) {
            filteredStudents = filteredStudents.filter(student => {
                return (
                    student.name.toLowerCase().includes(searchTerm) ||
                    student.email.toLowerCase().includes(searchTerm) ||
                    student.grade.includes(searchTerm) ||
                    student.gender.toLowerCase().includes(searchTerm) ||
                    student.age.toString().includes(searchTerm)
                );
            });
        }

        // Apply grade filter
        if (gradeFilter) {
            filteredStudents = filteredStudents.filter(student => student.grade === gradeFilter);
        }

        // Apply gender filter
        if (genderFilter) {
            filteredStudents = filteredStudents.filter(student => student.gender === genderFilter);
        }

        this.displayFilteredStudents(filteredStudents);
        this.updateSearchResultsInfo(filteredStudents.length, searchTerm, gradeFilter, genderFilter);
    }

    resetStudentSearch() {
        const searchForm = document.getElementById('student-search-form');
        if (searchForm) {
            searchForm.reset();
        }
        this.toggleClearButton();
        this.displayFilteredStudents(this.students);
        this.updateSearchResultsInfo(this.students.length, '', '', '');
        this.showMessage('Student search reset!', 'success');
    }

    toggleClearButton() {
        const searchInput = document.getElementById('student-search');
        const clearBtn = document.getElementById('clear-search');
        
        if (searchInput && clearBtn) {
            if (searchInput.value.length > 0) {
                clearBtn.classList.add('visible');
            } else {
                clearBtn.classList.remove('visible');
            }
        }
    }

    clearStudentSearch() {
        const searchInput = document.getElementById('student-search');
        if (searchInput) searchInput.value = '';
        this.toggleClearButton();
    }

    displayFilteredStudents(students) {
        const tbody = document.getElementById('students-tbody');
        tbody.innerHTML = '';

        if (students.length === 0) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="6" style="text-align: center; padding: 40px; color: #64748b;">
                        <div style="font-size: 18px; margin-bottom: 8px;">📝</div>
                        <div>No students found matching your search criteria</div>
                        <div style="font-size: 12px; margin-top: 4px;">Try adjusting your search terms or filters</div>
                    </td>
                </tr>
            `;
            return;
        }

        students.forEach(student => {
            const row = document.createElement('tr');
            row.innerHTML = `
                <td>${student.name}</td>
                <td>Grade ${student.grade}</td>
                <td>${student.gender === 'male' ? 'Male' : 'Female'}</td>
                <td>${student.age}</td>
                <td>${student.email}</td>
                <td>
                    <div class="action-btns">
                        <button class="btn-small btn-edit" onclick="dashboard.editStudent(${student.id})">Edit</button>
                        <button class="btn-small btn-delete" onclick="dashboard.deleteStudent(${student.id})">Delete</button>
                    </div>
                </td>
            `;
            tbody.appendChild(row);
        });
    }

    updateSearchResultsInfo(count, searchTerm, gradeFilter, genderFilter) {
        const searchCount = document.getElementById('search-count');
        if (!searchCount) return;

        let message = '';
        const totalStudents = this.students.length;

        if (!searchTerm && !gradeFilter && !genderFilter) {
            message = `Showing all ${totalStudents} students`;
        } else {
            message = `Found ${count} of ${totalStudents} students`;
            
            const filters = [];
            if (searchTerm) filters.push(`matching "${searchTerm}"`);
            if (gradeFilter) filters.push(`in Grade ${gradeFilter}`);
            if (genderFilter) filters.push(`${genderFilter} students`);
            
            if (filters.length > 0) {
                message += ` (${filters.join(', ')})`;
            }
        }

        searchCount.textContent = message;
    }

    bindSubjectEvents() {
        const addSubjectBtn = document.getElementById('add-subject-btn');
        
        if (addSubjectBtn) {
            addSubjectBtn.addEventListener('click', () => {
                this.openAddSubjectModal();
            });
        }

        // Subject modal events
        const subjectModal = document.getElementById('subject-modal');
        const subjectCloseBtn = document.getElementById('subject-modal-close');
        const subjectCancelBtn = document.getElementById('subject-cancel-btn');
        const subjectForm = document.getElementById('subject-form');

        if (subjectCloseBtn) {
            subjectCloseBtn.addEventListener('click', () => {
                this.closeModal('subject-modal');
            });
        }

        if (subjectCancelBtn) {
            subjectCancelBtn.addEventListener('click', () => {
                this.closeModal('subject-modal');
            });
        }

        if (subjectForm) {
            subjectForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.saveSubject();
            });
        }

        if (subjectModal) {
            window.addEventListener('click', (e) => {
                if (e.target === subjectModal) {
                    this.closeModal('subject-modal');
                }
            });
        }
    }

    navigateToSection(section) {
        // Update active nav item
        document.querySelectorAll('.nav-item').forEach(item => {
            item.classList.remove('active');
        });
        document.querySelector(`[data-section="${section}"]`).parentElement.classList.add('active');

        // Update active content section
        document.querySelectorAll('.content-section').forEach(sec => {
            sec.classList.remove('active');
        });
        document.getElementById(`${section}-section`).classList.add('active');

        // Update page title to be more generic
        const titles = {
            dashboard: 'Dashboard',
            students: 'Students',
            subjects: 'Subjects',
            grades: 'Grades',
            enrollment: 'Enrollment',
            marks: 'Marks',
            analytics: 'Analytics',
            settings: 'Settings'
        };
        document.getElementById('page-title').textContent = titles[section] || 'Dashboard';

        this.currentSection = section;

        // Load section-specific content
        switch (section) {
            case 'dashboard':
                this.loadDashboard();
                break;
            case 'students':
                this.loadStudents();
                break;
            case 'subjects':
                this.loadSubjects();
                break;
            case 'grades':
                this.loadGrades();
                break;
            case 'enrollment':
                this.loadEnrollment();
                break;
            case 'marks':
                this.loadMarks();
                break;
            case 'analytics':
                this.loadAnalytics();
                break;
            case 'settings':
                this.loadSettings();
                break;
        }
    }

    updateTeacherInfo() {
        if (this.currentTeacher) {
            document.getElementById('teacher-name').textContent = this.currentTeacher.fullName;
            document.getElementById('welcome-message').textContent = `Welcome back, ${this.currentTeacher.fullName.split(' ')[0]}!`;
            
            // Update initials
            const initials = this.currentTeacher.fullName
                .split(' ')
                .map(name => name.charAt(0))
                .join('')
                .toUpperCase()
                .substring(0, 2);
            document.getElementById('teacher-initials').textContent = initials;
        }
    }

    initializeTimeDisplay() {
        const updateTime = () => {
            const now = new Date();
            const timeElement = document.getElementById('current-time');
            const dateElement = document.getElementById('current-date');
            
            if (timeElement) {
                timeElement.textContent = now.toLocaleTimeString('en-US', {
                    hour: '2-digit',
                    minute: '2-digit',
                    hour12: false
                });
            }
            
            if (dateElement) {
                dateElement.textContent = now.toLocaleDateString('en-US', {
                    weekday: 'long',
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric'
                });
            }
        };
        
        // Update immediately
        updateTime();
        
        // Update every second
        setInterval(updateTime, 1000);
    }

    loadDashboard() {
        this.updateStatistics();
        this.renderStudentsBarChart();
        this.bindChartEvents();
        this.renderAverageMarksBySubject();
    }

    updateStatistics() {
        const totalStudents = this.students.length;
        const boys = this.students.filter(s => s.gender === 'male').length;
        const girls = this.students.filter(s => s.gender === 'female').length;
        const totalSubjects = this.subjects.length;

        document.getElementById('total-students').textContent = totalStudents;
        document.getElementById('total-boys').textContent = boys;
        document.getElementById('total-girls').textContent = girls;
        document.getElementById('total-subjects').textContent = totalSubjects;
    }

    bindChartEvents() {
        // Chart events removed - no longer needed for percentage toggle
    }

    renderStudentsBarChart() {
        const container = document.getElementById('students-bar-chart');
        
        if (!container) return;

        // Calculate students per grade
        const gradeData = {
            '9': this.students.filter(s => s.grade === '9').length,
            '10': this.students.filter(s => s.grade === '10').length,
            '11': this.students.filter(s => s.grade === '11').length,
            '12': this.students.filter(s => s.grade === '12').length
        };

        const totalStudents = Object.values(gradeData).reduce((sum, count) => sum + count, 0);
        const maxCount = Math.max(...Object.values(gradeData));

        container.innerHTML = '';

        // Create bar chart items
        Object.entries(gradeData).forEach(([grade, count]) => {
            const barWidth = maxCount > 0 ? (count / maxCount) * 100 : 0;
            
            const barItem = document.createElement('div');
            barItem.className = 'bar-chart-item';
            
            barItem.innerHTML = `
                <div class="bar-label">Grade ${grade}</div>
                <div class="bar-container">
                    <div class="bar-fill grade-${grade}" style="width: ${barWidth}%">
                        <span class="bar-value">${count}</span>
                    </div>
                </div>
            `;
            
            container.appendChild(barItem);
        });

        // Add stats section
        const statsDiv = document.createElement('div');
        statsDiv.className = 'bar-chart-stats';
        statsDiv.innerHTML = `
            <div class="total-students-display">
                Total Students: <span class="total-students-number">${totalStudents}</span>
            </div>
        `;
        
        container.appendChild(statsDiv);
    }

    loadStudents() {
        // Initialize search events if not already bound
        this.bindStudentSearchEvents();
        
        // Display all students initially
        this.displayFilteredStudents(this.students);
        this.updateSearchResultsInfo(this.students.length, '', '', '');
    }

    loadSubjects() {
        const grid = document.getElementById('subjects-grid');
        grid.innerHTML = '';

        // Fetch fresh data from API
        this.apiGet(`${this.api.subjects}?action=list`)
            .then(res => {
                if (res.success && res.data?.subjects) {
                    this.subjects = res.data.subjects;
                    this.displaySubjects();
                } else {
                    this.showMessage('Failed to load subjects', 'error');
                }
            })
            .catch(err => {
                this.showMessage('Failed to load subjects', 'error');
                console.error('Load subjects error:', err);
            });
    }

    displaySubjects() {
        const grid = document.getElementById('subjects-grid');
        grid.innerHTML = '';

        this.subjects.forEach(subject => {
            const card = document.createElement('div');
            card.className = 'subject-card';
            card.innerHTML = `
                <div class="subject-header">
                    <div class="subject-icon">${subject.icon}</div>
                    <div class="action-btns">
                        <button class="btn-small btn-edit" onclick="dashboard.editSubject(${subject.id})">Edit</button>
                        <button class="btn-small btn-delete" onclick="dashboard.deleteSubject(${subject.id})">Delete</button>
                    </div>
                </div>
                <h3 class="subject-title">${subject.name}</h3>
                <p class="subject-description">${subject.description}</p>
            `;
            grid.appendChild(card);
        });
    }

    loadGrades() {
        this.bindGradeSearchEvents();
        this.displayStudentsForGrading();
        this.updateGradeSearchResultsInfo(this.students.length, '', '', '');
    }

    bindGradeSearchEvents() {
        const searchForm = document.getElementById('grade-search-form');
        const searchInput = document.getElementById('grade-student-search');
        const clearSearchBtn = document.getElementById('clear-grade-search');
        const resetBtn = document.getElementById('reset-grade-filters');

        if (searchForm) {
            searchForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.handleGradeSearchSubmit();
            });
        }

        if (searchInput) {
            // Show/hide clear button as user types
            searchInput.addEventListener('input', (e) => {
                this.toggleGradeClearButton();
            });
        }

        if (clearSearchBtn) {
            clearSearchBtn.addEventListener('click', () => {
                this.clearGradeSearch();
            });
        }

        if (resetBtn) {
            resetBtn.addEventListener('click', () => {
                this.resetGradeFilters();
            });
        }
    }

    handleGradeSearchSubmit() {
        const searchTerm = document.getElementById('grade-student-search')?.value.toLowerCase() || '';
        const classFilter = document.getElementById('grade-class-filter')?.value || '';
        const genderFilter = document.getElementById('grade-gender-filter')?.value || '';

        // Show loading state
        this.showSearchLoadingState('grade');

        // Simulate API call (replace with actual API call later)
        const searchData = {
            search: searchTerm,
            grade: classFilter,
            gender: genderFilter,
            timestamp: new Date().toISOString()
        };

        console.log('Grade search data that would be sent to database:', searchData);

        // Simulate async operation
        setTimeout(() => {
            this.performGradeSearch(searchTerm, classFilter, genderFilter);
            this.hideSearchLoadingState('grade');
            this.showMessage('Grade assignment search completed!', 'success');
        }, 800);
    }

    performGradeSearch(searchTerm, classFilter, genderFilter) {
        let filteredStudents = this.students;

        // Apply text search
        if (searchTerm) {
            filteredStudents = filteredStudents.filter(student => {
                return (
                    student.name.toLowerCase().includes(searchTerm) ||
                    student.email.toLowerCase().includes(searchTerm) ||
                    student.grade.includes(searchTerm) ||
                    student.gender.toLowerCase().includes(searchTerm) ||
                    student.age.toString().includes(searchTerm)
                );
            });
        }

        // Apply grade filter
        if (classFilter) {
            filteredStudents = filteredStudents.filter(student => student.grade === classFilter);
        }

        // Apply gender filter
        if (genderFilter) {
            filteredStudents = filteredStudents.filter(student => student.gender === genderFilter);
        }

        this.displayStudentsForGrading(filteredStudents);
        this.updateGradeSearchResultsInfo(filteredStudents.length, searchTerm, classFilter, genderFilter);
    }

    toggleGradeClearButton() {
        const searchInput = document.getElementById('grade-student-search');
        const clearBtn = document.getElementById('clear-grade-search');
        
        if (searchInput && clearBtn) {
            if (searchInput.value.length > 0) {
                clearBtn.classList.add('visible');
            } else {
                clearBtn.classList.remove('visible');
            }
        }
    }

    clearGradeSearch() {
        const searchInput = document.getElementById('grade-student-search');
        if (searchInput) searchInput.value = '';
        this.toggleGradeClearButton();
    }

    resetGradeFilters() {
        const searchForm = document.getElementById('grade-search-form');
        if (searchForm) {
            searchForm.reset();
        }
        this.toggleGradeClearButton();
        this.displayStudentsForGrading(this.students);
        this.updateGradeSearchResultsInfo(this.students.length, '', '', '');
        this.showMessage('Grade assignment filters reset!', 'success');
    }

    updateGradeSearchResultsInfo(count, searchTerm, classFilter, genderFilter) {
        const searchCount = document.getElementById('grade-search-count');
        if (!searchCount) return;

        let message = '';
        const totalStudents = this.students.length;

        if (!searchTerm && !classFilter && !genderFilter) {
            message = `Showing all ${totalStudents} students for grade assignment`;
        } else {
            message = `Found ${count} of ${totalStudents} students`;
            
            const filters = [];
            if (searchTerm) filters.push(`matching "${searchTerm}"`);
            if (classFilter) filters.push(`in Grade ${classFilter}`);
            if (genderFilter) filters.push(`${genderFilter} students`);
            
            if (filters.length > 0) {
                message += ` (${filters.join(', ')})`;
            }
        }

        searchCount.textContent = message;
    }

    filterStudentsByClass(selectedClass) {
        // This method is kept for backward compatibility
        // but now uses the new search system
        const classFilter = document.getElementById('grade-class-filter');
        if (classFilter) {
            classFilter.value = selectedClass || '';
            this.handleGradeSearch();
        }
    }

    displayStudentsForGrading(studentsToShow = this.students) {
        const container = document.getElementById('grade-students-list');
        container.innerHTML = '';

        if (studentsToShow.length === 0) {
            container.innerHTML = `
                <div style="text-align: center; padding: 60px 20px; color: #64748b;">
                    <div style="font-size: 48px; margin-bottom: 16px;">🎓</div>
                    <h3 style="font-size: 20px; margin-bottom: 8px; color: #1e293b;">No students found</h3>
                    <p style="font-size: 14px; margin-bottom: 16px;">No students match your current search criteria or filters.</p>
                    <button onclick="dashboard.resetGradeFilters()" style="background: #3b82f6; color: white; border: none; padding: 8px 16px; border-radius: 6px; cursor: pointer;">
                        Clear Filters
                    </button>
                </div>
            `;
            return;
        }

        studentsToShow.forEach(student => {
            const studentDiv = document.createElement('div');
            studentDiv.className = 'student-grade-item';
            studentDiv.innerHTML = `
                <div class="student-info">
                    <h4>${student.name}</h4>
                    <p>Current Grade: ${student.grade} • ${student.gender === 'male' ? 'Male' : 'Female'} • Age ${student.age}</p>
                    <p style="font-size: 12px; color: #64748b; margin-top: 4px;">${student.email}</p>
                </div>
                <div class="grade-controls">
                    <label style="font-size: 12px; color: #6b7280; display: block; margin-bottom: 4px;">Assign to Grade:</label>
                    <select onchange="dashboard.updateStudentGrade(${student.id}, this.value)" style="width: 100%;">
                        <option value="">Select Grade</option>
                        <option value="9" ${student.grade === '9' ? 'selected' : ''}>Grade 9</option>
                        <option value="10" ${student.grade === '10' ? 'selected' : ''}>Grade 10</option>
                        <option value="11" ${student.grade === '11' ? 'selected' : ''}>Grade 11</option>
                        <option value="12" ${student.grade === '12' ? 'selected' : ''}>Grade 12</option>
                    </select>
                </div>
            `;
            container.appendChild(studentDiv);
        });
    }

    loadEnrollment() {
        this.displayEnrollmentInterface();
    }

    displayEnrollmentInterface() {
        const section = document.getElementById('enrollment-section');
        if (!section.querySelector('.enrollment-content')) {
            section.innerHTML = `
                <div class="section-header">
                    <h2>Student Enrollment</h2>
                </div>
                <div class="enrollment-content">
                    <div class="enrollment-form-container">
                        <div class="enrollment-form">
                            <h3>Enroll Student in Subject</h3>
                            <form id="enrollment-form">
                                <div class="form-row">
                                    <div class="form-group">
                                        <label>Filter by Grade</label>
                                        <select id="enrollment-grade-filter">
                                            <option value="">All Grades</option>
                                            <option value="9">Grade 9</option>
                                            <option value="10">Grade 10</option>
                                            <option value="11">Grade 11</option>
                                            <option value="12">Grade 12</option>
                                        </select>
                                    </div>
                                    <div class="form-group">
                                        <label>Select Student</label>
                                        <select id="enrollment-student" required>
                                            <option value="">Choose Student</option>
                                        </select>
                                    </div>
                                </div>
                                <div class="form-row">
                                    <div class="form-group">
                                        <label>Select Subject</label>
                                        <select id="enrollment-subject" required>
                                            <option value="">Choose Subject</option>
                                        </select>
                                    </div>
                                </div>
                                <button type="submit" class="btn-primary">Enroll Student</button>
                            </form>
                        </div>
                    </div>
                    <div class="enrollments-display">
                        <h3>Current Enrollments</h3>
                        <div class="form-row" style="margin-bottom: 12px; gap: 12px;">
                            <div class="form-group">
                                <label>Filter by Grade</label>
                                <select id="enrollments-filter-grade">
                                    <option value="">All Grades</option>
                                    <option value="9">Grade 9</option>
                                    <option value="10">Grade 10</option>
                                    <option value="11">Grade 11</option>
                                    <option value="12">Grade 12</option>
                                </select>
                            </div>
                            <div class="form-group">
                                <label>Filter by Subject</label>
                                <select id="enrollments-filter-subject">
                                    <option value="">All Subjects</option>
                                </select>
                            </div>
                            <div class="form-group" style="align-self: flex-end;">
                                <button type="button" id="reset-enrollments-filters" class="btn-secondary">Reset</button>
                            </div>
                        </div>
                        <div class="enrollments-grid" id="enrollments-grid">
                            <!-- Dynamic content -->
                        </div>
                    </div>
                </div>
            `;
        }

        this.populateEnrollmentDropdowns();
        this.populateEnrollmentFilters();
        this.displayCurrentEnrollments();
        this.bindEnrollmentEvents();
    }

    populateEnrollmentDropdowns(selectedGrade = '') {
        const studentSelect = document.getElementById('enrollment-student');
        const subjectSelect = document.getElementById('enrollment-subject');

        // Populate students (filtered by grade if provided)
        if (studentSelect) {
        studentSelect.innerHTML = '<option value="">Choose Student</option>';
            this.students
                .filter(student => !selectedGrade || student.grade === selectedGrade)
                .forEach(student => {
            const option = document.createElement('option');
            option.value = student.id;
            option.textContent = `${student.name} (Grade ${student.grade})`;
            studentSelect.appendChild(option);
        });
        }

        // Populate subjects
        if (subjectSelect) {
        subjectSelect.innerHTML = '<option value="">Choose Subject</option>';
        this.subjects.forEach(subject => {
            const option = document.createElement('option');
            option.value = subject.id;
            option.textContent = subject.name;
            subjectSelect.appendChild(option);
            });
        }
    }

    populateEnrollmentFilters() {
        const subjectFilter = document.getElementById('enrollments-filter-subject');
        if (subjectFilter) {
            subjectFilter.innerHTML = '<option value="">All Subjects</option>' +
                this.subjects.map(s => `<option value="${s.id}">${s.name}</option>`).join('');
        }
    }

    bindEnrollmentEvents() {
        const enrollmentForm = document.getElementById('enrollment-form');
        if (enrollmentForm) {
            enrollmentForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.handleEnrollment();
            });
        }

        // Grade filter for student select
        const gradeFilter = document.getElementById('enrollment-grade-filter');
        if (gradeFilter) {
            gradeFilter.addEventListener('change', () => {
                this.populateEnrollmentDropdowns(gradeFilter.value);
            });
        }

        // Enrollment list filters
        const enrollmentsGradeFilter = document.getElementById('enrollments-filter-grade');
        const enrollmentsSubjectFilter = document.getElementById('enrollments-filter-subject');
        const resetEnrollmentsFilters = document.getElementById('reset-enrollments-filters');

        if (enrollmentsGradeFilter) {
            enrollmentsGradeFilter.addEventListener('change', () => this.filterEnrollmentsList());
        }
        if (enrollmentsSubjectFilter) {
            enrollmentsSubjectFilter.addEventListener('change', () => this.filterEnrollmentsList());
        }
        if (resetEnrollmentsFilters) {
            resetEnrollmentsFilters.addEventListener('click', () => {
                enrollmentsGradeFilter.value = '';
                enrollmentsSubjectFilter.value = '';
                this.filterEnrollmentsList();
                this.showMessage('Enrollment filters reset!', 'success');
            });
        }
    }

    handleEnrollment() {
        const studentId = parseInt(document.getElementById('enrollment-student').value);
        const subjectId = parseInt(document.getElementById('enrollment-subject').value);

        if (!studentId || !subjectId) {
            this.showMessage('Please select student and subject', 'error');
            return;
        }

        // Create via API (server handles duplicate checking)
        this.apiPost(`${this.api.enrollments}?action=create`, { student_id: studentId, subject_id: subjectId })
            .then(json => {
                console.log('Enrollment API response:', json); // Debug log
                if (!json.success) { 
                    this.showMessage(json.message || 'Failed to create enrollment', 'error'); 
                    return; 
                }
                
                // Add to local array only after successful API response
                const newEnrollment = { 
                    id: json.data?.id || Date.now(), 
                    studentId, 
                    subjectId, 
                    enrolledAt: new Date().toISOString() 
                };
                this.enrollments.push(newEnrollment);
                
                // Show server success message
                this.showMessage(json.message, 'success');
                console.log('Enrollment added to local array:', newEnrollment); // Debug log
                
                // Reset form and refresh dropdowns
                const enrollmentForm = document.getElementById('enrollment-form');
                enrollmentForm.reset();
                const currentFilter = document.getElementById('enrollment-grade-filter')?.value || '';
                this.populateEnrollmentDropdowns(currentFilter);
                this.filterEnrollmentsList();
            })
            .catch(() => this.showMessage('Network error creating enrollment', 'error'));
    }

    displayCurrentEnrollments(enrollmentsToShow = this.enrollments) {
        const grid = document.getElementById('enrollments-grid');
        if (!grid) return;

        grid.innerHTML = '';

        if (!enrollmentsToShow || enrollmentsToShow.length === 0) {
            grid.innerHTML = '<p style="color: #64748b; text-align: center; padding: 20px;">No enrollments found</p>';
            return;
        }

        enrollmentsToShow.forEach(enrollment => {
            const student = this.students.find(s => s.id === enrollment.studentId);
            const subject = this.subjects.find(s => s.id === enrollment.subjectId);

            if (student && subject) {
                const enrollmentCard = document.createElement('div');
                enrollmentCard.className = 'enrollment-card';
                enrollmentCard.innerHTML = `
                    <div class="enrollment-info">
                        <h4>${student.name}</h4>
                        <p><strong>Subject:</strong> ${subject.name}</p>
                        <p><strong>Grade:</strong> ${student.grade}</p>
                        <p><strong>Enrolled:</strong> ${new Date(enrollment.enrolledAt).toLocaleDateString()}</p>
                    </div>
                    <div class="enrollment-actions">
                        <button class="btn-small btn-delete" onclick="dashboard.removeEnrollment(${enrollment.id})">
                            Remove
                        </button>
                    </div>
                `;
                grid.appendChild(enrollmentCard);
            }
        });
    }

    filterEnrollmentsList() {
        const gradeFilter = document.getElementById('enrollments-filter-grade')?.value || '';
        const subjectFilter = document.getElementById('enrollments-filter-subject')?.value || '';

        let filtered = this.enrollments;

        if (gradeFilter) {
            filtered = filtered.filter(enr => {
                const stu = this.students.find(s => s.id === enr.studentId);
                return stu && stu.grade === gradeFilter;
            });
        }

        if (subjectFilter) {
            const subjectId = parseInt(subjectFilter);
            filtered = filtered.filter(enr => enr.subjectId === subjectId);
        }

        this.displayCurrentEnrollments(filtered);
    }

    removeEnrollment(enrollmentId) {
        if (confirm('Are you sure you want to remove this enrollment?')) {
            this.apiPost(`${this.api.enrollments}?action=delete`, { id: enrollmentId })
                .then(json => {
                    if (!json.success) { this.showMessage(json.message || 'Failed to remove enrollment', 'error'); return; }
            this.enrollments = this.enrollments.filter(e => e.id !== enrollmentId);
            this.showMessage('Enrollment removed successfully!', 'success');
            this.filterEnrollmentsList();
                })
                .catch(() => this.showMessage('Network error removing enrollment', 'error'));
        }
    }

    loadMarks() {
        this.displayMarksInterface();
    }

    displayMarksInterface() {
        const section = document.getElementById('marks-section');
        if (!section.querySelector('.marks-content')) {
            section.innerHTML = `
                <div class="section-header">
                    <h2>Marks Management</h2>
                </div>
                <div class="marks-content">
                    <div class="marks-entry-form">
                        <h3>Enter Student Marks</h3>
                        <form id="marks-form">
                            <div class="form-row">
                                <div class="form-group">
                                    <label>Select Student</label>
                                    <select id="marks-student" required>
                                        <option value="">Choose Student</option>
                                    </select>
                                </div>
                                <div class="form-group">
                                    <label>Select Subject</label>
                                    <select id="marks-subject" required>
                                        <option value="">Choose Subject</option>
                                    </select>
                                </div>
                            </div>
                            <div class="form-row">
                                <div class="form-group">
                                    <label>Year</label>
                                    <input type="number" id="marks-year" min="2000" max="2100" placeholder="e.g., 2025" required>
                                </div>
                                <div class="form-group">
                                    <label>Term</label>
                                    <select id="marks-term" required>
                                        <option value="">Choose Term</option>
                                        <option value="1">Term 1</option>
                                        <option value="2">Term 2</option>
                                        <option value="3">Term 3</option>
                                    </select>
                                </div>
                            </div>
                            <div class="form-row">
                                <div class="form-group">
                                    <label>Marks (0-100)</label>
                                    <input type="number" id="marks-value" min="0" max="100" required>
                                </div>
                                <div class="form-group">
                                    <label>Grade</label>
                                    <input type="text" id="marks-grade" readonly>
                                </div>
                            </div>
                            <button type="submit" class="btn-primary">Save Marks</button>
                        </form>
                    </div>
                    <div class="marks-display">
                        <div class="marks-filters">
                            <select id="marks-filter-class">
                                <option value="">All Classes</option>
                                <option value="9">Class 9</option>
                                <option value="10">Class 10</option>
                                <option value="11">Class 11</option>
                                <option value="12">Class 12</option>
                            </select>
                            <select id="marks-filter-subject">
                                <option value="">All Subjects</option>
                            </select>
                            <select id="marks-filter-year">
                                <option value="">Select Year</option>
                            </select>
                            <select id="marks-filter-term">
                                <option value="">All Terms</option>
                                <option value="1">Term 1</option>
                                <option value="2">Term 2</option>
                                <option value="3">Term 3</option>
                            </select>
                            <button type="button" id="apply-marks-filters" class="btn-primary">Apply</button>
                            <button type="button" id="reset-marks-filters" class="btn-secondary">Reset</button>
                        </div>
                        <div class="marks-table-container">
                            <table class="data-table" id="marks-table">
                                <thead>
                                    <tr>
                                        <th>Student</th>
                                        <th>Subject</th>
                                        <th>Marks</th>
                                        <th>Grade</th>
                                        <th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody id="marks-tbody">
                                    <!-- Apply filters to view marks -->
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            `;
        }

        this.populateMarksDropdowns();
        this.displayMarksTable();
        this.bindMarksEvents();
    }

    populateMarksDropdowns() {
        const studentSelect = document.getElementById('marks-student');
        const subjectSelect = document.getElementById('marks-subject');
        const filterSubjectSelect = document.getElementById('marks-filter-subject');
        const yearInput = document.getElementById('marks-year');
        const yearFilterSelect = document.getElementById('marks-filter-year');

        // Populate students enrolled in selected subject (if subject selected)
        studentSelect.innerHTML = '';
        const placeholderStu = document.createElement('option');
        placeholderStu.value = '';
        placeholderStu.textContent = 'Select Student';
        placeholderStu.disabled = true;
        placeholderStu.selected = true;
        studentSelect.appendChild(placeholderStu);
        let eligibleStudents = this.students;
        const subjectSelected = document.getElementById('marks-subject')?.value || document.getElementById('enrollment-subject')?.value || '';
        if (subjectSelected) {
            const subjId = parseInt(subjectSelected);
            const enrolledIds = new Set(this.enrollments.filter(e => e.subjectId === subjId).map(e => e.studentId));
            eligibleStudents = eligibleStudents.filter(s => enrolledIds.has(s.id));
        }
        eligibleStudents.forEach(student => {
            const option = document.createElement('option');
            option.value = student.id;
            option.textContent = `${student.name} (Grade ${student.grade})`;
            studentSelect.appendChild(option);
        });

        // Populate subjects
        const subjectPlaceholder = '<option value="" disabled selected>Select Subject</option>';
        subjectSelect.innerHTML = subjectPlaceholder + this.subjects.map(subject => `<option value="${subject.id}">${subject.name}</option>`).join('');
        filterSubjectSelect.innerHTML = '<option value="">All Subjects</option>' + this.subjects.map(subject => `<option value="${subject.id}">${subject.name}</option>`).join('');

        // Default year to current and populate year filter dropdown (current year ± 4)
        const currentYear = new Date().getFullYear();
        if (yearInput && !yearInput.value) {
            yearInput.value = currentYear;
        }
        if (yearFilterSelect && yearFilterSelect.options.length <= 1) {
            for (let y = currentYear + 1; y >= currentYear - 4; y--) {
                const opt = document.createElement('option');
                opt.value = y;
                opt.textContent = y;
                yearFilterSelect.appendChild(opt);
            }
        }
    }

    bindMarksEvents() {
        const marksForm = document.getElementById('marks-form');
        const marksValue = document.getElementById('marks-value');
        const marksGrade = document.getElementById('marks-grade');

        if (marksForm) {
            marksForm.addEventListener('submit', (e) => {
                e.preventDefault();
                this.handleMarksEntry();
            });
        }

        if (marksValue) {
            marksValue.addEventListener('input', () => {
                const marks = parseInt(marksValue.value);
                marksGrade.value = this.calculateGrade(marks);
            });
        }

        // Filter events
        const classFilter = document.getElementById('marks-filter-class');
        const subjectFilter = document.getElementById('marks-filter-subject');
        const yearFilter = document.getElementById('marks-filter-year');
        const termFilter = document.getElementById('marks-filter-term');
        const applyBtn = document.getElementById('apply-marks-filters');
        const resetBtn = document.getElementById('reset-marks-filters');

        if (applyBtn) {
            applyBtn.addEventListener('click', () => {
                // Require at least year and term to be selected to apply
                const yearVal = yearFilter.value;
                const termVal = termFilter.value;
                if (!yearVal || !termVal) {
                    this.showMessage('Please select Year and Term to apply filters', 'warning');
                    return;
                }
                this.marksFiltersApplied = true;
                this.filterMarksTable();
            });
        }

        if (resetBtn) {
            resetBtn.addEventListener('click', () => {
                classFilter.value = '';
                subjectFilter.value = '';
                yearFilter.value = '';
                termFilter.value = '';
                this.marksFiltersApplied = false;
                this.displayEmptyMarksPrompt();
                this.showMessage('Marks filters reset. Apply filters to view data.', 'success');
            });
        }
    }

    handleMarksEntry() {
        const studentId = parseInt(document.getElementById('marks-student').value);
        const subjectId = parseInt(document.getElementById('marks-subject').value);
        const year = parseInt(document.getElementById('marks-year').value);
        const term = parseInt(document.getElementById('marks-term').value);
        const marks = parseInt(document.getElementById('marks-value').value);

        if (!studentId || !subjectId || isNaN(marks) || isNaN(year) || isNaN(term)) {
            this.showMessage('Please fill all fields correctly', 'error');
            return;
        }

        // Save via API (upsert behavior)
        this.apiPost(`${this.api.marks}?action=create`, { student_id: studentId, subject_id: subjectId, year, term, marks })
            .then(json => {
                if (!json.success) { this.showMessage(json.message || 'Failed to save marks', 'error'); return; }
                // Refresh marks for student for consistency
                this.apiGet(`${this.api.marks}?action=list&student_id=${studentId}`)
                    .then(res => {
                        const list = res.data?.marks || [];
                        this.marks = this.marks.filter(m => m.studentId !== studentId).concat(list.map(m => ({ id: m.id, studentId: m.student_id, subjectId: m.subject_id, marks: m.marks, grade: m.grade_letter, year: m.year, term: m.term })));
                        this.showMessage('Marks saved successfully!', 'success');
        document.getElementById('marks-form').reset();
                        if (this.marksFiltersApplied) { this.filterMarksTable(); } else { this.displayEmptyMarksPrompt(); }
        this.updateStudentTotalMarks();
                    });
            })
            .catch(() => this.showMessage('Network error saving marks', 'error'));
    }

    updateStudentTotalMarks() {
        this.students.forEach(student => {
            const studentMarks = this.marks.filter(m => m.studentId === student.id);
            student.totalMarks = studentMarks.reduce((sum, mark) => sum + mark.marks, 0);
        });
        localStorage.setItem('students', JSON.stringify(this.students));
    }

    displayMarksTable() {
        const tbody = document.getElementById('marks-tbody');
        if (!tbody) return;

        // Initially keep empty until filters are applied
        if (!this.marksFiltersApplied) {
            this.displayEmptyMarksPrompt();
            return;
        }

        this.filterMarksTable();
    }

    filterMarksTable() {
        const tbody = document.getElementById('marks-tbody');
        const classFilter = document.getElementById('marks-filter-class').value;
        const subjectFilter = document.getElementById('marks-filter-subject').value;
        const yearFilter = document.getElementById('marks-filter-year').value;
        const termFilter = document.getElementById('marks-filter-term').value;

        // If filters not applied, show prompt
        if (!this.marksFiltersApplied) {
            this.displayEmptyMarksPrompt();
            return;
        }

        // Fetch marks from API with filters
        const params = new URLSearchParams();
        if (subjectFilter) params.append('subject_id', subjectFilter);
        if (yearFilter) params.append('year', yearFilter);
        if (termFilter) params.append('term', termFilter);
        this.apiGet(`${this.api.marks}?action=list&${params.toString()}`)
            .then(res => {
                let filteredMarks = (res.data?.marks || []).map(m => ({ id: m.id, studentId: m.student_id, subjectId: m.subject_id, marks: m.marks, grade: m.grade_letter, year: m.year, term: m.term }));

        if (classFilter) {
            filteredMarks = filteredMarks.filter(mark => {
                const student = this.students.find(s => s.id === mark.studentId);
                return student && student.grade === classFilter;
            });
        }

        tbody.innerHTML = '';

        if (filteredMarks.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; color: #64748b;">No marks found for selected filters</td></tr>';
            return;
        }

        filteredMarks.forEach(mark => {
            const student = this.students.find(s => s.id === mark.studentId);
            const subject = this.subjects.find(s => s.id === mark.subjectId);
            if (student && subject) {
                const row = document.createElement('tr');
                row.innerHTML = `
                    <td>${student.name}</td>
                    <td>${subject.name}</td>
                    <td>${mark.marks}</td>
                    <td><span class="grade-badge grade-${mark.grade.toLowerCase()}">${mark.grade}</span></td>
                    <td>
                        <div class="action-btns">
                            <button class="btn-small btn-edit" onclick="dashboard.editMark(${mark.id})">Edit</button>
                            <button class="btn-small btn-delete" onclick="dashboard.deleteMark(${mark.id})">Delete</button>
                        </div>
                    </td>
                `;
                tbody.appendChild(row);
            }
                });
        });
    }

    displayEmptyMarksPrompt() {
        const tbody = document.getElementById('marks-tbody');
        if (!tbody) return;
        tbody.innerHTML = '<tr><td colspan="5" style="text-align: center; color: #64748b;">Apply filters to view marks</td></tr>';
    }

    editMark(markId) {
        const mark = this.marks.find(m => m.id === markId);
        if (mark) {
            document.getElementById('marks-student').value = mark.studentId;
            document.getElementById('marks-subject').value = mark.subjectId;
            document.getElementById('marks-value').value = mark.marks;
            document.getElementById('marks-grade').value = mark.grade;
            document.getElementById('marks-year').value = mark.year || new Date().getFullYear();
            document.getElementById('marks-term').value = mark.term || '';
        }
    }

    deleteMark(markId) {
        if (confirm('Are you sure you want to delete this mark?')) {
            this.apiPost(`${this.api.marks}?action=delete`, { id: markId })
                .then(json => {
                    if (!json.success) { this.showMessage(json.message || 'Failed to delete mark', 'error'); return; }
            this.marks = this.marks.filter(m => m.id !== markId);
            this.showMessage('Mark deleted successfully!', 'success');
            this.displayMarksTable();
            this.updateStudentTotalMarks();
                })
                .catch(() => this.showMessage('Network error deleting mark', 'error'));
        }
    }

    loadAnalytics() {
        this.displayAnalyticsInterface();
    }

    displayAnalyticsInterface() {
        const section = document.getElementById('analytics-section');
        if (!section.querySelector('.analytics-content')) {
            section.innerHTML = `
                <div class="section-header">
                    <h2>Analytics & Reports</h2>
                </div>
                
                <!-- Analytics Filters -->
                <div class="analytics-filters-container">
                    <div class="analytics-filter-card">
                        <h3>📊 Filter Analytics Data</h3>
                        <div class="analytics-filter-form">
                            <div class="filter-row">
                                <div class="filter-group">
                                    <label for="analytics-grade-filter">Grade</label>
                                    <select id="analytics-grade-filter" name="grade">
                                        <option value="">All Grades</option>
                                        <option value="9">Grade 9</option>
                                        <option value="10">Grade 10</option>
                                        <option value="11">Grade 11</option>
                                        <option value="12">Grade 12</option>
                                    </select>
                                </div>
                                <div class="filter-group">
                                    <label for="analytics-year-filter">Year</label>
                                    <select id="analytics-year-filter" name="year">
                                        <option value="">Select Year</option>
                                    </select>
                                </div>
                                <div class="filter-group">
                                    <label for="analytics-term-filter">Term</label>
                                    <select id="analytics-term-filter" name="term">
                                        <option value="">All Terms</option>
                                        <option value="1">Term 1</option>
                                        <option value="2">Term 2</option>
                                        <option value="3">Term 3</option>
                                    </select>
                                </div>
                                <div class="filter-group filter-actions">
                                    <button type="button" id="apply-analytics-filters" class="btn-primary">
                                        <span>🔍</span>
                                        Apply
                                    </button>
                                    <button type="button" id="reset-analytics-filters" class="btn-secondary">
                                        <span>🔄</span>
                                        Reset
                                    </button>
                                </div>
                            </div>
                        </div>
                        <div class="filter-status" id="analytics-filter-status">
                            <span class="status-text">📋 Select Year and Term to view analytics</span>
                        </div>
                    </div>
                </div>
                
                <div class="analytics-content">
                    <!-- Comprehensive Analytics Table -->
                    <div class="analytics-section">
                        <h3>📊 Student Performance Analytics</h3>
                        <div class="analytics-summary" id="analytics-summary" style="margin-bottom: 20px; padding: 16px; background: #f8fafc; border-radius: 8px; border: 1px solid #e2e8f0;">
                            <p style="color: #64748b; text-align: center; margin: 0;">Select filters above to view analytics</p>
                        </div>
                    <div class="analytics-table-container">
                        <table class="data-table" id="analytics-table">
                            <thead>
                                <tr id="analytics-head-row">
                                        <!-- Dynamic header: Rank, Name, Grade, Total Marks, Avg, then subjects -->
                                </tr>
                            </thead>
                            <tbody id="analytics-tbody">
                                    <tr><td colspan="4" style="text-align: center; color: #64748b;">No data available</td></tr>
                            </tbody>
                        </table>
                        </div>
                    </div>
                </div>
            `;
        }

        this.populateAnalyticsSubjects();
        this.bindAnalyticsFilterEvents();
        this.updateStudentTotalMarks();
    }

    displayStudentRankings() {
        const container = document.getElementById('student-rankings');
        const rankedStudents = this.rankStudents();

        container.innerHTML = '';

        if (rankedStudents.length === 0) {
            container.innerHTML = '<p style="color: #64748b;">No student data available</p>';
            return;
        }

        rankedStudents.slice(0, 10).forEach((student, index) => {
            const rankItem = document.createElement('div');
            rankItem.className = 'rank-item';
            
            let rankIcon = '🏆';
            if (index === 1) rankIcon = '🥈';
            else if (index === 2) rankIcon = '🥉';
            else if (index > 2) rankIcon = `${index + 1}`;

            rankItem.innerHTML = `
                <div class="rank-position">${rankIcon}</div>
                <div class="rank-info">
                    <div class="rank-name">${student.name}</div>
                    <div class="rank-details">Grade ${student.grade} • ${student.totalMarks} marks</div>
                </div>
            `;
            container.appendChild(rankItem);
        });
    }

    displaySubjectStatistics() {
        const container = document.getElementById('subject-statistics');
        container.innerHTML = '';

        this.subjects.forEach(subject => {
            const subjectMarks = this.marks.filter(m => m.subjectId === subject.id);
            
            if (subjectMarks.length > 0) {
                const marks = subjectMarks.map(m => m.marks);
                const stats = {
                    min: Math.min(...marks),
                    max: Math.max(...marks),
                    average: Math.round(marks.reduce((sum, mark) => sum + mark, 0) / marks.length)
                };

                const statItem = document.createElement('div');
                statItem.className = 'stat-item';
                statItem.innerHTML = `
                    <h4>${subject.name}</h4>
                    <div class="stat-values">
                        <span>Min: <strong>${stats.min}</strong></span>
                        <span>Max: <strong>${stats.max}</strong></span>
                        <span>Avg: <strong>${stats.average}</strong></span>
                    </div>
                `;
                container.appendChild(statItem);
            }
        });
    }

    renderAverageMarksBySubject() {
        const container = document.getElementById('avg-marks-by-subject');
        if (!container) return;

        container.innerHTML = '';

        if (this.subjects.length === 0) {
            container.innerHTML = '<p style="color: #64748b;">No subjects available</p>';
            return;
        }

        // Group students by grade
        const grades = ['9', '10', '11', '12'];
        const gradeGroups = {};
        grades.forEach(grade => {
            gradeGroups[grade] = this.students.filter(s => s.grade === grade);
        });

        const list = document.createElement('div');
        list.style.display = 'flex';
        list.style.flexDirection = 'column';
        list.style.gap = '12px';

        this.subjects
            .slice()
            .sort((a, b) => a.name.localeCompare(b.name))
            .forEach(subject => {
                const subjectCard = document.createElement('div');
                subjectCard.style.background = '#f8fafc';
                subjectCard.style.border = '1px solid #e2e8f0';
                subjectCard.style.borderRadius = '8px';
                subjectCard.style.padding = '16px';

                // Subject header
                const subjectHeader = document.createElement('div');
                subjectHeader.style.display = 'flex';
                subjectHeader.style.alignItems = 'center';
                subjectHeader.style.gap = '8px';
                subjectHeader.style.marginBottom = '12px';
                subjectHeader.innerHTML = `
                    <span style="font-size: 18px;">${subject.icon || '📚'}</span>
                    <strong style="font-size: 16px;">${subject.name}</strong>
                `;
                subjectCard.appendChild(subjectHeader);

                // Grade-wise averages
                const gradeAverages = document.createElement('div');
                gradeAverages.style.display = 'flex';
                gradeAverages.style.flexWrap = 'wrap';
                gradeAverages.style.gap = '8px';

                grades.forEach(grade => {
                    const gradeStudents = gradeGroups[grade];
                    if (gradeStudents.length > 0) {
                        const gradeMarks = this.marks.filter(m => 
                            m.subjectId === subject.id && 
                            gradeStudents.some(s => s.id === m.studentId)
                        ).map(m => m.marks);
                        
                        const avg = gradeMarks.length > 0 ? 
                            Math.round(gradeMarks.reduce((s, v) => s + v, 0) / gradeMarks.length) : 0;
                        
                        const gradeBadge = document.createElement('div');
                        gradeBadge.style.display = 'flex';
                        gradeBadge.style.alignItems = 'center';
                        gradeBadge.style.gap = '6px';
                        gradeBadge.style.padding = '6px 12px';
                        gradeBadge.style.background = '#ffffff';
                        gradeBadge.style.border = '1px solid #d1d5db';
                        gradeBadge.style.borderRadius = '6px';
                        gradeBadge.style.fontSize = '14px';
                        
                        // Color code based on average
                        let color = '#6b7280';
                        if (avg >= 80) color = '#059669';
                        else if (avg >= 60) color = '#d97706';
                        else if (avg > 0) color = '#dc2626';
                        
                        gradeBadge.innerHTML = `
                            <span style="font-weight: 500;">Grade ${grade}:</span>
                            <span style="font-weight: 600; color: ${color};">${avg}</span>
                        `;
                        gradeAverages.appendChild(gradeBadge);
                    }
                });

                if (gradeAverages.children.length === 0) {
                    gradeAverages.innerHTML = '<span style="color: #9ca3af; font-style: italic;">No marks available</span>';
                }

                subjectCard.appendChild(gradeAverages);
                list.appendChild(subjectCard);
            });

        container.appendChild(list);
    }

    displayClassPerformance() {
        const container = document.getElementById('class-performance');
        container.innerHTML = '';

        const classes = ['9', '10', '11', '12'];
        
        classes.forEach(grade => {
            const classStudents = this.students.filter(s => s.grade === grade);
            if (classStudents.length > 0) {
                const classTotalMarks = classStudents.reduce((sum, student) => sum + student.totalMarks, 0);
                const classAverage = Math.round(classTotalMarks / classStudents.length);

                const performanceItem = document.createElement('div');
                performanceItem.className = 'performance-item';
                performanceItem.innerHTML = `
                    <h4>Class ${grade}</h4>
                    <div class="performance-stats">
                        <span>Students: <strong>${classStudents.length}</strong></span>
                        <span>Average: <strong>${classAverage}</strong></span>
                    </div>
                `;
                container.appendChild(performanceItem);
            }
        });
    }

    displayGradeDistribution() {
        const container = document.getElementById('grade-distribution');
        container.innerHTML = '';

        const gradeCount = { A: 0, B: 0, S: 0, F: 0 };
        
        this.marks.forEach(mark => {
            gradeCount[mark.grade]++;
        });

        const total = Object.values(gradeCount).reduce((sum, count) => sum + count, 0);

        if (total > 0) {
            Object.entries(gradeCount).forEach(([grade, count]) => {
                const percentage = Math.round((count / total) * 100);
                const gradeItem = document.createElement('div');
                gradeItem.className = 'grade-item';
                gradeItem.innerHTML = `
                    <div class="grade-label">
                        <span class="grade-badge grade-${grade.toLowerCase()}">${grade}</span>
                        <span>${count} (${percentage}%)</span>
                    </div>
                    <div class="grade-bar">
                        <div class="grade-fill grade-${grade.toLowerCase()}" style="width: ${percentage}%"></div>
                    </div>
                `;
                container.appendChild(gradeItem);
            });
        } else {
            container.innerHTML = '<p style="color: #64748b;">No grade data available</p>';
        }
    }

    populateAnalyticsSubjects() {
        const subjectSelect = document.getElementById('analytics-subject-filter');
        const yearSelect = document.getElementById('analytics-year-filter');
        if (!subjectSelect && !yearSelect) return;

        if (subjectSelect) {
        // Clear existing options except the first "All Subjects" option
        subjectSelect.innerHTML = '<option value="">All Subjects</option>';
        // Populate with available subjects
        this.subjects.forEach(subject => {
            const option = document.createElement('option');
            option.value = subject.id;
            option.textContent = subject.name;
            subjectSelect.appendChild(option);
        });
        }

        if (yearSelect && yearSelect.options.length <= 1) {
            const currentYear = new Date().getFullYear();
            for (let y = currentYear + 1; y >= currentYear - 4; y--) {
                const opt = document.createElement('option');
                opt.value = y;
                opt.textContent = y;
                yearSelect.appendChild(opt);
            }
        }
    }

    bindAnalyticsFilterEvents() {
        const applyButton = document.getElementById('apply-analytics-filters');
        const resetButton = document.getElementById('reset-analytics-filters');
        const statusElement = document.getElementById('analytics-filter-status');

        if (applyButton) {
            applyButton.addEventListener('click', () => {
                this.handleAnalyticsFilter();
            });
        }

        if (resetButton) {
            resetButton.addEventListener('click', () => {
                this.resetAnalyticsFilters();
            });
        }
    }

    handleAnalyticsFilter() {
        const gradeFilter = document.getElementById('analytics-grade-filter').value;
        const yearFilter = document.getElementById('analytics-year-filter').value;
        const termFilter = document.getElementById('analytics-term-filter').value;
        const statusElement = document.getElementById('analytics-filter-status');

        if (!yearFilter || !termFilter) {
            this.showMessage('Please select Year and Term to apply analytics filters', 'warning');
            return;
        }

        const filterData = {
            grade: gradeFilter || null,
            year: yearFilter || null,
            term: termFilter || null,
            timestamp: new Date().toISOString()
        };

        statusElement.innerHTML = '<span class="status-text">⏳ Applying filters...</span>';
        
        setTimeout(() => {
            let filterSummary = '📊 Filters applied:<br>';
            if (filterData.grade) filterSummary += `• Grade: ${filterData.grade}<br>`;
            filterSummary += `• Year: ${filterData.year}<br>`;
            filterSummary += `• Term: ${filterData.term}<br>`;
            filterSummary += `• Timestamp: ${new Date(filterData.timestamp).toLocaleString()}`;
            statusElement.innerHTML = `<span class="status-text">${filterSummary}</span>`;
            
            this.analyticsFiltersApplied = true;
            this.displayComprehensiveAnalytics(filterData.grade, filterData.year, filterData.term);
            this.showMessage('Analytics updated.', 'success');
        }, 400);
    }

    resetAnalyticsFilters() {
        document.getElementById('analytics-grade-filter').value = '';
        const yearInput = document.getElementById('analytics-year-filter');
        const termInput = document.getElementById('analytics-term-filter');
        if (yearInput) yearInput.value = '';
        if (termInput) termInput.value = '';
        
        const statusElement = document.getElementById('analytics-filter-status');
        statusElement.innerHTML = '<span class="status-text">📋 Select Year and Term to view analytics</span>';

        this.analyticsFiltersApplied = false;
        this.displayAnalyticsEmptyPrompt();
        this.displayComprehensiveAnalytics(); // Clear analytics
        this.showMessage('Filters reset', 'success');
    }

    getDateRangeLabel(value) {
        const labels = {
            'all': 'All Time',
            'current-semester': 'Current Semester',
            'last-month': 'Last Month',
            'last-week': 'Last Week'
        };
        return labels[value] || 'All Time';
    }

    applyAnalyticsFilters(filterData) {
        // Deprecated in new analytics UI; left for future use
    }

    displayFilteredAnalytics(filterData) {
        // This method can be used to display filtered analytics
        // For now, it's a placeholder for future database integration
        console.log('Displaying analytics for filters:', filterData);
        
        // Deprecated in new analytics UI
    }

    displayTopMarksList(gradeFilter = '', subjectFilter = '', yearFilter = '', termFilter = '') {
        const container = document.getElementById('top-marks-list');
        if (!container) return;

        container.innerHTML = '';

        // Build enriched marks list
        let enriched = this.marks.map(m => {
            const student = this.students.find(s => s.id === m.studentId);
            const subject = this.subjects.find(s => s.id === m.subjectId);
            return student && subject ? { ...m, student, subject } : null;
        }).filter(Boolean);

        // Apply filters
        if (gradeFilter) {
            enriched = enriched.filter(item => item.student.grade === gradeFilter);
        }
        if (subjectFilter) {
            const subjId = parseInt(subjectFilter);
            enriched = enriched.filter(item => item.subject.id === subjId);
        }
        if (yearFilter) {
            enriched = enriched.filter(item => item.year === parseInt(yearFilter));
        }
        if (termFilter) {
            enriched = enriched.filter(item => item.term === parseInt(termFilter));
        }

        if (enriched.length === 0) {
            container.innerHTML = '<p style="color: #64748b;">No marks found for selected filters</p>';
            return;
        }

        // Sort by marks desc and take top 10
        enriched.sort((a, b) => b.marks - a.marks);
        const top = enriched.slice(0, 10);

        top.forEach((item, index) => {
            const rankItem = document.createElement('div');
            rankItem.className = 'rank-item';
            const rankIcon = index === 0 ? '🏆' : (index === 1 ? '🥈' : (index === 2 ? '🥉' : `${index + 1}`));
            rankItem.innerHTML = `
                <div class="rank-position">${rankIcon}</div>
                <div class="rank-info">
                    <div class="rank-name">${item.student.name}</div>
                    <div class="rank-details">${item.subject.name} • ${item.marks} marks • Grade ${item.student.grade}${item.year ? ' • ' + item.year : ''}${item.term ? ' • T' + item.term : ''}</div>
                </div>
            `;
            container.appendChild(rankItem);
        });
    }

    displayTopScorersByGrade(subjectFilter = '', yearFilter = '', termFilter = '', gradeFilter = '') {
        const container = document.getElementById('top-scorers-by-grade');
        if (!container) return;

        container.innerHTML = '';

        // Determine subjects to show
        let subjectsToShow = this.subjects;
        if (subjectFilter) {
            const subjId = parseInt(subjectFilter);
            subjectsToShow = this.subjects.filter(s => s.id === subjId);
        }

        const grades = ['9', '10', '11', '12'];
        const gradesToShow = gradeFilter ? grades.filter(g => g === gradeFilter) : grades;

        subjectsToShow.forEach(subject => {
            // Subject header
            const subjectBlock = document.createElement('div');
            subjectBlock.className = 'subject-top-block';
            subjectBlock.innerHTML = `
                <div class="rank-section-title">${subject.name}</div>
            `;

            // Build list per grade
            gradesToShow.forEach(grade => {
                // Filter marks by subject/year/term and grade (current grade approximation)
                const marksForSubject = this.marks.filter(m => m.subjectId === subject.id);
                const filtered = marksForSubject.filter(m => {
                    const student = this.students.find(s => s.id === m.studentId);
                    if (!student) return false;
                    if (student.grade !== grade) return false;
                    if (yearFilter && m.year !== parseInt(yearFilter)) return false;
                    if (termFilter && m.term !== parseInt(termFilter)) return false;
                    return true;
                });

                let contentHtml = '';
                if (filtered.length === 0) {
                    contentHtml = `
                        <div class="rank-item">
                            <div class="rank-position">-</div>
                            <div class="rank-info">
                                <div class="rank-name">No data</div>
                                <div class="rank-details">Grade ${grade}</div>
                            </div>
                        </div>
                    `;
                } else {
                    // Top scorer for this grade
                    filtered.sort((a, b) => b.marks - a.marks);
                    const top = filtered[0];
                    const student = this.students.find(s => s.id === top.studentId);
                    const badge = '🏆';
                    contentHtml = `
                        <div class="rank-item">
                            <div class="rank-position">${badge}</div>
                            <div class="rank-info">
                                <div class="rank-name">${student ? student.name : 'Unknown'}</div>
                                <div class="rank-details">Grade ${grade} • ${top.marks} marks${top.year ? ' • ' + top.year : ''}${top.term ? ' • T' + top.term : ''}</div>
                            </div>
                        </div>
                    `;
                }

                const gradeContainer = document.createElement('div');
                gradeContainer.className = 'grade-top-item';
                gradeContainer.innerHTML = `
                    <div class="grade-top-header">Grade ${grade}</div>
                    ${contentHtml}
                `;
                subjectBlock.appendChild(gradeContainer);
            });

            container.appendChild(subjectBlock);
        });
    }

    displayComprehensiveAnalytics(gradeFilter = '', yearFilter = '', termFilter = '') {
        const summaryContainer = document.getElementById('analytics-summary');
        const theadRow = document.getElementById('analytics-head-row');
        const tbody = document.getElementById('analytics-tbody');
        
        if (!summaryContainer || !theadRow || !tbody) return;

        if (!this.analyticsFiltersApplied) {
            summaryContainer.innerHTML = '<p style="color: #64748b; text-align: center; margin: 0;">Select filters above to view analytics</p>';
            this.displayAnalyticsEmptyPrompt();
            return;
        }

        // Get filtered students
        let filteredStudents = this.students;
        if (gradeFilter) {
            filteredStudents = filteredStudents.filter(s => s.grade === gradeFilter);
        }

        if (filteredStudents.length === 0) {
            summaryContainer.innerHTML = '<p style="color: #64748b; text-align: center; margin: 0;">No students found for selected filters</p>';
            tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; color: #64748b;">No students found for selected filters</td></tr>';
            return;
        }

        // Get subjects that have marks in the filter scope
        const subjectIdsInScope = new Set();
        const marksInScope = this.marks.filter(mark => {
            if (yearFilter && mark.year !== parseInt(yearFilter)) return false;
            if (termFilter && mark.term !== parseInt(termFilter)) return false;
            const student = this.students.find(s => s.id === mark.studentId);
            if (!student) return false;
            if (gradeFilter && student.grade !== gradeFilter) return false;
            subjectIdsInScope.add(mark.subjectId);
            return true;
        });

        const subjectsInScope = this.subjects.filter(s => subjectIdsInScope.has(s.id))
            .sort((a, b) => a.name.localeCompare(b.name));

        if (subjectsInScope.length === 0) {
            summaryContainer.innerHTML = '<p style="color: #64748b; text-align: center; margin: 0;">No marks found for selected filters</p>';
            tbody.innerHTML = '<tr><td colspan="6" style="text-align: center; color: #64748b;">No marks found for selected filters</td></tr>';
            return;
        }

        // First, calculate class-wide max/min for each subject
        const classSubjectStats = {};
        subjectsInScope.forEach(subject => {
            const subjectMarks = marksInScope.filter(m => m.subjectId === subject.id);
            if (subjectMarks.length > 0) {
                const marks = subjectMarks.map(m => m.marks);
                classSubjectStats[subject.id] = {
                    classMax: Math.max(...marks),
                    classMin: Math.min(...marks)
                };
            } else {
                classSubjectStats[subject.id] = {
                    classMax: '-',
                    classMin: '-'
                };
            }
        });

        // Calculate comprehensive data for each student
        const studentAnalytics = filteredStudents.map(student => {
            const studentMarks = marksInScope.filter(m => m.studentId === student.id);
            const subjectData = {};
            let totalMarks = 0;
            let subjectCount = 0;

            subjectsInScope.forEach(subject => {
                const subjectMarks = studentMarks.filter(m => m.subjectId === subject.id);
                if (subjectMarks.length > 0) {
                    const avg = Math.round(subjectMarks.reduce((sum, m) => sum + m.marks, 0) / subjectMarks.length);
                    const classStats = classSubjectStats[subject.id];
                    
                    subjectData[subject.id] = {
                        average: avg,
                        max: classStats.classMax,  // Class-wide maximum
                        min: classStats.classMin,  // Class-wide minimum
                        count: subjectMarks.length
                    };
                    totalMarks += avg;
                    subjectCount++;
                } else {
                    subjectData[subject.id] = {
                        average: '-',
                        max: classSubjectStats[subject.id]?.classMax || '-',
                        min: classSubjectStats[subject.id]?.classMin || '-',
                        count: 0
                    };
                }
            });

            const overallAverage = subjectCount > 0 ? Math.round(totalMarks / subjectCount) : 0;

            return {
                ...student,
                subjectData,
                totalMarks,
                overallAverage,
                subjectCount
            };
        });

        // Sort by total marks (descending)
        studentAnalytics.sort((a, b) => b.totalMarks - a.totalMarks);

        // Update summary with highest and lowest performers
        const highest = studentAnalytics[0];
        const lowest = studentAnalytics[studentAnalytics.length - 1];
        
        summaryContainer.innerHTML = `
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px; text-align: center;">
                <div style="padding: 12px; background: #ecfdf5; border-radius: 6px; border: 1px solid #10b981;">
                    <div style="font-weight: 600; color: #059669; margin-bottom: 4px;">🏆 Highest Performer</div>
                    <div style="font-size: 18px; font-weight: 700; color: #047857;">${highest.name}</div>
                    <div style="font-size: 14px; color: #065f46;">Grade ${highest.grade} • ${highest.totalMarks} marks • ${highest.overallAverage} avg</div>
                </div>
                <div style="padding: 12px; background: #fef2f2; border-radius: 6px; border: 1px solid #ef4444;">
                    <div style="font-weight: 600; color: #dc2626; margin-bottom: 4px;">📉 Lowest Performer</div>
                    <div style="font-size: 18px; font-weight: 700; color: #b91c1c;">${lowest.name}</div>
                    <div style="font-size: 14px; color: #991b1b;">Grade ${lowest.grade} • ${lowest.totalMarks} marks • ${lowest.overallAverage} avg</div>
                </div>
            </div>
        `;

        // Build table header
        theadRow.innerHTML = '';
        const headers = ['Rank', 'Student Name', 'Grade', 'Total Marks', 'Average', ...subjectsInScope.map(s => s.name)];
        headers.forEach(header => {
            const th = document.createElement('th');
            th.textContent = header;
            th.style.padding = '12px 8px';
            th.style.borderBottom = '2px solid #e2e8f0';
            th.style.fontWeight = '600';
            th.style.backgroundColor = '#f8fafc';
            theadRow.appendChild(th);
        });

        // Build table body
        tbody.innerHTML = '';
        studentAnalytics.forEach((student, index) => {
            const tr = document.createElement('tr');
            tr.style.borderBottom = '1px solid #f1f5f9';

            // Rank with special styling for top 3
            const rankCell = document.createElement('td');
            rankCell.style.padding = '12px 8px';
            rankCell.style.textAlign = 'center';
            rankCell.style.fontWeight = '600';
            
            if (index === 0) {
                rankCell.innerHTML = '🥇';
                rankCell.style.color = '#f59e0b';
            } else if (index === 1) {
                rankCell.innerHTML = '🥈';
                rankCell.style.color = '#6b7280';
            } else if (index === 2) {
                rankCell.innerHTML = '🥉';
                rankCell.style.color = '#cd7c2f';
            } else {
                rankCell.textContent = index + 1;
            }
            tr.appendChild(rankCell);

            // Student name
            const nameCell = document.createElement('td');
            nameCell.textContent = student.name;
            nameCell.style.padding = '12px 8px';
            nameCell.style.fontWeight = '500';
            tr.appendChild(nameCell);

            // Grade
            const gradeCell = document.createElement('td');
            gradeCell.textContent = student.grade;
            gradeCell.style.padding = '12px 8px';
            gradeCell.style.textAlign = 'center';
            tr.appendChild(gradeCell);

            // Total marks
            const totalCell = document.createElement('td');
            totalCell.textContent = student.totalMarks;
            totalCell.style.padding = '12px 8px';
            totalCell.style.textAlign = 'center';
            totalCell.style.fontWeight = '600';
            totalCell.style.backgroundColor = '#f8fafc';
            tr.appendChild(totalCell);

            // Overall average
            const avgCell = document.createElement('td');
            avgCell.textContent = student.overallAverage;
            avgCell.style.padding = '12px 8px';
            avgCell.style.textAlign = 'center';
            avgCell.style.fontWeight = '600';
            if (student.overallAverage >= 80) avgCell.style.color = '#059669';
            else if (student.overallAverage >= 60) avgCell.style.color = '#d97706';
            else if (student.overallAverage > 0) avgCell.style.color = '#dc2626';
            tr.appendChild(avgCell);

            // Subject data
            subjectsInScope.forEach(subject => {
                const cell = document.createElement('td');
                const data = student.subjectData[subject.id];
                cell.style.padding = '12px 8px';
                cell.style.textAlign = 'center';
                
                if (data.average !== '-') {
                    cell.innerHTML = `
                        <div style="font-weight: 500; margin-bottom: 2px;">${data.average}</div>
                        <div style="font-size: 11px; color: #6b7280;">Max: ${data.max} | Min: ${data.min}</div>
                    `;
                    // Color code based on average
                    if (data.average >= 80) cell.style.color = '#059669';
                    else if (data.average >= 60) cell.style.color = '#d97706';
                    else cell.style.color = '#dc2626';
                } else {
                    cell.textContent = '-';
                    cell.style.color = '#9ca3af';
                }
                tr.appendChild(cell);
            });

            tbody.appendChild(tr);
        });
    }

    displayAnalyticsEmptyPrompt() {
        const tbody = document.getElementById('analytics-tbody');
        if (!tbody) return;
        tbody.innerHTML = '<tr><td colspan="9" style="text-align: center; color: #64748b;">No data available</td></tr>';
    }


    // Student Management Methods
    openAddStudentModal() {
        document.getElementById('modal-title').textContent = 'Add New Student';
        document.getElementById('student-form').reset();
        this.openModal('student-modal');
    }

    editStudent(studentId) {
        const student = this.students.find(s => s.id === studentId);
        if (student) {
            document.getElementById('modal-title').textContent = 'Edit Student';
            document.getElementById('student-name').value = student.name;
            document.getElementById('student-grade').value = student.grade;
            document.getElementById('student-gender').value = student.gender;
            document.getElementById('student-age').value = student.age;
            document.getElementById('student-email').value = student.email;
            
            // Store student ID for editing
            document.getElementById('student-form').dataset.editingId = studentId;
            this.openModal('student-modal');
        }
    }

    saveStudent() {
        const form = document.getElementById('student-form');
        const studentData = {
            name: document.getElementById('student-name').value,
            grade: document.getElementById('student-grade').value,
            gender: document.getElementById('student-gender').value,
            age: parseInt(document.getElementById('student-age').value),
            email: document.getElementById('student-email').value
        };

        const editingId = form.dataset.editingId;
        const isUpdate = Boolean(editingId);
        const payload = isUpdate ? { id: parseInt(editingId), ...studentData } : studentData;
        const action = isUpdate ? 'update' : 'create';

        this.apiPost(`${this.api.students}?action=${action}`, payload)
            .then(json => {
                if (!json.success) { this.showMessage(json.message || (isUpdate ? 'Failed to update student' : 'Failed to add student'), 'error'); return; }
                return this.apiGet(`${this.api.students}?action=list`);
            })
            .then(res => {
                if (!res) return;
                this.students = (res.data?.students || []).map(s => ({ id: s.id, name: s.name, grade: s.grade, gender: s.gender, age: s.age, email: s.email, totalMarks: s.total_marks ?? 0 }));
        this.closeModal('student-modal');
        if (this.currentSection === 'students') {
            this.displayFilteredStudents(this.students);
            this.updateSearchResultsInfo(this.students.length, '', '', '');
        }
        this.updateStatistics();
        this.renderStudentsBarChart();
                this.showMessage(isUpdate ? 'Student updated successfully!' : 'Student added successfully!', 'success');
            })
            .catch(() => this.showMessage('Network error saving student', 'error'))
            .finally(() => { delete form.dataset.editingId; });
    }

    deleteStudent(studentId) {
        if (confirm('Are you sure you want to delete this student?')) {
            this.apiPost(`${this.api.students}?action=delete`, { id: studentId })
                .then(json => {
                    if (!json.success) { this.showMessage(json.message || 'Failed to delete student', 'error'); return; }
            this.students = this.students.filter(s => s.id !== studentId);
            this.showMessage('Student deleted successfully!', 'success');
            if (this.currentSection === 'students') {
                this.displayFilteredStudents(this.students);
                this.updateSearchResultsInfo(this.students.length, '', '', '');
            }
            this.updateStatistics();
            this.renderStudentsBarChart();
                })
                .catch(() => this.showMessage('Network error deleting student', 'error'));
        }
    }

    // Subject Management Methods
    openAddSubjectModal() {
        document.getElementById('subject-modal-title').textContent = 'Add New Subject';
        document.getElementById('subject-form').reset();
        this.openModal('subject-modal');
    }

    saveSubject() {
        const form = document.getElementById('subject-form');
        const name = document.getElementById('subject-name').value.trim();
        const description = document.getElementById('subject-description').value.trim();

        if (!name) {
            this.showMessage('Please enter a subject name', 'error');
            return;
        }

        const editingId = form.dataset.editingId;

        if (editingId) {
            // Update existing subject
            this.apiPost(`${this.api.subjects}?action=update`, {
                id: parseInt(editingId),
                    name, 
                description,
                icon: this.getSubjectIcon(name)
            })
            .then(res => {
                if (res.success) {
                this.showMessage('Subject updated successfully!', 'success');
            delete form.dataset.editingId;
                    this.closeModal('subject-modal');
                    if (this.currentSection === 'subjects') {
                        this.loadSubjects();
                    }
                    this.updateStatistics();
                } else {
                    this.showMessage(res.message || 'Failed to update subject', 'error');
                }
            })
            .catch(err => {
                this.showMessage('Failed to update subject', 'error');
                console.error('Update subject error:', err);
            });
        } else {
            // Add new subject
            this.apiPost(`${this.api.subjects}?action=create`, {
                name,
                description,
                icon: this.getSubjectIcon(name)
            })
            .then(res => {
                if (res.success) {
            this.showMessage('Subject added successfully!', 'success');
        this.closeModal('subject-modal');
        if (this.currentSection === 'subjects') {
            this.loadSubjects();
        }
        this.updateStatistics();
                } else {
                    this.showMessage(res.message || 'Failed to add subject', 'error');
                }
            })
            .catch(err => {
                this.showMessage('Failed to add subject', 'error');
                console.error('Add subject error:', err);
            });
        }
    }

    getSubjectIcon(subjectName) {
        // Simple icon mapping based on subject name
        const name = subjectName.toLowerCase();
        if (name.includes('math')) return '📐';
        if (name.includes('english') || name.includes('literature')) return '📖';
        if (name.includes('science') || name.includes('physics')) return '🔬';
        if (name.includes('chemistry')) return '⚗️';
        if (name.includes('biology')) return '🧬';
        if (name.includes('history')) return '📜';
        if (name.includes('art')) return '🎨';
        if (name.includes('music')) return '🎵';
        if (name.includes('pe') || name.includes('physical')) return '⚽';
        return '📚'; // default
    }

    editSubject(subjectId) {
        const subject = this.subjects.find(s => s.id === subjectId);
        if (subject) {
            document.getElementById('subject-modal-title').textContent = 'Edit Subject';
            document.getElementById('subject-name').value = subject.name;
            document.getElementById('subject-description').value = subject.description;
            
            // Store subject ID for editing
            document.getElementById('subject-form').dataset.editingId = subjectId;
            this.openModal('subject-modal');
        }
    }

    deleteSubject(subjectId) {
        if (confirm('Are you sure you want to delete this subject?')) {
            this.apiPost(`${this.api.subjects}?action=delete`, { id: subjectId })
                .then(json => {
                    if (!json.success) { this.showMessage(json.message || 'Failed to delete subject', 'error'); return; }
            this.subjects = this.subjects.filter(s => s.id !== subjectId);
            this.showMessage('Subject deleted successfully!', 'success');
                    if (this.currentSection === 'subjects') this.loadSubjects();
            this.updateStatistics();
                })
                .catch(() => this.showMessage('Network error deleting subject', 'error'));
        }
    }

    // Grade Management Methods
    updateStudentGrade(studentId, newGrade) {
        if (newGrade) {
            const student = this.students.find(s => s.id === studentId);
            if (student) {
                // Update via API
                this.apiPost(`${this.api.students}?action=update`, {
                    id: studentId,
                    name: student.name,
                    grade: newGrade,
                    gender: student.gender,
                    age: student.age,
                    email: student.email
                })
                .then(res => {
                    if (res.success) {
                        // Update local data
                        student.grade = newGrade;
                this.showMessage('Student grade updated successfully!', 'success');
                this.updateStatistics();
                this.renderStudentsBarChart();
                
                // Refresh grade assignment view if we're on that section
                if (this.currentSection === 'grades') {
                    this.displayStudentsForGrading(this.students);
                    this.updateGradeSearchResultsInfo(this.students.length, '', '', '');
                }
                    } else {
                        this.showMessage(res.message || 'Failed to update student grade', 'error');
                    }
                })
                .catch(err => {
                    this.showMessage('Failed to update student grade', 'error');
                    console.error('Update grade error:', err);
                });
            }
        }
    }

    // Utility Methods
    openModal(modalId) {
        document.getElementById(modalId).classList.add('active');
        document.body.style.overflow = 'hidden';
    }

    closeModal(modalId) {
        document.getElementById(modalId).classList.remove('active');
        document.body.style.overflow = 'auto';
    }

    showMessage(message, type) {
        Utils.showMessage(message, type);
    }

    logout() {
        if (confirm('Are you sure you want to logout?')) {
            localStorage.removeItem('currentTeacher');
            window.location.href = 'index.php';
        }
    }

    // Grading System Methods
    calculateGrade(marks) {
        if (marks >= 0 && marks < 40) return 'F';
        if (marks >= 40 && marks < 60) return 'S';
        if (marks >= 60 && marks < 75) return 'B';
        if (marks >= 75 && marks <= 100) return 'A';
        return 'Invalid';
    }

    calculateClassStatistics(className, subjectId) {
        const classMarks = this.marks.filter(mark => {
            const student = this.students.find(s => s.id === mark.studentId);
            return student && student.grade === className && mark.subjectId === subjectId;
        });

        if (classMarks.length === 0) {
            return { min: 0, max: 0, average: 0 };
        }

        const marks = classMarks.map(m => m.marks);
        return {
            min: Math.min(...marks),
            max: Math.max(...marks),
            average: marks.reduce((sum, mark) => sum + mark, 0) / marks.length
        };
    }

    rankStudents() {
        return this.students
            .map(student => {
                const studentMarks = this.marks.filter(m => m.studentId === student.id);
                const totalMarks = studentMarks.reduce((sum, mark) => sum + mark.marks, 0);
                return { ...student, totalMarks };
            })
            .sort((a, b) => b.totalMarks - a.totalMarks)
            .map((student, index) => ({ ...student, rank: index + 1 }));
    }
}

// Add CSS for additional styling
const additionalStyle = document.createElement('style');
additionalStyle.textContent = `
    .student-grade-item {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 16px;
        background: white;
        border-radius: 8px;
        margin-bottom: 12px;
        box-shadow: 0 2px 4px rgba(0,0,0,0.1);
    }

    .student-info h4 {
        margin: 0 0 4px 0;
        color: #1e293b;
    }

    .student-info p {
        margin: 0;
        color: #64748b;
        font-size: 14px;
    }

    .grade-controls select {
        padding: 8px 12px;
        border: 1px solid #e2e8f0;
        border-radius: 6px;
        background: white;
    }

    .grades-container {
        background: white;
        padding: 24px;
        border-radius: 16px;
        box-shadow: 0 4px 6px rgba(0,0,0,0.05);
    }

    .grade-filters {
        margin-bottom: 24px;
    }

    .grade-filters select {
        padding: 12px 16px;
        border: 2px solid #e2e8f0;
        border-radius: 8px;
        background: white;
        font-size: 14px;
    }
`;
document.head.appendChild(additionalStyle);

// Initialize dashboard when DOM is loaded
let dashboard;
document.addEventListener('DOMContentLoaded', () => {
    dashboard = new SchoolDashboard();
});
