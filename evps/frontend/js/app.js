// Configuration
const API_BASE_URL = 'http://localhost:5001/api';
const SSE_URL = 'http://localhost:5001/api/events';

// State
let eventSource = null;
let currentTab = 'dashboard';
let incidents = [];
let vehicles = [];
let analytics = {};
let currentUser = null;
let authToken = null;

// Initialize app
document.addEventListener('DOMContentLoaded', () => {
    checkAuthentication();
});

// Check if user is authenticated
async function checkAuthentication() {
    authToken = localStorage.getItem('authToken');
    
    if (!authToken) {
        // Redirect to landing page if not authenticated
        window.location.href = 'landing.html';
        return;
    }

    try {
        // Verify token with backend
        const response = await fetch(`${API_BASE_URL}/auth/verify`, {
            headers: {
                'Authorization': `Bearer ${authToken}`
            }
        });

        if (response.ok) {
            const data = await response.json();
            if (data.success) {
                currentUser = data.user;
                displayUserInfo();
                initializeApp();
                setupEventListeners();
                connectSSE();
            } else {
                logout();
            }
        } else {
            logout();
        }
    } catch (error) {
        console.error('Authentication error:', error);
        logout();
    }
}

// Display user information in header
function displayUserInfo() {
    const userNameEl = document.getElementById('userName');
    const userRoleEl = document.getElementById('userRole');
    
    if (currentUser) {
        userNameEl.textContent = currentUser.name;
        userRoleEl.textContent = currentUser.role;
        userRoleEl.className = `user-role ${currentUser.role}`;
    }
}

// Initialize application
async function initializeApp() {
    try {
        await Promise.all([
            loadIncidents(),
            loadVehicles(),
            loadAnalytics()
        ]);
        updateDashboard();
    } catch (error) {
        console.error('Error initializing app:', error);
        showNotification('Failed to load data', 'error');
    }
}

// Logout function
function logout() {
    // Clear local storage
    localStorage.removeItem('authToken');
    localStorage.removeItem('userData');
    localStorage.removeItem('userRole');
    localStorage.removeItem('selectedRole');
    
    // Close SSE connection
    if (eventSource) {
        eventSource.close();
    }
    
    // Redirect to landing page
    window.location.href = 'landing.html';
}

// Setup event listeners
function setupEventListeners() {
    // Logout button
    document.getElementById('logoutBtn').addEventListener('click', logout);

    // Tab navigation
    document.querySelectorAll('.nav-tab').forEach(tab => {
        tab.addEventListener('click', () => switchTab(tab.dataset.tab));
    });

    // New incident button
    document.getElementById('newIncidentBtn').addEventListener('click', openNewIncidentModal);
    document.getElementById('closeModal').addEventListener('click', closeNewIncidentModal);
    document.getElementById('cancelBtn').addEventListener('click', closeNewIncidentModal);

    // New incident form
    document.getElementById('newIncidentForm').addEventListener('submit', handleNewIncident);

    // Filters
    document.getElementById('statusFilter').addEventListener('change', filterIncidents);
    document.getElementById('typeFilter').addEventListener('change', filterIncidents);
    document.getElementById('vehicleStatusFilter').addEventListener('change', filterVehicles);

    // Dispatch button
    document.getElementById('dispatchBtn').addEventListener('click', handleDispatch);
}

// Tab switching
function switchTab(tabName) {
    currentTab = tabName;

    // Update tab buttons
    document.querySelectorAll('.nav-tab').forEach(tab => {
        tab.classList.toggle('active', tab.dataset.tab === tabName);
    });

    // Update tab content
    document.querySelectorAll('.tab-content').forEach(content => {
        content.classList.toggle('active', content.id === `${tabName}-tab`);
    });

    // Load data for specific tabs
    if (tabName === 'analytics') {
        loadAnalytics();
        renderAnalytics();
    } else if (tabName === 'dispatch') {
        loadNextIncident();
    }
}

