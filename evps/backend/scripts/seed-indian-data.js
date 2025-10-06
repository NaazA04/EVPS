require('dotenv').config();
const mongoose = require('mongoose');
const Incident = require('../models/Incident');
const Vehicle = require('../models/Vehicle');
const Station = require('../models/Station');
const { 
    indianCities, 
    indianLocations, 
    indianStations, 
    indianVehicles, 
    indianIncidents 
} = require('../data/indian-seed-data');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/emergency_dispatch_system';

async function seedIndianData() {
    try {
        console.log('🇮🇳 Connecting to MongoDB...');
        await mongoose.connect(MONGODB_URI);
        console.log('✅ Connected to MongoDB');

        // Clear existing data
        console.log('🗑️  Clearing existing data...');
        await Promise.all([
            Incident.deleteMany({}),
            Vehicle.deleteMany({}),
            Station.deleteMany({})
        ]);
        console.log('✅ Existing data cleared');

        // Seed Stations with Indian data
        console.log('🏥 Seeding Indian stations...');
        const stationDocs = await Station.insertMany(indianStations.map(station => ({
            stationId: station.stationId,
            name: station.name,
            type: station.type,
            location: {
                address: `${station.name}, ${station.city}`,
                latitude: station.lat,
                longitude: station.lng
            },
            connectedStations: []
        })));
        console.log(`✅ Seeded ${stationDocs.length} Indian stations`);

        // Create station connections (graph edges)
        for (let i = 0; i < stationDocs.length; i++) {
            const connections = [];
            for (let j = 0; j < stationDocs.length; j++) {
                if (i !== j) {
                    const distance = calculateDistance(
                        stationDocs[i].location.latitude,
                        stationDocs[i].location.longitude,
                        stationDocs[j].location.latitude,
                        stationDocs[j].location.longitude
                    );
                    connections.push({
                        stationId: stationDocs[j].stationId,
                        distance: distance
                    });
                }
            }
            stationDocs[i].connectedStations = connections;
            await stationDocs[i].save();
        }
        console.log('✅ Station connections created');

        // Seed Vehicles with Indian registration numbers
        console.log('🚑 Seeding Indian vehicles...');
        const vehicleDocs = await Vehicle.insertMany(indianVehicles.map(vehicle => {
            const station = stationDocs.find(s => s.stationId === vehicle.stationId);
            return {
                vehicleId: vehicle.vehicleId,
                type: vehicle.type,
                status: vehicle.status,
                currentLocation: {
                    stationId: vehicle.stationId,
                    latitude: station.location.latitude,
                    longitude: station.location.longitude
                },
                crew: {
                    driver: generateIndianName(),
                    members: [generateIndianName(), generateIndianName()]
                }
            };
        }));
        console.log(`✅ Seeded ${vehicleDocs.length} Indian vehicles`);

        // Seed Incidents with Indian locations
        console.log('🚨 Seeding Indian incidents...');
        const incidentDocs = await Incident.insertMany(indianIncidents.map(incident => ({
            type: incident.type,
            location: incident.location,
            severity: incident.severity,
            description: incident.description,
            status: incident.status,
            callerInfo: incident.callerInfo,
            timestamp: new Date(Date.now() - Math.random() * 3600000) // Random time in last hour
        })));
        console.log(`✅ Seeded ${incidentDocs.length} Indian incidents`);

        console.log('\n🎉 Indian data seeding complete!');
        console.log('\n📊 Summary:');
        console.log(`   Stations: ${stationDocs.length}`);
        console.log(`   Vehicles: ${vehicleDocs.length}`);
        console.log(`   Incidents: ${incidentDocs.length}`);
        console.log('\n🇮🇳 All data is now in Indian context!');

        process.exit(0);
    } catch (error) {
        console.error('❌ Error seeding data:', error);
        process.exit(1);
    }
}

// Haversine formula for distance calculation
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

// Generate random Indian names
function generateIndianName() {
    const firstNames = ['Rajesh', 'Priya', 'Amit', 'Sneha', 'Vikram', 'Anjali', 'Rahul', 'Pooja', 'Arjun', 'Divya'];
    const lastNames = ['Kumar', 'Sharma', 'Patel', 'Singh', 'Reddy', 'Iyer', 'Gupta', 'Nair', 'Desai', 'Rao'];
    return `${firstNames[Math.floor(Math.random() * firstNames.length)]} ${lastNames[Math.floor(Math.random() * lastNames.length)]}`;
}

// Run seeding
seedIndianData();
