/**
 * Recursively sanitize input objects to prevent NoSQL operator injection ($gt, $ne, etc.)
 * and trim stray whitespace on string fields (excluding passwords).
 */
const sanitizeValue = (val, keyName = '') => {
  if (typeof val === 'string') {
    if (keyName.toLowerCase().includes('password')) return val;
    return val.trim();
  }
  if (Array.isArray(val)) {
    return val.map((item) => sanitizeValue(item));
  }
  if (val && typeof val === 'object' && !(val instanceof Date)) {
    const clean = {};
    for (const [k, v] of Object.entries(val)) {
      if (k.startsWith('$') || k.includes('.')) {
        continue;
      }
      clean[k] = sanitizeValue(v, k);
    }
    return clean;
  }
  return val;
};

export const sanitizeRequest = (req, _res, next) => {
  if (req.body && typeof req.body === 'object') {
    req.body = sanitizeValue(req.body);
  }
  if (req.query && typeof req.query === 'object') {
    req.query = sanitizeValue(req.query);
  }
  if (req.params && typeof req.params === 'object') {
    req.params = sanitizeValue(req.params);
  }
  next();
};
