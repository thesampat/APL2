FROM node:20-alpine

# Create app directory
WORKDIR /usr/src/app

# Install backend dependencies
COPY package*.json ./
RUN npm install

# Install frontend dependencies
COPY apl/package*.json ./apl/
RUN cd apl && npm install

# Bundle app source
COPY . .

# Build frontend
RUN cd apl && npm run build

# Expose port
EXPOSE 8080

# Command to run the app
CMD [ "node", "index.js" ]
