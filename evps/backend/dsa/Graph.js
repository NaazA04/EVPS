/**
 * Graph Implementation with BFS for shortest path finding
 * Represents road network and station locations
 * Used for finding the closest available vehicle to an incident
 */
class Graph {
    constructor() {
        this.adjacencyList = new Map();
        this.nodeData = new Map(); // Store additional data for each node (coordinates, etc.)
    }

    // Add a node (location/station) to the graph
    addNode(nodeId, data = {}) {
        if (!this.adjacencyList.has(nodeId)) {
            this.adjacencyList.set(nodeId, []);
            this.nodeData.set(nodeId, data);
        }
    }

    // Add an edge (road connection) between two nodes
    addEdge(node1, node2, weight = 1) {
        if (!this.adjacencyList.has(node1)) {
            this.addNode(node1);
        }
        if (!this.adjacencyList.has(node2)) {
            this.addNode(node2);
        }

        // Add bidirectional edge (undirected graph)
        this.adjacencyList.get(node1).push({ node: node2, weight });
        this.adjacencyList.get(node2).push({ node: node1, weight });
    }

    // Get node data
    getNodeData(nodeId) {
        return this.nodeData.get(nodeId);
    }

    // BFS to find shortest path (by number of edges)
    bfs(startNode, endNode) {
        if (!this.adjacencyList.has(startNode) || !this.adjacencyList.has(endNode)) {
            return null;
        }

        const queue = [[startNode]];
        const visited = new Set([startNode]);

        while (queue.length > 0) {
            const path = queue.shift();
            const currentNode = path[path.length - 1];

            if (currentNode === endNode) {
                return path;
            }

            const neighbors = this.adjacencyList.get(currentNode);
            for (const neighbor of neighbors) {
                if (!visited.has(neighbor.node)) {
                    visited.add(neighbor.node);
                    queue.push([...path, neighbor.node]);
                }
            }
        }

        return null; // No path found
    }

    // Dijkstra's algorithm for weighted shortest path
    dijkstra(startNode, endNode) {
        if (!this.adjacencyList.has(startNode) || !this.adjacencyList.has(endNode)) {
            return null;
        }

        const distances = new Map();
        const previous = new Map();
        const unvisited = new Set();

        // Initialize distances
        for (const node of this.adjacencyList.keys()) {
            distances.set(node, Infinity);
            previous.set(node, null);
            unvisited.add(node);
        }
        distances.set(startNode, 0);

        while (unvisited.size > 0) {
            // Find node with minimum distance
            let currentNode = null;
            let minDistance = Infinity;
            for (const node of unvisited) {
                if (distances.get(node) < minDistance) {
                    minDistance = distances.get(node);
                    currentNode = node;
                }
            }

            if (currentNode === null || minDistance === Infinity) {
                break; // No path exists
            }

            unvisited.delete(currentNode);

            if (currentNode === endNode) {
                // Reconstruct path
                const path = [];
                let node = endNode;
                while (node !== null) {
                    path.unshift(node);
                    node = previous.get(node);
                }
                return {
                    path,
                    distance: distances.get(endNode)
                };
            }

            // Update distances to neighbors
            const neighbors = this.adjacencyList.get(currentNode);
            for (const neighbor of neighbors) {
                if (unvisited.has(neighbor.node)) {
                    const altDistance = distances.get(currentNode) + neighbor.weight;
                    if (altDistance < distances.get(neighbor.node)) {
                        distances.set(neighbor.node, altDistance);
                        previous.set(neighbor.node, currentNode);
                    }
                }
            }
        }

        return null; // No path found
    }

    // Calculate Euclidean distance between two coordinates
    calculateDistance(lat1, lng1, lat2, lng2) {
        // Haversine formula for more accurate distance
        const R = 6371; // Earth's radius in km
        const dLat = this.toRadians(lat2 - lat1);
        const dLng = this.toRadians(lng2 - lng1);
        
        const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
                  Math.cos(this.toRadians(lat1)) * Math.cos(this.toRadians(lat2)) *
                  Math.sin(dLng / 2) * Math.sin(dLng / 2);
        
        const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
        return R * c; // Distance in km
    }

    toRadians(degrees) {
        return degrees * (Math.PI / 180);
    }

    // Find the closest node to given coordinates
    findClosestNode(latitude, longitude) {
        let closestNode = null;
        let minDistance = Infinity;

        for (const [nodeId, data] of this.nodeData.entries()) {
            if (data.latitude !== undefined && data.longitude !== undefined) {
                const distance = this.calculateDistance(
                    latitude, longitude,
                    data.latitude, data.longitude
                );

                if (distance < minDistance) {
                    minDistance = distance;
                    closestNode = nodeId;
                }
            }
        }

        return { nodeId: closestNode, distance: minDistance };
    }

    // Find all nodes within a certain radius
    findNodesInRadius(latitude, longitude, radiusKm) {
        const nodesInRadius = [];

        for (const [nodeId, data] of this.nodeData.entries()) {
            if (data.latitude !== undefined && data.longitude !== undefined) {
                const distance = this.calculateDistance(
                    latitude, longitude,
                    data.latitude, data.longitude
                );

                if (distance <= radiusKm) {
                    nodesInRadius.push({
                        nodeId,
                        distance,
                        data
                    });
                }
            }
        }

        // Sort by distance
        return nodesInRadius.sort((a, b) => a.distance - b.distance);
    }

    // Get all nodes
    getAllNodes() {
        const nodes = [];
        for (const [nodeId, data] of this.nodeData.entries()) {
            nodes.push({ nodeId, ...data });
        }
        return nodes;
    }

    // Get all edges
    getAllEdges() {
        const edges = [];
        const processed = new Set();

        for (const [nodeId, neighbors] of this.adjacencyList.entries()) {
            for (const neighbor of neighbors) {
                const edgeKey = [nodeId, neighbor.node].sort().join('-');
                if (!processed.has(edgeKey)) {
                    edges.push({
                        from: nodeId,
                        to: neighbor.node,
                        weight: neighbor.weight
                    });
                    processed.add(edgeKey);
                }
            }
        }

        return edges;
    }
}

module.exports = Graph;
