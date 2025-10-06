const PriorityQueue = require('../dsa/PriorityQueue');
const { HashTable, generateIncidentHash } = require('../dsa/HashTable');
const Graph = require('../dsa/Graph');
const Incident = require('../models/Incident');
const Vehicle = require('../models/Vehicle');
const Station = require('../models/Station');

/**
 * Dispatch Service - Integrates all DSA components
 * - Priority Queue for incident management
 * - Hash Table for vehicle tracking and duplicate detection
 * - Graph for optimal route calculation
 */
class DispatchService {
    constructor() {
        // DSA Components
        this.incidentQueue = new PriorityQueue();
        this.vehicleHashTable = new HashTable(100);
        this.duplicateHashTable = new HashTable(200);
        this.roadNetwork = new Graph();
        
        // SSE clients for real-time updates
        this.sseClients = [];
        
        this.initialized = false;
    }

    /**
     * Initialize the service with data from MongoDB
     */
    async initialize() {
        try {
            console.log('Initializing Dispatch Service...');

            // Load pending incidents into priority queue
            const pendingIncidents = await Incident.find({ status: 'Pending' }).lean();
            pendingIncidents.forEach(incident => {
                this.incidentQueue.enqueue({
                    ...incident,
                    timestamp: new Date(incident.timestamp).getTime()
                });
            });
            console.log(`Loaded ${pendingIncidents.length} pending incidents into priority queue`);

            // Load vehicles into hash table
            const vehicles = await Vehicle.find().lean();
            vehicles.forEach(vehicle => {
                this.vehicleHashTable.set(vehicle.vehicleId, vehicle);
            });
            console.log(`Loaded ${vehicles.length} vehicles into hash table`);

            // Build road network graph from stations
            await this.buildRoadNetwork();

            this.initialized = true;
            console.log('Dispatch Service initialized successfully');
        } catch (error) {
            console.error('Error initializing Dispatch Service:', error);
            throw error;
        }
    }

    /**
     * Build road network graph from station data
     */
    async buildRoadNetwork() {
        const stations = await Station.find().lean();
        
        // Add all stations as nodes
        stations.forEach(station => {
            this.roadNetwork.addNode(station.stationId, {
                name: station.name,
                type: station.type,
                latitude: station.location.latitude,
                longitude: station.location.longitude
            });
        });

        // Add edges based on connected stations
        stations.forEach(station => {
            if (station.connectedStations && station.connectedStations.length > 0) {
                station.connectedStations.forEach(connection => {
                    this.roadNetwork.addEdge(
                        station.stationId,
                        connection.stationId,
                        connection.distance
                    );
                });
            }
        });

        console.log(`Built road network with ${stations.length} stations`);
    }

    /**
     * Add a new incident (with duplicate detection)
     */
    async addIncident(incidentData) {
        // Generate hash for duplicate detection
        const incidentHash = generateIncidentHash(
            incidentData.location,
            incidentData.type,
            Date.now()
        );

        // Check for duplicate
        const isDuplicate = this.duplicateHashTable.has(incidentHash);

        // Create incident in MongoDB
        const incident = new Incident({
            ...incidentData,
            isDuplicate,
            duplicateHash: incidentHash,
            timestamp: new Date()
        });

        await incident.save();

        // Add to duplicate hash table
        this.duplicateHashTable.set(incidentHash, {
            incidentId: incident._id,
            timestamp: Date.now()
        });

        // Add to priority queue if not duplicate
        if (!isDuplicate) {
            this.incidentQueue.enqueue({
                ...incident.toObject(),
                timestamp: incident.timestamp.getTime()
            });
        }

        // Notify SSE clients
        this.notifyClients('incident_added', incident);

        return {
            incident,
            isDuplicate,
            queuePosition: this.incidentQueue.size()
        };
    }

    /**
     * Get the next highest priority incident
     */
    getNextIncident() {
        return this.incidentQueue.peek();
    }

    /**
     * Dispatch the highest priority incident to the closest available vehicle
     */
    async dispatchNextIncident() {
        const incident = this.incidentQueue.dequeue();
        
        if (!incident) {
            return { success: false, message: 'No pending incidents' };
        }

        // Find closest available vehicle using graph
        const closestVehicle = await this.findClosestAvailableVehicle(
            incident.location.latitude,
            incident.location.longitude,
            incident.type
        );

        if (!closestVehicle) {
            // Re-queue the incident
            this.incidentQueue.enqueue(incident);
            return { success: false, message: 'No available vehicles' };
        }

        // Update incident in MongoDB
        const updatedIncident = await Incident.findByIdAndUpdate(
            incident._id,
            {
                status: 'Dispatched',
                assignedVehicle: closestVehicle.vehicle._id,
                dispatchTime: new Date()
            },
            { new: true }
        ).populate('assignedVehicle');

        // Update vehicle in MongoDB and hash table
        const updatedVehicle = await Vehicle.findByIdAndUpdate(
            closestVehicle.vehicle._id,
            {
                status: 'Dispatched',
                assignedIncident: incident._id
            },
            { new: true }
        );

        this.vehicleHashTable.set(updatedVehicle.vehicleId, updatedVehicle.toObject());

        // Notify SSE clients
        this.notifyClients('incident_dispatched', {
            incident: updatedIncident,
            vehicle: updatedVehicle,
            route: closestVehicle.route
        });

        return {
            success: true,
            incident: updatedIncident,
            vehicle: updatedVehicle,
            distance: closestVehicle.distance,
            route: closestVehicle.route
        };
    }

