const express = require('express');
const cors = require('cors');
const mongoose = require('mongoose');
const path = require('path');

const authMiddleware = require('./src/middleware/auth');
const authController = require('./src/controllers/authController');
const predictionController = require('./src/controllers/predictionController');

const app = express();
app.use(express.json());
app.use(cors());

// Serve static files from the React frontend app
app.use(express.static(path.join(__dirname, 'apl/dist')));

// Connect to MongoDB
mongoose.connect(process.env.MONGO_URI || 'mongodb://localhost:27017/apl')
    .then(() => console.log('MongoDB Connected'))
    .catch(err => console.log('MongoDB connection error:', err));

// Auth Routes
app.post('/api/auth/register', authController.register);
app.post('/api/auth/login', authController.login);

// Prediction Routes
app.post('/predict', authMiddleware, predictionController.createPrediction);
app.get('/predictions', predictionController.getPredictions);
app.get('/leaderboard', async (req, res) => {
    try {
        const User = require('./src/models/userSchema');
        const topUsers = await User.find({}, 'username wins xp level')
            .sort({ wins: -1, xp: -1 })
            .limit(10);
        res.json(topUsers);
    } catch (err) {
        res.status(500).send('Server Error');
    }
});

const metricsGenerator = require('./src/services/metricsGenerator');

// Get current state
app.get('/metrics', (req, res) => {
    res.json(metricsGenerator.state);
});

// Evaluate predictions only when a new ball is bowled
metricsGenerator.on('ball_bowled', (ballData) => {
    predictionController.evaluatePredictions(ballData);
});

// SSE endpoint for live metrics
app.get('/stream/metrics', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    // Send initial state
    res.write(`data: ${JSON.stringify(metricsGenerator.state)}\n\n`);

    const sendMetrics = (data) => {
        res.write(`data: ${JSON.stringify(data)}\n\n`);
    };

    metricsGenerator.on('update', sendMetrics);

    req.on('close', () => {
        metricsGenerator.removeListener('update', sendMetrics);
    });
});

// SSE endpoint for live predictions
app.get('/stream/predictions', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    const sendPredictions = async () => {
        try {
            const Prediction = require('./src/models/predictionSchema');
            const predictions = await Prediction.find()
                .sort({ createdAt: -1 })
                .populate('userId', 'username');

            const formattedPredictions = predictions.map(p => ({
                id: p._id,
                userId: p.userId ? p.userId.username : 'Unknown',
                predictionType: p.predictionType,
                predictedValue: p.predictedValue,
                status: p.status,
                timestamp: p.createdAt
            }));

            res.write(`data: ${JSON.stringify(formattedPredictions)}\n\n`);
        } catch (err) {
            console.error(err);
        }
    };

    // Send initial predictions
    sendPredictions();

    predictionController.predictionEmitter.on('new_prediction', sendPredictions);

    req.on('close', () => {
        predictionController.predictionEmitter.removeListener('new_prediction', sendPredictions);
    });
});

// SSE endpoint for win notifications
app.get('/stream/wins', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    const sendWin = (winData) => {
        res.write(`data: ${JSON.stringify(winData)}\n\n`);
    };

    predictionController.predictionEmitter.on('user_win', sendWin);

    req.on('close', () => {
        predictionController.predictionEmitter.removeListener('user_win', sendWin);
    });
});

// Anything that doesn't match the above, send back index.html
app.use((req, res) => {
    res.sendFile(path.join(__dirname, 'apl/dist/index.html'));
});

const PORT = process.env.PORT || 8080;
app.listen(PORT, () => console.log(`Server running on port ${PORT}`));