const Incident = require('../models/Incident');
const Vehicle = require('../models/Vehicle');

/**
 * Analytics Service using MongoDB Aggregation Pipelines
 * Calculates operational metrics:
 * - Average Response Time (ART)
 * - Resource Utilization Rate (RUR)
 * - Severity-based Performance
 */
class AnalyticsService {
    /**
     * Calculate Average Response Time by Incident Type
     * Uses MongoDB Aggregation Pipeline
     */
    async getAverageResponseTime() {
        try {
            const result = await Incident.aggregate([
                {
                    // Filter only resolved incidents with response time
                    $match: {
                        status: 'Resolved',
                        responseTime: { $ne: null, $gt: 0 }
                    }
                },
                {
                    // Group by incident type
                    $group: {
                        _id: '$type',
                        averageResponseTime: { $avg: '$responseTime' },
                        totalIncidents: { $sum: 1 },
                        minResponseTime: { $min: '$responseTime' },
                        maxResponseTime: { $max: '$responseTime' }
                    }
                },
                {
                    // Sort by average response time
                    $sort: { averageResponseTime: 1 }
                },
                {
                    // Format output
                    $project: {
                        _id: 0,
                        incidentType: '$_id',
                        averageResponseTime: { $round: ['$averageResponseTime', 2] },
                        averageResponseTimeMinutes: { 
                            $round: [{ $divide: ['$averageResponseTime', 60] }, 2] 
                        },
                        totalIncidents: 1,
                        minResponseTime: 1,
                        maxResponseTime: 1
                    }
                }
            ]);

            // Calculate overall average
            const overallResult = await Incident.aggregate([
                {
                    $match: {
                        status: 'Resolved',
                        responseTime: { $ne: null, $gt: 0 }
                    }
                },
                {
                    $group: {
                        _id: null,
                        overallAverage: { $avg: '$responseTime' },
                        totalIncidents: { $sum: 1 }
                    }
                },
                {
                    $project: {
                        _id: 0,
                        overallAverage: { $round: ['$overallAverage', 2] },
                        overallAverageMinutes: { 
                            $round: [{ $divide: ['$overallAverage', 60] }, 2] 
                        },
                        totalIncidents: 1
                    }
                }
            ]);

            return {
                byType: result,
                overall: overallResult[0] || { overallAverage: 0, overallAverageMinutes: 0, totalIncidents: 0 }
            };
        } catch (error) {
            console.error('Error calculating average response time:', error);
            throw error;
        }
    }

    /**
     * Calculate Resource Utilization Rate
     * Percentage of vehicles currently active vs total fleet
     */
    async getResourceUtilizationRate() {
        try {
            const result = await Vehicle.aggregate([
                {
                    // Group by status
                    $group: {
                        _id: '$status',
                        count: { $sum: 1 }
                    }
                },
                {
                    // Format output
                    $project: {
                        _id: 0,
                        status: '$_id',
                        count: 1
                    }
                }
            ]);

            // Calculate totals
            const totalVehicles = result.reduce((sum, item) => sum + item.count, 0);
            const activeVehicles = result
                .filter(item => ['Dispatched', 'On Scene', 'Returning'].includes(item.status))
                .reduce((sum, item) => sum + item.count, 0);
            const availableVehicles = result
                .find(item => item.status === 'Available')?.count || 0;

            const utilizationRate = totalVehicles > 0 
                ? ((activeVehicles / totalVehicles) * 100).toFixed(2)
                : 0;

            return {
                totalVehicles,
                activeVehicles,
                availableVehicles,
                utilizationRate: parseFloat(utilizationRate),
                byStatus: result
            };
        } catch (error) {
            console.error('Error calculating resource utilization rate:', error);
            throw error;
        }
    }

