module.exports = (io) => {
    io.on('connection', (socket) => {
        console.log('Client connected:', socket.id);

        socket.on('DRIVER_ONLINE', async (data) => {
            socket.driverId = data.driverId;
            console.log('Driver online:', data.driverId);
        });

        socket.on('HOSPITAL_ONLINE', (data) => {
            socket.join(`hospital:${data.hospitalId}`);
            console.log('Hospital online:', data.hospitalId);
        });

        socket.on('BED_UPDATE', async (data) => {
            const redis = require('../config/redis');
            await redis.hset(`beds:${data.hospitalId}`, data.bedType, data.count);
            console.log('Beds updated:', data);
        });

        socket.on('disconnect', () => {
            console.log('Client disconnected:', socket.id);
        });
    });
};