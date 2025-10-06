// Indian Context Seed Data for EVPS

const indianCities = [
    { name: 'Mumbai', state: 'Maharashtra', lat: 19.0760, lng: 72.8777 },
    { name: 'Delhi', state: 'Delhi', lat: 28.7041, lng: 77.1025 },
    { name: 'Bangalore', state: 'Karnataka', lat: 12.9716, lng: 77.5946 },
    { name: 'Hyderabad', state: 'Telangana', lat: 17.3850, lng: 78.4867 },
    { name: 'Chennai', state: 'Tamil Nadu', lat: 13.0827, lng: 80.2707 },
    { name: 'Kolkata', state: 'West Bengal', lat: 22.5726, lng: 88.3639 },
    { name: 'Pune', state: 'Maharashtra', lat: 18.5204, lng: 73.8567 },
    { name: 'Ahmedabad', state: 'Gujarat', lat: 23.0225, lng: 72.5714 }
];

const indianLocations = [
    // Mumbai
    { address: 'Bandra West, Mumbai, Maharashtra', lat: 19.0596, lng: 72.8295, city: 'Mumbai' },
    { address: 'Andheri East, Mumbai, Maharashtra', lat: 19.1136, lng: 72.8697, city: 'Mumbai' },
    { address: 'Dadar, Mumbai, Maharashtra', lat: 19.0176, lng: 72.8477, city: 'Mumbai' },
    { address: 'Marine Drive, Mumbai, Maharashtra', lat: 18.9432, lng: 72.8236, city: 'Mumbai' },
    
    // Delhi
    { address: 'Connaught Place, New Delhi', lat: 28.6315, lng: 77.2167, city: 'Delhi' },
    { address: 'Karol Bagh, New Delhi', lat: 28.6519, lng: 77.1909, city: 'Delhi' },
    { address: 'Dwarka, New Delhi', lat: 28.5921, lng: 77.0460, city: 'Delhi' },
    { address: 'Rohini, New Delhi', lat: 28.7495, lng: 77.0736, city: 'Delhi' },
    
    // Bangalore
    { address: 'MG Road, Bangalore, Karnataka', lat: 12.9716, lng: 77.5946, city: 'Bangalore' },
    { address: 'Koramangala, Bangalore, Karnataka', lat: 12.9352, lng: 77.6245, city: 'Bangalore' },
    { address: 'Whitefield, Bangalore, Karnataka', lat: 12.9698, lng: 77.7499, city: 'Bangalore' },
    { address: 'Indiranagar, Bangalore, Karnataka', lat: 12.9784, lng: 77.6408, city: 'Bangalore' },
    
    // Hyderabad
    { address: 'Banjara Hills, Hyderabad, Telangana', lat: 17.4239, lng: 78.4738, city: 'Hyderabad' },
    { address: 'Hitech City, Hyderabad, Telangana', lat: 17.4435, lng: 78.3772, city: 'Hyderabad' },
    { address: 'Secunderabad, Hyderabad, Telangana', lat: 17.4399, lng: 78.4983, city: 'Hyderabad' },
    
    // Chennai
    { address: 'Anna Nagar, Chennai, Tamil Nadu', lat: 13.0850, lng: 80.2101, city: 'Chennai' },
    { address: 'T Nagar, Chennai, Tamil Nadu', lat: 13.0418, lng: 80.2341, city: 'Chennai' },
    { address: 'Velachery, Chennai, Tamil Nadu', lat: 12.9750, lng: 80.2212, city: 'Chennai' },
    
    // Kolkata
    { address: 'Park Street, Kolkata, West Bengal', lat: 22.5542, lng: 88.3516, city: 'Kolkata' },
    { address: 'Salt Lake, Kolkata, West Bengal', lat: 22.5804, lng: 88.4167, city: 'Kolkata' },
    { address: 'Howrah, Kolkata, West Bengal', lat: 22.5958, lng: 88.2636, city: 'Kolkata' }
];

const indianVehicleFormats = {
    ambulance: ['MH', 'DL', 'KA', 'TN', 'WB', 'GJ'], // State codes
    fire: ['MH', 'DL', 'KA', 'TN', 'WB', 'GJ'],
    police: ['MH', 'DL', 'KA', 'TN', 'WB', 'GJ']
};

const indianStations = [
    // Mumbai
    { stationId: 'MH-AMB-001', name: 'KEM Hospital', type: 'Hospital', city: 'Mumbai', lat: 19.0010, lng: 72.8400 },
    { stationId: 'MH-FIRE-001', name: 'Mumbai Fire Station 1', type: 'Fire Station', city: 'Mumbai', lat: 18.9388, lng: 72.8354 },
    { stationId: 'MH-POL-001', name: 'Mumbai Police HQ', type: 'Police Station', city: 'Mumbai', lat: 18.9322, lng: 72.8264 },
    
    // Delhi
    { stationId: 'DL-AMB-001', name: 'AIIMS Hospital', type: 'Hospital', city: 'Delhi', lat: 28.5672, lng: 77.2100 },
    { stationId: 'DL-FIRE-001', name: 'Delhi Fire Station Central', type: 'Fire Station', city: 'Delhi', lat: 28.6358, lng: 77.2245 },
    { stationId: 'DL-POL-001', name: 'Delhi Police HQ', type: 'Police Station', city: 'Delhi', lat: 28.6139, lng: 77.2090 },
    
    // Bangalore
    { stationId: 'KA-AMB-001', name: 'Victoria Hospital', type: 'Hospital', city: 'Bangalore', lat: 12.9698, lng: 77.5855 },
    { stationId: 'KA-FIRE-001', name: 'Bangalore Fire Station', type: 'Fire Station', city: 'Bangalore', lat: 12.9767, lng: 77.5713 },
    
    // Hyderabad
    { stationId: 'TG-AMB-001', name: 'Gandhi Hospital', type: 'Hospital', city: 'Hyderabad', lat: 17.4504, lng: 78.4857 },
    
    // Chennai
    { stationId: 'TN-AMB-001', name: 'Apollo Hospital', type: 'Hospital', city: 'Chennai', lat: 13.0569, lng: 80.2425 },
    
    // Kolkata
    { stationId: 'WB-AMB-001', name: 'Medical College Kolkata', type: 'Hospital', city: 'Kolkata', lat: 22.5726, lng: 88.3639 }
];

