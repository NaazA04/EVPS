require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/database');
const dispatchService = require('./services/DispatchService');

const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Connect to MongoDB
connectDB();

// Initialize Dispatch Service after DB connection
setTimeout(async () => {
    try {
        await dispatchService.initialize();
        console.log('Dispatch Service ready');
    } catch (error) {
        console.error('Failed to initialize Dispatch Service:', error);
    }
}, 2000);

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/incidents', require('./routes/incidents'));
app.use('/api/vehicles', require('./routes/vehicles'));
app.use('/api/stations', require('./routes/stations'));
app.use('/api/analytics', require('./routes/analytics'));
app.use('/api/route-optimization', require('./routes/routeOptimization'));

// Server-Sent Events endpoint for real-time updates
app.get('/api/events', (req, res) => {
    // Set headers for SSE
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('Access-Control-Allow-Origin', '*');

    // Send initial connection message
    res.write('event: connected\n');
    res.write('data: {"message": "Connected to real-time updates"}\n\n');

    // Add client to dispatch service
    dispatchService.addSSEClient(res);

    // Handle client disconnect
    req.on('close', () => {
        dispatchService.removeSSEClient(res);
    });
});

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.json({
        success: true,
        message: 'Emergency Vehicle Priority System API is running',
        timestamp: new Date().toISOString(),
        dispatchServiceInitialized: dispatchService.initialized
    });
});

// Root endpoint
app.get('/', (req, res) => {
    res.json({
        message: 'Emergency Vehicle Priority and Dispatch System API',
        version: '1.0.0',
        endpoints: {
            incidents: '/api/incidents',
            vehicles: '/api/vehicles',
            stations: '/api/stations',
            analytics: '/api/analytics',
            events: '/api/events (SSE)',
            health: '/api/health'
        }
    });
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({
        success: false,
        message: 'Something went wrong!',
        error: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: 'Route not found'
    });
});

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    console.log(`API available at http://localhost:${PORT}`);
    console.log(`SSE endpoint at http://localhost:${PORT}/api/events`);
});
