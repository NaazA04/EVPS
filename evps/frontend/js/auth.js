// Configuration
const API_BASE_URL = 'http://localhost:5001/api';

// State
let selectedRole = 'admin';

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    initializeAuth();
    setupEventListeners();
});

// Initialize authentication
function initializeAuth() {
    // Check if user is already logged in
    const token = localStorage.getItem('authToken');
    if (token) {
        // Verify token and redirect to dashboard
        verifyToken(token);
    }
    
    // Check URL parameters for mode (login or signup)
    const urlParams = new URLSearchParams(window.location.search);
    const mode = urlParams.get('mode');
    
    if (mode === 'login') {
        switchTab('login');
    } else if (mode === 'signup') {
        switchTab('signup');
    }
}

// Setup event listeners
function setupEventListeners() {
    // Tab switching
    document.getElementById('loginTab').addEventListener('click', () => switchTab('login'));
    document.getElementById('signupTab').addEventListener('click', () => switchTab('signup'));

    // Role selection
    document.querySelectorAll('.role-btn').forEach(btn => {
        btn.addEventListener('click', function() {
            selectRole(this.dataset.role);
        });
    });

    // Form submissions
    document.getElementById('loginForm').addEventListener('submit', handleLogin);
    document.getElementById('signupForm').addEventListener('submit', handleSignup);

    // Form switching links
    document.querySelectorAll('.switch-form').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            switchTab(link.dataset.target);
        });
    });

    // Password toggle
    document.querySelectorAll('.toggle-password').forEach(btn => {
        btn.addEventListener('click', function() {
            togglePasswordVisibility(this.dataset.target);
        });
    });

    // Password strength checker
    document.getElementById('signupPassword').addEventListener('input', checkPasswordStrength);

    // Real-time validation
    document.getElementById('signupConfirmPassword').addEventListener('input', validatePasswordMatch);
    document.getElementById('signupEmail').addEventListener('blur', validateEmail);
}

// Switch between login and signup tabs
function switchTab(tab) {
    const loginTab = document.getElementById('loginTab');
    const signupTab = document.getElementById('signupTab');
    const loginForm = document.getElementById('loginForm');
    const signupForm = document.getElementById('signupForm');

    if (tab === 'login') {
        loginTab.classList.add('active');
        signupTab.classList.remove('active');
        loginForm.classList.add('active');
        signupForm.classList.remove('active');
    } else {
        signupTab.classList.add('active');
        loginTab.classList.remove('active');
        signupForm.classList.add('active');
        loginForm.classList.remove('active');
    }

    // Hide any error messages
    hideError();
}

// Select role
function selectRole(role) {
    selectedRole = role;
    
    // Update UI
    document.querySelectorAll('.role-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.role === role);
    });

    // Save to localStorage
    localStorage.setItem('selectedRole', role);

    // Update placeholders based on role
    updatePlaceholders(role);
}

// Update input placeholders based on role
function updatePlaceholders(role) {
    const emailInputs = document.querySelectorAll('input[type="email"]');
    const nameInput = document.getElementById('signupName');

    const placeholders = {
        admin: {
            email: 'admin@evps.com',
            name: 'Admin Name'
        },
        responder: {
            email: 'responder@emergency.com',
            name: 'Responder Name'
        },
        citizen: {
            email: 'citizen@example.com',
            name: 'Your Full Name'
        }
    };

    emailInputs.forEach(input => {
        input.placeholder = placeholders[role].email;
    });

    if (nameInput) {
        nameInput.placeholder = placeholders[role].name;
    }
}

// Toggle password visibility
function togglePasswordVisibility(targetId) {
    const input = document.getElementById(targetId);
    const btn = document.querySelector(`[data-target="${targetId}"]`);
    
    if (input.type === 'password') {
        input.type = 'text';
        btn.querySelector('.eye-icon').textContent = '👁️‍🗨️';
    } else {
        input.type = 'password';
        btn.querySelector('.eye-icon').textContent = '👁️';
    }
}

// Check password strength
function checkPasswordStrength(e) {
    const password = e.target.value;
    const strengthBar = document.querySelector('.strength-bar');
    
    let strength = 0;
    
    // Length check
    if (password.length >= 8) strength++;
    if (password.length >= 12) strength++;
    
    // Character variety checks
    if (/[a-z]/.test(password) && /[A-Z]/.test(password)) strength++;
    if (/[0-9]/.test(password)) strength++;
    if (/[^a-zA-Z0-9]/.test(password)) strength++;
    
    // Update strength bar
    strengthBar.className = 'strength-bar';
    if (strength <= 2) {
        strengthBar.classList.add('weak');
    } else if (strength <= 4) {
        strengthBar.classList.add('medium');
    } else {
        strengthBar.classList.add('strong');
    }
}

// Validate password match
function validatePasswordMatch() {
    const password = document.getElementById('signupPassword').value;
    const confirmPassword = document.getElementById('signupConfirmPassword').value;
    const confirmInput = document.getElementById('signupConfirmPassword');
    
    if (confirmPassword && password !== confirmPassword) {
        confirmInput.classList.add('invalid');
        confirmInput.classList.remove('valid');
    } else if (confirmPassword) {
        confirmInput.classList.add('valid');
        confirmInput.classList.remove('invalid');
    }
}

// Validate email format
function validateEmail(e) {
    const email = e.target.value;
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    
    if (email && !emailRegex.test(email)) {
        e.target.classList.add('invalid');
        e.target.classList.remove('valid');
    } else if (email) {
        e.target.classList.add('valid');
        e.target.classList.remove('invalid');
    }
}