// Server-Sent Events (SSE) for real-time updates
function connectSSE() {
    const statusIndicator = document.getElementById('connectionStatus');
    const statusText = document.getElementById('connectionText');

    try {
        eventSource = new EventSource(SSE_URL);

        eventSource.addEventListener('connected', (e) => {
            console.log('SSE Connected:', e.data);
            statusIndicator.classList.add('connected');
            statusText.textContent = 'Connected';
        });

        eventSource.addEventListener('incident_added', (e) => {
            const data = JSON.parse(e.data);
            console.log('New incident:', data);
            loadIncidents();
            updateDashboard();
            showNotification('New incident added', 'info');
        });

        eventSource.addEventListener('incident_dispatched', (e) => {
            const data = JSON.parse(e.data);
            console.log('Incident dispatched:', data);
            loadIncidents();
            loadVehicles();
            updateDashboard();
            showNotification(`Incident dispatched to ${data.vehicle.vehicleId}`, 'success');
        });

        eventSource.addEventListener('incident_updated', (e) => {
            const data = JSON.parse(e.data);
            console.log('Incident updated:', data);
            loadIncidents();
            updateDashboard();
        });

        eventSource.addEventListener('vehicle_updated', (e) => {
            const data = JSON.parse(e.data);
            console.log('Vehicle updated:', data);
            loadVehicles();
            updateDashboard();
        });

        eventSource.onerror = (error) => {
            console.error('SSE Error:', error);
            statusIndicator.classList.remove('connected');
            statusText.textContent = 'Disconnected';
        };

    } catch (error) {
        console.error('Failed to connect SSE:', error);
        statusText.textContent = 'Connection Failed';
    }
}

// API Calls
async function loadIncidents() {
    try {
        const response = await fetch(`${API_BASE_URL}/incidents`);
        const data = await response.json();
        if (data.success) {
            incidents = data.data;
            renderIncidentsTable();
            renderPriorityQueue();
            renderActiveDispatches();
        }
    } catch (error) {
        console.error('Error loading incidents:', error);
    }
}

async function loadVehicles() {
    try {
        const response = await fetch(`${API_BASE_URL}/vehicles`);
        const data = await response.json();
        if (data.success) {
            vehicles = data.data;
            renderVehiclesGrid();
        }
    } catch (error) {
        console.error('Error loading vehicles:', error);
    }
}

async function loadAnalytics() {
    try {
        const response = await fetch(`${API_BASE_URL}/analytics/dashboard`);
        const data = await response.json();
        if (data.success) {
            analytics = data.data;
        }
    } catch (error) {
        console.error('Error loading analytics:', error);
    }
}

async function loadNextIncident() {
    try {
        const response = await fetch(`${API_BASE_URL}/incidents/queue/next`);
        const data = await response.json();
        if (data.success && data.data) {
            renderNextIncident(data.data);
            document.getElementById('dispatchBtn').disabled = false;
        } else {
            document.getElementById('nextIncidentCard').innerHTML = '<p class="empty-state">No pending incidents</p>';
            document.getElementById('dispatchBtn').disabled = true;
        }
    } catch (error) {
        console.error('Error loading next incident:', error);
    }
}

// Handle new incident submission
async function handleNewIncident(e) {
    e.preventDefault();
    const formData = new FormData(e.target);

    const incidentData = {
        type: formData.get('type'),
        severity: parseInt(formData.get('severity')),
        location: {
            address: formData.get('address'),
            latitude: parseFloat(formData.get('latitude')),
            longitude: parseFloat(formData.get('longitude'))
        },
        description: formData.get('description'),
        callerInfo: {
            name: formData.get('callerName'),
            phone: formData.get('callerPhone')
        }
    };

    try {
        const response = await fetch(`${API_BASE_URL}/incidents`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(incidentData)
        });

        const data = await response.json();
        if (data.success) {
            showNotification(data.message, data.isDuplicate ? 'warning' : 'success');
            closeNewIncidentModal();
            e.target.reset();
            loadIncidents();
            updateDashboard();
        } else {
            showNotification(data.message, 'error');
        }
    } catch (error) {
        console.error('Error creating incident:', error);
        showNotification('Failed to create incident', 'error');
    }
}

// Handle dispatch
async function handleDispatch() {
    try {
        const response = await fetch(`${API_BASE_URL}/incidents/dispatch/next`, {
            method: 'POST'
        });

        const data = await response.json();
        if (data.success) {
            showNotification('Incident dispatched successfully', 'success');
            renderRouteInfo(data.data);
            loadNextIncident();
            loadIncidents();
            loadVehicles();
            updateDashboard();
        } else {
            showNotification(data.message, 'error');
        }
    } catch (error) {
        console.error('Error dispatching incident:', error);
        showNotification('Failed to dispatch incident', 'error');
    }
}

