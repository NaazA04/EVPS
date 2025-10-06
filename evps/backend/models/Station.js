const mongoose = require('mongoose');

const stationSchema = new mongoose.Schema({
    stationId: {
        type: String,
        required: true,
        unique: true
    },
    name: {
        type: String,
        required: true
    },
    type: {
        type: String,
        required: true,
        enum: ['Fire Station', 'Hospital', 'Police Station', 'Multi-Service']
    },
    location: {
        address: String,
        latitude: {
            type: Number,
            required: true
        },
        longitude: {
            type: Number,
            required: true
        }
    },
    capacity: {
        type: Number,
        default: 10
    },
    connectedStations: [{
        stationId: String,
        distance: Number // in km
    }]
}, {
    timestamps: true
});

// Index for faster queries
stationSchema.index({ stationId: 1 });

module.exports = mongoose.model('Station', stationSchema);
