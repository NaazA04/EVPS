const express = require('express');
const router = express.Router();
const Incident = require('../models/Incident');
const dispatchService = require('../services/DispatchService');

// Get all incidents
router.get('/', async (req, res) => {
    try {
        const { status, type, severity } = req.query;
        const filter = {};

        if (status) filter.status = status;
        if (type) filter.type = type;
        if (severity) filter.severity = parseInt(severity);

        const incidents = await Incident.find(filter)
            .populate('assignedVehicle')
            .sort({ timestamp: -1 });

        res.json({
            success: true,
            count: incidents.length,
            data: incidents
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// Get incident by ID
router.get('/:id', async (req, res) => {
    try {
        const incident = await Incident.findById(req.params.id)
            .populate('assignedVehicle');

        if (!incident) {
            return res.status(404).json({
                success: false,
                message: 'Incident not found'
            });
        }

        res.json({
            success: true,
            data: incident
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// Create new incident (with duplicate detection via hash table)
router.post('/', async (req, res) => {
    try {
        const result = await dispatchService.addIncident(req.body);

        res.status(201).json({
            success: true,
            message: result.isDuplicate 
                ? 'Incident logged (marked as duplicate)' 
                : 'Incident logged successfully',
            data: result.incident,
            isDuplicate: result.isDuplicate,
            queuePosition: result.queuePosition
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// Update incident status
router.patch('/:id/status', async (req, res) => {
    try {
        const { status } = req.body;

        if (!status) {
            return res.status(400).json({
                success: false,
                message: 'Status is required'
            });
        }

        const incident = await dispatchService.updateIncidentStatus(
            req.params.id,
            status
        );

        if (!incident) {
            return res.status(404).json({
                success: false,
                message: 'Incident not found'
            });
        }

        res.json({
            success: true,
            message: 'Incident status updated',
            data: incident
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// Get pending incidents from priority queue
router.get('/queue/pending', async (req, res) => {
    try {
        const pendingIncidents = dispatchService.getPendingIncidents();

        res.json({
            success: true,
            count: pendingIncidents.length,
            data: pendingIncidents
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// Get next highest priority incident
router.get('/queue/next', async (req, res) => {
    try {
        const nextIncident = dispatchService.getNextIncident();

        res.json({
            success: true,
            data: nextIncident
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// Dispatch next incident (uses priority queue + graph pathfinding)
router.post('/dispatch/next', async (req, res) => {
    try {
        const { incidentId } = req.body;
        
        // If specific incident ID provided, dispatch that one
        let result;
        if (incidentId) {
            const incident = await Incident.findById(incidentId);
            if (!incident) {
                return res.status(404).json({
                    success: false,
                    message: 'Incident not found'
                });
            }
            
            // Mark as assigned (waiting for responder acceptance)
            incident.status = 'Assigned';
            await incident.save();
            
            result = await dispatchService.dispatchNextIncident();
        } else {
            result = await dispatchService.dispatchNextIncident();
        }

        if (!result.success) {
            return res.status(400).json(result);
        }

        res.json({
            success: true,
            message: 'Incident assigned to responder. Waiting for acceptance.',
            data: result
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// Accept incident assignment (Responder confirms)
router.post('/:id/accept', async (req, res) => {
    try {
        const { vehicleId } = req.body;
        const incident = await Incident.findById(req.params.id);

        if (!incident) {
            return res.status(404).json({
                success: false,
                message: 'Incident not found'
            });
        }

        // Find the vehicle
        const Vehicle = require('../models/Vehicle');
        const vehicle = await Vehicle.findOne({ vehicleId });

        if (!vehicle) {
            return res.status(404).json({
                success: false,
                message: 'Vehicle not found'
            });
        }

        // Update incident status and assign vehicle
        incident.status = 'Dispatched';
        incident.assignedVehicle = vehicle._id;
        incident.dispatchTime = new Date();
        await incident.save();

        // Update vehicle status
        vehicle.status = 'Dispatched';
        await vehicle.save();

        // Use AI-powered route optimization
        const routeOptimizationService = require('../services/routeOptimizationService');
        
        // Calculate optimal route with AI
        const route = await routeOptimizationService.calculateOptimalRoute(
            vehicle.currentLocation,
            incident.location
        );

        // Adjust traffic signals in real-time
        const signalAdjustment = await routeOptimizationService.adjustTrafficSignals(
            route,
            vehicleId
        );

        console.log(`🚦 ${signalAdjustment.adjustedCount} traffic signals cleared for ${vehicleId}`);

        res.json({
            success: true,
            message: 'Assignment accepted - Route optimized and traffic signals adjusted',
            data: {
                incident,
                vehicle,
                route,
                signalAdjustment
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// Helper function: Calculate distance using Haversine formula
function calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371; // Earth's radius in km
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
              Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
              Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
}

function toRad(degrees) {
    return degrees * (Math.PI / 180);
}

// Decline incident assignment (Route to next responder)
router.post('/:id/decline', async (req, res) => {
    try {
        const { vehicleId, reason } = req.body;
        const incident = await Incident.findById(req.params.id);

        if (!incident) {
            return res.status(404).json({
                success: false,
                message: 'Incident not found'
            });
        }

        // Log the decline
        console.log(`Vehicle ${vehicleId} declined incident ${incident._id}: ${reason}`);

        // Find next available vehicle
        const result = await dispatchService.dispatchNextIncident();

        res.json({
            success: true,
            message: 'Assignment declined, routing to next responder',
            data: result
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// Report Misuse
router.post('/report-misuse', async (req, res) => {
    try {
        const { incidentId, reportType, description, reportedBy } = req.body;
        
        // Create a misuse report incident
        const misuseReport = new Incident({
            type: 'Misuse Report',
            location: {
                address: 'Reported via Citizen Dashboard',
                latitude: 0,
                longitude: 0
            },
            severity: 5,
            description: `[${reportType}] ${description}${incidentId ? ` | Related Incident: ${incidentId}` : ''}`,
            callerInfo: {
                name: reportedBy.name,
                phone: reportedBy.phone || reportedBy.email
            },
            status: 'Pending',
            isDuplicate: false,
            metadata: {
                reportType,
                originalIncidentId: incidentId,
                reportedBy
            }
        });
        
        await misuseReport.save();
        
        // You could also send notification to admin here
        console.log(`📢 Misuse Report Received: ${reportType} by ${reportedBy.name}`);
        
        res.json({
            success: true,
            message: 'Misuse report submitted successfully. Admin team will investigate.',
            data: misuseReport
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

module.exports = router;
