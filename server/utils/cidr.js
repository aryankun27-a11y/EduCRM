function normalizeIp(ip) {
  if (!ip || typeof ip !== 'string') return '';
  let clean = ip.trim();
  if (clean.includes(',')) {
    clean = clean.split(',')[0].trim();
  }
  if (clean.startsWith('::ffff:')) {
    clean = clean.slice(7);
  }
  if (clean === '::1') {
    clean = '127.0.0.1';
  }
  return clean;
}

function ipv4ToInt(ip) {
  const parts = ip.split('.');
  if (parts.length !== 4) return null;
  let num = 0;
  for (const part of parts) {
    if (!/^\d+$/.test(part)) return null;
    const octet = Number(part);
    if (octet < 0 || octet > 255) return null;
    num = (num << 8) | octet;
  }
  return num >>> 0;
}

function isIpInCidr(rawIp, cidr) {
  const ip = normalizeIp(rawIp);
  const [range, bitsStr] = String(cidr).split('/');
  const ipInt = ipv4ToInt(ip);
  const rangeInt = ipv4ToInt(range);
  const bits = bitsStr === undefined ? 32 : Number(bitsStr);

  if (ipInt === null || rangeInt === null || !Number.isInteger(bits) || bits < 0 || bits > 32) {
    return false;
  }
  if (bits === 0) return true;
  const mask = (~((1 << (32 - bits)) - 1)) >>> 0;
  return (ipInt & mask) === (rangeInt & mask);
}

function evaluateIpAllowlist(rawIp, allowedCidrs) {
  const ip = normalizeIp(rawIp);
  for (const cidr of allowedCidrs) {
    if (isIpInCidr(ip, cidr)) {
      return { allowed: true, ip, matchedCidr: cidr };
    }
  }
  return { allowed: false, ip, matchedCidr: null };
}

module.exports = {
  normalizeIp,
  ipv4ToInt,
  isIpInCidr,
  evaluateIpAllowlist,
};
