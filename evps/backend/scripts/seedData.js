require('dotenv').config();
const mongoose = require('mongoose');
const Station = require('../models/Station');
const Vehicle = require('../models/Vehicle');
const Incident = require('../models/Incident');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/emergency_dispatch_system';

// Sample stations (nodes in the graph)
const stations = [
    {
        stationId: 'ST001',
        name: 'Central Fire Station',
        type: 'Fire Station',
        location: {
            address: '123 Main St, Downtown',
            latitude: 40.7128,
            longitude: -74.0060
        },
        capacity: 15,
        connectedStations: [
            { stationId: 'ST002', distance: 3.5 },
            { stationId: 'ST003', distance: 5.2 }
        ]
    },
    {
        stationId: 'ST002',
        name: 'City General Hospital',
        type: 'Hospital',
        location: {
            address: '456 Health Ave, Midtown',
            latitude: 40.7580,
            longitude: -73.9855
        },
        capacity: 20,
        connectedStations: [
            { stationId: 'ST001', distance: 3.5 },
            { stationId: 'ST004', distance: 4.1 },
            { stationId: 'ST005', distance: 2.8 }
        ]
    },
    {
        stationId: 'ST003',
        name: 'North Police Station',
        type: 'Police Station',
        location: {
            address: '789 Safety Blvd, North District',
            latitude: 40.7829,
            longitude: -73.9654
        },
        capacity: 12,
        connectedStations: [
            { stationId: 'ST001', distance: 5.2 },
            { stationId: 'ST004', distance: 3.7 }
        ]
    },
    {
        stationId: 'ST004',
        name: 'East Multi-Service Center',
        type: 'Multi-Service',
        location: {
            address: '321 Response Way, East Side',
            latitude: 40.7489,
            longitude: -73.9680
        },
        capacity: 18,
        connectedStations: [
            { stationId: 'ST002', distance: 4.1 },
            { stationId: 'ST003', distance: 3.7 },
            { stationId: 'ST005', distance: 3.0 }
        ]
    },
    {
        stationId: 'ST005',
        name: 'South Emergency Hub',
        type: 'Multi-Service',
        location: {
            address: '654 Emergency Dr, South District',
            latitude: 40.7282,
            longitude: -73.9942
        },
        capacity: 16,
        connectedStations: [
            { stationId: 'ST002', distance: 2.8 },
            { stationId: 'ST004', distance: 3.0 }
        ]
    }
];

// Sample vehicles
const vehicles = [
    // Ambulances
    {
        vehicleId: 'AMB001',
        type: 'Ambulance',
        status: 'Available',
        currentLocation: {
            stationId: 'ST002',
            latitude: 40.7580,
            longitude: -73.9855
        },
        crew: {
            driver: 'John Smith',
            members: ['Sarah Johnson', 'Mike Davis']
        }
    },
    {
        vehicleId: 'AMB002',
        type: 'Ambulance',
        status: 'Available',
        currentLocation: {
            stationId: 'ST002',
            latitude: 40.7580,
            longitude: -73.9855
        },
        crew: {
            driver: 'Emily Brown',
            members: ['David Wilson', 'Lisa Anderson']
        }
    },
    {
        vehicleId: 'AMB003',
        type: 'Ambulance',
        status: 'Available',
        currentLocation: {
            stationId: 'ST005',
            latitude: 40.7282,
            longitude: -73.9942
        },
        crew: {
            driver: 'Robert Taylor',
            members: ['Jennifer Martinez', 'Chris Lee']
        }
    },
    // Fire Trucks
    {
        vehicleId: 'FIRE001',
        type: 'Fire Truck',
        status: 'Available',
        currentLocation: {
            stationId: 'ST001',
            latitude: 40.7128,
            longitude: -74.0060
        },
        crew: {
            driver: 'James Rodriguez',
            members: ['Kevin White', 'Daniel Harris', 'Mark Thompson', 'Paul Clark']
        }
    },
    {
        vehicleId: 'FIRE002',
        type: 'Fire Truck',
        status: 'Available',
        currentLocation: {
            stationId: 'ST001',
            latitude: 40.7128,
            longitude: -74.0060
        },
        crew: {
            driver: 'Andrew Lewis',
            members: ['Brian Walker', 'Steven Hall', 'Eric Allen', 'Ryan Young']
        }
    },
    {
        vehicleId: 'FIRE003',
        type: 'Fire Truck',
        status: 'Available',
        currentLocation: {
            stationId: 'ST004',
            latitude: 40.7489,
            longitude: -73.9680
        },
        crew: {
            driver: 'Matthew King',
            members: ['Joshua Wright', 'Nathan Scott', 'Tyler Green', 'Jacob Adams']
        }
    },
    // Police Cars
    {
        vehicleId: 'POL001',
        type: 'Police Car',
        status: 'Available',
        currentLocation: {
            stationId: 'ST003',
            latitude: 40.7829,
            longitude: -73.9654
        },
        crew: {
            driver: 'Officer Maria Garcia',
            members: ['Officer Tom Baker']
        }
    },
    {
        vehicleId: 'POL002',
        type: 'Police Car',
        status: 'Available',
        currentLocation: {
            stationId: 'ST003',
            latitude: 40.7829,
            longitude: -73.9654
        },
        crew: {
            driver: 'Officer Linda Nelson',
            members: ['Officer Frank Carter']
        }
    },
    {
        vehicleId: 'POL003',
        type: 'Police Car',
        status: 'Available',
        currentLocation: {
            stationId: 'ST004',
            latitude: 40.7489,
            longitude: -73.9680
        },
        crew: {
            driver: 'Officer Karen Mitchell',
            members: ['Officer George Perez']
        }
    },
    // Rescue Vehicles
    {
        vehicleId: 'RES001',
        type: 'Rescue Vehicle',
        status: 'Available',
        currentLocation: {
            stationId: 'ST004',
            latitude: 40.7489,
            longitude: -73.9680
        },
        crew: {
            driver: 'Alex Turner',
            members: ['Sam Roberts', 'Jordan Phillips', 'Casey Campbell']
        }
    },
    {
        vehicleId: 'RES002',
        type: 'Rescue Vehicle',
        status: 'Available',
        currentLocation: {
            stationId: 'ST005',
            latitude: 40.7282,
            longitude: -73.9942
        },
        crew: {
            driver: 'Morgan Parker',
            members: ['Taylor Evans', 'Cameron Edwards', 'Drew Collins']
        }
    }
];

