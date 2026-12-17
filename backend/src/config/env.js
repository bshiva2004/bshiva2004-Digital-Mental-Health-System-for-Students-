import dotenv from 'dotenv';
dotenv.config();

const config = {
    // Server
    port: process.env.PORT || 8000,
    nodeEnv: process.env.NODE_ENV || 'development',

    // PostgreSQL
    pg: {
        host: process.env.PG_HOST || 'localhost',
        port: parseInt(process.env.PG_PORT, 10) || 5432,
        user: process.env.PG_USER || 'postgres',
        password: process.env.PG_PASSWORD || '',
        database: process.env.PG_DATABASE || 'manas_db',
    },

    // MongoDB
    mongoUri: process.env.MONGO_URI || 'mongodb://localhost:27017/manas_db',

    // JWT
    accessTokenSecret: process.env.ACCESS_TOKEN_SECRET || 'dev_access_secret',
    refreshTokenSecret: process.env.REFRESH_TOKEN_SECRET || 'dev_refresh_secret',
    accessTokenExpiry: process.env.ACCESS_TOKEN_EXPIRY || '15m',
    refreshTokenExpiry: process.env.REFRESH_TOKEN_EXPIRY || '7d',

    // Cookie
    cookieSecret: process.env.COOKIE_SECRET || 'dev_cookie_secret',

    // AI Service
    aiServiceUrl: process.env.AI_SERVICE_URL || 'http://localhost:8001',
};

export default config;
