const express = require('express');
const router = express.Router();
const Hospital = require('../models/Hospital');

// Find hospitals near a location
// GET /api/hospitals/nearby?lat=22.7&lng=75.8
router.get('/nearby', async (req, res) => {
    const { lat, lng, radius = 10000 } = req.query;
    try {
        const hospitals = await Hospital.find({
            location: {
                $near: {
                    $geometry: {
                        type: 'Point',
                        coordinates: [parseFloat(lng), parseFloat(lat)]
                    },
                    $maxDistance: parseInt(radius)
                }
            }
        }).limit(10);
        res.json(hospitals);
    } catch (err) {
        res.status(500).json({ error: err.message });
    }
});

// Add a hospital
// POST /api/hospitals
router.post('/', async (req, res) => {
    try {
        const hospital = await Hospital.create(req.body);
        res.json(hospital);
    } catch (err) {
        res.status(400).json({ error: err.message });
    }
});

module.exports = router;