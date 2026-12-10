import 'dotenv/config';
import app from './app.js';
import { connectDB } from './config/db.js';

const PORT = Number(process.env.PORT) || 5000;

const startServer = async () => {
  try {
    await connectDB();
    const server = app.listen(PORT, '0.0.0.0', () => {
      console.log(
        `TransVance ERP Server running on http://127.0.0.1:${PORT} [${
          process.env.NODE_ENV || 'development'
        }]`
      );
    });

    // Prevent Node's 5s default keepAliveTimeout from causing ECONNRESET in Vite proxy
    server.keepAliveTimeout = 65000;
    server.headersTimeout = 66000;
  } catch (err) {
    console.error('Failed to start TransVance ERP Server:', err.message);
    process.exit(1);
  }
};

process.on('unhandledRejection', (reason) => {
  console.error('Unhandled Promise Rejection:', reason);
});

startServer();
