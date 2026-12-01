import mongoose from 'mongoose';

/**
 * Convert Mongoose Decimal128, string, or number safely to finite JS number (2-decimal paise precision).
 */
export const toMoneyNumber = (val) => {
  if (val === null || val === undefined) return 0;
  if (typeof val === 'number') return Number.isFinite(val) ? Math.round(val * 100) / 100 : 0;
  const parsed = parseFloat(val.toString());
  return Number.isFinite(parsed) ? Math.round(parsed * 100) / 100 : 0;
};

/**
 * Convert a number or numeric string to Mongoose Decimal128 fixed to 2 decimal places.
 */
export const toDecimal128 = (val) => {
  const num = toMoneyNumber(val);
  return mongoose.Types.Decimal128.fromString(num.toFixed(2));
};

/**
 * Integer-paise addition/subtraction to avoid IEEE-754 floating-point drift.
 */
export const sumPaise = (...values) => {
  const totalPaise = values.reduce((acc, v) => acc + Math.round(toMoneyNumber(v) * 100), 0);
  return totalPaise / 100;
};

export const diffPaise = (a, b) => {
  const paiseA = Math.round(toMoneyNumber(a) * 100);
  const paiseB = Math.round(toMoneyNumber(b) * 100);
  return (paiseA - paiseB) / 100;
};
