const axios = require('axios');

const ORS_KEY = process.env.ORS_API_KEY;

// Get ETA in minutes between two points using OpenRouteService
const getETA = async (fromLat, fromLng, toLat, toLng) => {
    try {
        const response = await axios.get(
            'https://api.openrouteservice.org/v2/directions/driving-car',
            {
                params: {
                    api_key: ORS_KEY,
                    start: `${fromLng},${fromLat}`, // lng,lat format
                    end: `${toLng},${toLat}`
                }
            }
        );
        const seconds = response.data.features[0]
            .properties.segments[0].duration;
        return Math.round(seconds / 60); // convert to minutes
    } catch (err) {
        console.log('ORS API error:', err.message);
        // Fallback to straight-line if API fails
        return haversineETA(fromLat, fromLng, toLat, toLng);
    }
};

// Backup ETA using straight-line distance (40km/h city speed)
const haversineETA = (lat1, lng1, lat2, lng2) => {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a = Math.sin(dLat / 2) ** 2 +
        Math.cos(lat1 * Math.PI / 180) *
        Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLng / 2) ** 2;
    const distKm = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Math.round((distKm / 40) * 60);
};

// Get ETAs for multiple hospitals in parallel
const getETAsForHospitals = async (fromLat, fromLng, hospitals) => {
    const etaPromises = hospitals.map(h =>
        getETA(
            fromLat, fromLng,
            h.location.coordinates[1], // lat
            h.location.coordinates[0]  // lng
        )
    );
    return await Promise.all(etaPromises);
};

module.exports = { getETA, getETAsForHospitals, haversineETA };