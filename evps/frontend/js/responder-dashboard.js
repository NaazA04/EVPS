// Responder Dashboard - Priority Queue & Dispatch
const API_BASE_URL = 'http://localhost:5001/api';
const SSE_URL = 'http://localhost:5001/api/events';

let map = null;
let currentUser = null;
let eventSource = null;
let vehicleMarker = null;

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    checkAuth();
});

// Check Authentication
async function checkAuth() {
    const token = localStorage.getItem('authToken');
    const userRole = localStorage.getItem('userRole');
    
    if (!token || userRole !== 'responder') {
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
    initializeMap();
    loadPriorityQueue();
    setupNavigation();
    setupEventListeners();
    connectSSE();
}

// Display User Info
function displayUserInfo() {
    document.getElementById('responderName').textContent = currentUser.name;
    document.getElementById('vehicleId').textContent = currentUser.vehicleId || 'DL-01-AMB-3001';
}

// Initialize Map
function initializeMap() {
    map = L.map('routeMap').setView([19.0760, 72.8777], 13); // Mumbai

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors'
    }).addTo(map);

    // Add vehicle marker
    vehicleMarker = L.marker([19.0760, 72.8777], {
        icon: L.divIcon({
            className: 'vehicle-marker',
            iconSize: [20, 20]
        })
    }).addTo(map);
}

// Load Priority Queue
async function loadPriorityQueue() {
    try {
        // Get all incidents
        const response = await fetch(`${API_BASE_URL}/incidents`);
        const data = await response.json();
        
        if (data.success) {
            // Filter for incidents that need responder action
            // Show: Assigned (waiting for acceptance) or Pending (not yet assigned)
            const availableIncidents = data.data.filter(i => 
                i.status === 'Assigned' || i.status === 'Pending'
            );
            
            // Sort by severity (highest first) and timestamp (oldest first)
            availableIncidents.sort((a, b) => {
                if (b.severity !== a.severity) {
                    return b.severity - a.severity;
                }
                return new Date(a.timestamp) - new Date(b.timestamp);
            });
            
            if (availableIncidents.length > 0) {
                displayPriorityIncidents(availableIncidents.slice(0, 3));
            } else {
                // Show empty state
                displayPriorityIncidents([]);
            }
            
            console.log(`Loaded ${availableIncidents.length} incidents for responder`);
        }
    } catch (error) {
        console.error('Error loading priority queue:', error);
    }
}

