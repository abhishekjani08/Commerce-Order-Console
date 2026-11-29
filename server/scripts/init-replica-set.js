// Initiates a single-node replica set (rs0) on the local mongod. Safe to run repeatedly.
// Prerequisite: mongod started with replication.replSetName = rs0 (see scripts/setup-replica-set.ps1).
import mongoose from 'mongoose';

const { MongoClient } = mongoose.mongo;

const host = process.env.MONGO_RS_HOST || '127.0.0.1:27017';
const client = new MongoClient(`mongodb://${host}/?directConnection=true`, { serverSelectionTimeoutMS: 5000 });

try {
  await client.connect();
  const admin = client.db('admin');
  try {
    const status = await admin.command({ replSetGetStatus: 1 });
    console.log(`Replica set "${status.set}" already initiated.`);
  } catch (err) {
    if (err.codeName === 'NotYetInitialized') {
      await admin.command({ replSetInitiate: { _id: 'rs0', members: [{ _id: 0, host }] } });
      console.log('Replica set rs0 initiated.');
    } else if (err.codeName === 'NoReplicationEnabled') {
      throw new Error('mongod is not started with replication enabled. Run scripts/setup-replica-set.ps1 as Administrator first.');
    } else {
      throw err;
    }
  }

  for (let i = 0; i < 30; i++) {
    const hello = await admin.command({ hello: 1 });
    if (hello.isWritablePrimary) {
      console.log(`Primary ready: ${hello.me} (set ${hello.setName})`);
      break;
    }
    await new Promise((r) => setTimeout(r, 1000));
  }
} catch (err) {
  console.error('Replica set init failed:', err.message);
  process.exitCode = 1;
} finally {
  await client.close();
}
