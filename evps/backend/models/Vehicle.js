const mongoose = require('mongoose');

const vehicleSchema = new mongoose.Schema({
    vehicleId: {
        type: String,
        required: true,
        unique: true
    },
    type: {
        type: String,
        required: true,
        enum: ['Ambulance', 'Fire Truck', 'Police Car', 'Rescue Vehicle']
    },
    status: {
        type: String,
        enum: ['Available', 'Dispatched', 'On Scene', 'Returning', 'Maintenance'],
        default: 'Available'
    },
    currentLocation: {
        stationId: {
            type: String,
            required: true
        },
        latitude: {
            type: Number,
            required: true
        },
        longitude: {
            type: Number,
            required: true
        }
    },
    assignedIncident: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Incident',
        default: null
    },
    crew: {
        driver: String,
        members: [String]
    },
    lastMaintenanceDate: {
        type: Date,
        default: Date.now
    }
}, {
    timestamps: true
});

// Index for faster queries
vehicleSchema.index({ status: 1 });
vehicleSchema.index({ vehicleId: 1 });
vehicleSchema.index({ 'currentLocation.stationId': 1 });

module.exports = mongoose.model('Vehicle', vehicleSchema);
