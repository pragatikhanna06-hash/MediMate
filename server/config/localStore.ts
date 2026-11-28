import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export interface LocalCollections {
  users: any[];
  familyMembers: any[];
  medicines: any[];
  doseLogs: any[];
  caregiverInvitations: any[];
  caregiverConnections: any[];
  notifications: any[];
  refillHistory: any[];
  auditLogs: any[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'medimate-store.json');

const emptyCollections = (): LocalCollections => ({
  users: [],
  familyMembers: [],
  medicines: [],
  doseLogs: [],
  caregiverInvitations: [],
  caregiverConnections: [],
  notifications: [],
  refillHistory: [],
  auditLogs: [],
});

let memoryCache: LocalCollections | null = null;
let writeQueue: Promise<void> = Promise.resolve();

export function generateObjectId(): string {
  return crypto.randomBytes(12).toString('hex');
}

export function loadLocalStore(): LocalCollections {
  if (memoryCache) return memoryCache;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(STORE_PATH)) {
      const raw = fs.readFileSync(STORE_PATH, 'utf-8');
      const parsed = JSON.parse(raw);
      memoryCache = {
        ...emptyCollections(),
        ...parsed,
      };
      return memoryCache!;
    }
  } catch (err) {
    console.error('Failed to read local store, initializing clean store:', err);
  }
  memoryCache = emptyCollections();
  persistLocalStoreSync();
  return memoryCache;
}

export function persistLocalStoreSync(): void {
  if (!memoryCache) return;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${STORE_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(memoryCache, null, 2), 'utf-8');
  fs.renameSync(tmpPath, STORE_PATH);
}

export function persistLocalStore(): Promise<void> {
  writeQueue = writeQueue.then(async () => {
    persistLocalStoreSync();
  });
  return writeQueue;
}

export function resetLocalStore(): void {
  memoryCache = emptyCollections();
  persistLocalStoreSync();
}
