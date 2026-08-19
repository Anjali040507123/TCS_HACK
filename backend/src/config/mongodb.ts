import mongoose from 'mongoose';
import dotenv from 'dotenv';

dotenv.config();

const mongoUri = process.env.MONGO_URI || 'mongodb://localhost:27017/TCS';

export const connectMongoDB = async () => {
  try {
    await mongoose.connect(mongoUri);
    console.log('🔌 Connected to MongoDB successfully!');
  } catch (error) {
    console.error('❌ MongoDB connection error:', error);
    // Don't kill the process if we want PostgreSQL to still work, 
    // but log the error so the developer knows MongoDB is offline.
  }
};

export default mongoose.connection;