    /**
     * Get Severity-based Performance
     * Distribution of incidents across severity levels and their ARTs
     */
    async getSeverityBasedPerformance() {
        try {
            const result = await Incident.aggregate([
                {
                    // Match all incidents
                    $match: {}
                },
                {
                    // Group by severity level
                    $group: {
                        _id: '$severity',
                        totalIncidents: { $sum: 1 },
                        resolvedIncidents: {
                            $sum: { $cond: [{ $eq: ['$status', 'Resolved'] }, 1, 0] }
                        },
                        pendingIncidents: {
                            $sum: { $cond: [{ $eq: ['$status', 'Pending'] }, 1, 0] }
                        },
                        dispatchedIncidents: {
                            $sum: { $cond: [{ $eq: ['$status', 'Dispatched'] }, 1, 0] }
                        },
                        inProgressIncidents: {
                            $sum: { $cond: [{ $eq: ['$status', 'In Progress'] }, 1, 0] }
                        },
                        averageResponseTime: {
                            $avg: {
                                $cond: [
                                    { $and: [
                                        { $eq: ['$status', 'Resolved'] },
                                        { $ne: ['$responseTime', null] }
                                    ]},
                                    '$responseTime',
                                    null
                                ]
                            }
                        }
                    }
                },
                {
                    // Sort by severity (highest first)
                    $sort: { _id: -1 }
                },
                {
                    // Format output
                    $project: {
                        _id: 0,
                        severity: '$_id',
                        totalIncidents: 1,
                        resolvedIncidents: 1,
                        pendingIncidents: 1,
                        dispatchedIncidents: 1,
                        inProgressIncidents: 1,
                        averageResponseTime: { 
                            $cond: [
                                { $ne: ['$averageResponseTime', null] },
                                { $round: ['$averageResponseTime', 2] },
                                null
                            ]
                        },
                        averageResponseTimeMinutes: {
                            $cond: [
                                { $ne: ['$averageResponseTime', null] },
                                { $round: [{ $divide: ['$averageResponseTime', 60] }, 2] },
                                null
                            ]
                        },
                        resolutionRate: {
                            $cond: [
                                { $gt: ['$totalIncidents', 0] },
                                { 
                                    $round: [
                                        { 
                                            $multiply: [
                                                { $divide: ['$resolvedIncidents', '$totalIncidents'] },
                                                100
                                            ]
                                        },
                                        2
                                    ]
                                },
                                0
                            ]
                        }
                    }
                }
            ]);

            return result;
        } catch (error) {
            console.error('Error calculating severity-based performance:', error);
            throw error;
        }
    }

    /**
     * Get Incident Type Distribution
     */
    async getIncidentTypeDistribution() {
        try {
            const result = await Incident.aggregate([
                {
                    $group: {
                        _id: '$type',
                        count: { $sum: 1 }
                    }
                },
                {
                    $sort: { count: -1 }
                },
                {
                    $project: {
                        _id: 0,
                        type: '$_id',
                        count: 1
                    }
                }
            ]);

            const total = result.reduce((sum, item) => sum + item.count, 0);

            return result.map(item => ({
                ...item,
                percentage: total > 0 ? ((item.count / total) * 100).toFixed(2) : 0
            }));
        } catch (error) {
            console.error('Error calculating incident type distribution:', error);
            throw error;
        }
    }

    /**
     * Get Time-based Analytics (incidents per hour/day)
     */
    async getTimeBasedAnalytics() {
        try {
            const result = await Incident.aggregate([
                {
                    $group: {
                        _id: {
                            year: { $year: '$timestamp' },
                            month: { $month: '$timestamp' },
                            day: { $dayOfMonth: '$timestamp' },
                            hour: { $hour: '$timestamp' }
                        },
                        count: { $sum: 1 }
                    }
                },
                {
                    $sort: { '_id.year': -1, '_id.month': -1, '_id.day': -1, '_id.hour': -1 }
                },
                {
                    $limit: 24 // Last 24 hours
                },
                {
                    $project: {
                        _id: 0,
                        timestamp: {
                            $dateFromParts: {
                                year: '$_id.year',
                                month: '$_id.month',
                                day: '$_id.day',
                                hour: '$_id.hour'
                            }
                        },
                        count: 1
                    }
                }
            ]);

            return result;
        } catch (error) {
            console.error('Error calculating time-based analytics:', error);
            throw error;
        }
    }

    /**
     * Get comprehensive dashboard metrics
     */
    async getDashboardMetrics() {
        try {
            const [
                averageResponseTime,
                resourceUtilization,
                severityPerformance,
                incidentDistribution,
                timeBasedAnalytics
            ] = await Promise.all([
                this.getAverageResponseTime(),
                this.getResourceUtilizationRate(),
                this.getSeverityBasedPerformance(),
                this.getIncidentTypeDistribution(),
                this.getTimeBasedAnalytics()
            ]);

            // Get current status counts
            const statusCounts = await Incident.aggregate([
                {
                    $group: {
                        _id: '$status',
                        count: { $sum: 1 }
                    }
                }
            ]);

            return {
                averageResponseTime,
                resourceUtilization,
                severityPerformance,
                incidentDistribution,
                timeBasedAnalytics,
                statusCounts: statusCounts.reduce((acc, item) => {
                    acc[item._id] = item.count;
                    return acc;
                }, {})
            };
        } catch (error) {
            console.error('Error getting dashboard metrics:', error);
            throw error;
        }
    }

    /**
     * Get duplicate incidents report
     */
    async getDuplicateIncidentsReport() {
        try {
            const result = await Incident.aggregate([
                {
                    $match: {
                        isDuplicate: true
                    }
                },
                {
                    $group: {
                        _id: '$duplicateHash',
                        count: { $sum: 1 },
                        incidents: { $push: '$$ROOT' }
                    }
                },
                {
                    $match: {
                        count: { $gt: 1 }
                    }
                },
                {
                    $sort: { count: -1 }
                }
            ]);

            return result;
        } catch (error) {
            console.error('Error getting duplicate incidents report:', error);
            throw error;
        }
    }
}

module.exports = new AnalyticsService();
