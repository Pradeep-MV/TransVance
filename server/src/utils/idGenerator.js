/**
 * Generate the next sequential padded code for a Mongoose model (e.g., TP-0011, VEH-0016, TRP-2026-0031).
 */
export const generateNextCode = async (Model, fieldName, prefix, padLength = 4) => {
  const escaped = prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`^${escaped}(\\d+)$`);

  const docs = await Model.find({ [fieldName]: regex })
    .select(fieldName)
    .lean();

  let maxNum = 0;
  for (const doc of docs) {
    const val = doc[fieldName] || '';
    const match = val.match(regex);
    if (match) {
      const num = parseInt(match[1], 10);
      if (num > maxNum) maxNum = num;
    }
  }

  return `${prefix}${String(maxNum + 1).padStart(padLength, '0')}`;
};