// Display Priority Incidents
function displayPriorityIncidents(incidents) {
    const queueContainer = document.getElementById('priorityQueue');
    
    // Update notification badge
    updateIncidentBadge(incidents.length);
    
    if (incidents.length === 0) {
        queueContainer.innerHTML = `
            <div class="empty-state">
                <div class="empty-icon">📭</div>
                <h3>No Pending Assignments</h3>
                <p>You will be notified when an incident is assigned to you</p>
            </div>
        `;
        return;
    }
    
    // Show notification for new incidents
    if (incidents.length > 0) {
        showNewIncidentNotification(incidents[0]);
    }
    
    queueContainer.innerHTML = incidents.map((incident, index) => {
        const priorityClass = index === 0 ? 'priority-high pulsing' : index === 1 ? 'priority-medium' : 'priority-low';
        const severityClass = `severity-${incident.severity}`;
        
        return `
            <div class="incident-card ${priorityClass} card" data-incident-id="${incident._id}">
                <div class="incident-header">
                    <div class="severity-badge ${severityClass}">${incident.severity}</div>
                    <div class="incident-type">${incident.type}</div>
                    <div class="time-ago">${getTimeAgo(incident.timestamp)}</div>
                </div>
                <div class="incident-body">
                    <div class="incident-detail">
                        <span class="detail-icon">📍</span>
                        <span class="detail-text">${incident.location.address}</span>
                    </div>
                    <div class="incident-detail">
                        <span class="detail-icon">📝</span>
                        <span class="detail-text">${incident.description || 'No description provided'}</span>
                    </div>
                    <div class="incident-detail">
                        <span class="detail-icon">🛣️</span>
                        <span class="detail-text">Distance: ${calculateDistance(incident.location)} km</span>
                    </div>
                </div>
                <div class="incident-actions">
                    <button class="btn btn-success btn-half" onclick="acceptIncident('${incident._id}')">
                        ✓ ACCEPT
                    </button>
                    <button class="btn btn-accent btn-half" onclick="declineIncident('${incident._id}')">
                        ✕ DECLINE
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

// Calculate Distance (placeholder - should use actual coordinates)
function calculateDistance(location) {
    // Simple random distance for demo - in production, use Haversine formula
    return (Math.random() * 5 + 1).toFixed(1);
}

// Update Incident Badge (notification pointer)
function updateIncidentBadge(count) {
    // Find the Incidents nav link
    const incidentsLink = document.querySelector('a[href="#incidents"]');
    if (!incidentsLink) return;
    
    // Remove existing badge
    const existingBadge = incidentsLink.querySelector('.notification-badge');
    if (existingBadge) {
        existingBadge.remove();
    }
    
    // Add new badge if there are incidents
    if (count > 0) {
        const badge = document.createElement('span');
        badge.className = 'notification-badge';
        badge.textContent = count;
        badge.style.cssText = `
            position: absolute;
            top: -5px;
            right: -5px;
            background: #DC2626;
            color: white;
            border-radius: 50%;
            width: 24px;
            height: 24px;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 12px;
            font-weight: bold;
            animation: pulse-badge 2s infinite;
            box-shadow: 0 2px 8px rgba(220, 38, 38, 0.5);
            border: 2px solid white;
        `;
        incidentsLink.style.position = 'relative';
        incidentsLink.appendChild(badge);
    }
}

// Show New Incident Notification
function showNewIncidentNotification(incident) {
    // Create notification element
    const notification = document.createElement('div');
    notification.className = 'incident-notification';
    notification.style.cssText = `
        position: fixed;
        top: 80px;
        right: 20px;
        background: linear-gradient(135deg, #DC2626, #991b1b);
        color: white;
        padding: 20px;
        border-radius: 12px;
        box-shadow: 0 8px 24px rgba(220, 38, 38, 0.4);
        z-index: 10000;
        min-width: 320px;
        animation: slideInRight 0.5s ease;
        border: 2px solid white;
    `;
    
    notification.innerHTML = `
        <div style="display: flex; align-items: center; gap: 12px; margin-bottom: 12px;">
            <div style="font-size: 32px;">🚨</div>
            <div>
                <div style="font-weight: bold; font-size: 16px;">NEW EMERGENCY ASSIGNMENT!</div>
                <div style="font-size: 12px; opacity: 0.9;">Severity: ${incident.severity}/10</div>
            </div>
        </div>
        <div style="background: rgba(255,255,255,0.2); padding: 12px; border-radius: 8px; margin-bottom: 12px;">
            <div style="font-weight: 600; margin-bottom: 4px;">${incident.type} Emergency</div>
            <div style="font-size: 13px; opacity: 0.95;">📍 ${incident.location.address}</div>
        </div>
        <div style="text-align: center; font-size: 13px; font-weight: 600;">
            Click "Incidents" tab to view details
        </div>
    `;
    
    document.body.appendChild(notification);
    
    // Play notification sound (optional)
    playNotificationSound();
    
    // Auto-remove after 10 seconds
    setTimeout(() => {
        notification.style.animation = 'slideOutRight 0.5s ease';
        setTimeout(() => notification.remove(), 500);
    }, 10000);
}

// Play Notification Sound
function playNotificationSound() {
    // Create audio context for beep sound
    try {
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        oscillator.frequency.value = 800;
        oscillator.type = 'sine';
        
        gainNode.gain.setValueAtTime(0.3, audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + 0.5);
        
        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + 0.5);
    } catch (error) {
        console.log('Audio notification not available');
    }
}

// Accept Incident Assignment
async function acceptIncident(incidentId) {
    try {
        // Get vehicle ID - use a valid vehicle from database
        const vehicleId = currentUser.vehicleId || 'DL-01-AMB-3001';
        
        console.log('Accepting incident:', incidentId, 'with vehicle:', vehicleId);
        
        const response = await fetch(`${API_BASE_URL}/incidents/${incidentId}/accept`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('authToken')}`
            },
            body: JSON.stringify({
                vehicleId: vehicleId
            })
        });

        const data = await response.json();
        console.log('Accept response:', data);
        
        if (response.ok && data.success) {
            alert('✅ Assignment accepted! Calculating route...');
            
            // Update vehicle status
            try {
                await updateStatus('Dispatched');
            } catch (statusError) {
                console.error('Error updating status:', statusError);
            }
            
            // Display route on map
            if (data.data && data.data.route) {
                try {
                    displayRouteOnMap(data.data.route, data.data.incident);
                    updateRouteInfo(data.data.route);
                } catch (mapError) {
                    console.error('Error displaying route:', mapError);
                    alert('Route calculated but map display failed. Check console for details.');
                }
            } else {
                console.warn('No route data in response');
            }
            
            // Switch to home view and refresh
            switchSection('home');
            setTimeout(() => {
                loadPriorityQueue();
            }, 500);
        } else {
            const errorMsg = data.message || 'Failed to accept assignment';
            console.error('Accept failed:', errorMsg);
            alert('❌ ' + errorMsg);
        }
    } catch (error) {
        console.error('Error accepting incident:', error);
        alert('❌ Failed to accept assignment: ' + error.message);
    }
}

