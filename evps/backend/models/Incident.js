const mongoose = require('mongoose');

const incidentSchema = new mongoose.Schema({
    location: {
        address: {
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
    type: {
        type: String,
        required: true,
        enum: ['Fire', 'Medical', 'Accident', 'Crime', 'Natural Disaster', 'Misuse Report', 'Other']
    },
    severity: {
        type: Number,
        required: true,
        min: 1,
        max: 10
    },
    description: {
        type: String,
        default: ''
    },
    callerInfo: {
        name: String,
        phone: String
    },
    status: {
        type: String,
        enum: ['Pending', 'Assigned', 'Dispatched', 'In Progress', 'Resolved', 'Cancelled'],
        default: 'Pending'
    },
    assignedVehicle: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Vehicle',
        default: null
    },
    timestamp: {
        type: Date,
        default: Date.now
    },
    dispatchTime: {
        type: Date,
        default: null
    },
    arrivalTime: {
        type: Date,
        default: null
    },
    resolutionTime: {
        type: Date,
        default: null
    },
    responseTime: {
        type: Number, // in seconds
        default: null
    },
    isDuplicate: {
        type: Boolean,
        default: false
    },
    duplicateHash: {
        type: String,
        default: null
    }
}, {
    timestamps: true
});

// Index for faster queries
incidentSchema.index({ status: 1, severity: -1, timestamp: 1 });
incidentSchema.index({ type: 1 });
incidentSchema.index({ duplicateHash: 1 });

module.exports = mongoose.model('Incident', incidentSchema);
