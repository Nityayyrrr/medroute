const Hospital = require('../models/Hospital');
const Trip = require('../models/Trip');
const { getHospitalBeds, getOnlineDrivers } = require('./redisService');
const { getETAsForHospitals, haversineETA } = require('./routeService');

// Straight-line distance in km
const haversine = (lat1, lng1, lat2, lng2) => {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 +
        Math.cos(lat1 * Math.PI / 180) *
        Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLng / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

const findAndDispatch = async (io, patientSocket, data) => {
    const { patientId, lat, lng } = data;

    try {
        // 1. Find nearby hospitals from MongoDB geo query
        const hospitals = await Hospital.find({
            location: {
                $near: {
                    $geometry: {
                        type: 'Point',
                        coordinates: [lng, lat] // lng first!
                    },
                    $maxDistance: 15000 // 15km radius
                }
            }
        }).limit(8);

        if (!hospitals.length) {
            patientSocket.emit('SOS_ERROR', {
                msg: 'No hospitals found within 15km'
            });
            return;
        }

        // 2. Get ETAs from OpenRouteService (parallel)
        const etas = await getETAsForHospitals(lat, lng, hospitals);

        // 3. Get live bed counts from Redis (parallel)
        const bedCounts = await Promise.all(
            hospitals.map(h => getHospitalBeds(h._id.toString()))
        );

        // 4. Score each hospital
        // Formula: score = (beds × 0.4) / (ETA × 0.6)
        // More beds + less ETA = higher score = better hospital
        const scored = hospitals
            .map((h, i) => ({
                _id: h._id,
                name: h.name,
                address: h.address,
                specializations: h.specializations,
                coordinates: h.location.coordinates,
                eta: etas[i],
                beds: bedCounts[i],
                score: (bedCounts[i].total * 0.4) / ((etas[i] + 1) * 0.6)
            }))
            .filter(h => h.beds.total > 0) // remove full hospitals
            .sort((a, b) => b.score - a.score) // highest score first
            .slice(0, 3); // top 3 only

        if (!scored.length) {
            patientSocket.emit('SOS_ERROR', {
                msg: 'All nearby hospitals are full'
            });
            return;
        }

        // 5. Find nearest online driver from Redis
        const drivers = await getOnlineDrivers();
        let nearestDriver = null;

        if (drivers.length) {
            nearestDriver = drivers
                .map(d => ({
                    ...d,
                    dist: haversine(lat, lng, d.lat, d.lng)
                }))
                .sort((a, b) => a.dist - b.dist)[0];
        }

        // 6. Save trip to MongoDB
        const trip = await Trip.create({
            patientId,
            driverId: nearestDriver?.driverId || null,
            hospitalId: scored[0]._id,
            status: 'dispatched',
            patientLocation: {
                type: 'Point',
                coordinates: [lng, lat]
            }
        });

        // 7. Create Socket.io room for this trip
        const tripRoom = `trip:${trip._id}`;
        patientSocket.join(tripRoom);

        // 8. Send top 3 hospitals back to patient
        patientSocket.emit('DISPATCH_RESULT', {
            tripId: trip._id,
            hospitals: scored,
            selectedHospital: scored[0],
            driver: nearestDriver
        });

        // 9. Notify nearest driver
        if (nearestDriver?.socketId) {
            io.to(nearestDriver.socketId).emit('TRIP_REQUEST', {
                tripId: trip._id,
                patientLat: lat,
                patientLng: lng,
                hospital: scored[0]
            });
        }

        // 10. Notify hospital admin dashboard
        io.to(`hospital:${scored[0]._id}`).emit('INCOMING_PATIENT', {
            tripId: trip._id,
            eta: scored[0].eta,
            driver: nearestDriver
        });

        console.log(`✅ Dispatched trip ${trip._id} to ${scored[0].name}`);

    } catch (err) {
        console.log('❌ Dispatch error:', err.message);
        patientSocket.emit('SOS_ERROR', { msg: 'Dispatch failed' });
    }
};

module.exports = { findAndDispatch };