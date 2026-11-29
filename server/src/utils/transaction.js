import mongoose from 'mongoose';

/**
 * Runs `fn(session)` inside a MongoDB multi-document transaction.
 * The driver retries automatically on TransientTransactionError (e.g. write conflicts
 * from concurrent requests) and UnknownTransactionCommitResult. Any other error aborts
 * the transaction so no partial writes are persisted.
 */
export async function withTransaction(fn) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(
      async () => {
        result = await fn(session);
      },
      { readConcern: { level: 'snapshot' }, writeConcern: { w: 'majority' } },
    );
    return result;
  } finally {
    await session.endSession();
  }
}
