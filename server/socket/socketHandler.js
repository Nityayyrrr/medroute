const redis = require('../config/redis');
const { saveDriverLocation, getOnlineDrivers } = require('../services/redisService');
const { findAndDispatch } = require('../services/dispatchService');

module.exports = (io) => {
    io.on('connection', (socket) => {
        console.log('✅ Client connected:', socket.id);
        socket.on('SOS_TRIGGER', async (data) => {
            console.log('🆘 SOS received from:', data.patientId);
            socket.join(`patient:${data.patientId}`);
            await findAndDispatch(io, socket, data);
        });

        // ── DRIVER comes online ──────────────────────
        socket.on('DRIVER_ONLINE', async (data) => {
            socket.driverId = data.driverId;
            await redis.set(
                `driver:${data.driverId}:socket`,
                socket.id, 'EX', 3600
            );
            console.log('🚑 Driver online:', data.driverId);
        });

        // ── DRIVER sends GPS every 5 seconds ─────────
        
        socket.on('DRIVER_LOCATION', async (data) => {
            await saveDriverLocation(
                data.driverId, data.lat,
                data.lng, socket.id
            );
            // Broadcast to trip room so patient map updates
            if (data.tripId) {
                io.to(`trip:${data.tripId}`).emit('LOCATION_UPDATE', {
                    lat: data.lat,
                    lng: data.lng
                });
            }
        });

        // ── HOSPITAL admin comes online ───────────────
        socket.on('HOSPITAL_ONLINE', (data) => {
            socket.join(`hospital:${data.hospitalId}`);
            socket.hospitalId = data.hospitalId;
            console.log('🏥 Hospital online:', data.hospitalId);
        });

        // ── HOSPITAL updates bed count ────────────────
        socket.on('BED_UPDATE', async (data) => {
            await redis.hset(
                `beds:${data.hospitalId}`,
                data.bedType, data.count
            );
            console.log(`🛏️  Beds updated for ${data.hospitalId}:`, data.bedType, '=', data.count);
        });

        // ── HOSPITAL accepts incoming patient ─────────
        socket.on('HOSPITAL_ACCEPT', (data) => {
            io.to(`trip:${data.tripId}`).emit('TRIP_CONFIRMED', {
                status: 'confirmed',
                hospitalId: data.hospitalId
            });
            console.log('✅ Hospital accepted trip:', data.tripId);
        });

        // ── DRIVER marks patient picked up ────────────
        socket.on('PICKUP_CONFIRMED', (data) => {
            io.to(`trip:${data.tripId}`).emit('STATUS_UPDATE', {
                status: 'patient_picked_up'
            });
            console.log('🚑 Patient picked up:', data.tripId);
        });

        // ── DRIVER marks arrived at hospital ──────────
        socket.on('HOSPITAL_ARRIVED', (data) => {
            io.to(`trip:${data.tripId}`).emit('STATUS_UPDATE', {
                status: 'arrived_at_hospital'
            });
            console.log('🏥 Arrived at hospital:', data.tripId);
        });

        socket.on('disconnect', () => {
            console.log('❌ Client disconnected:', socket.id);
        });
    });
};