import mongoose from 'mongoose';

let supportsTransactions = false;

export const connectDB = async () => {
  const uri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/transvance_erp';

  mongoose.set('strictQuery', true);

  const conn = await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 5000,
  });

  // Detect whether MongoDB deployment supports multi-document transactions (replica set / mongos / Atlas)
  try {
    const admin = conn.connection.db.admin();
    const hello = await admin.command({ hello: 1 });
    supportsTransactions = Boolean(hello.setName || hello.msg === 'isdbgrid');
  } catch {
    supportsTransactions = false;
  }

  console.log(
    `MongoDB connected: ${conn.connection.host}/${conn.connection.name} (transactions: ${
      supportsTransactions ? 'enabled' : 'standalone-fallback'
    })`
  );

  return conn;
};

export const canUseTransactions = () => supportsTransactions;

/**
 * Execute a callback inside a MongoDB transaction when running on a replica set / Atlas,
 * or run directly on standalone local instances without failing.
 */
export const withOptionalTransaction = async (fn) => {
  if (!supportsTransactions) {
    return fn(null);
  }

  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const result = await fn(session);
    await session.commitTransaction();
    return result;
  } catch (err) {
    await session.abortTransaction();
    throw err;
  } finally {
    session.endSession();
  }
};
