const mongoose = require('mongoose');

const tripSchema = new mongoose.Schema({
    patientId: String,
    driverId: String,
    hospitalId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Hospital'
    },
    status: {
        type: String,
        enum: ['searching', 'dispatched', 'picked_up', 'arrived', 'completed'],
        default: 'searching'
    },
    patientLocation: {
        type: { type: String, enum: ['Point'] },
        coordinates: [Number]
    },
    sosTime: { type: Date, default: Date.now },
    pickupTime: Date,
    arrivalTime: Date,
}, { timestamps: true });

module.exports = mongoose.model('Trip', tripSchema);