// Render functions
function updateDashboard() {
    // Update summary cards
    const pendingIncidents = incidents.filter(i => i.status === 'Pending');
    const availableVehicles = vehicles.filter(v => v.status === 'Available');

    document.getElementById('pendingCount').textContent = pendingIncidents.length;
    document.getElementById('availableVehicles').textContent = availableVehicles.length;

    if (analytics.averageResponseTime && analytics.averageResponseTime.overall) {
        document.getElementById('avgResponseTime').textContent = 
            `${analytics.averageResponseTime.overall.overallAverageMinutes} min`;
    }

    if (analytics.resourceUtilization) {
        document.getElementById('utilizationRate').textContent = 
            `${analytics.resourceUtilization.utilizationRate}%`;
    }
}

function renderPriorityQueue() {
    const container = document.getElementById('priorityQueue');
    const pendingIncidents = incidents
        .filter(i => i.status === 'Pending')
        .sort((a, b) => {
            if (b.severity !== a.severity) return b.severity - a.severity;
            return new Date(a.timestamp) - new Date(b.timestamp);
        });

    if (pendingIncidents.length === 0) {
        container.innerHTML = '<p class="empty-state">No pending incidents</p>';
        return;
    }

    container.innerHTML = pendingIncidents.map(incident => `
        <div class="queue-item">
            <div class="queue-item-info">
                <div class="queue-item-header">
                    <span class="severity-badge ${getSeverityClass(incident.severity)}">
                        ${incident.severity}
                    </span>
                    <span class="incident-type">${incident.type}</span>
                </div>
                <div class="queue-item-details">
                    📍 ${incident.location.address}
                    ${incident.description ? `<br>📝 ${incident.description}` : ''}
                </div>
            </div>
            <div class="queue-item-time">
                ${formatTimeAgo(incident.timestamp)}
            </div>
        </div>
    `).join('');
}

function renderActiveDispatches() {
    const container = document.getElementById('activeDispatches');
    const activeIncidents = incidents.filter(i => 
        ['Dispatched', 'In Progress'].includes(i.status)
    );

    if (activeIncidents.length === 0) {
        container.innerHTML = '<p class="empty-state">No active dispatches</p>';
        return;
    }

    container.innerHTML = activeIncidents.map(incident => `
        <div class="dispatch-card">
            <div class="dispatch-header">
                <span class="severity-badge ${getSeverityClass(incident.severity)}">
                    ${incident.severity}
                </span>
                <span class="dispatch-status status-${incident.status.toLowerCase().replace(' ', '-')}">
                    ${incident.status}
                </span>
            </div>
            <div class="dispatch-details">
                <strong>${incident.type}</strong><br>
                📍 ${incident.location.address}<br>
                ${incident.assignedVehicle ? `🚑 ${incident.assignedVehicle.vehicleId}` : 'No vehicle assigned'}<br>
                ⏱️ ${formatTimeAgo(incident.dispatchTime || incident.timestamp)}
            </div>
        </div>
    `).join('');
}

function renderIncidentsTable() {
    const tbody = document.getElementById('incidentsTableBody');
    
    if (incidents.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="empty-state">No incidents found</td></tr>';
        return;
    }

    tbody.innerHTML = incidents.map(incident => `
        <tr>
            <td><code>${incident._id.substring(0, 8)}</code></td>
            <td>${incident.type}</td>
            <td>
                <span class="severity-badge ${getSeverityClass(incident.severity)}">
                    ${incident.severity}
                </span>
            </td>
            <td>${incident.location.address}</td>
            <td>
                <span class="dispatch-status status-${incident.status.toLowerCase().replace(' ', '-')}">
                    ${incident.status}
                </span>
            </td>
            <td>${formatDateTime(incident.timestamp)}</td>
            <td>
                <button class="btn btn-primary" onclick="viewIncident('${incident._id}')">View</button>
            </td>
        </tr>
    `).join('');
}

function renderVehiclesGrid() {
    const grid = document.getElementById('vehiclesGrid');
    
    if (vehicles.length === 0) {
        grid.innerHTML = '<p class="empty-state">No vehicles found</p>';
        return;
    }

    grid.innerHTML = vehicles.map(vehicle => `
        <div class="vehicle-card ${vehicle.status.toLowerCase()}">
            <div class="vehicle-header">
                <span class="vehicle-id">${vehicle.vehicleId}</span>
                <span class="vehicle-status status-${vehicle.status.toLowerCase().replace(' ', '-')}">
                    ${vehicle.status}
                </span>
            </div>
            <div class="vehicle-details">
                <strong>${vehicle.type}</strong><br>
                📍 Station: ${vehicle.currentLocation.stationId}<br>
                👤 Driver: ${vehicle.crew.driver}<br>
                👥 Crew: ${vehicle.crew.members.length} members
            </div>
        </div>
    `).join('');
}

