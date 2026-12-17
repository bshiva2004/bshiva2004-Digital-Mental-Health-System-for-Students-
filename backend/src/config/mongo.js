import mongoose from 'mongoose';
import config from './env.js';

const connectMongo = async () => {
    try {
        const conn = await mongoose.connect(config.mongoUri);
        console.log(`✅ MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
    } catch (err) {
        console.error('❌ MongoDB connection failed:', err.message);
        throw err;
    }
};

// Quick connectivity check for /health
const pingMongo = () => {
    const state = mongoose.connection.readyState;
    // 0 = disconnected, 1 = connected, 2 = connecting, 3 = disconnecting
    return { connected: state === 1, state };
};

export { connectMongo, pingMongo };