// Handle login
async function handleLogin(e) {
    e.preventDefault();
    
    const form = e.target;
    const submitBtn = form.querySelector('button[type="submit"]');
    const formData = new FormData(form);
    
    const credentials = {
        email: formData.get('email'),
        password: formData.get('password'),
        role: selectedRole
    };
    
    // Validate inputs
    if (!credentials.email || !credentials.password) {
        showError('Please fill in all fields');
        return;
    }
    
    // Show loading state
    submitBtn.classList.add('loading');
    submitBtn.disabled = true;
    hideError();
    
    try {
        const response = await fetch(`${API_BASE_URL}/auth/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(credentials)
        });
        
        const data = await response.json();
        
        if (response.ok && data.success) {
            // Save token and user data
            localStorage.setItem('authToken', data.token);
            localStorage.setItem('userData', JSON.stringify(data.user));
            localStorage.setItem('userRole', data.user.role);
            
            // Show success message
            showSuccess('Login successful! Redirecting...');
            
            // Redirect to appropriate dashboard
            setTimeout(() => {
                redirectToDashboard(data.user.role);
            }, 1500);
        } else {
            showError(data.message || 'Login failed. Please check your credentials.');
            submitBtn.classList.remove('loading');
            submitBtn.disabled = false;
        }
    } catch (error) {
        console.error('Login error:', error);
        showError('Connection error. Please try again.');
        submitBtn.classList.remove('loading');
        submitBtn.disabled = false;
    }
}

// Handle signup
async function handleSignup(e) {
    e.preventDefault();
    
    const form = e.target;
    const submitBtn = form.querySelector('button[type="submit"]');
    const formData = new FormData(form);
    
    const userData = {
        name: formData.get('name'),
        email: formData.get('email'),
        password: formData.get('password'),
        confirmPassword: formData.get('confirmPassword'),
        role: selectedRole
    };
    
    // Validate inputs
    if (!userData.name || !userData.email || !userData.password || !userData.confirmPassword) {
        showError('Please fill in all fields');
        return;
    }
    
    if (userData.password !== userData.confirmPassword) {
        showError('Passwords do not match');
        return;
    }
    
    if (userData.password.length < 6) {
        showError('Password must be at least 6 characters long');
        return;
    }
    
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(userData.email)) {
        showError('Please enter a valid email address');
        return;
    }
    
    if (!formData.get('terms')) {
        showError('Please accept the terms and conditions');
        return;
    }
    
    // Show loading state
    submitBtn.classList.add('loading');
    submitBtn.disabled = true;
    hideError();
    
    try {
        const response = await fetch(`${API_BASE_URL}/auth/signup`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(userData)
        });
        
        const data = await response.json();
        
        if (response.ok && data.success) {
            // Save token and user data
            localStorage.setItem('authToken', data.token);
            localStorage.setItem('userData', JSON.stringify(data.user));
            localStorage.setItem('userRole', data.user.role);
            
            // Show success message
            showSuccess('Account created successfully! Redirecting...');
            
            // Redirect to appropriate dashboard
            setTimeout(() => {
                redirectToDashboard(data.user.role);
            }, 1500);
        } else {
            showError(data.message || 'Signup failed. Please try again.');
            submitBtn.classList.remove('loading');
            submitBtn.disabled = false;
        }
    } catch (error) {
        console.error('Signup error:', error);
        showError('Connection error. Please try again.');
        submitBtn.classList.remove('loading');
        submitBtn.disabled = false;
    }
}

// Verify token
async function verifyToken(token) {
    try {
        const response = await fetch(`${API_BASE_URL}/auth/verify`, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`
            }
        });
        
        if (response.ok) {
            const data = await response.json();
            if (data.success) {
                redirectToDashboard(data.user.role);
            }
        }
    } catch (error) {
        console.error('Token verification error:', error);
    }
}

// Redirect to dashboard based on role
function redirectToDashboard(role) {
    const dashboards = {
        admin: 'admin-dashboard.html',
        responder: 'responder-dashboard.html',
        citizen: 'citizen-dashboard.html'
    };
    
    window.location.href = dashboards[role] || 'landing.html';
}

// Show success message
function showSuccess(message) {
    const successMessage = document.getElementById('successMessage');
    const successText = document.getElementById('successText');
    const authCard = document.querySelector('.auth-card');
    
    successText.textContent = message;
    authCard.style.display = 'none';
    successMessage.classList.add('show');
}

// Show error message
function showError(message) {
    const errorMessage = document.getElementById('errorMessage');
    const errorText = document.getElementById('errorText');
    
    errorText.textContent = message;
    errorMessage.classList.add('show');
    
    // Auto-hide after 5 seconds
    setTimeout(() => {
        hideError();
    }, 5000);
}

// Hide error message
function hideError() {
    const errorMessage = document.getElementById('errorMessage');
    errorMessage.classList.remove('show');
}

// Input animations
document.querySelectorAll('.input-wrapper input').forEach(input => {
    input.addEventListener('focus', function() {
        this.parentElement.style.transform = 'scale(1.02)';
    });
    
    input.addEventListener('blur', function() {
        this.parentElement.style.transform = 'scale(1)';
    });
});

// Prevent form submission on Enter in certain fields
document.querySelectorAll('input').forEach(input => {
    input.addEventListener('keypress', function(e) {
        if (e.key === 'Enter' && this.type !== 'submit') {
            e.preventDefault();
            const form = this.closest('form');
            const inputs = Array.from(form.querySelectorAll('input'));
            const index = inputs.indexOf(this);
            if (index < inputs.length - 1) {
                inputs[index + 1].focus();
            }
        }
    });
});

// Console styling
console.log('%c🚨 Lifeline Authentication', 'color: #2563eb; font-size: 18px; font-weight: bold;');
console.log('%cSecure login system for Emergency Vehicle Priority System', 'color: #64748b; font-size: 12px;');
