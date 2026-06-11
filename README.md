# EduBook - School Management System

A comprehensive web-based school management system built with HTML, CSS, JavaScript, PHP, and MySQL. This system provides functionality for teachers to manage students, subjects, grades, enrollment, marks, and analytics.

## Features

### Authentication System
- **Teacher Login/Signup**: Professional login and registration forms
- **Admin Portal**: Admin panel for teacher approval

### Student Management
- ✅ Add new students with complete details
- ✅ Update student information
- ✅ Delete students from the system
- ✅ View all students with filtering options
- ✅ Grade assignment to students

### Subject Management
- ✅ Insert new subjects into the system
- ✅ Manage subject details (name, description, icon)
- ✅ Edit and delete subjects

### Enrollment System
- ✅ Enroll students to specific subjects
- ✅ View current enrollments
- ✅ Remove student enrollments

### Marks & Grading System
- ✅ Enter student marks for each subject
- ✅ Automatic grade calculation:
  - **A**: 75-100 marks
  - **B**: 60-75 marks  
  - **S**: 40-60 marks
  - **F**: 0-40 marks
- ✅ Filter marks by class and subject
- ✅ Update and delete marks

### Analytics & Reports
- ✅ Student rankings based on total marks
- ✅ Subject-wise statistics (min, max, average)
- ✅ Class performance analysis
- ✅ Grade distribution charts
- ✅ Calculate minimum, maximum, and average marks

### Admin Portal
- ✅ Approve/reject new teacher registrations
- ✅ View system overview and statistics
- ✅ Manage system settings
- ✅ Activity logs and monitoring

## Project Structure

```
school_managment/
├── index.html                 # Login/Signup page
├── dashboard.html             # Teacher dashboard
├── README.md                  # Project documentation
├── assets/
│   ├── css/
│   │   ├── auth.css          # Authentication page styles
│   │   └── dashboard.css     # Dashboard styles
│   └── js/
│       ├── auth.js           # Authentication logic
│       └── dashboard.js      # Dashboard functionality
├── admin/
│   ├── index.html            # Admin portal
│   ├── admin.css             # Admin-specific styles
│   └── admin.js              # Admin functionality
└── backend/
    ├── config/
    │   └── database.php      # Database configuration
    ├── models/
    │   ├── Teacher.php       # Teacher model
    │   └── Student.php       # Student model
    └── api/
        └── auth.php          # Authentication API endpoints
```

## Getting Started

### Prerequisites
- Web server (Apache/Nginx)
- PHP 7.4 or higher
- MySQL 5.7 or higher
- Modern web browser

### Installation

1. **Clone/Download the project**
   ```bash
   git clone <repository-url>
   cd school_managment
   ```

2. **Set up the database**
   - Create a MySQL database named `school_management`
   - Update database credentials in `backend/config/database.php`
   - The system will automatically create required tables on first run

3. **Configure web server**
   - Point your web server document root to the project directory
   - Ensure PHP is properly configured

4. **Access the application**
   - Open `index.html` in your browser
   - For admin access, go to `admin/index.html`

### Default Credentials

**Teacher Login:**
- Email: `john.doe@school.edu`
- Password: `password123`

**Admin Login:**
- Username: `admin`
- Password: `admin123`

## Usage Guide

### For Teachers

1. **Login**: Use your credentials to access the teacher dashboard
2. **Student Management**: Add, edit, and manage student information
3. **Subject Management**: Create and manage subjects
4. **Grade Assignment**: Assign students to appropriate grades
5. **Enrollment**: Enroll students in subjects
6. **Marks Entry**: Enter and manage student marks
7. **Analytics**: View comprehensive reports and rankings

### For Administrators

1. **Login**: Access the admin portal with admin credentials
2. **Teacher Approval**: Review and approve new teacher registrations
3. **System Overview**: Monitor system statistics and activity
4. **Settings**: Configure system preferences

## Technical Details

### Frontend Technologies
- **HTML5**: Semantic markup and structure
- **CSS3**: Modern styling with Flexbox and Grid
- **JavaScript ES6+**: Dynamic functionality and DOM manipulation
- **Responsive Design**: Mobile-friendly interface

### Backend Technologies (Planned)
- **PHP**: Server-side scripting
- **MySQL**: Database management
- **PDO**: Database abstraction layer
- **RESTful API**: Clean API endpoints

### Key Features
- **Professional UI/UX**: Clean, modern interface design
- **Real-time Updates**: Dynamic content updates without page refresh
- **Data Persistence**: Local storage for frontend demo
- **Security**: Input validation and sanitization
- **Responsive**: Works on desktop, tablet, and mobile devices

## Database Schema

### Tables
- `teachers`: Teacher accounts and approval status
- `students`: Student information and details
- `subjects`: Subject definitions
- `student_grades`: Grade assignments
- `enrollments`: Student-subject enrollments
- `marks`: Student marks and grades
- `admin_users`: Admin account management

## Development Notes

### Current Implementation
- Frontend is fully functional and connects to PHP backend APIs
- Database integration for data persistence
- All CRUD operations are implemented
- Responsive design for all screen sizes

### Production Considerations
- Replace local storage with PHP backend
- Implement proper authentication (tokens/sessions not included currently)
- Add input validation and sanitization
- Set up proper error handling
- Configure database connections
- Add backup and recovery procedures

## Browser Support
- Chrome 70+
- Firefox 65+
- Safari 12+
- Edge 79+

## Contributing
1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Test thoroughly
5. Submit a pull request

## License
This project is created for educational purposes.

## Support
For support or questions, please contact the development team.

---

**Note**: This is a demo version using local storage for data persistence. For production use, integrate with the provided PHP backend and MySQL database.
