import { Queue,QueueEvents } from 'bullmq';
import IORedis from 'ioredis';
export const connection=new IORedis(process.env.REDIS_URL,{ maxRetriesPerRequest:null });
export const reviewRequestQueue=new Queue('review-request',{ connection });
export const reviewRequestEvents=new QueueEvents('review-request',{ connection });
