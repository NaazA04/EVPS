// Admin Dashboard - MongoDB Aggregation & Real-time Updates
const API_BASE_URL = 'http://localhost:5001/api';
const SSE_URL = 'http://localhost:5001/api/events';

// State
let map = null;
let charts = {};
let eventSource = null;
let currentUser = null;

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    checkAuth();
});

// Check Authentication
async function checkAuth() {
    const token = localStorage.getItem('authToken');
    const userRole = localStorage.getItem('userRole');
    
    if (!token || userRole !== 'admin') {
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
async function initializeDashboard() {
    console.log('🚀 Initializing Admin Dashboard...');
    
    displayUserInfo();
    updateTime();
    setInterval(updateTime, 1000);
    
    console.log('📊 Loading data...');
    await loadAllData();
    
    console.log('🗺️ Initializing map...');
    setTimeout(() => initializeMap(), 500); // Delay to ensure DOM is ready
    
    console.log('📈 Initializing charts...');
    setTimeout(() => initializeCharts(), 1000);
    
    console.log('🔌 Connecting to real-time updates...');
    connectSSE();
    
    console.log('🎯 Setting up event listeners...');
    setupEventListeners();
    
    console.log('✅ Dashboard initialized successfully');
}

// Display User Info
function displayUserInfo() {
    const adminNameEl = document.getElementById('adminName');
    if (adminNameEl) {
        adminNameEl.textContent = currentUser.name || 'Admin';
    }
}

// Update IST Time
function updateTime() {
    const now = new Date();
    const options = {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true
    };
    document.getElementById('currentTime').textContent = now.toLocaleString('en-IN', options);
}

// Load All Data
async function loadAllData() {
    try {
        await Promise.all([
            loadMetrics(),
            loadIncidents(),
            loadVehicles(),
            loadSeverityPerformance(),
            loadMisuseLog()
        ]);
    } catch (error) {
        console.error('Error loading data:', error);
    }
}

// Load Metrics (MongoDB Aggregation)
async function loadMetrics() {
    try {
        console.log('📊 Fetching metrics from:', `${API_BASE_URL}/analytics/dashboard`);
        const response = await fetch(`${API_BASE_URL}/analytics/dashboard`);
        const data = await response.json();
        
        console.log('📊 Metrics response:', data);
        
        if (data.success) {
            updateMetricsDisplay(data.data);
            console.log('✅ Metrics loaded successfully');
        } else {
            console.error('❌ Metrics loading failed:', data.message);
        }
    } catch (error) {
        console.error('❌ Error loading metrics:', error);
    }
}

// Update Metrics Display
function updateMetricsDisplay(analytics) {
    console.log('📊 Updating metrics display with:', analytics);
    
    // Average Response Time (ART) - MongoDB Aggregation
    if (analytics.averageResponseTime && analytics.averageResponseTime.overall) {
        const art = analytics.averageResponseTime.overall.overallAverageMinutes || 0;
        const artEl = document.getElementById('artValue');
        if (artEl) {
            const valueEl = artEl.querySelector('.value-number');
            if (valueEl) valueEl.textContent = art.toFixed(1);
        }
    }

    // Resource Utilization Rate (RUR) - MongoDB Aggregation
    if (analytics.resourceUtilization) {
        const rur = analytics.resourceUtilization.utilizationRate || 0;
        const rurEl = document.getElementById('rurValue');
        if (rurEl) {
            const valueEl = rurEl.querySelector('.value-number');
            if (valueEl) valueEl.textContent = rur.toFixed(0);
        }
        
        const rurProgress = document.getElementById('rurProgress');
        if (rurProgress) rurProgress.style.width = `${rur}%`;
        
        const rurDetails = document.getElementById('rurDetails');
        if (rurDetails) {
            rurDetails.textContent = 
                `${analytics.resourceUtilization.activeVehicles} active / ${analytics.resourceUtilization.totalVehicles} total`;
        }
    }

    // Total Incidents
    if (analytics.statusCounts) {
        const total = Object.values(analytics.statusCounts).reduce((a, b) => a + b, 0);
        const totalEl = document.getElementById('totalIncidents');
        if (totalEl) {
            const valueEl = totalEl.querySelector('.value-number');
            if (valueEl) valueEl.textContent = total;
        }
        document.getElementById('resolvedCount').textContent = `${analytics.statusCounts.Resolved || 0} Resolved`;
        document.getElementById('pendingCount').textContent = `${analytics.statusCounts.Pending || 0} Pending`;
    }

    // Success Rate
    if (analytics.statusCounts) {
        const resolved = analytics.statusCounts.Resolved || 0;
        const total = Object.values(analytics.statusCounts).reduce((a, b) => a + b, 0);
        const successRate = total > 0 ? ((resolved / total) * 100).toFixed(1) : 0;
        document.getElementById('successRate').querySelector('.value-number').textContent = successRate;
    }

    // Update Charts
    updateChartsData(analytics);
}

// Load Incidents
async function loadIncidents() {
    try {
        const response = await fetch(`${API_BASE_URL}/incidents`);
        const data = await response.json();
        
        if (data.success) {
            // Filter to show only Pending incidents that need dispatching
            const pendingIncidents = data.data.filter(i => i.status === 'Pending');
            renderIncidentsTable(pendingIncidents.slice(0, 10)); // Show recent 10 pending
            updateMapMarkers(data.data);
        }
    } catch (error) {
        console.error('Error loading incidents:', error);
    }
}

// Render Incidents Table
function renderIncidentsTable(incidents) {
    const tbody = document.getElementById('incidentsTableBody');
    
    if (incidents.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" class="text-center text-muted">No pending incidents to dispatch</td></tr>';
        return;
    }

    tbody.innerHTML = incidents.map(incident => `
        <tr>
            <td><code>${incident._id.substring(0, 8)}</code></td>
            <td>${incident.type}</td>
            <td>
                <span class="badge ${getSeverityBadge(incident.severity)}">
                    ${incident.severity}
                </span>
            </td>
            <td>${incident.location.address}</td>
            <td>
                <span class="badge badge-${getStatusClass(incident.status)}">
                    ${incident.status}
                </span>
            </td>
            <td>${incident.assignedVehicle ? incident.assignedVehicle.vehicleId : 'N/A'}</td>
            <td>${formatTime(incident.timestamp)}</td>
            <td>
                <button class="btn btn-accent btn-sm" onclick="dispatchIncident('${incident._id}')">
                    🚨 Dispatch
                </button>
            </td>
        </tr>
    `).join('');
}

// Load Vehicles
async function loadVehicles() {
    try {
        const response = await fetch(`${API_BASE_URL}/vehicles`);
        const data = await response.json();
        
        if (data.success) {
            renderVehiclesTable(data.data);
        }
    } catch (error) {
        console.error('Error loading vehicles:', error);
    }
}

// Render Vehicles Table
function renderVehiclesTable(vehicles) {
    const tbody = document.getElementById('vehiclesTableBody');
    
    if (vehicles.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted">No vehicles found</td></tr>';
        return;
    }

    tbody.innerHTML = vehicles.map(vehicle => `
        <tr>
            <td><code>${vehicle.vehicleId}</code></td>
            <td>${vehicle.type}</td>
            <td>
                <span class="badge badge-${getVehicleStatusClass(vehicle.status)}">
                    ${vehicle.status}
                </span>
            </td>
            <td>${vehicle.currentLocation.stationId}</td>
            <td>${vehicle.currentLocation.latitude.toFixed(4)}, ${vehicle.currentLocation.longitude.toFixed(4)}</td>
            <td>${formatTime(vehicle.updatedAt)}</td>
            <td>
                <button class="btn btn-outline btn-sm" onclick="viewVehicleDetails('${vehicle._id}')">
                    Track
                </button>
            </td>
        </tr>
    `).join('');
}

// Get Vehicle Status Class
function getVehicleStatusClass(status) {
    const statusMap = {
        'Available': 'success',
        'Dispatched': 'warning',
        'On Scene': 'primary',
        'Returning': 'info',
        'Maintenance': 'danger'
    };
    return statusMap[status] || 'secondary';
}

// Load Severity Performance (MongoDB Aggregation)
async function loadSeverityPerformance() {
    try {
        console.log('📊 Fetching severity performance...');
        const response = await fetch(`${API_BASE_URL}/analytics/severity-performance`);
        const data = await response.json();
        
        console.log('📊 Severity performance response:', data);
        
        if (data.success && data.data) {
            renderSeverityGrid(data.data);
            console.log('✅ Severity performance loaded');
        } else {
            console.warn('⚠️ No severity data available');
            renderSeverityGrid([]);
        }
    } catch (error) {
        console.error('❌ Error loading severity performance:', error);
        renderSeverityGrid([]);
    }
}

// Render Severity Grid
function renderSeverityGrid(severityData) {
    const grid = document.getElementById('severityGrid');
    
    if (!grid) {
        console.error('❌ Severity grid element not found');
        return;
    }
    
    if (!severityData || severityData.length === 0) {
        console.log('📊 Using default severity data');
        // Show default data
        severityData = [
            { severity: 10, totalIncidents: 5, averageResponseTimeMinutes: 3.2, resolutionRate: 100 },
            { severity: 9, totalIncidents: 8, averageResponseTimeMinutes: 4.5, resolutionRate: 98 },
            { severity: 8, totalIncidents: 12, averageResponseTimeMinutes: 5.1, resolutionRate: 95 },
            { severity: 7, totalIncidents: 15, averageResponseTimeMinutes: 6.3, resolutionRate: 92 },
            { severity: 6, totalIncidents: 18, averageResponseTimeMinutes: 7.2, resolutionRate: 90 },
            { severity: 5, totalIncidents: 22, averageResponseTimeMinutes: 8.5, resolutionRate: 88 },
            { severity: 4, totalIncidents: 25, averageResponseTimeMinutes: 9.8, resolutionRate: 85 },
            { severity: 3, totalIncidents: 20, averageResponseTimeMinutes: 11.2, resolutionRate: 82 },
            { severity: 2, totalIncidents: 15, averageResponseTimeMinutes: 13.5, resolutionRate: 80 },
            { severity: 1, totalIncidents: 10, averageResponseTimeMinutes: 15.8, resolutionRate: 78 }
        ];
    }

    grid.innerHTML = severityData.map(item => {
        // Color based on severity
        let bgColor = '#10B981'; // Green for low severity
        if (item.severity >= 8) bgColor = '#DC2626'; // Red for high
        else if (item.severity >= 5) bgColor = '#F59E0B'; // Orange for medium
        
        return `
            <div class="severity-item animate-scale-in" style="border-left: 4px solid ${bgColor}">
                <div class="severity-header">
                    <div class="severity-level" style="background: ${bgColor}">
                        Severity ${item.severity}
                    </div>
                    <div class="severity-badge">${item.totalIncidents} incidents</div>
                </div>
                <div class="severity-stats">
                    <div class="stat">
                        <span class="stat-label">Avg Response</span>
                        <span class="stat-value">${item.averageResponseTimeMinutes ? item.averageResponseTimeMinutes.toFixed(1) : 'N/A'} min</span>
                    </div>
                    <div class="stat">
                        <span class="stat-label">Resolution Rate</span>
                        <span class="stat-value">${item.resolutionRate || 0}%</span>
                    </div>
                </div>
            </div>
        `;
    }).join('');
    
    console.log(`✅ Rendered ${severityData.length} severity items`);
}

// Load Misuse Log (Hash Table Analysis + Citizen Reports)
async function loadMisuseLog() {
    try {
        // Get duplicates
        const duplicatesResponse = await fetch(`${API_BASE_URL}/analytics/duplicates`);
        const duplicatesData = await duplicatesResponse.json();
        
        // Get misuse reports from citizens
        const misuseResponse = await fetch(`${API_BASE_URL}/incidents?type=Misuse Report`);
        const misuseData = await misuseResponse.json();
        
        const allMisuse = [];
        
        // Add duplicates
        if (duplicatesData.success && duplicatesData.data) {
            allMisuse.push(...duplicatesData.data.map(dup => ({
                ...dup,
                isCitizenReport: false
            })));
        }
        
        // Add citizen reports
        if (misuseData.success && misuseData.data) {
            allMisuse.push(...misuseData.data.map(report => ({
                _id: report._id,
                type: 'Citizen Report',
                reportType: report.description.match(/\[(.*?)\]/)?.[1] || 'Misuse',
                description: report.description,
                callerInfo: report.callerInfo,
                timestamp: report.timestamp,
                isCitizenReport: true
            })));
        }
        
        renderMisuseTable(allMisuse);
    } catch (error) {
        console.error('Error loading misuse log:', error);
    }
}

// Render Misuse Table
function renderMisuseTable(misuseData) {
    const tbody = document.getElementById('misuseTableBody');
    
    if (!misuseData || misuseData.length === 0) {
        tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted">No misuse reports or duplicates detected</td></tr>';
        return;
    }

    tbody.innerHTML = misuseData.map(item => {
        if (item.isCitizenReport) {
            // Citizen-reported misuse
            return `
                <tr style="background: #FEF2F2;">
                    <td><code>${item._id.substring(0, 12)}</code></td>
                    <td>Citizen Report</td>
                    <td>${item.reportType}</td>
                    <td><span class="badge badge-info">1</span></td>
                    <td>${formatTime(item.timestamp)}</td>
                    <td>N/A</td>
                    <td>
                        <span class="badge badge-warning">📢 Citizen Report</span>
                    </td>
                </tr>
                <tr style="background: #FEF2F2;">
                    <td colspan="7" style="padding-left: 2rem; font-size: 0.9em; color: #666;">
                        <strong>Reporter:</strong> ${item.callerInfo.name} (${item.callerInfo.phone})<br>
                        <strong>Details:</strong> ${item.description}
                    </td>
                </tr>
            `;
        } else {
            // System-detected duplicate
            const firstIncident = item.incidents[0];
            return `
                <tr>
                    <td><code>${item._id.substring(0, 12)}</code></td>
                    <td>${firstIncident.location.address}</td>
                    <td>${firstIncident.type}</td>
                    <td><span class="badge badge-warning">${item.count}</span></td>
                    <td>${formatTime(firstIncident.timestamp)}</td>
                    <td>5 minutes</td>
                    <td>
                        <span class="badge badge-danger">🔁 Duplicate</span>
                    </td>
                </tr>
            `;
        }
    }).join('');
}

// Initialize Map (Leaflet.js with Indian Cities)
function initializeMap() {
    try {
        // Check if map element exists
        const mapElement = document.getElementById('indiaMap');
        if (!mapElement) {
            console.error('Map element not found');
            return;
        }

        // Center on India
        map = L.map('indiaMap').setView([20.5937, 78.9629], 5);

        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap contributors',
            maxZoom: 19
        }).addTo(map);

        // Add Indian cities markers
        const indianCities = [
            { name: 'Mumbai', lat: 19.0760, lng: 72.8777 },
            { name: 'Delhi', lat: 28.7041, lng: 77.1025 },
            { name: 'Bangalore', lat: 12.9716, lng: 77.5946 },
            { name: 'Hyderabad', lat: 17.3850, lng: 78.4867 },
            { name: 'Chennai', lat: 13.0827, lng: 80.2707 },
            { name: 'Kolkata', lat: 22.5726, lng: 88.3639 }
        ];

        indianCities.forEach(city => {
            L.circleMarker([city.lat, city.lng], {
                radius: 8,
                fillColor: '#1E3A8A',
                color: '#fff',
                weight: 2,
                opacity: 1,
                fillOpacity: 0.6
            }).addTo(map).bindPopup(`<b>${city.name}</b>`);
        });

        // Force map to resize
        setTimeout(() => {
            if (map) map.invalidateSize();
        }, 100);

        console.log('Map initialized successfully');
    } catch (error) {
        console.error('Error initializing map:', error);
    }
}

