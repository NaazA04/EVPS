const express = require('express');
const router = express.Router();
const Station = require('../models/Station');
const dispatchService = require('../services/DispatchService');

// Get all stations
router.get('/', async (req, res) => {
    try {
        const stations = await Station.find();

        res.json({
            success: true,
            count: stations.length,
            data: stations
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// Get station by ID
router.get('/:stationId', async (req, res) => {
    try {
        const station = await Station.findOne({ stationId: req.params.stationId });

        if (!station) {
            return res.status(404).json({
                success: false,
                message: 'Station not found'
            });
        }

        res.json({
            success: true,
            data: station
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// Create new station
router.post('/', async (req, res) => {
    try {
        const station = new Station(req.body);
        await station.save();

        // Add to road network graph
        dispatchService.roadNetwork.addNode(station.stationId, {
            name: station.name,
            type: station.type,
            latitude: station.location.latitude,
            longitude: station.location.longitude
        });

        // Add edges if connected stations are provided
        if (station.connectedStations && station.connectedStations.length > 0) {
            station.connectedStations.forEach(connection => {
                dispatchService.roadNetwork.addEdge(
                    station.stationId,
                    connection.stationId,
                    connection.distance
                );
            });
        }

        res.status(201).json({
            success: true,
            message: 'Station created successfully',
            data: station
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// Get road network data (graph visualization)
router.get('/network/graph', async (req, res) => {
    try {
        const networkData = dispatchService.getRoadNetwork();

        res.json({
            success: true,
            data: networkData
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

module.exports = router;
