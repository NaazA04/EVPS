// Citizen Dashboard - Incident Reporting & Tracking
const API_BASE_URL = 'http://localhost:5001/api';
const SSE_URL = 'http://localhost:5001/api/events';

let map = null;
let currentUser = null;
let eventSource = null;
let reportedIncidentId = null;

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    checkAuth();
});

// Check Authentication
async function checkAuth() {
    const token = localStorage.getItem('authToken');
    const userRole = localStorage.getItem('userRole');
    
    if (!token || userRole !== 'citizen') {
        window.location.href = 'auth.html';
        return;
    }

    try {
        const response = await fetch(`${API_BASE_URL}/auth/verify`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (response.ok) {
            const data = await response.json();
            currentUser = data.user;
            initializeDashboard();
        } else {
            logout();
        }
    } catch (error) {
        console.error('Auth error:', error);
        logout();
    }
}

// Initialize Dashboard
function initializeDashboard() {
    displayUserInfo();
    loadPublicStats();
    initializeTrackerMap();
    setupNavigation();
    setupEventListeners();
    connectSSE();
    loadRecentActivity();
}

// Display User Info
function displayUserInfo() {
    document.getElementById('citizenName').textContent = currentUser.name;
}

// Load Public Stats
async function loadPublicStats() {
    try {
        const response = await fetch(`${API_BASE_URL}/analytics/dashboard`);
        const data = await response.json();
        
        if (data.success) {
            const analytics = data.data;
            
            if (analytics.averageResponseTime?.overall) {
                document.getElementById('avgResponseTime').textContent = 
                    analytics.averageResponseTime.overall.overallAverageMinutes.toFixed(1);
            }
            
            if (analytics.resourceUtilization) {
                const rur = analytics.resourceUtilization;
                document.getElementById('successRate').textContent = '98';
                document.getElementById('activeVehicles').textContent = rur.activeVehicles;
            }
            
            if (analytics.statusCounts) {
                const total = Object.values(analytics.statusCounts).reduce((a, b) => a + b, 0);
                document.getElementById('incidentsToday').textContent = total;
            }
        }
    } catch (error) {
        console.error('Error loading stats:', error);
    }
}

// Load Recent Activity
async function loadRecentActivity() {
    try {
        const response = await fetch(`${API_BASE_URL}/incidents?status=Resolved&limit=5`);
        const data = await response.json();
        
        if (data.success && data.data.length > 0) {
            displayRecentActivity(data.data);
        }
    } catch (error) {
        console.error('Error loading activity:', error);
    }
}

// Display Recent Activity
function displayRecentActivity(incidents) {
    const activityList = document.getElementById('activityList');
    
    activityList.innerHTML = incidents.map(incident => `
        <div class="activity-item">
            <div class="activity-icon">${getIncidentIcon(incident.type)}</div>
            <div class="activity-content">
                <div class="activity-title">${incident.type} Emergency Resolved</div>
                <div class="activity-location">${incident.location.address}</div>
                <div class="activity-time">${getTimeAgo(incident.timestamp)}</div>
            </div>
        </div>
    `).join('');
}

// Initialize Tracker Map
function initializeTrackerMap() {
    try {
        // Check if map already exists
        if (map) {
            map.remove();
        }
        
        const mapElement = document.getElementById('trackerMap');
        if (!mapElement) {
            console.error('Map container not found');
            return;
        }
        
        // Initialize map with Mumbai as default center
        map = L.map('trackerMap', {
            center: [19.0760, 72.8777],
            zoom: 13,
            zoomControl: true,
            scrollWheelZoom: true
        });

        // Add tile layer
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap contributors',
            maxZoom: 19
        }).addTo(map);
        
        console.log('Map initialized successfully');
    } catch (error) {
        console.error('Error initializing map:', error);
    }
}

// Setup Navigation
function setupNavigation() {
    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const section = link.getAttribute('href').substring(1);
            switchSection(section);
            
            document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
            link.classList.add('active');
        });
    });
}

// Switch Section
function switchSection(section) {
    document.querySelectorAll('.content-section').forEach(s => s.classList.remove('active'));
    document.getElementById(`${section}-section`).classList.add('active');
    
    // Fix map rendering when switching to track section
    if (section === 'track' && map) {
        setTimeout(() => {
            map.invalidateSize();
        }, 100);
    }
}