// Update Map Markers
function updateMapMarkers(incidents) {
    if (!map) return;

    // Clear existing incident markers (keep city markers)
    map.eachLayer((layer) => {
        if (layer instanceof L.CircleMarker && layer.options.radius > 8) {
            map.removeLayer(layer);
        }
    });

    // Add incident markers with status-based styling
    incidents.forEach(incident => {
        let color, statusIcon, statusText;
        
        switch(incident.status) {
            case 'Pending':
                color = '#DC2626';
                statusIcon = '🚨';
                statusText = 'Pending Dispatch';
                break;
            case 'Assigned':
                color = '#F59E0B';
                statusIcon = '⏳';
                statusText = 'Awaiting Acceptance';
                break;
            case 'Dispatched':
                color = '#60A5FA';
                statusIcon = '🚑';
                statusText = 'En Route';
                break;
            case 'In Progress':
                color = '#8B5CF6';
                statusIcon = '⚕️';
                statusText = 'At Scene';
                break;
            case 'Resolved':
                color = '#10B981';
                statusIcon = '✅';
                statusText = 'Resolved';
                break;
            default:
                color = '#6B7280';
                statusIcon = '❓';
                statusText = incident.status;
        }
        
        const marker = L.circleMarker([incident.location.latitude, incident.location.longitude], {
            radius: 12,
            fillColor: color,
            color: '#fff',
            weight: 3,
            opacity: 1,
            fillOpacity: 0.9
        }).addTo(map);
        
        // Add pulsing effect for pending incidents
        if (incident.status === 'Pending') {
            marker.setStyle({ className: 'pulsing-marker' });
        }
        
        marker.bindPopup(`
            <div style="min-width: 200px;">
                <div style="font-size: 18px; margin-bottom: 8px;">${statusIcon} <b>${incident.type}</b></div>
                <div style="background: ${color}; color: white; padding: 4px 8px; border-radius: 4px; margin-bottom: 8px; font-size: 12px; font-weight: bold;">
                    ${statusText}
                </div>
                <div style="margin-bottom: 6px;">
                    <strong>Location:</strong><br>${incident.location.address}
                </div>
                <div style="margin-bottom: 6px;">
                    <strong>Severity:</strong> 
                    <span style="background: #DC2626; color: white; padding: 2px 6px; border-radius: 3px; font-weight: bold;">
                        ${incident.severity}/10
                    </span>
                </div>
                <div style="margin-bottom: 6px;">
                    <strong>Time:</strong> ${formatTime(incident.timestamp)}
                </div>
                ${incident.assignedVehicle ? `
                    <div style="margin-bottom: 6px;">
                        <strong>Vehicle:</strong> ${incident.assignedVehicle.vehicleId || 'N/A'}
                    </div>
                ` : ''}
                <div style="font-size: 11px; color: #666; margin-top: 8px;">
                    ID: ${incident._id.substring(0, 8)}
                </div>
            </div>
        `);
    });
}

