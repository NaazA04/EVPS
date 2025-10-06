const express = require('express');
const router = express.Router();
const analyticsService = require('../services/AnalyticsService');

// Get comprehensive dashboard metrics
router.get('/dashboard', async (req, res) => {
    try {
        const metrics = await analyticsService.getDashboardMetrics();

        res.json({
            success: true,
            data: metrics
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// Get Average Response Time by incident type
router.get('/response-time', async (req, res) => {
    try {
        const data = await analyticsService.getAverageResponseTime();

        res.json({
            success: true,
            data
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// Get Resource Utilization Rate
router.get('/utilization', async (req, res) => {
    try {
        const data = await analyticsService.getResourceUtilizationRate();

        res.json({
            success: true,
            data
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// Get Severity-based Performance
router.get('/severity-performance', async (req, res) => {
    try {
        const data = await analyticsService.getSeverityBasedPerformance();

        res.json({
            success: true,
            data
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// Get Incident Type Distribution
router.get('/incident-distribution', async (req, res) => {
    try {
        const data = await analyticsService.getIncidentTypeDistribution();

        res.json({
            success: true,
            data
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// Get Time-based Analytics
router.get('/time-based', async (req, res) => {
    try {
        const data = await analyticsService.getTimeBasedAnalytics();

        res.json({
            success: true,
            data
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

// Get Duplicate Incidents Report
router.get('/duplicates', async (req, res) => {
    try {
        const data = await analyticsService.getDuplicateIncidentsReport();

        res.json({
            success: true,
            data
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
});

module.exports = router;
