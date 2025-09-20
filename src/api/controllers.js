const os = require("os");
const crypto = require("crypto");

const uptime = os.uptime();

// Mock ADFS configuration
const ADFS_CONFIG = {
    clientId: "your-app-client-id-12345",
    clientSecret: "your-app-secret-abcdef67890",
    issuer: "https://your-adfs-server.com/adfs",
    audience: "your-app-audience"
};

// Mock token storage (in real app, this would be validated against ADFS)
const VALID_TOKENS = {
    // This is your bearer token to use for testing
    "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ0ZXN0LXVzZXIiLCJjbGllbnRfaWQiOiJ5b3VyLWFwcC1jbGllbnQtaWQtMTIzNDUiLCJpc3MiOiJodHRwczovL3lvdXItYWRmcy1zZXJ2ZXIuY29tL2FkZnMiLCJhdWQiOiJ5b3VyLWFwcC1hdWRpZW5jZSIsImlhdCI6MTcwMzEyMzQ1Nn0.example_signature": {
        sub: "test-user",
        client_id: ADFS_CONFIG.clientId,
        iss: ADFS_CONFIG.issuer,
        aud: ADFS_CONFIG.audience,
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + 3600, // 1 hour
        roles: ["user", "admin"]
    }
};

// Helper function to validate bearer token
function validateBearerToken(req, res) {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        res.statusCode = 401;
        res.setHeader('Content-Type', 'application/json');
        res.write(JSON.stringify({
            error: 'unauthorized',
            message: 'Bearer token required'
        }));
        res.end();
        return null;
    }
    
    const token = authHeader.substring(7); // Remove 'Bearer ' prefix
    const tokenData = VALID_TOKENS[token];
    
    if (!tokenData || tokenData.exp < Math.floor(Date.now() / 1000)) {
        res.statusCode = 401;
        res.setHeader('Content-Type', 'application/json');
        res.write(JSON.stringify({
            error: 'unauthorized',
            message: 'Invalid or expired token'
        }));
        res.end();
        return null;
    }
    
    return tokenData;
}

// Status controller functions
const statusController = {
    // GET /api/status
    getStatus: (req, res) => {
        // Validate bearer token
        const tokenData = validateBearerToken(req, res);
        if (!tokenData) return; // validateBearerToken already sent error response
        
        res.setHeader('Content-Type', 'application/json');
        res.write(JSON.stringify({
            status: "UP",
            time: String(Date()),
            uptime: String(uptime),
            authenticatedUser: tokenData.sub,
            userRoles: tokenData.roles
        }));
        res.end();
    },
};

// Mock SMTP controller functions
const smtpController = {
    // POST /api/sendmail - Mock email sending
    sendMail: (req, res) => {
        // Validate bearer token
        const tokenData = validateBearerToken(req, res);
        if (!tokenData) return; // validateBearerToken already sent error response
        
        res.setHeader('Content-Type', 'application/json');
        let body = '';
        
        req.on('data', chunk => {
            body += chunk.toString();
        });
        
        req.on('end', () => {
            try {
                const emailData = body ? JSON.parse(body) : {};
                
                // Validate required fields
                const { to, subject, message } = emailData;
                
                if (!to || !subject || !message) {
                    res.statusCode = 400;
                    res.write(JSON.stringify({
                        success: false,
                        error: 'Missing required fields: to, subject, message',
                        receivedData: emailData
                    }));
                    res.end();
                    return;
                }
                
                // Mock email sending (simulate processing time)
                setTimeout(() => {
                    res.write(JSON.stringify({
                        success: true,
                        message: 'Email sent successfully (mock)',
                        emailId: `mock-${Date.now()}`,
                        sentTo: to,
                        subject: subject,
                        timestamp: new Date().toISOString(),
                        sentBy: tokenData.sub,
                        userRoles: tokenData.roles,
                        mockResponse: {
                            smtpServer: 'mock-smtp.example.com',
                            status: '250 OK',
                            messageId: `<${Date.now()}@mock-server.com>`
                        }
                    }));
                    res.end();
                }, 100); // Simulate 100ms processing time
                
            } catch (error) {
                res.statusCode = 400;
                res.write(JSON.stringify({
                    success: false,
                    error: 'Invalid JSON data',
                    details: error.message
                }));
                res.end();
            }
        });
    }
};

