const env = require('./config/env');
const connectDB = require('./config/db');
const app = require('./app');

(async () => {
  try {
    env.assert();
    await connectDB();
    app.listen(env.port, () => console.log(`WanderWise API on http://localhost:${env.port}`));
  } catch (err) {
    console.error(`Startup failed: ${err.message}`);
    process.exit(1);
  }
})();
