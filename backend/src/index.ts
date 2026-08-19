import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';
import dotenv from 'dotenv';
import apiRouter from './routes/index';
import { errorHandler } from './middleware/error';
import { connectMongoDB } from './config/mongodb';

dotenv.config();

// Connect to MongoDB
connectMongoDB();

const app = express();
const server = http.createServer(app);

// Configure Socket.IO with CORS
const io = new Server(server, {
  cors: {
    origin: '*', // For demo workspace. In production, specify frontend URL.
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    credentials: true
  }
});

// Middlewares
app.use(cors({
  origin: '*',
  credentials: true
}));
app.use(express.json());

// Logger middleware for debugging
app.use((req, res, next) => {
  console.log(`[${new Date().toISOString()}] ${req.method} ${req.url}`);
  next();
});

// API Routes
app.use('/api', apiRouter);

// Basic health check route
app.get('/health', (req, res) => {
  res.json({ status: 'ok', service: 'BranchFlow AI Backend', timestamp: new Date().toISOString() });
});

// Error handling middleware
app.use(errorHandler);

// Socket.IO Connection Handler
io.on('connection', (socket) => {
  console.log(`Socket client connected: ${socket.id}`);

  // Join a room based on roles/ids (e.g. employee room, customer room, manager room)
  socket.on('join_room', (roomName) => {
    socket.join(roomName);
    console.log(`Client ${socket.id} joined room: ${roomName}`);
  });

  // Real-time queue updates trigger
  socket.on('queue_change', (data) => {
    // Broadcast queue update to the branch manager and employees in that branch
    const { branchId } = data;
    io.to(`branch_${branchId}`).emit('queue_updated', data);
    console.log(`Queue update broadcasted for Branch ${branchId}`);
  });

  // Relocation accepted triggers notification
  socket.on('transfer_approved', (data) => {
    // Notify the specific employee who was transferred
    const { employeeId, employeeUserId, message } = data;
    io.to(`user_${employeeUserId}`).emit('transfer_notification', {
      type: 'transfer',
      title: 'Temporary Service Transfer',
      message
    });
    console.log(`Real-time transfer notification sent to User ${employeeUserId}`);
  });

  // Client disconnect
  socket.on('disconnect', () => {
    console.log(`Socket client disconnected: ${socket.id}`);
  });
});

// Expose io instance to other modules if needed
app.set('socketio', io);

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`==================================================`);
  console.log(`🚀 BranchFlow AI server running on port ${PORT}`);
  console.log(`🏥 Health check at http://localhost:${PORT}/health`);
  console.log(`==================================================`);
});