// Authentication controller functions
const authController = {
    // POST /api/auth/token - Get bearer token (mock ADFS token endpoint)
    getToken: (req, res) => {
        res.setHeader('Content-Type', 'application/json');
        let body = '';
        
        req.on('data', chunk => {
            body += chunk.toString();
        });
        
        req.on('end', () => {
            try {
                const authData = body ? JSON.parse(body) : {};
                const { client_id, client_secret, grant_type } = authData;
                
                // Validate client credentials
                if (client_id !== ADFS_CONFIG.clientId || client_secret !== ADFS_CONFIG.clientSecret) {
                    res.statusCode = 401;
                    res.write(JSON.stringify({
                        error: 'invalid_client',
                        error_description: 'Invalid client credentials'
                    }));
                    res.end();
                    return;
                }
                
                if (grant_type !== 'client_credentials') {
                    res.statusCode = 400;
                    res.write(JSON.stringify({
                        error: 'unsupported_grant_type',
                        error_description: 'Only client_credentials grant type is supported'
                    }));
                    res.end();
                    return;
                }
                
                // Return mock token
                const token = Object.keys(VALID_TOKENS)[0]; // Get the first (and only) token
                res.write(JSON.stringify({
                    access_token: token,
                    token_type: 'Bearer',
                    expires_in: 3600,
                    scope: 'read write'
                }));
                res.end();
                
            } catch (error) {
                res.statusCode = 400;
                res.write(JSON.stringify({
                    error: 'invalid_request',
                    error_description: 'Invalid JSON data'
                }));
                res.end();
            }
        });
    },

    // GET /api/auth/validate - Validate bearer token
    validateToken: (req, res) => {
        res.setHeader('Content-Type', 'application/json');
        
        const authHeader = req.headers.authorization;
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            res.statusCode = 401;
            res.write(JSON.stringify({
                error: 'invalid_token',
                error_description: 'Bearer token required'
            }));
            res.end();
            return;
        }
        
        const token = authHeader.substring(7); // Remove 'Bearer ' prefix
        const tokenData = VALID_TOKENS[token];
        
        if (!tokenData) {
            res.statusCode = 401;
            res.write(JSON.stringify({
                error: 'invalid_token',
                error_description: 'Token not found or invalid'
            }));
            res.end();
            return;
        }
        
        // Check if token is expired
        if (tokenData.exp < Math.floor(Date.now() / 1000)) {
            res.statusCode = 401;
            res.write(JSON.stringify({
                error: 'invalid_token',
                error_description: 'Token has expired'
            }));
            res.end();
            return;
        }
        
        // Token is valid
        res.write(JSON.stringify({
            valid: true,
            user: tokenData.sub,
            client_id: tokenData.client_id,
            roles: tokenData.roles,
            expires_at: new Date(tokenData.exp * 1000).toISOString()
        }));
        res.end();
    }
};

// Protected resource controller
const protectedController = {
    // GET /api/protected - Example protected endpoint
    getProtectedData: (req, res) => {
        // Validate bearer token
        const tokenData = validateBearerToken(req, res);
        if (!tokenData) return; // validateBearerToken already sent error response
        
        res.setHeader('Content-Type', 'application/json');
        
        // Return protected data
        res.write(JSON.stringify({
            message: 'This is protected data!',
            user: tokenData.sub,
            roles: tokenData.roles,
            timestamp: new Date().toISOString(),
            data: {
                secret: 'This is sensitive information',
                userLevel: 'admin',
                permissions: ['read', 'write', 'delete']
            }
        }));
        res.end();
    }
};

module.exports = {
    statusController,
    smtpController,
    authController,
    protectedController,
    VALID_TOKENS,
    ADFS_CONFIG
};
