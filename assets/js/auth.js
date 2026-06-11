class AuthManager {
    constructor() {
        this.isLoginMode = true;
        this.initializeElements();
        this.bindEvents();
        // Default action for plain form POST
        if (this.form) this.form.action = 'backend/login.php';
    }

    initializeElements() {
        this.form = document.getElementById('auth-form');
        this.formTitle = document.getElementById('form-title');
        this.formSubtitleText = document.getElementById('form-subtitle-text');
        this.toggleFormLink = document.getElementById('toggle-form');
        this.submitBtn = document.getElementById('submit-btn');
        this.nameGroup = document.getElementById('name-group');
        this.loginOptions = document.getElementById('login-options');
        this.emailInput = document.getElementById('email');
        this.passwordInput = document.getElementById('password');
        this.fullNameInput = document.getElementById('fullName');
    }

    bindEvents() {
        this.toggleFormLink.addEventListener('click', (e) => {
            e.preventDefault();
            this.toggleForm();
        });

        // Handle form submission
        this.form.addEventListener('submit', (e) => {
            e.preventDefault();
            this.handleFormSubmit();
        });
    }

    toggleForm() {
        this.isLoginMode = !this.isLoginMode;
        this.form.classList.add('form-transition');
        if (this.isLoginMode) {
            this.formTitle.textContent = 'Log In';
            this.formSubtitleText.textContent = "Don't have an account?";
            this.toggleFormLink.textContent = 'Create an account';
            this.submitBtn.textContent = 'Sign in';
            this.nameGroup.style.display = 'none';
            this.loginOptions.style.display = 'flex';
            // Ensure full name input doesn't block validation in login mode
            const full = document.getElementById('fullName');
            if (full) { full.disabled = true; full.required = false; }
        } else {
            this.formTitle.textContent = 'Sign Up';
            this.formSubtitleText.textContent = 'Already have an account?';
            this.toggleFormLink.textContent = 'Sign in';
            this.submitBtn.textContent = 'Create Account';
            this.nameGroup.style.display = 'block';
            this.loginOptions.style.display = 'none';
            const full = document.getElementById('fullName');
            if (full) { full.disabled = false; full.required = true; }
        }
        setTimeout(() => { this.form.classList.remove('form-transition'); }, 300);
    }

    async handleFormSubmit() {
        const formData = new FormData(this.form);
        const data = Object.fromEntries(formData.entries());

        if (this.isLoginMode) {
            // Handle login - redirect to login.php for server-side session handling
            this.form.action = 'backend/login.php';
            this.form.submit();
        } else {
            // Handle signup - use API call
            try {
                const response = await Utils.apiPost('backend/api/auth.php?action=signup', data);
                
                if (response.success) {
                    this.showMessage(response.message, 'success');
                    // Switch back to login mode after successful signup
                    setTimeout(() => {
                        this.toggleForm();
                        // Clear the form
                        this.form.reset();
                    }, 2000);
                } else {
                    this.showMessage(response.message, 'error');
                }
            } catch (error) {
                this.showMessage('Network error. Please try again.', 'error');
                console.error('Signup error:', error);
            }
        }
    }

    showMessage(message, type) {
        Utils.showMessage(message, type);
    }
}

// CSS animations are now handled in utils.js

// Initialize auth manager when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    try { new AuthManager(); } catch (error) { console.error('Error initializing AuthManager:', error); }
});