const indianVehicles = [
    // Mumbai Ambulances
    { vehicleId: 'MH-01-AMB-1001', type: 'Ambulance', stationId: 'MH-AMB-001', status: 'Available' },
    { vehicleId: 'MH-01-AMB-1002', type: 'Ambulance', stationId: 'MH-AMB-001', status: 'Available' },
    { vehicleId: 'MH-01-AMB-1003', type: 'Ambulance', stationId: 'MH-AMB-001', status: 'Dispatched' },
    
    // Mumbai Fire
    { vehicleId: 'MH-02-FIRE-2001', type: 'Fire Truck', stationId: 'MH-FIRE-001', status: 'Available' },
    { vehicleId: 'MH-02-FIRE-2002', type: 'Fire Truck', stationId: 'MH-FIRE-001', status: 'Available' },
    
    // Mumbai Police
    { vehicleId: 'MH-03-POL-3001', type: 'Police Car', stationId: 'MH-POL-001', status: 'Available' },
    
    // Delhi Ambulances
    { vehicleId: 'DL-01-AMB-3001', type: 'Ambulance', stationId: 'DL-AMB-001', status: 'Available' },
    { vehicleId: 'DL-01-AMB-3002', type: 'Ambulance', stationId: 'DL-AMB-001', status: 'Dispatched' },
    
    // Delhi Fire
    { vehicleId: 'DL-02-FIRE-3003', type: 'Fire Truck', stationId: 'DL-FIRE-001', status: 'Available' },
    
    // Bangalore Ambulances
    { vehicleId: 'KA-01-AMB-4001', type: 'Ambulance', stationId: 'KA-AMB-001', status: 'Available' },
    { vehicleId: 'KA-01-AMB-4002', type: 'Ambulance', stationId: 'KA-AMB-001', status: 'Available' },
    
    // Bangalore Fire
    { vehicleId: 'KA-02-FIRE-4003', type: 'Fire Truck', stationId: 'KA-FIRE-001', status: 'Available' },
    
    // Hyderabad
    { vehicleId: 'TG-01-AMB-5001', type: 'Ambulance', stationId: 'TG-AMB-001', status: 'Available' },
    
    // Chennai
    { vehicleId: 'TN-01-AMB-6001', type: 'Ambulance', stationId: 'TN-AMB-001', status: 'Available' },
    
    // Kolkata
    { vehicleId: 'WB-01-AMB-7001', type: 'Ambulance', stationId: 'WB-AMB-001', status: 'Available' }
];

const indianIncidents = [
    {
        type: 'Medical',
        location: { address: 'Bandra West, Mumbai, Maharashtra', latitude: 19.0596, longitude: 72.8295 },
        severity: 9,
        description: 'Heart attack patient, 65 years old',
        callerInfo: { name: 'Rajesh Kumar', phone: '+919876543210' },
        status: 'Pending'
    },
    {
        type: 'Fire',
        location: { address: 'Connaught Place, New Delhi', latitude: 28.6315, longitude: 77.2167 },
        severity: 10,
        description: 'Building fire, 5th floor, multiple people trapped',
        callerInfo: { name: 'Priya Sharma', phone: '+919876543211' },
        status: 'Pending'
    },
    {
        type: 'Accident',
        location: { address: 'MG Road, Bangalore, Karnataka', latitude: 12.9716, longitude: 77.5946 },
        severity: 7,
        description: 'Two-vehicle collision, injuries reported',
        callerInfo: { name: 'Amit Patel', phone: '+919876543212' },
        status: 'Pending'
    },
    {
        type: 'Medical',
        location: { address: 'Banjara Hills, Hyderabad, Telangana', latitude: 17.4239, longitude: 78.4738 },
        severity: 8,
        description: 'Breathing difficulty, elderly patient',
        callerInfo: { name: 'Lakshmi Reddy', phone: '+919876543213' },
        status: 'Pending'
    },
    {
        type: 'Crime',
        location: { address: 'Anna Nagar, Chennai, Tamil Nadu', latitude: 13.0850, longitude: 80.2101 },
        severity: 6,
        description: 'Robbery in progress',
        callerInfo: { name: 'Suresh Iyer', phone: '+919876543214' },
        status: 'Pending'
    }
];

module.exports = {
    indianCities,
    indianLocations,
    indianVehicleFormats,
    indianStations,
    indianVehicles,
    indianIncidents
};