// Decline Incident Assignment
async function declineIncident(incidentId, reason = '') {
    if (!confirm('Are you sure you want to decline this assignment? It will be routed to another responder.')) {
        return;
    }
    
    try {
        const response = await fetch(`${API_BASE_URL}/incidents/${incidentId}/decline`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('authToken')}`
            },
            body: JSON.stringify({
                vehicleId: currentUser.vehicleId || 'DL-01-AMB-3001',
                reason: reason || 'Not available'
            })
        });

        const data = await response.json();
        
        if (data.success) {
            alert('Assignment declined. Routing to next available responder...');
            loadPriorityQueue(); // Refresh the queue
        } else {
            alert(data.message || 'Failed to decline assignment');
        }
    } catch (error) {
        console.error('Error declining incident:', error);
        alert('Failed to decline assignment');
    }
}

// Display Route on Map
function displayRouteOnMap(route, incident) {
    console.log('displayRouteOnMap called with:', { route, incident });
    
    if (!map) {
        console.error('Map not initialized');
        return;
    }
    
    // Check if route has waypoints (from backend)
    if (!route || !route.waypoints || route.waypoints.length === 0) {
        console.error('Route has no waypoints:', route);
        throw new Error('Route data is missing or has no waypoints');
    }
    
    console.log('Route waypoints:', route.waypoints);
    
    // Clear existing layers except base map
    try {
        map.eachLayer((layer) => {
            if (layer instanceof L.Polyline || layer instanceof L.Marker) {
                map.removeLayer(layer);
            }
        });
    } catch (error) {
        console.error('Error clearing map layers:', error);
    }
    
    // Get start and end points from waypoints
    const startPoint = route.waypoints[0];
    const endPoint = route.waypoints[route.waypoints.length - 1];
    
    console.log('Start point:', startPoint, 'End point:', endPoint);
    
    // Validate waypoint structure
    if (!startPoint || !startPoint.lat || !startPoint.lng) {
        console.error('Invalid start point:', startPoint);
        throw new Error('Start point is missing lat/lng coordinates');
    }
    
    if (!endPoint || !endPoint.lat || !endPoint.lng) {
        console.error('Invalid end point:', endPoint);
        throw new Error('End point is missing lat/lng coordinates');
    }
    
    // Add start marker (vehicle/pickup location)
    const startMarker = L.marker([startPoint.lat, startPoint.lng], {
        icon: L.divIcon({
            className: 'custom-marker',
            html: `<div style="background: #10B981; width: 40px; height: 40px; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: white; font-size: 20px; border: 3px solid white; box-shadow: 0 4px 12px rgba(0,0,0,0.4);">
                    🚑
                   </div>
                   <div style="background: #10B981; color: white; padding: 4px 8px; border-radius: 4px; font-size: 11px; font-weight: bold; margin-top: 2px; text-align: center; white-space: nowrap; box-shadow: 0 2px 6px rgba(0,0,0,0.3);">
                    PICKUP
                   </div>`,
            iconSize: [60, 60],
            iconAnchor: [30, 30]
        })
    }).addTo(map);
    startMarker.bindPopup(`<b>🚑 Pickup Point</b><br><b>Your Current Location</b><br>${startPoint.lat.toFixed(4)}, ${startPoint.lng.toFixed(4)}`);
    
    // Add end marker (incident/destination location)
    const endMarker = L.marker([endPoint.lat, endPoint.lng], {
        icon: L.divIcon({
            className: 'custom-marker',
            html: `<div style="background: #DC2626; width: 40px; height: 40px; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: white; font-size: 20px; border: 3px solid white; box-shadow: 0 4px 12px rgba(0,0,0,0.4); animation: pulse 2s infinite;">
                    🚨
                   </div>
                   <div style="background: #DC2626; color: white; padding: 4px 8px; border-radius: 4px; font-size: 11px; font-weight: bold; margin-top: 2px; text-align: center; white-space: nowrap; box-shadow: 0 2px 6px rgba(0,0,0,0.3);">
                    DESTINATION
                   </div>`,
            iconSize: [80, 80],
            iconAnchor: [40, 40]
        })
    }).addTo(map);
    endMarker.bindPopup(`<b>🚨 Destination</b><br><b>${incident.type} Emergency</b><br>${incident.location.address}<br><b>Severity: ${incident.severity}/10</b>`);
    
    // Draw route line using all waypoints
    const routeCoordinates = route.waypoints.map(wp => [wp.lat, wp.lng]);
    const routeLine = L.polyline(routeCoordinates, {
        color: '#1E3A8A',
        weight: 6,
        opacity: 0.8,
        dashArray: '15, 10',
        lineJoin: 'round'
    }).addTo(map);
    
    // Add midpoint marker showing distance
    const midLat = (startPoint.lat + endPoint.lat) / 2;
    const midLng = (startPoint.lng + endPoint.lng) / 2;
    const eta = route.estimatedTime || route.eta || 0;
    L.marker([midLat, midLng], {
        icon: L.divIcon({
            className: 'distance-marker',
            html: `<div style="background: white; padding: 8px 12px; border-radius: 20px; font-weight: bold; color: #1E3A8A; border: 2px solid #1E3A8A; box-shadow: 0 2px 8px rgba(0,0,0,0.3); white-space: nowrap;">
                    📏 ${route.distance.toFixed(1)} km<br>⏱️ ${eta} min
                   </div>`,
            iconSize: [100, 40],
            iconAnchor: [50, 20]
        })
    }).addTo(map);
    
    // Fit map to show entire route
    map.fitBounds(routeLine.getBounds(), { padding: [80, 80] });
    
    // Animate the route line
    let offset = 0;
    const animationInterval = setInterval(() => {
        offset = (offset + 1) % 25;
        routeLine.setStyle({ dashOffset: offset });
    }, 100);
    
    // Generate turn-by-turn directions
    generateDirections(route, incident);
}

// Update Route Info
function updateRouteInfo(route) {
    const eta = route.estimatedTime || route.eta || 0;
    const distanceEl = document.getElementById('routeDistance');
    const etaEl = document.getElementById('routeETA');
    const routeNameEl = document.getElementById('routeName');
    
    if (distanceEl) distanceEl.textContent = `${route.distance.toFixed(1)} km`;
    if (etaEl) etaEl.textContent = `${eta} min`;
    if (routeNameEl) routeNameEl.textContent = 'Via ' + (route.path ? route.path.join(' → ') : 'Optimized Emergency Route');
    
    // Update directions list using waypoints
    const directionsList = document.getElementById('directionsList');
    if (directionsList && route.waypoints) {
        directionsList.innerHTML = route.waypoints.map((waypoint, index) => `
            <div class="direction-item">
                <div class="direction-number">${index + 1}</div>
                <div class="direction-text">${waypoint.instruction || 'Continue on route'}</div>
            </div>
        `).join('');
    }
}

// Load Route Details (legacy support)
function loadRouteDetails(dispatchData) {
    if (dispatchData.route) {
        displayRouteOnMap(dispatchData.route, dispatchData.incident);
        updateRouteInfo(dispatchData.route);
    }
}

// Generate Turn-by-Turn Directions
function generateDirections(route, incident) {
    const directionsList = document.getElementById('directionsList');
    if (!directionsList) return;
    
    // Get start and end points from waypoints
    const startPoint = route.waypoints[0];
    const endPoint = route.waypoints[route.waypoints.length - 1];
    
    // Calculate bearing for direction
    const bearing = calculateBearing(startPoint.lat, startPoint.lng, endPoint.lat, endPoint.lng);
    const direction = getDirection(bearing);
    
    const directions = [
        {
            icon: '🚑',
            text: `Start from your current location (Pickup Point)`,
            distance: '0 km'
        },
        {
            icon: '➡️',
            text: `Head ${direction} towards ${incident.location.address}`,
            distance: '0.5 km'
        },
        {
            icon: '🚦',
            text: 'Traffic signals will be cleared automatically - maintain emergency protocols',
            distance: `${(route.distance * 0.3).toFixed(1)} km`
        },
        {
            icon: '🛣️',
            text: 'Continue on the shortest route (highlighted in blue)',
            distance: `${(route.distance * 0.6).toFixed(1)} km`
        },
        {
            icon: '⚠️',
            text: `Approaching ${incident.type} emergency - prepare equipment`,
            distance: `${(route.distance * 0.9).toFixed(1)} km`
        },
        {
            icon: '🚨',
            text: `Arrive at destination: ${incident.location.address}`,
            distance: `${route.distance.toFixed(1)} km`
        }
    ];
    
    if (directionsList) {
        directionsList.innerHTML = directions.map((dir, i) => `
            <div class="direction-item ${i === 0 ? 'active' : ''}">
                <div class="direction-icon">${dir.icon}</div>
                <div class="direction-content">
                    <div class="direction-text">${dir.text}</div>
                    <div class="direction-distance">${dir.distance}</div>
                </div>
            </div>
        `).join('');
    }
}

// Calculate bearing between two points
function calculateBearing(lat1, lon1, lat2, lon2) {
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const y = Math.sin(dLon) * Math.cos(lat2 * Math.PI / 180);
    const x = Math.cos(lat1 * Math.PI / 180) * Math.sin(lat2 * Math.PI / 180) -
              Math.sin(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * Math.cos(dLon);
    const bearing = Math.atan2(y, x) * 180 / Math.PI;
    return (bearing + 360) % 360;
}

// Get direction from bearing
function getDirection(bearing) {
    const directions = ['North', 'Northeast', 'East', 'Southeast', 'South', 'Southwest', 'West', 'Northwest'];
    const index = Math.round(bearing / 45) % 8;
    return directions[index];
}

// Setup Navigation
function setupNavigation() {
    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            const section = link.getAttribute('href').substring(1);
            switchSection(section);
            
            // Update active state
            document.querySelectorAll('.nav-link').forEach(l => l.classList.remove('active'));
            link.classList.add('active');
        });
    });
}

// Switch Section
function switchSection(section) {
    document.querySelectorAll('.content-section').forEach(s => s.classList.remove('active'));
    document.getElementById(`${section}-section`).classList.add('active');
}

// Setup Event Listeners
function setupEventListeners() {
    document.getElementById('logoutBtn').addEventListener('click', logout);
    
    document.getElementById('centerMap').addEventListener('click', () => {
        if (vehicleMarker) {
            map.setView(vehicleMarker.getLatLng(), 14);
        }
    });
    
    document.getElementById('refreshRoute').addEventListener('click', () => {
        loadPriorityQueue();
    });
    
    // Emergency Control
    document.getElementById('startEmergency').addEventListener('click', startEmergency);
    document.getElementById('endEmergency').addEventListener('click', endEmergency);
    
    // Status Options
    document.querySelectorAll('.status-option').forEach(btn => {
        btn.addEventListener('click', function() {
            updateStatus(this.dataset.status);
        });
    });
}

// Start Emergency
function startEmergency() {
    document.getElementById('statusCircle').style.background = '#DC2626';
    document.getElementById('statusIcon').textContent = '🚨';
    document.getElementById('statusText').textContent = 'Emergency Active';
    document.getElementById('currentStatus').textContent = 'En Route';
    document.getElementById('startEmergency').disabled = true;
    document.getElementById('endEmergency').disabled = false;
    
    updateStatus('En Route');
}

// End Emergency
function endEmergency() {
    document.getElementById('statusCircle').style.background = '#10B981';
    document.getElementById('statusIcon').textContent = '✓';
    document.getElementById('statusText').textContent = 'Available';
    document.getElementById('currentStatus').textContent = 'Available';
    document.getElementById('startEmergency').disabled = false;
    document.getElementById('endEmergency').disabled = true;
    
    updateStatus('Available');
}

// Update Status
async function updateStatus(status) {
    try {
        const vehicleId = currentUser.vehicleId || 'DL-01-AMB-3001';
        await fetch(`${API_BASE_URL}/vehicles/${vehicleId}/status`, {
            method: 'PATCH',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${localStorage.getItem('authToken')}`
            },
            body: JSON.stringify({ status })
        });
        
        document.getElementById('lastUpdated').textContent = 'Just now';
        
        // Update active status option
        document.querySelectorAll('.status-option').forEach(opt => {
            opt.classList.toggle('active', opt.dataset.status === status);
        });
    } catch (error) {
        console.error('Error updating status:', error);
    }
}

// Connect SSE
function connectSSE() {
    eventSource = new EventSource(SSE_URL);

    eventSource.addEventListener('incident_added', () => {
        loadPriorityQueue();
    });

    eventSource.addEventListener('incident_dispatched', () => {
        loadPriorityQueue();
    });
}

// Utility Functions
function getTimeAgo(timestamp) {
    const seconds = Math.floor((new Date() - new Date(timestamp)) / 1000);
    if (seconds < 60) return `${seconds}s ago`;
    if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
    return `${Math.floor(seconds / 3600)}h ago`;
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