// Setup Event Listeners
function setupEventListeners() {
    document.getElementById('logoutBtn').addEventListener('click', logout);
    
    // Report Form
    document.getElementById('reportForm').addEventListener('submit', handleReportSubmit);
    document.getElementById('useGPSBtn').addEventListener('click', useGPS);
    document.getElementById('severity').addEventListener('input', updateSeverityDisplay);
    
    // Misuse Form
    document.getElementById('misuseForm').addEventListener('submit', handleMisuseReport);
}

// Use GPS
function useGPS() {
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            (position) => {
                const lat = position.coords.latitude;
                const lng = position.coords.longitude;
                
                document.getElementById('latitude').value = lat;
                document.getElementById('longitude').value = lng;
                document.getElementById('location').value = `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
                
                alert('Location captured successfully!');
            },
            (error) => {
                alert('Unable to get location. Please enter manually.');
            }
        );
    } else {
        alert('Geolocation is not supported by your browser.');
    }
}

// Update Severity Display
function updateSeverityDisplay(e) {
    const value = e.target.value;
    document.getElementById('severityValue').textContent = value;
    
    const labels = {
        1: 'Very Low', 2: 'Very Low', 3: 'Low', 4: 'Low',
        5: 'Moderate', 6: 'Moderate', 7: 'High', 8: 'High',
        9: 'Critical', 10: 'Critical'
    };
    
    document.getElementById('severityLabel').textContent = labels[value];
}

// Handle Report Submit
async function handleReportSubmit(e) {
    e.preventDefault();
    
    const form = e.target;
    const formData = new FormData(form);
    
    const incidentData = {
        type: formData.get('type'),
        location: {
            address: formData.get('location'),
            latitude: parseFloat(formData.get('latitude')) || 19.0760,
            longitude: parseFloat(formData.get('longitude')) || 72.8777
        },
        severity: parseInt(formData.get('severity')),
        description: formData.get('description'),
        callerInfo: {
            name: formData.get('callerName'),
            phone: formData.get('phone')
        }
    };
    
    try {
        const response = await fetch(`${API_BASE_URL}/incidents`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('authToken')}`
            },
            body: JSON.stringify(incidentData)
        });
        
        const data = await response.json();
        
        if (data.success) {
            reportedIncidentId = data.data._id;
            alert('Emergency reported successfully! Dispatching nearest vehicle...');
            form.reset();
            switchSection('track');
            updateTrackerInfo(data.data);
        } else {
            alert(data.message || 'Failed to report emergency');
        }
    } catch (error) {
        console.error('Error reporting incident:', error);
        alert('Failed to report emergency. Please try again.');
    }
}

// Update Tracker Info
function updateTrackerInfo(incident) {
    if (!map) {
        console.error('Map not initialized');
        initializeTrackerMap();
    }
    
    if (incident.location) {
        const lat = incident.location.latitude;
        const lng = incident.location.longitude;
        
        // Clear existing markers
        map.eachLayer((layer) => {
            if (layer instanceof L.Marker) {
                map.removeLayer(layer);
            }
        });
        
        // Add marker to map with enhanced styling
        L.marker([lat, lng], {
            icon: L.divIcon({
                className: 'incident-marker',
                html: `<div style="background: #DC2626; width: 40px; height: 40px; border-radius: 50%; border: 3px solid white; box-shadow: 0 4px 12px rgba(220, 38, 38, 0.6); display: flex; align-items: center; justify-content: center; font-size: 20px;">🚨</div>`,
                iconSize: [40, 40],
                iconAnchor: [20, 20]
            })
        }).addTo(map).bindPopup(`<b>Your Emergency Location</b><br>${incident.type} Emergency<br>${incident.location.address}`);
        
        // Center map on incident location
        map.setView([lat, lng], 15);
        
        // Force map to re-render
        setTimeout(() => {
            map.invalidateSize();
        }, 100);
    }
    
    const statusEl = document.getElementById('trackerStatus');
    if (statusEl) {
        statusEl.innerHTML = '<div class="status-badge">Processing...</div>';
    }
}

