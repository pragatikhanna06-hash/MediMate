import mongoose from 'mongoose';
import { env } from './env.ts';
import { loadLocalStore } from './localStore.ts';

let usingMongo = false;

export async function connectDatabase(): Promise<{ mode: 'mongodb' | 'local' }> {
  if (env.mongodbUri) {
    try {
      await mongoose.connect(env.mongodbUri, {
        serverSelectionTimeoutMS: 5000,
      });
      usingMongo = true;
      console.log('MediMate connected to MongoDB via Mongoose');
      return { mode: 'mongodb' };
    } catch (error) {
      console.warn(
        'MongoDB connection failed, falling back to embedded persistent local store:',
        (error as Error).message
      );
    }
  }

  loadLocalStore();
  usingMongo = false;
  console.log('MediMate initialized embedded persistent local data store');
  return { mode: 'local' };
}

export function isMongoConnected(): boolean {
  return usingMongo && mongoose.connection.readyState === 1;
}
