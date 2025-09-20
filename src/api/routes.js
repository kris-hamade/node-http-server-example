const url = require("url");
const { statusController, smtpController, authController, protectedController } = require('./controllers');

// Simple route definitions - just endpoint, method, and controller function
const routeDefinitions = [
    // Public endpoints
    { endpoint: '/api/status', method: 'GET', handler: statusController.getStatus },
    { endpoint: '/api/sendmail', method: 'POST', handler: smtpController.sendMail },
    
    // Authentication endpoints
    { endpoint: '/api/auth/token', method: 'POST', handler: authController.getToken },
    { endpoint: '/api/auth/validate', method: 'GET', handler: authController.validateToken },
    
    // Protected endpoints (require bearer token)
    { endpoint: '/api/protected', method: 'GET', handler: protectedController.getProtectedData }
];

// Build routes object from definitions
const routes = {};
routeDefinitions.forEach(route => {
    if (!routes[route.endpoint]) {
        routes[route.endpoint] = {};
    }
    routes[route.endpoint][route.method] = route.handler;
});

// Get available endpoints for error messages
const availableEndpoints = routeDefinitions.map(route => `${route.method} ${route.endpoint}`);

// Main request handler
function handleRequest(req, res) {
    const reqUrl = url.parse(req.url).pathname;
    const method = req.method;

    // Get the route handler
    const handler = routes[reqUrl] && routes[reqUrl][method];

    if (!handler) {
        res.statusCode = 404;
        res.setHeader('Content-Type', 'application/json');
        res.write(JSON.stringify({ 
            error: 'Endpoint not found',
            availableEndpoints: availableEndpoints 
        }));
        res.end();
        return;
    }

    // Execute the route handler
    handler(req, res);
}

module.exports = {
    handleRequest,
    routeDefinitions,
    routes,
    availableEndpoints
};
