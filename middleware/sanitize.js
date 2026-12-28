// Removes HTML tags from incoming strings (React also escapes output).
const clean = (v) => {
  if (typeof v === 'string') return v.replace(/<\/?[a-z][^>]*>/gi, '');
  if (Array.isArray(v)) return v.map(clean);
  if (v && typeof v === 'object') {
    for (const k of Object.keys(v)) if (!/password/i.test(k)) v[k] = clean(v[k]);
  }
  return v;
};
module.exports = (req, _res, next) => {
  if (req.body) clean(req.body);
  next();
};
