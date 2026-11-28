import { connectDatabase } from '../config/db.ts';
import { seedDemoDataset } from './seedData.ts';

async function runSeed() {
  await connectDatabase();
  const result = await seedDemoDataset({ force: true });
  console.log('Seed result:', result);
  process.exit(0);
}

runSeed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
