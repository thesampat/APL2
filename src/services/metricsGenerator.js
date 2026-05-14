const EventEmitter = require('events');

class MetricsGenerator extends EventEmitter {
    constructor() {
        super();
        this.state = {
            battingTeam: "LIO",
            bowlingTeam: "FAL",
            score: "177-2",
            totalRuns: 177,
            wickets: 2,
            totalBalls: 173, // 28.5 overs (28 * 6 + 5)
            overs: "28.5",
            runRate: "6.14",

            striker: { name: "RAKESH", runs: 57, balls: 60 },
            nonStriker: { name: "ARNAV", runs: 40, balls: 49 },
            bowler: { name: "WILLIAMS", wickets: 1, runsConceded: 18, ballsBowled: 35, overs: "5.5" },

            currentBall: {
                runs: 4,
                wicket: false,
                extra: false,
                extraType: null,
                boundary: true,
                boundaryType: 4,
                dotBall: false,
                dismissalType: null,
                drsTaken: false,
                byes: false,
                byesType: null,
                byesRuns: 0
            },

            recentBalls: ["0", "4", "2", "0", "0", "4"],
            lastBallEvent: "BOUNDARY"
        };
        this.state.nextBallIn = 10;
        this.startMatch();
    }

    startMatch() {
        const tick = () => {
            if (this.state.nextBallIn <= 0) {
                this.generateNextBall();
                this.emit('ball_bowled', this.state.currentBall);
                this.emit('update', this.state);
            } else {
                this.state.nextBallIn--;
                this.emit('update', this.state);
            }
            setTimeout(tick, 1000);
        };
        tick();
    }

    formatOvers(totalBalls) {
        const overs = Math.floor(totalBalls / 6);
        const balls = totalBalls % 6;
        return `${overs}.${balls}`;
    }

    generateNextBall() {
        const rand = Math.random();
        
        let runs = 0;
        let isWicket = false;
        let isExtra = false;
        let extraType = null;
        let dismissalType = null;
        let isBoundary = false;
        let boundaryType = null;

        // Probabilities for events
        if (rand < 0.05) {
            isWicket = true;
            const wicketRand = Math.random();
            if (wicketRand < 0.6) dismissalType = "CAUGHT";
            else if (wicketRand < 0.8) dismissalType = "BOWLED";
            else dismissalType = "LBW";
        } else if (rand < 0.1) {
            isExtra = true;
            if (Math.random() > 0.5) {
                extraType = "WIDE";
                runs = 1;
            } else {
                extraType = "NO_BALL";
                runs = 1 + Math.floor(Math.random() * 4); // No ball + possible runs
            }
        } else if (rand < 0.4) {
            runs = 0; // Dot ball
        } else if (rand < 0.7) {
            runs = 1;
        } else if (rand < 0.8) {
            runs = 2;
        } else if (rand < 0.95) {
            runs = 4;
            isBoundary = true;
            boundaryType = 4;
        } else {
            runs = 6;
            isBoundary = true;
            boundaryType = 6;
        }

        const dotBall = runs === 0 && !isWicket && !isExtra;

        // Update state
        if (!isExtra || extraType === "NO_BALL") {
            this.state.totalBalls++;
            this.state.striker.balls++;
            this.state.bowler.ballsBowled++;
        }

        this.state.totalRuns += runs;
        
        if (!isExtra || extraType === "NO_BALL") {
            this.state.striker.runs += (isExtra ? runs - 1 : runs);
            this.state.bowler.runsConceded += runs;
        } else {
            this.state.bowler.runsConceded += runs;
        }

        if (isWicket) {
            this.state.wickets++;
            this.state.bowler.wickets++;
            this.state.striker = { name: "NEW BATSMAN " + this.state.wickets, runs: 0, balls: 0 };
        } else if (runs % 2 !== 0 && !isBoundary) {
            // Swap batsmen on odd runs
            const temp = this.state.striker;
            this.state.striker = this.state.nonStriker;
            this.state.nonStriker = temp;
        }

        // Over logic
        this.state.overs = this.formatOvers(this.state.totalBalls);
        this.state.bowler.overs = this.formatOvers(this.state.bowler.ballsBowled);
        
        // Calculate Run Rate
        const oversFractions = (this.state.totalBalls / 6);
        this.state.runRate = (this.state.totalRuns / (oversFractions || 1)).toFixed(2);
        this.state.score = `${this.state.totalRuns}-${this.state.wickets}`;

        // Update current ball
        this.state.currentBall = {
            runs,
            wicket: isWicket,
            extra: isExtra,
            extraType,
            boundary: isBoundary,
            boundaryType,
            dotBall,
            dismissalType,
            drsTaken: isWicket && Math.random() > 0.8,
            byes: false,
            byesType: null,
            byesRuns: 0
        };

        let eventStr = runs.toString();
        if (isWicket) eventStr = "W";
        else if (isExtra && extraType === "WIDE") eventStr = "WD";
        else if (isExtra && extraType === "NO_BALL") eventStr = "NB";
        
        this.state.recentBalls.push(eventStr);
        if (this.state.recentBalls.length > 6) {
            this.state.recentBalls.shift();
        }

        if (isWicket) this.state.lastBallEvent = "WICKET";
        else if (isBoundary) this.state.lastBallEvent = "BOUNDARY";
        else if (isExtra) this.state.lastBallEvent = "EXTRA";
        else if (dotBall) this.state.lastBallEvent = "DOT";
        else this.state.lastBallEvent = "ROTATION";
        
        // Determine next ball delay
        let delay = 35 + Math.floor(Math.random() * 5); // Default 35-40s

        if (isWicket) delay = 50 + Math.floor(Math.random() * 15);
        else if (isBoundary) delay = 40 + Math.floor(Math.random() * 10);
        else if (isExtra) delay = 20 + Math.floor(Math.random() * 10);

        // Swap end of over
        if (this.state.totalBalls % 6 === 0 && !isExtra) {
             const temp = this.state.striker;
             this.state.striker = this.state.nonStriker;
             this.state.nonStriker = temp;
             
             // New bowler (simplified)
             this.state.bowler = { name: "BOWLER " + Math.floor(Math.random() * 10), wickets: 0, runsConceded: 0, ballsBowled: 0, overs: "0.0" };
             this.state.recentBalls = [];
             delay = 70 + Math.floor(Math.random() * 20); // Longer delay for over change
        }

        this.state.nextBallIn = delay;
    }
}

module.exports = new MetricsGenerator();