function renderNextIncident(incident) {
    const card = document.getElementById('nextIncidentCard');
    card.innerHTML = `
        <div class="queue-item">
            <div class="queue-item-info">
                <div class="queue-item-header">
                    <span class="severity-badge ${getSeverityClass(incident.severity)}">
                        ${incident.severity}
                    </span>
                    <span class="incident-type">${incident.type}</span>
                </div>
                <div class="queue-item-details">
                    📍 ${incident.location.address}<br>
                    📝 ${incident.description || 'No description'}<br>
                    📞 ${incident.callerInfo.name || 'Unknown'} - ${incident.callerInfo.phone || 'N/A'}
                </div>
            </div>
            <div class="queue-item-time">
                ${formatTimeAgo(incident.timestamp)}
            </div>
        </div>
    `;
}

function renderRouteInfo(dispatchData) {
    const container = document.getElementById('routeInfo');
    container.innerHTML = `
        <div class="dispatch-details">
            <h3>✅ Dispatch Successful</h3>
            <p><strong>Vehicle:</strong> ${dispatchData.vehicle.vehicleId} (${dispatchData.vehicle.type})</p>
            <p><strong>Distance:</strong> ${dispatchData.distance.toFixed(2)} km</p>
            <p><strong>Route:</strong> ${dispatchData.route ? dispatchData.route.join(' → ') : 'Direct'}</p>
            <p><strong>Incident:</strong> ${dispatchData.incident.type} (Severity: ${dispatchData.incident.severity})</p>
            <p><strong>Location:</strong> ${dispatchData.incident.location.address}</p>
        </div>
    `;
}

function renderAnalytics() {
    if (!analytics.averageResponseTime) return;

    // Average Response Time Chart
    const artContainer = document.getElementById('responseTimeChart');
    if (analytics.averageResponseTime.byType.length > 0) {
        const maxTime = Math.max(...analytics.averageResponseTime.byType.map(t => t.averageResponseTimeMinutes));
        artContainer.innerHTML = analytics.averageResponseTime.byType.map(item => `
            <div class="chart-bar">
                <div class="chart-label">${item.incidentType}</div>
                <div class="chart-bar-container">
                    <div class="chart-bar-fill" style="width: ${(item.averageResponseTimeMinutes / maxTime) * 100}%">
                        <span class="chart-value">${item.averageResponseTimeMinutes} min</span>
                    </div>
                </div>
            </div>
        `).join('');
    } else {
        artContainer.innerHTML = '<p class="empty-state">No data available</p>';
    }

    // Resource Utilization Chart
    const rurContainer = document.getElementById('utilizationChart');
    if (analytics.resourceUtilization) {
        const rur = analytics.resourceUtilization;
        rurContainer.innerHTML = `
            <div class="chart-bar">
                <div class="chart-label">Active Vehicles</div>
                <div class="chart-bar-container">
                    <div class="chart-bar-fill" style="width: ${rur.utilizationRate}%; background: linear-gradient(90deg, #10b981, #059669);">
                        <span class="chart-value">${rur.activeVehicles} / ${rur.totalVehicles}</span>
                    </div>
                </div>
            </div>
            <div class="chart-bar">
                <div class="chart-label">Available</div>
                <div class="chart-bar-container">
                    <div class="chart-bar-fill" style="width: ${(rur.availableVehicles / rur.totalVehicles) * 100}%; background: linear-gradient(90deg, #06b6d4, #0891b2);">
                        <span class="chart-value">${rur.availableVehicles}</span>
                    </div>
                </div>
            </div>
        `;
    }

    // Severity Performance Chart
    const severityContainer = document.getElementById('severityChart');
    if (analytics.severityPerformance && analytics.severityPerformance.length > 0) {
        const maxIncidents = Math.max(...analytics.severityPerformance.map(s => s.totalIncidents));
        severityContainer.innerHTML = analytics.severityPerformance.map(item => `
            <div class="chart-bar">
                <div class="chart-label">Severity ${item.severity}</div>
                <div class="chart-bar-container">
                    <div class="chart-bar-fill" style="width: ${(item.totalIncidents / maxIncidents) * 100}%">
                        <span class="chart-value">${item.totalIncidents} incidents</span>
                    </div>
                </div>
            </div>
        `).join('');
    } else {
        severityContainer.innerHTML = '<p class="empty-state">No data available</p>';
    }

    // Incident Distribution Chart
    const distContainer = document.getElementById('distributionChart');
    if (analytics.incidentDistribution && analytics.incidentDistribution.length > 0) {
        const maxCount = Math.max(...analytics.incidentDistribution.map(d => d.count));
        distContainer.innerHTML = analytics.incidentDistribution.map(item => `
            <div class="chart-bar">
                <div class="chart-label">${item.type}</div>
                <div class="chart-bar-container">
                    <div class="chart-bar-fill" style="width: ${(item.count / maxCount) * 100}%">
                        <span class="chart-value">${item.count} (${item.percentage}%)</span>
                    </div>
                </div>
            </div>
        `).join('');
    } else {
        distContainer.innerHTML = '<p class="empty-state">No data available</p>';
    }
}

