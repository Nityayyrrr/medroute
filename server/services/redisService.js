const redis = require('../config/redis');

// Save driver GPS location — called every 5 seconds
const saveDriverLocation = async (driverId, lat, lng, socketId) => {
    await redis.set(
        `driver:${driverId}:location`,
        JSON.stringify({ lat, lng, socketId, driverId }),
        'EX', 10 // auto deletes after 10s — offline detection
    );
};

// Get all currently online drivers
const getOnlineDrivers = async () => {
    const keys = await redis.keys('driver:*:location');
    if (!keys.length) return [];
    const values = await Promise.all(keys.map(k => redis.get(k)));
    return values.filter(Boolean).map(v => JSON.parse(v));
};

// Get live bed counts for a hospital
const getHospitalBeds = async (hospitalId) => {
    const beds = await redis.hgetall(`beds:${hospitalId}`);
    if (!beds) return { general: 0, icu: 0, trauma: 0, total: 0 };
    const general = parseInt(beds.general) || 0;
    const icu = parseInt(beds.icu) || 0;
    const trauma = parseInt(beds.trauma) || 0;
    return { general, icu, trauma, total: general + icu + trauma };
};

// Seed initial bed counts for a hospital
const seedBeds = async (hospitalId, general, icu, trauma) => {
    await redis.hset(
        `beds:${hospitalId}`,
        'general', general,
        'icu', icu,
        'trauma', trauma
    );
};

module.exports = {
    saveDriverLocation,
    getOnlineDrivers,
    getHospitalBeds,
    seedBeds
};