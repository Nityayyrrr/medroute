const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const mongoose = require('mongoose');
const cors = require('cors');
require('dotenv').config();
const redis = require('./config/redis'); // ← added

const app = express();
const httpServer = http.createServer(app);

const io = new Server(httpServer, {
    cors: { origin: '*', methods: ['GET', 'POST'] }
});

app.use(cors());
app.use(express.json());

app.get('/', (req, res) => {
    res.json({ message: 'MedRoute server is running!' });
});

mongoose.connect(process.env.MONGO_URI)
    .then(() => console.log('✅ MongoDB connected'))
    .catch(err => console.log('❌ MongoDB error:', err));

require('./socket/socketHandler')(io);

httpServer.listen(process.env.PORT, () => {
    console.log(`✅ Server running on port ${process.env.PORT}`);
});