// Sample incidents (some resolved for analytics)
const incidents = [
    // Resolved incidents for analytics
    {
        location: {
            address: '100 Broadway, Downtown',
            latitude: 40.7089,
            longitude: -74.0120
        },
        type: 'Fire',
        severity: 9,
        description: 'Building fire on 3rd floor',
        callerInfo: {
            name: 'Jane Doe',
            phone: '555-0101'
        },
        status: 'Resolved',
        timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000), // 2 hours ago
        dispatchTime: new Date(Date.now() - 2 * 60 * 60 * 1000 + 2 * 60 * 1000), // 2 min after
        arrivalTime: new Date(Date.now() - 2 * 60 * 60 * 1000 + 8 * 60 * 1000), // 8 min after
        resolutionTime: new Date(Date.now() - 1 * 60 * 60 * 1000), // 1 hour ago
        responseTime: 3600 // 1 hour in seconds
    },
    {
        location: {
            address: '250 Park Ave, Midtown',
            latitude: 40.7570,
            longitude: -73.9720
        },
        type: 'Medical',
        severity: 8,
        description: 'Heart attack victim',
        callerInfo: {
            name: 'Bob Smith',
            phone: '555-0102'
        },
        status: 'Resolved',
        timestamp: new Date(Date.now() - 3 * 60 * 60 * 1000),
        dispatchTime: new Date(Date.now() - 3 * 60 * 60 * 1000 + 1 * 60 * 1000),
        arrivalTime: new Date(Date.now() - 3 * 60 * 60 * 1000 + 6 * 60 * 1000),
        resolutionTime: new Date(Date.now() - 2.5 * 60 * 60 * 1000),
        responseTime: 1800 // 30 min
    },
    {
        location: {
            address: '500 5th Ave, Midtown',
            latitude: 40.7520,
            longitude: -73.9770
        },
        type: 'Accident',
        severity: 6,
        description: 'Multi-vehicle collision',
        callerInfo: {
            name: 'Alice Johnson',
            phone: '555-0103'
        },
        status: 'Resolved',
        timestamp: new Date(Date.now() - 4 * 60 * 60 * 1000),
        dispatchTime: new Date(Date.now() - 4 * 60 * 60 * 1000 + 3 * 60 * 1000),
        arrivalTime: new Date(Date.now() - 4 * 60 * 60 * 1000 + 10 * 60 * 1000),
        resolutionTime: new Date(Date.now() - 3 * 60 * 60 * 1000),
        responseTime: 3600 // 1 hour
    },
    {
        location: {
            address: '789 Lexington Ave, East Side',
            latitude: 40.7510,
            longitude: -73.9750
        },
        type: 'Crime',
        severity: 7,
        description: 'Armed robbery in progress',
        callerInfo: {
            name: 'Store Manager',
            phone: '555-0104'
        },
        status: 'Resolved',
        timestamp: new Date(Date.now() - 5 * 60 * 60 * 1000),
        dispatchTime: new Date(Date.now() - 5 * 60 * 60 * 1000 + 1 * 60 * 1000),
        arrivalTime: new Date(Date.now() - 5 * 60 * 60 * 1000 + 5 * 60 * 1000),
        resolutionTime: new Date(Date.now() - 4.5 * 60 * 60 * 1000),
        responseTime: 1800 // 30 min
    },
    {
        location: {
            address: '321 West St, West Side',
            latitude: 40.7350,
            longitude: -74.0100
        },
        type: 'Medical',
        severity: 5,
        description: 'Minor injury',
        callerInfo: {
            name: 'Tom Wilson',
            phone: '555-0105'
        },
        status: 'Resolved',
        timestamp: new Date(Date.now() - 6 * 60 * 60 * 1000),
        dispatchTime: new Date(Date.now() - 6 * 60 * 60 * 1000 + 4 * 60 * 1000),
        arrivalTime: new Date(Date.now() - 6 * 60 * 60 * 1000 + 12 * 60 * 1000),
        resolutionTime: new Date(Date.now() - 5.5 * 60 * 60 * 1000),
        responseTime: 1800 // 30 min
    },
    // Pending incidents for priority queue
    {
        location: {
            address: '888 Madison Ave, Upper East',
            latitude: 40.7740,
            longitude: -73.9630
        },
        type: 'Fire',
        severity: 10,
        description: 'Major apartment fire',
        callerInfo: {
            name: 'Building Resident',
            phone: '555-0106'
        },
        status: 'Pending',
        timestamp: new Date()
    },
    {
        location: {
            address: '999 Amsterdam Ave, Upper West',
            latitude: 40.7900,
            longitude: -73.9720
        },
        type: 'Medical',
        severity: 9,
        description: 'Cardiac arrest',
        callerInfo: {
            name: 'Family Member',
            phone: '555-0107'
        },
        status: 'Pending',
        timestamp: new Date()
    },
    {
        location: {
            address: '111 Broadway, Financial District',
            latitude: 40.7080,
            longitude: -74.0130
        },
        type: 'Accident',
        severity: 7,
        description: 'Pedestrian hit by car',
        callerInfo: {
            name: 'Witness',
            phone: '555-0108'
        },
        status: 'Pending',
        timestamp: new Date()
    },
    {
        location: {
            address: '222 East 42nd St, Midtown',
            latitude: 40.7505,
            longitude: -73.9760
        },
        type: 'Crime',
        severity: 6,
        description: 'Assault reported',
        callerInfo: {
            name: 'Victim',
            phone: '555-0109'
        },
        status: 'Pending',
        timestamp: new Date()
    },
    {
        location: {
            address: '333 West 57th St, Hell\'s Kitchen',
            latitude: 40.7660,
            longitude: -73.9850
        },
        type: 'Medical',
        severity: 4,
        description: 'Minor allergic reaction',
        callerInfo: {
            name: 'Patient',
            phone: '555-0110'
        },
        status: 'Pending',
        timestamp: new Date()
    }
];

