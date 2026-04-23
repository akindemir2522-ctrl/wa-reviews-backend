import mongoose from 'mongoose';
import { logger } from './logger.js';
export async function connectMongo(){ mongoose.set('strictQuery',true); await mongoose.connect(process.env.MONGO_URI,{ autoIndex:true }); logger.info('mongo connected'); }
