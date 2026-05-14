const mongoose = require("mongoose");

const nextBallPredictionSchema = new mongoose.Schema(
    {
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },

        predictionType: {
            type: String,
            enum: [
                "RUNS",
                "WICKET",
                "EXTRA",
                "BOUNDARY",
                "DOT_BALL",
                "DISMISSAL_TYPE",
                "DRS",
                "BYES",
                "DIRECTION"
            ],
            required: true,
        },

        predictedValue: {
            type: mongoose.Schema.Types.Mixed,
            required: true,
        },

        status: {
            type: String,
            enum: ['PENDING', 'CORRECT', 'INCORRECT'],
            default: 'PENDING',
        },
    },
    {
        timestamps: true,
    }
);

module.exports = mongoose.model(
    "NextBallPrediction",
    nextBallPredictionSchema
);