async function seedDatabase() {
    try {
        console.log('Connecting to MongoDB...');
        await mongoose.connect(MONGODB_URI);
        console.log('Connected to MongoDB');

        // Clear existing data
        console.log('Clearing existing data...');
        await Station.deleteMany({});
        await Vehicle.deleteMany({});
        await Incident.deleteMany({});
        console.log('Existing data cleared');

        // Insert stations
        console.log('Inserting stations...');
        await Station.insertMany(stations);
        console.log(`${stations.length} stations inserted`);

        // Insert vehicles
        console.log('Inserting vehicles...');
        await Vehicle.insertMany(vehicles);
        console.log(`${vehicles.length} vehicles inserted`);

        // Insert incidents
        console.log('Inserting incidents...');
        await Incident.insertMany(incidents);
        console.log(`${incidents.length} incidents inserted`);

        console.log('\n✅ Database seeded successfully!');
        console.log('\nSummary:');
        console.log(`- Stations: ${stations.length}`);
        console.log(`- Vehicles: ${vehicles.length}`);
        console.log(`- Incidents: ${incidents.length}`);
        console.log(`  - Resolved: ${incidents.filter(i => i.status === 'Resolved').length}`);
        console.log(`  - Pending: ${incidents.filter(i => i.status === 'Pending').length}`);

        process.exit(0);
    } catch (error) {
        console.error('Error seeding database:', error);
        process.exit(1);
    }
}

seedDatabase();
