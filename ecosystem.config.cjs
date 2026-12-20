
module.exports = {
  apps: [
    {
      name: 'dutch.swedberg.us',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      env: {
        NODE_ENV: 'development',
        PORT: 3660,
      },
      // To run in production mode, pm2 startOrRestart --env production
      env_production: {
        NODE_ENV: 'production',
        PORT: 3660,
        REMOTE: true,
      },
      error_file: '../logs/app.error.log',
      out_file: '../logs/app.out.log',
      script: '.output/server/index.mjs',
      watch: false,
    },
  ],
};
