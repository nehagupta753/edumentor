module.exports = {
  '/api': {
    target: process.env.EDUMENTOR_API_ORIGIN || 'http://localhost:8080',
    changeOrigin: false
  }
};
