const mongoose = require('mongoose');

const hospitalSchema = new mongoose.Schema({
    name: { type: String, required: true },
    address: String,
    phone: String,
    specializations: [String],
    totalBeds: { type: Number, default: 20 },
    location: {
        type: {
            type: String,
            enum: ['Point'],
            required: true
        },
        coordinates: {
            type: [Number], // [longitude, latitude] ← longitude FIRST
            required: true
        }
    },
    verified: { type: Boolean, default: true }
}, { timestamps: true });

// This one line enables $near geo queries
hospitalSchema.index({ location: '2dsphere' });

module.exports = mongoose.model('Hospital', hospitalSchema);