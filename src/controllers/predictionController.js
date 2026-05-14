const Prediction = require('../models/predictionSchema');
const EventEmitter = require('events');
const predictionEmitter = new EventEmitter();

exports.predictionEmitter = predictionEmitter;

exports.createPrediction = async (req, res) => {
    try {
        const { predictionType, predictedValue } = req.body;
        
        const newPrediction = new Prediction({
            userId: req.user.id,
            predictionType,
            predictedValue
        });

        await newPrediction.save();
        
        // Optionally populate the user if we want to return username
        await newPrediction.populate('userId', 'username');

        // Emit an event for SSE
        predictionEmitter.emit('new_prediction');

        res.json({ message: 'Prediction saved successfully', prediction: newPrediction });
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server error');
    }
};

exports.evaluatePredictions = async (currentBall) => {
    try {
        const pendingPredictions = await Prediction.find({ status: 'PENDING' });
        if (pendingPredictions.length === 0) return;

        for (const p of pendingPredictions) {
            let isCorrect = false;
            const predValue = p.predictedValue.toString().toUpperCase();

            switch (p.predictionType) {
                case 'RUNS':
                    isCorrect = currentBall.runs === parseInt(p.predictedValue);
                    break;
                case 'WICKET':
                    isCorrect = currentBall.wicket === (predValue === 'YES');
                    break;
                case 'EXTRA':
                    if (predValue === 'WIDE') isCorrect = currentBall.extraType === 'WIDE';
                    else if (predValue === 'NO-BALL' || predValue === 'NO_BALL') isCorrect = currentBall.extraType === 'NO_BALL';
                    else if (predValue === 'YES') isCorrect = currentBall.extra === true;
                    else isCorrect = currentBall.extra === false;
                    break;
                case 'BOUNDARY':
                    if (predValue === '4') isCorrect = currentBall.boundaryType === 4;
                    else if (predValue === '6') isCorrect = currentBall.boundaryType === 6;
                    else if (predValue === 'YES') isCorrect = currentBall.boundary === true;
                    else isCorrect = currentBall.boundary === false;
                    break;
                case 'DOT_BALL':
                    isCorrect = currentBall.dotBall === (predValue === 'YES');
                    break;
                case 'DISMISSAL_TYPE':
                    isCorrect = currentBall.dismissalType === predValue;
                    break;
                case 'DRS':
                    isCorrect = currentBall.drsTaken === (predValue === 'YES');
                    break;
                case 'BYES':
                    if (predValue === 'BYES') isCorrect = currentBall.extraType === 'BYES';
                    else if (predValue === 'LEG-BYES') isCorrect = currentBall.extraType === 'LEG_BYES';
                    else isCorrect = currentBall.byes === (predValue === 'YES');
                    break;
                case 'DIRECTION':
                    isCorrect = Math.random() > 0.7; // Mock for now
                    break;
            }

            p.status = isCorrect ? 'CORRECT' : 'INCORRECT';
            await p.save();
            
            if (isCorrect) {
                // Update User Stats in DB
                const User = require('../models/userSchema');
                await User.findByIdAndUpdate(p.userId, {
                    $inc: { wins: 1, xp: 50 }
                });

                // Emit specifically for this user's win
                predictionEmitter.emit('user_win', {
                    userId: p.userId,
                    predictionType: p.predictionType,
                    predictedValue: p.predictedValue
                });
            }
        }

        // Notify all clients to refresh lists
        predictionEmitter.emit('new_prediction');
    } catch (err) {
        console.error("Evaluation error:", err);
    }
};

exports.getPredictions = async (req, res) => {
    try {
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

        res.json(formattedPredictions);
    } catch (err) {
        console.error(err.message);
        res.status(500).send('Server error');
    }
};