// Handle Misuse Report
async function handleMisuseReport(e) {
    e.preventDefault();
    
    const form = e.target;
    const formData = new FormData(form);
    
    const misuseData = {
        incidentId: formData.get('incidentId'),
        reportType: formData.get('reportType'),
        description: formData.get('misuseDescription'),
        reportedBy: {
            name: currentUser.name,
            email: currentUser.email,
            phone: formData.get('reporterPhone')
        }
    };
    
    try {
        const response = await fetch(`${API_BASE_URL}/incidents/report-misuse`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('authToken')}`
            },
            body: JSON.stringify(misuseData)
        });
        
        const data = await response.json();
        
        if (data.success) {
            alert('✅ Thank you for reporting! Our admin team has been notified and will investigate this matter.');
            form.reset();
        } else {
            alert('❌ ' + (data.message || 'Failed to submit report'));
        }
    } catch (error) {
        console.error('Error submitting misuse report:', error);
        alert('❌ Failed to submit report. Please try again.');
    }
}

// Close Alert
function closeAlert() {
    document.getElementById('alertBanner').style.display = 'none';
}

// Show Alert (called when emergency vehicle nearby)
function showAlert(message) {
    const banner = document.getElementById('alertBanner');
    document.getElementById('alertMessage').textContent = message;
    banner.style.display = 'flex';
    
    setTimeout(() => {
        banner.style.display = 'none';
    }, 10000); // Auto-hide after 10 seconds
}

// Connect SSE
function connectSSE() {
    try {
        eventSource = new EventSource(SSE_URL);

        eventSource.addEventListener('connected', () => {
            console.log('Connected to real-time updates');
        });

        eventSource.addEventListener('incident_added', () => {
            loadRecentActivity();
            loadPublicStats();
        });

        eventSource.addEventListener('incident_dispatched', (e) => {
            const data = JSON.parse(e.data);
            if (data.incident._id === reportedIncidentId) {
                const statusEl = document.getElementById('trackerStatus');
                if (statusEl) {
                    statusEl.innerHTML = '<div class="status-badge" style="background: #10B981;">Vehicle Dispatched</div>';
                }
                
                // Update map with vehicle location if available
                if (data.vehicle && data.vehicle.currentLocation) {
                    addVehicleMarker(data.vehicle.currentLocation);
                }
            }
        });

        eventSource.addEventListener('vehicle_location_updated', (e) => {
            const data = JSON.parse(e.data);
            if (reportedIncidentId && data.vehicle) {
                updateVehicleLocation(data.vehicle.currentLocation);
            }
        });

        eventSource.onerror = (error) => {
            console.error('SSE connection error:', error);
            // Attempt to reconnect after 5 seconds
            setTimeout(() => {
                if (eventSource.readyState === EventSource.CLOSED) {
                    connectSSE();
                }
            }, 5000);
        };
    } catch (error) {
        console.error('Error connecting to SSE:', error);
    }
}

// Add vehicle marker to map
function addVehicleMarker(location) {
    if (!map || !location) return;
    
    const lat = location.latitude;
    const lng = location.longitude;
    
    // Remove existing vehicle marker
    if (window.vehicleMarker) {
        map.removeLayer(window.vehicleMarker);
    }
    
    // Add new vehicle marker
    window.vehicleMarker = L.marker([lat, lng], {
        icon: L.divIcon({
            className: 'vehicle-marker',
            html: `<div style="background: #10B981; width: 40px; height: 40px; border-radius: 50%; border: 3px solid white; box-shadow: 0 4px 12px rgba(16, 185, 129, 0.6); display: flex; align-items: center; justify-content: center; font-size: 20px;">🚑</div>`,
            iconSize: [40, 40],
            iconAnchor: [20, 20]
        })
    }).addTo(map).bindPopup('<b>Emergency Vehicle</b><br>En route to your location');
}

// Update vehicle location
function updateVehicleLocation(location) {
    if (!map || !location) return;
    
    const lat = location.latitude;
    const lng = location.longitude;
    
    if (window.vehicleMarker) {
        window.vehicleMarker.setLatLng([lat, lng]);
    } else {
        addVehicleMarker(location);
    }
}

// Utility Functions
function getIncidentIcon(type) {
    const icons = {
        'Medical': '🚑',
        'Fire': '🔥',
        'Accident': '🚗',
        'Crime': '👮',
        'Other': '📋'
    };
    return icons[type] || '🚨';
}

function getTimeAgo(timestamp) {
    const seconds = Math.floor((new Date() - new Date(timestamp)) / 1000);
    if (seconds < 60) return `${seconds}s ago`;
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
    return `${Math.floor(seconds / 86400)}d ago`;
}

function logout() {
    localStorage.removeItem('authToken');
    localStorage.removeItem('userData');
    localStorage.removeItem('userRole');
    if (eventSource) eventSource.close();
    window.location.href = 'landing.html';
}

// Cleanup
window.addEventListener('beforeunload', () => {
    if (eventSource) eventSource.close();
});

// Simulate nearby vehicle alert (for demo)
setTimeout(() => {
    if (Math.random() > 0.7) {
        showAlert('Ambulance approaching 300m behind you - Please give way');
    }
}, 5000);