    /**
     * Find the closest available vehicle using graph pathfinding
     */
    async findClosestAvailableVehicle(latitude, longitude, incidentType) {
        // Get all available vehicles from hash table
        const allVehicles = this.vehicleHashTable.values();
        const availableVehicles = allVehicles.filter(v => v.status === 'Available');

        if (availableVehicles.length === 0) {
            return null;
        }

        // Find the closest incident location node in the graph
        const incidentNode = this.roadNetwork.findClosestNode(latitude, longitude);

        let closestVehicle = null;
        let minDistance = Infinity;
        let bestRoute = null;

        // Check each available vehicle
        for (const vehicle of availableVehicles) {
            const vehicleNode = vehicle.currentLocation.stationId;

            // Calculate distance using graph
            const pathResult = this.roadNetwork.dijkstra(vehicleNode, incidentNode.nodeId);

            if (pathResult) {
                const totalDistance = pathResult.distance + incidentNode.distance;

                if (totalDistance < minDistance) {
                    minDistance = totalDistance;
                    closestVehicle = vehicle;
                    bestRoute = pathResult.path;
                }
            }
        }

        if (!closestVehicle) {
            // Fallback: use direct distance
            for (const vehicle of availableVehicles) {
                const distance = this.roadNetwork.calculateDistance(
                    latitude, longitude,
                    vehicle.currentLocation.latitude,
                    vehicle.currentLocation.longitude
                );

                if (distance < minDistance) {
                    minDistance = distance;
                    closestVehicle = vehicle;
                    bestRoute = [vehicle.currentLocation.stationId];
                }
            }
        }

        return closestVehicle ? {
            vehicle: closestVehicle,
            distance: minDistance,
            route: bestRoute
        } : null;
    }

    /**
     * Update vehicle status
     */
    async updateVehicleStatus(vehicleId, status, location = null) {
        const vehicle = await Vehicle.findOneAndUpdate(
            { vehicleId },
            {
                status,
                ...(location && { currentLocation: location })
            },
            { new: true }
        );

        if (vehicle) {
            this.vehicleHashTable.set(vehicleId, vehicle.toObject());

            // If vehicle is now available and has an assigned incident, clear it
            if (status === 'Available' && vehicle.assignedIncident) {
                await Vehicle.findByIdAndUpdate(vehicle._id, {
                    assignedIncident: null
                });
            }

            this.notifyClients('vehicle_updated', vehicle);
        }

        return vehicle;
    }

    /**
     * Update incident status
     */
    async updateIncidentStatus(incidentId, status) {
        const updateData = { status };

        if (status === 'In Progress') {
            updateData.arrivalTime = new Date();
        } else if (status === 'Resolved') {
            const incident = await Incident.findById(incidentId);
            updateData.resolutionTime = new Date();
            
            if (incident.dispatchTime) {
                updateData.responseTime = Math.floor(
                    (updateData.resolutionTime - incident.dispatchTime) / 1000
                );
            }

            // Free up the assigned vehicle
            if (incident.assignedVehicle) {
                await this.updateVehicleStatus(
                    (await Vehicle.findById(incident.assignedVehicle)).vehicleId,
                    'Available'
                );
            }
        }

        const updatedIncident = await Incident.findByIdAndUpdate(
            incidentId,
            updateData,
            { new: true }
        ).populate('assignedVehicle');

        // Remove from priority queue if it's still there
        this.incidentQueue.removeById(incidentId);

        this.notifyClients('incident_updated', updatedIncident);

        return updatedIncident;
    }

    /**
     * Get all vehicles from hash table
     */
    getAllVehicles() {
        return this.vehicleHashTable.values();
    }

    /**
     * Get vehicle by ID from hash table
     */
    getVehicle(vehicleId) {
        return this.vehicleHashTable.get(vehicleId);
    }

    /**
     * Get all pending incidents from priority queue
     */
    getPendingIncidents() {
        return this.incidentQueue.getAll();
    }

    /**
     * Get road network data
     */
    getRoadNetwork() {
        return {
            nodes: this.roadNetwork.getAllNodes(),
            edges: this.roadNetwork.getAllEdges()
        };
    }

    /**
     * SSE: Add client
     */
    addSSEClient(res) {
        this.sseClients.push(res);
        console.log(`SSE client connected. Total clients: ${this.sseClients.length}`);
    }

    /**
     * SSE: Remove client
     */
    removeSSEClient(res) {
        this.sseClients = this.sseClients.filter(client => client !== res);
        console.log(`SSE client disconnected. Total clients: ${this.sseClients.length}`);
    }

    /**
     * SSE: Notify all clients
     */
    notifyClients(event, data) {
        const message = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
        
        this.sseClients.forEach(client => {
            try {
                client.write(message);
            } catch (error) {
                console.error('Error sending SSE message:', error);
            }
        });
    }
}

// Singleton instance
const dispatchService = new DispatchService();

module.exports = dispatchService;