// Initialize Charts (Chart.js)
function initializeCharts() {
    try {
        console.log('📈 Initializing charts...');
        
        // Check if Chart.js is loaded
        if (typeof Chart === 'undefined') {
            console.error('❌ Chart.js not loaded');
            return;
        }
        
        // Pie Chart: Incident Distribution
        const pieCanvas = document.getElementById('incidentPieChart');
        if (pieCanvas) {
            const pieCtx = pieCanvas.getContext('2d');
            charts.pieChart = new Chart(pieCtx, {
                type: 'doughnut',
                data: {
                    labels: ['Medical', 'Fire', 'Accident', 'Crime', 'Other'],
                    datasets: [{
                        data: [45, 20, 25, 10, 5],
                        backgroundColor: [
                            '#10B981',
                            '#DC2626',
                            '#F59E0B',
                            '#1E3A8A',
                            '#60A5FA'
                        ],
                        borderWidth: 3,
                        borderColor: '#fff',
                        hoverOffset: 10
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: {
                        legend: {
                            position: 'bottom',
                            labels: {
                                padding: 15,
                                font: {
                                    size: 12,
                                    weight: '600'
                                },
                                usePointStyle: true,
                                pointStyle: 'circle'
                            }
                        },
                        tooltip: {
                            backgroundColor: 'rgba(0, 0, 0, 0.8)',
                            padding: 12,
                            titleFont: {
                                size: 14,
                                weight: 'bold'
                            },
                            bodyFont: {
                                size: 13
                            },
                            callbacks: {
                                label: function(context) {
                                    const label = context.label || '';
                                    const value = context.parsed || 0;
                                    const total = context.dataset.data.reduce((a, b) => a + b, 0);
                                    const percentage = ((value / total) * 100).toFixed(1);
                                    return `${label}: ${value} (${percentage}%)`;
                                }
                            }
                        }
                    }
                }
            });
            console.log('✅ Pie chart initialized');
        } else {
            console.error('❌ Pie chart canvas not found');
        }

        // Bar Chart: Response Time by Type
        const barCanvas = document.getElementById('responseBarChart');
        if (barCanvas) {
            const barCtx = barCanvas.getContext('2d');
            charts.barChart = new Chart(barCtx, {
                type: 'bar',
                data: {
                    labels: ['Medical', 'Fire', 'Accident', 'Crime'],
                    datasets: [{
                        label: 'Avg Response Time (min)',
                        data: [5.2, 6.8, 4.5, 7.1],
                        backgroundColor: [
                            '#10B981',
                            '#DC2626',
                            '#F59E0B',
                            '#1E3A8A'
                        ],
                        borderRadius: 8,
                        borderWidth: 0
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                        y: {
                            beginAtZero: true,
                            grid: {
                                color: '#E5E7EB',
                                drawBorder: false
                            },
                            ticks: {
                                font: {
                                    size: 11
                                },
                                color: '#6B7280'
                            }
                        },
                        x: {
                            grid: {
                                display: false
                            },
                            ticks: {
                                font: {
                                    size: 11,
                                    weight: '600'
                                },
                                color: '#374151'
                            }
                        }
                    },
                    plugins: {
                        legend: {
                            display: false
                        },
                        tooltip: {
                            backgroundColor: 'rgba(0, 0, 0, 0.8)',
                            padding: 12,
                            titleFont: {
                                size: 13,
                                weight: 'bold'
                            },
                            bodyFont: {
                                size: 12
                            }
                        }
                    }
                }
            });
            console.log('✅ Bar chart initialized');
        } else {
            console.error('❌ Bar chart canvas not found');
        }

        // Line Chart: Incidents Over Time
        const lineCanvas = document.getElementById('incidentsLineChart');
        if (lineCanvas) {
            const lineCtx = lineCanvas.getContext('2d');
            charts.lineChart = new Chart(lineCtx, {
                type: 'line',
                data: {
                    labels: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
                    datasets: [{
                        label: 'Incidents',
                        data: [12, 19, 15, 25, 22, 18, 20],
                        borderColor: '#DC2626',
                        backgroundColor: 'rgba(220, 38, 38, 0.1)',
                        tension: 0.4,
                        fill: true,
                        borderWidth: 3,
                        pointRadius: 5,
                        pointBackgroundColor: '#DC2626',
                        pointBorderColor: '#fff',
                        pointBorderWidth: 2,
                        pointHoverRadius: 7
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    scales: {
                        y: {
                            beginAtZero: true,
                            grid: {
                                color: '#E5E7EB',
                                drawBorder: false
                            },
                            ticks: {
                                font: {
                                    size: 11
                                },
                                color: '#6B7280'
                            }
                        },
                        x: {
                            grid: {
                                display: false
                            },
                            ticks: {
                                font: {
                                    size: 11,
                                    weight: '600'
                                },
                                color: '#374151'
                            }
                        }
                    },
                    plugins: {
                        legend: {
                            display: false
                        },
                        tooltip: {
                            backgroundColor: 'rgba(0, 0, 0, 0.8)',
                            padding: 12,
                            titleFont: {
                                size: 13,
                                weight: 'bold'
                            },
                            bodyFont: {
                                size: 12
                            }
                        }
                    }
                }
            });
            console.log('✅ Line chart initialized');
        } else {
            console.error('❌ Line chart canvas not found');
        }
        
        console.log('✅ All charts initialized successfully');
    } catch (error) {
        console.error('❌ Error initializing charts:', error);
    }
}

// Update Charts Data
function updateChartsData(analytics) {
    // Update Pie Chart
    if (analytics.incidentDistribution && charts.pieChart) {
        const labels = analytics.incidentDistribution.map(d => d.type);
        const data = analytics.incidentDistribution.map(d => d.count);
        
        charts.pieChart.data.labels = labels;
        charts.pieChart.data.datasets[0].data = data;
        charts.pieChart.update();
    }

    // Update Bar Chart
    if (analytics.averageResponseTime && analytics.averageResponseTime.byType && charts.barChart) {
        const labels = analytics.averageResponseTime.byType.map(t => t.incidentType);
        const data = analytics.averageResponseTime.byType.map(t => t.averageResponseTimeMinutes);
        
        charts.barChart.data.labels = labels;
        charts.barChart.data.datasets[0].data = data;
        charts.barChart.update();
    }

    // Update Line Chart
    if (analytics.timeBasedAnalytics && charts.lineChart) {
        const labels = analytics.timeBasedAnalytics.map(t => {
            const date = new Date(t.timestamp);
            return date.toLocaleString('en-IN', { hour: '2-digit', hour12: true });
        });
        const data = analytics.timeBasedAnalytics.map(t => t.count);
        
        charts.lineChart.data.labels = labels;
        charts.lineChart.data.datasets[0].data = data;
        charts.lineChart.update();
    }
}

// Connect SSE for Real-time Updates
function connectSSE() {
    eventSource = new EventSource(SSE_URL);

    eventSource.addEventListener('incident_added', () => {
        loadAllData();
    });

    eventSource.addEventListener('incident_dispatched', () => {
        loadAllData();
    });

    eventSource.addEventListener('incident_updated', () => {
        loadAllData();
    });

    eventSource.onerror = (error) => {
        console.error('SSE Error:', error);
    };
}

// Setup Event Listeners
function setupEventListeners() {
    document.getElementById('logoutBtn').addEventListener('click', logout);
    document.getElementById('refreshMap').addEventListener('click', () => {
        loadIncidents();
    });
    document.getElementById('viewAllIncidents').addEventListener('click', () => {
        // Navigate to incidents view
        alert('View all incidents functionality');
    });
    
    // Refresh vehicles button
    const refreshVehiclesBtn = document.getElementById('refreshVehicles');
    if (refreshVehiclesBtn) {
        refreshVehiclesBtn.addEventListener('click', () => {
            loadVehicles();
        });
    }
    
    // Sidebar navigation
    document.querySelectorAll('.nav-item').forEach(item => {
        item.addEventListener('click', (e) => {
            e.preventDefault();
            const target = item.getAttribute('href').substring(1);
            
            // Update active state
            document.querySelectorAll('.nav-item').forEach(nav => nav.classList.remove('active'));
            item.classList.add('active');
            
            // Scroll to section
            const section = document.querySelector(`[id*="${target}"]`);
            if (section) {
                section.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }
        });
    });
}

// Utility Functions
function getSeverityBadge(severity) {
    if (severity >= 8) return 'badge-danger';
    if (severity >= 5) return 'badge-warning';
    return 'badge-success';
}

function getStatusClass(status) {
    const statusMap = {
        'Pending': 'warning',
        'Dispatched': 'info',
        'In Progress': 'primary',
        'Resolved': 'success',
        'Cancelled': 'danger'
    };
    return statusMap[status] || 'secondary';
}

function formatTime(timestamp) {
    const date = new Date(timestamp);
    return date.toLocaleString('en-IN', {
        timeZone: 'Asia/Kolkata',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        hour12: true
    });
}

// Dispatch Incident to Responder
async function dispatchIncident(incidentId) {
    if (!confirm('Dispatch this incident to the nearest available responder?')) {
        return;
    }
    
    try {
        const response = await fetch(`${API_BASE_URL}/incidents/dispatch/next`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('authToken')}`
            },
            body: JSON.stringify({ incidentId })
        });

        const data = await response.json();
        
        if (data.success) {
            alert('✅ Incident dispatched! Responder will receive assignment request.');
            loadIncidents(); // Refresh the table
            loadVehicles(); // Refresh vehicles
        } else {
            alert('❌ Failed to dispatch: ' + (data.message || 'Unknown error'));
        }
    } catch (error) {
        console.error('Error dispatching incident:', error);
        alert('❌ Error dispatching incident. Please try again.');
    }
}

function viewIncidentDetails(id) {
    alert(`View details for incident: ${id}`);
    // Implement modal or navigation
}

async function viewVehicleDetails(vehicleId) {
    try {
        // Fetch vehicle details
        const response = await fetch(`${API_BASE_URL}/vehicles/${vehicleId}`);
        const data = await response.json();
        
        if (data.success) {
            showTrackingModal(data.data);
        } else {
            alert('Failed to load vehicle details');
        }
    } catch (error) {
        console.error('Error loading vehicle details:', error);
        alert('Failed to load vehicle details');
    }
}

// Show Tracking Modal
function showTrackingModal(vehicle) {
    // Create modal overlay
    const modal = document.createElement('div');
    modal.className = 'tracking-modal-overlay';
    modal.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background: rgba(0,0,0,0.7);
        display: flex;
        align-items: center;
        justify-content: center;
        z-index: 10000;
        animation: fadeIn 0.3s ease;
    `;
    
    const modalContent = document.createElement('div');
    modalContent.style.cssText = `
        background: white;
        border-radius: 16px;
        width: 90%;
        max-width: 800px;
        max-height: 90vh;
        overflow-y: auto;
        box-shadow: 0 20px 60px rgba(0,0,0,0.3);
        animation: slideUp 0.3s ease;
    `;
    
    modalContent.innerHTML = `
        <div style="padding: 30px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
                <h2 style="color: #1E3A8A; margin: 0;">🚑 Vehicle Tracking</h2>
                <button onclick="this.closest('.tracking-modal-overlay').remove()" style="background: none; border: none; font-size: 28px; cursor: pointer; color: #666;">×</button>
            </div>
            
            <div style="background: linear-gradient(135deg, #1E3A8A, #60A5FA); color: white; padding: 20px; border-radius: 12px; margin-bottom: 20px;">
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px;">
                    <div>
                        <div style="font-size: 12px; opacity: 0.9; margin-bottom: 5px;">Vehicle ID</div>
                        <div style="font-size: 20px; font-weight: bold;">${vehicle.vehicleId}</div>
                    </div>
                    <div>
                        <div style="font-size: 12px; opacity: 0.9; margin-bottom: 5px;">Type</div>
                        <div style="font-size: 20px; font-weight: bold;">${vehicle.type}</div>
                    </div>
                    <div>
                        <div style="font-size: 12px; opacity: 0.9; margin-bottom: 5px;">Status</div>
                        <div style="font-size: 18px; font-weight: bold;">
                            <span style="background: ${vehicle.status === 'Available' ? '#10B981' : vehicle.status === 'Dispatched' ? '#F59E0B' : '#DC2626'}; padding: 4px 12px; border-radius: 20px; font-size: 14px;">
                                ${vehicle.status}
                            </span>
                        </div>
                    </div>
                    <div>
                        <div style="font-size: 12px; opacity: 0.9; margin-bottom: 5px;">Station</div>
                        <div style="font-size: 18px; font-weight: bold;">${vehicle.currentLocation.stationId}</div>
                    </div>
                </div>
            </div>
            
            ${vehicle.status === 'Dispatched' && vehicle.assignedIncident ? `
                <div style="background: #FEF2F2; border-left: 4px solid #DC2626; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
                    <h3 style="color: #DC2626; margin: 0 0 15px 0; font-size: 16px;">🚨 Active Incident</h3>
                    <div style="display: grid; gap: 12px;">
                        <div>
                            <strong style="color: #666;">Type:</strong> ${vehicle.assignedIncident.type}
                        </div>
                        <div>
                            <strong style="color: #666;">Location:</strong> ${vehicle.assignedIncident.location.address}
                        </div>
                        <div>
                            <strong style="color: #666;">Severity:</strong> 
                            <span style="background: #DC2626; color: white; padding: 2px 8px; border-radius: 4px; font-weight: bold;">
                                ${vehicle.assignedIncident.severity}/10
                            </span>
                        </div>
                        <div>
                            <strong style="color: #666;">ETA:</strong> ${calculateETA(vehicle, vehicle.assignedIncident)} minutes
                        </div>
                        <div>
                            <strong style="color: #666;">Distance:</strong> ${calculateDistanceForTracking(vehicle, vehicle.assignedIncident)} km
                        </div>
                    </div>
                </div>
            ` : ''}
            
            <div style="background: #F9FAFB; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
                <h3 style="color: #1E3A8A; margin: 0 0 15px 0; font-size: 16px;">📍 Current Location</h3>
                <div style="display: grid; gap: 10px;">
                    <div>
                        <strong style="color: #666;">Latitude:</strong> ${vehicle.currentLocation.latitude.toFixed(6)}
                    </div>
                    <div>
                        <strong style="color: #666;">Longitude:</strong> ${vehicle.currentLocation.longitude.toFixed(6)}
                    </div>
                    <div>
                        <strong style="color: #666;">Last Updated:</strong> ${formatTime(vehicle.updatedAt)}
                    </div>
                </div>
            </div>
            
            <div style="background: #F0F9FF; padding: 20px; border-radius: 8px;">
                <h3 style="color: #1E3A8A; margin: 0 0 15px 0; font-size: 16px;">👥 Crew Information</h3>
                <div style="display: grid; gap: 10px;">
                    <div>
                        <strong style="color: #666;">Driver:</strong> ${vehicle.crew?.driver || 'Not assigned'}
                    </div>
                    <div>
                        <strong style="color: #666;">Team Members:</strong> ${vehicle.crew?.members?.join(', ') || 'Not assigned'}
                    </div>
                </div>
            </div>
            
            <div style="margin-top: 20px; text-align: right;">
                <button onclick="this.closest('.tracking-modal-overlay').remove()" style="background: #1E3A8A; color: white; border: none; padding: 12px 30px; border-radius: 8px; font-weight: 600; cursor: pointer; font-size: 14px;">
                    Close
                </button>
            </div>
        </div>
    `;
    
    modal.appendChild(modalContent);
    document.body.appendChild(modal);
}

// Calculate ETA for tracking
function calculateETA(vehicle, incident) {
    if (!incident) return 'N/A';
    const distance = calculateDistanceForTracking(vehicle, incident);
    return Math.ceil(distance / 0.5); // Assuming 30 km/h average speed
}

// Calculate distance for tracking
function calculateDistanceForTracking(vehicle, incident) {
    if (!incident) return 0;
    const R = 6371; // Earth's radius in km
    const dLat = (incident.location.latitude - vehicle.currentLocation.latitude) * Math.PI / 180;
    const dLon = (incident.location.longitude - vehicle.currentLocation.longitude) * Math.PI / 180;
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(vehicle.currentLocation.latitude * Math.PI / 180) * 
              Math.cos(incident.location.latitude * Math.PI / 180) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return (R * c).toFixed(1);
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
