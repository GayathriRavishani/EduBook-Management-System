<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>EduBook - School Management System</title>
    <link rel="stylesheet" href="assets/css/auth.css">
    <link href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
    <script src="assets/js/utils.js"></script>
</head>
<body>
    <div class="auth-container">
        <div class="auth-left">
            <div class="logo">
                <div class="logo-icon">📚</div>
                <span>EduBook</span>
            </div>
            <div class="welcome-content">
                <div class="illustration">
                    <div class="clipboard">
                        <div class="clipboard-header"></div>
                        <div class="clipboard-lines">
                            <div class="line checked"></div>
                            <div class="line checked"></div>
                            <div class="line unchecked"></div>
                        </div>
                        <div class="checkmark">✓</div>
                    </div>
                    <div class="floating-elements">
                        <div class="circle circle-1"></div>
                        <div class="circle circle-2"></div>
                        <div class="circle circle-3"></div>
                    </div>
                </div>
                <h1>Welcome!</h1>
                <p>Manage students, grades, and academic progress all in one place. </p>
            </div>
        </div>
        
        <div class="auth-right">
            <div class="auth-form">
                <h2 id="form-title">Log In</h2>
                <p class="form-subtitle">
                    <span id="form-subtitle-text">Don't have an account?</span>
                    <a href="#" id="toggle-form">Create an account</a>
                </p>
                <p class="form-note">Sign in to continue, or create a teacher account.</p>
                
                <form id="auth-form" method="post" action="backend/login.php">
                    <div class="input-group" id="name-group" style="display: none;">
                        <input type="text" id="fullName" name="full_name" placeholder="Full Name" required disabled>
                        <span class="input-icon">👤</span>
                    </div>
                    
                    <div class="input-group">
                        <input type="email" id="email" name="email" placeholder="Email Address" required>
                        <span class="input-icon">✉️</span>
                    </div>
                    
                    <div class="input-group">
                        <input type="password" id="password" name="password" placeholder="Password" required>
                        <span class="input-icon">🔒</span>
                    </div>
                    
                    <div class="form-options" id="login-options">
                        <label class="checkbox">
                            <input type="checkbox" id="remember">
                            <span class="checkmark">✓</span>
                            Remember password
                        </label>
                        <a href="#" class="forgot-password">Forgot your password?</a>
                    </div>
                    
                    <button type="submit" class="btn-primary" id="submit-btn">Sign in</button>
                    <a href="admin/index.php" class="btn-secondary" style="margin-top: 10px; display: inline-block; text-align: center; width: 100%;">Go to Admin Portal</a>
                </form>
            </div>
        </div>
    </div>
    
    <script src="assets/js/auth.js"></script>
</body>
 </html>
