const express = require('express');
const router = express.Router();
const routeOptimizationService = require('../services/routeOptimizationService');
const Vehicle = require('../models/Vehicle');
const Incident = require('../models/Incident');

// Calculate optimal route with AI
router.post('/calculate', async (req, res) => {
    try {
        const { vehicleLocation, incidentLocation } = req.body;

        if (!vehicleLocation || !incidentLocation) {
            return res.status(400).json({
                success: false,
                message: 'Vehicle location and incident location are required'
            });
        }

        const route = await routeOptimizationService.calculateOptimalRoute(
            vehicleLocation,
            incidentLocation
        );

        res.json({
            success: true,
            message: 'Route optimized using AI',
            data: route
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// Adjust traffic signals for emergency vehicle
router.post('/adjust-signals', async (req, res) => {
    try {
        const { route, vehicleId } = req.body;

        if (!route || !vehicleId) {
            return res.status(400).json({
                success: false,
                message: 'Route and vehicle ID are required'
            });
        }

        const result = await routeOptimizationService.adjustTrafficSignals(route, vehicleId);

        res.json({
            success: true,
            message: 'Traffic signals adjusted for emergency vehicle',
            data: result
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// Get all traffic signals status
router.get('/signals', async (req, res) => {
    try {
        const signals = routeOptimizationService.getAllSignalsStatus();

        res.json({
            success: true,
            count: signals.length,
            data: signals
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// Get signals adjusted for specific vehicle
router.get('/signals/:vehicleId', async (req, res) => {
    try {
        const signals = routeOptimizationService.getVehicleSignals(req.params.vehicleId);

        res.json({
            success: true,
            count: signals.length,
            data: signals
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// Calculate route for incident dispatch
router.post('/dispatch-route', async (req, res) => {
    try {
        const { incidentId, vehicleId } = req.body;

        // Get incident and vehicle details
        const incident = await Incident.findById(incidentId);
        const vehicle = await Vehicle.findOne({ vehicleId });

        if (!incident || !vehicle) {
            return res.status(404).json({
                success: false,
                message: 'Incident or vehicle not found'
            });
        }

        // Calculate optimal route
        const route = await routeOptimizationService.calculateOptimalRoute(
            vehicle.currentLocation,
            incident.location
        );

        // Adjust traffic signals
        const signalAdjustment = await routeOptimizationService.adjustTrafficSignals(
            route,
            vehicleId
        );

        res.json({
            success: true,
            message: 'Route calculated and traffic signals adjusted',
            data: {
                route,
                signalAdjustment,
                incident: {
                    id: incident._id,
                    type: incident.type,
                    severity: incident.severity,
                    location: incident.location
                },
                vehicle: {
                    id: vehicle._id,
                    vehicleId: vehicle.vehicleId,
                    type: vehicle.type,
                    currentLocation: vehicle.currentLocation
                }
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

module.exports = router;