// Filter functions
function filterIncidents() {
    const statusFilter = document.getElementById('statusFilter').value;
    const typeFilter = document.getElementById('typeFilter').value;

    let filtered = [...incidents];

    if (statusFilter) {
        filtered = filtered.filter(i => i.status === statusFilter);
    }

    if (typeFilter) {
        filtered = filtered.filter(i => i.type === typeFilter);
    }

    const tbody = document.getElementById('incidentsTableBody');
    if (filtered.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="empty-state">No incidents match the filters</td></tr>';
        return;
    }

    tbody.innerHTML = filtered.map(incident => `
        <tr>
            <td><code>${incident._id.substring(0, 8)}</code></td>
            <td>${incident.type}</td>
            <td>
                <span class="severity-badge ${getSeverityClass(incident.severity)}">
                    ${incident.severity}
                </span>
            </td>
            <td>${incident.location.address}</td>
            <td>
                <span class="dispatch-status status-${incident.status.toLowerCase().replace(' ', '-')}">
                    ${incident.status}
                </span>
            </td>
            <td>${formatDateTime(incident.timestamp)}</td>
            <td>
                <button class="btn btn-primary" onclick="viewIncident('${incident._id}')">View</button>
            </td>
        </tr>
    `).join('');
}

function filterVehicles() {
    const statusFilter = document.getElementById('vehicleStatusFilter').value;
    
    let filtered = [...vehicles];
    if (statusFilter) {
        filtered = filtered.filter(v => v.status === statusFilter);
    }

    const grid = document.getElementById('vehiclesGrid');
    if (filtered.length === 0) {
        grid.innerHTML = '<p class="empty-state">No vehicles match the filter</p>';
        return;
    }

    grid.innerHTML = filtered.map(vehicle => `
        <div class="vehicle-card ${vehicle.status.toLowerCase()}">
            <div class="vehicle-header">
                <span class="vehicle-id">${vehicle.vehicleId}</span>
                <span class="vehicle-status status-${vehicle.status.toLowerCase().replace(' ', '-')}">
                    ${vehicle.status}
                </span>
            </div>
            <div class="vehicle-details">
                <strong>${vehicle.type}</strong><br>
                📍 Station: ${vehicle.currentLocation.stationId}<br>
                👤 Driver: ${vehicle.crew.driver}<br>
                👥 Crew: ${vehicle.crew.members.length} members
            </div>
        </div>
    `).join('');
}

// Modal functions
function openNewIncidentModal() {
    document.getElementById('newIncidentModal').classList.add('active');
}

function closeNewIncidentModal() {
    document.getElementById('newIncidentModal').classList.remove('active');
}

// Utility functions
function getSeverityClass(severity) {
    if (severity >= 8) return 'severity-high';
    if (severity >= 5) return 'severity-medium';
    return 'severity-low';
}

function formatTimeAgo(timestamp) {
    const now = new Date();
    const time = new Date(timestamp);
    const diff = Math.floor((now - time) / 1000); // seconds

    if (diff < 60) return `${diff}s ago`;
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    return `${Math.floor(diff / 86400)}d ago`;
}

function formatDateTime(timestamp) {
    const date = new Date(timestamp);
    return date.toLocaleString('en-US', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

function showNotification(message, type = 'info') {
    // Simple console notification (can be enhanced with a toast library)
    console.log(`[${type.toUpperCase()}] ${message}`);
    
    // You can add a toast notification library here
    alert(message);
}

function viewIncident(id) {
    const incident = incidents.find(i => i._id === id);
    if (incident) {
        alert(`Incident Details:\n\nType: ${incident.type}\nSeverity: ${incident.severity}\nLocation: ${incident.location.address}\nStatus: ${incident.status}\nDescription: ${incident.description || 'N/A'}`);
    }
}

// Cleanup on page unload
window.addEventListener('beforeunload', () => {
    if (eventSource) {
        eventSource.close();
    }
});
