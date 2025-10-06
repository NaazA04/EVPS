const express = require('express');
const router = express.Router();
const Vehicle = require('../models/Vehicle');
const dispatchService = require('../services/DispatchService');

// Get all vehicles (from hash table for fast lookup)
router.get('/', async (req, res) => {
    try {
        const { status } = req.query;
        
        let vehicles = dispatchService.getAllVehicles();

        if (status) {
            vehicles = vehicles.filter(v => v.status === status);
        }

        res.json({
            success: true,
            count: vehicles.length,
            data: vehicles
        });
    } catch (error) {
        res.status(500).json({
            message: error.message
        });
    }
});

// Get vehicle by ID or vehicleId
router.get('/:id', async (req, res) => {
    try {
        let vehicle;
        
        // Try to find by MongoDB _id first
        if (req.params.id.match(/^[0-9a-fA-F]{24}$/)) {
            vehicle = await Vehicle.findById(req.params.id);
        }
        
        // If not found, try by vehicleId
        if (!vehicle) {
            vehicle = await Vehicle.findOne({ vehicleId: req.params.id });
        }

        if (!vehicle) {
            return res.status(404).json({
                success: false,
                message: 'Vehicle not found'
            });
        }

        // If vehicle is dispatched, get assigned incident details
        let assignedIncident = null;
        if (vehicle.status === 'Dispatched') {
            const Incident = require('../models/Incident');
            assignedIncident = await Incident.findOne({ 
                assignedVehicle: vehicle._id,
                status: { $in: ['Dispatched', 'In Progress'] }
            });
        }

        res.json({
            success: true,
            data: {
                ...vehicle.toObject(),
                assignedIncident
            }
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// Create new vehicle
router.post('/', async (req, res) => {
    try {
        const vehicle = new Vehicle(req.body);
        await vehicle.save();

        // Add to hash table
        dispatchService.vehicleHashTable.set(vehicle.vehicleId, vehicle.toObject());

        res.status(201).json({
            success: true,
            message: 'Vehicle created successfully',
            data: vehicle
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// Update vehicle status
router.patch('/:vehicleId/status', async (req, res) => {
    try {
        const { status, location } = req.body;

        if (!status) {
            return res.status(400).json({
                success: false,
                message: 'Status is required'
            });
        }

        const vehicle = await dispatchService.updateVehicleStatus(
            req.params.vehicleId,
            status,
            location
        );

        if (!vehicle) {
            return res.status(404).json({
                success: false,
                message: 'Vehicle not found'
            });
        }

        res.json({
            success: true,
            message: 'Vehicle status updated',
            data: vehicle
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// Update vehicle location
router.patch('/:vehicleId/location', async (req, res) => {
    try {
        const { location } = req.body;

        if (!location) {
            return res.status(400).json({
                success: false,
                message: 'Location is required'
            });
        }

        const vehicle = await Vehicle.findOneAndUpdate(
            { vehicleId: req.params.vehicleId },
            { currentLocation: location },
            { new: true }
        );

        if (!vehicle) {
            return res.status(404).json({
                success: false,
                message: 'Vehicle not found'
            });
        }

        // Update hash table
        dispatchService.vehicleHashTable.set(vehicle.vehicleId, vehicle.toObject());

        res.json({
            success: true,
            message: 'Vehicle location updated',
            data: vehicle
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

module.exports = router;
