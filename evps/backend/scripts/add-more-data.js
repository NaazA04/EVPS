require('dotenv').config();
const mongoose = require('mongoose');
const Incident = require('../models/Incident');

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/emergency_dispatch_system';

// More Indian incidents
const moreIncidents = [
    // Resolved incidents
    {
        type: 'Medical',
        location: { address: 'Powai, Mumbai, Maharashtra', latitude: 19.1197, longitude: 72.9078 },
        severity: 7,
        description: 'Elderly patient with chest pain',
        callerInfo: { name: 'Meera Desai', phone: '+919876543220' },
        status: 'Resolved',
        timestamp: new Date(Date.now() - 7200000) // 2 hours ago
    },
    {
        type: 'Accident',
        location: { address: 'Nehru Place, New Delhi', latitude: 28.5494, longitude: 77.2501 },
        severity: 6,
        description: 'Minor vehicle collision, no major injuries',
        callerInfo: { name: 'Karan Singh', phone: '+919876543221' },
        status: 'Resolved',
        timestamp: new Date(Date.now() - 10800000) // 3 hours ago
    },
    {
        type: 'Fire',
        location: { address: 'Electronic City, Bangalore, Karnataka', latitude: 12.8456, longitude: 77.6603 },
        severity: 8,
        description: 'Kitchen fire in apartment',
        callerInfo: { name: 'Ramesh Nair', phone: '+919876543222' },
        status: 'Resolved',
        timestamp: new Date(Date.now() - 14400000) // 4 hours ago
    },
    
    // In Progress incidents
    {
        type: 'Medical',
        location: { address: 'Gachibowli, Hyderabad, Telangana', latitude: 17.4400, longitude: 78.3489 },
        severity: 9,
        description: 'Stroke patient, urgent care needed',
        callerInfo: { name: 'Srinivas Rao', phone: '+919876543223' },
        status: 'In Progress',
        timestamp: new Date(Date.now() - 1800000) // 30 minutes ago
    },
    {
        type: 'Accident',
        location: { address: 'OMR Road, Chennai, Tamil Nadu', latitude: 12.9141, longitude: 80.2316 },
        severity: 8,
        description: 'Multi-vehicle accident on highway',
        callerInfo: { name: 'Arun Kumar', phone: '+919876543224' },
        status: 'In Progress',
        timestamp: new Date(Date.now() - 2700000) // 45 minutes ago
    },
    
    // Pending incidents
    {
        type: 'Crime',
        location: { address: 'Gariahat, Kolkata, West Bengal', latitude: 22.5167, longitude: 88.3639 },
        severity: 7,
        description: 'Theft reported, suspect fleeing',
        callerInfo: { name: 'Debashis Chatterjee', phone: '+919876543225' },
        status: 'Pending',
        timestamp: new Date(Date.now() - 600000) // 10 minutes ago
    },
    {
        type: 'Medical',
        location: { address: 'Satellite, Ahmedabad, Gujarat', latitude: 23.0258, longitude: 72.5098 },
        severity: 8,
        description: 'Diabetic emergency, patient unconscious',
        callerInfo: { name: 'Jayesh Patel', phone: '+919876543226' },
        status: 'Pending',
        timestamp: new Date(Date.now() - 900000) // 15 minutes ago
    },
    {
        type: 'Fire',
        location: { address: 'Viman Nagar, Pune, Maharashtra', latitude: 18.5679, longitude: 73.9143 },
        severity: 9,
        description: 'Electrical fire in commercial building',
        callerInfo: { name: 'Sandeep Kulkarni', phone: '+919876543227' },
        status: 'Pending',
        timestamp: new Date(Date.now() - 300000) // 5 minutes ago
    },
    
    // Duplicate incidents (for misuse log)
    {
        type: 'Medical',
        location: { address: 'Bandra West, Mumbai, Maharashtra', latitude: 19.0596, longitude: 72.8295 },
        severity: 9,
        description: 'Heart attack patient - DUPLICATE CALL',
        callerInfo: { name: 'Unknown Caller', phone: '+919876543228' },
        status: 'Cancelled',
        isDuplicate: true,
        duplicateHash: 'bandra_medical_' + Date.now(),
        timestamp: new Date(Date.now() - 120000) // 2 minutes ago
    },
    {
        type: 'Accident',
        location: { address: 'MG Road, Bangalore, Karnataka', latitude: 12.9716, longitude: 77.5946 },
        severity: 7,
        description: 'False alarm - no accident found',
        callerInfo: { name: 'Prank Caller', phone: '+919876543229' },
        status: 'Cancelled',
        isDuplicate: true,
        duplicateHash: 'mgroad_accident_' + Date.now(),
        timestamp: new Date(Date.now() - 1800000) // 30 minutes ago
    },
    {
        type: 'Fire',
        location: { address: 'Connaught Place, New Delhi', latitude: 28.6315, longitude: 77.2167 },
        severity: 10,
        description: 'Duplicate fire report',
        callerInfo: { name: 'Repeat Caller', phone: '+919876543230' },
        status: 'Cancelled',
        isDuplicate: true,
        duplicateHash: 'cp_fire_' + Date.now(),
        timestamp: new Date(Date.now() - 3600000) // 1 hour ago
    },
    {
        type: 'Medical',
        location: { address: 'Anna Nagar, Chennai, Tamil Nadu', latitude: 13.0850, longitude: 80.2101 },
        severity: 6,
        description: 'Duplicate medical emergency call',
        callerInfo: { name: 'Multiple Callers', phone: '+919876543231' },
        status: 'Cancelled',
        isDuplicate: true,
        duplicateHash: 'annanagar_medical_' + Date.now(),
        timestamp: new Date(Date.now() - 5400000) // 1.5 hours ago
    },
    
    // More recent incidents
    {
        type: 'Medical',
        location: { address: 'Juhu Beach, Mumbai, Maharashtra', latitude: 19.0990, longitude: 72.8265 },
        severity: 5,
        description: 'Minor injury at beach',
        callerInfo: { name: 'Lifeguard Station', phone: '+919876543232' },
        status: 'Pending',
        timestamp: new Date(Date.now() - 180000) // 3 minutes ago
    },
    {
        type: 'Accident',
        location: { address: 'Outer Ring Road, Bangalore, Karnataka', latitude: 12.9698, longitude: 77.7499 },
        severity: 7,
        description: 'Bike accident, rider injured',
        callerInfo: { name: 'Witness', phone: '+919876543233' },
        status: 'Pending',
        timestamp: new Date(Date.now() - 420000) // 7 minutes ago
    }
];

async function addMoreData() {
    try {
        console.log('🇮🇳 Connecting to MongoDB...');
        await mongoose.connect(MONGODB_URI);
        console.log('✅ Connected to MongoDB');

        console.log('📊 Adding more incidents...');
        const incidents = await Incident.insertMany(moreIncidents);
        console.log(`✅ Added ${incidents.length} more incidents`);

        console.log('\n📈 Database Summary:');
        const totalIncidents = await Incident.countDocuments();
        const pendingCount = await Incident.countDocuments({ status: 'Pending' });
        const resolvedCount = await Incident.countDocuments({ status: 'Resolved' });
        const duplicateCount = await Incident.countDocuments({ isDuplicate: true });

        console.log(`   Total Incidents: ${totalIncidents}`);
        console.log(`   Pending: ${pendingCount}`);
        console.log(`   Resolved: ${resolvedCount}`);
        console.log(`   Duplicates/Misuse: ${duplicateCount}`);

        console.log('\n🎉 More data added successfully!');
        process.exit(0);
    } catch (error) {
        console.error('❌ Error adding data:', error);
        process.exit(1);
    }
}

addMoreData();
