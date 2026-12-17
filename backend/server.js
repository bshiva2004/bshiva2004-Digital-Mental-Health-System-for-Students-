import app from './src/app.js';
import config from './src/config/env.js';
import { initPostgres } from './src/config/postgres.js';
import { connectMongo } from './src/config/mongo.js';

const startServer = async () => {
    try {
        // 1. Connect to PostgreSQL + run schema
        console.log('⏳ Connecting to PostgreSQL...');
        await initPostgres();

        // 2. Connect to MongoDB
        console.log('⏳ Connecting to MongoDB...');
        await connectMongo();

        // 3. Start Express
        app.listen(config.port, () => {
            console.log(`\n🚀 MANAS Backend running on http://localhost:${config.port}`);
            console.log(`📋 Health check: http://localhost:${config.port}/health`);
            console.log(`🌍 Environment: ${config.nodeEnv}\n`);
        });
    } catch (err) {
        console.error('💥 Server failed to start:', err.message);
        process.exit(1);
    }
};

startServer();
