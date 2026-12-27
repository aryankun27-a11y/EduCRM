const DEVICE_TOKEN_KEY = 'educrm_browser_device_token';

function generateRandomHex(bytes = 3) {
  const arr = new Uint8Array(bytes);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < bytes; i++) arr[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(arr)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
    .toUpperCase();
}

export function getOrCreateBrowserDeviceToken() {
  let token = localStorage.getItem(DEVICE_TOKEN_KEY);
  if (!token || !/^DEV-[A-Z0-9-]{4,32}$/.test(token)) {
    token = `DEV-WEB-${generateRandomHex(3)}`;
    localStorage.setItem(DEVICE_TOKEN_KEY, token);
  }
  return token;
}

export function setBrowserDeviceToken(token) {
  if (token) localStorage.setItem(DEVICE_TOKEN_KEY, token);
}

export function detectBrowserMetadata() {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';

  let browser = 'Browser';
  if (ua.includes('Edg/')) browser = 'Edge';
  else if (ua.includes('Chrome/') && !ua.includes('Edg/')) browser = 'Chrome';
  else if (ua.includes('Firefox/')) browser = 'Firefox';
  else if (ua.includes('Safari/') && !ua.includes('Chrome/')) browser = 'Safari';

  let os = 'Desktop';
  if (ua.includes('Windows')) os = 'Windows';
  else if (ua.includes('Mac OS X') || ua.includes('Macintosh')) os = 'macOS';
  else if (ua.includes('Android')) os = 'Android';
  else if (ua.includes('iPhone') || ua.includes('iPad')) os = 'iOS';
  else if (ua.includes('Linux')) os = 'Linux';

  const screenStr =
    typeof window !== 'undefined' && window.screen
      ? `${window.screen.width}x${window.screen.height}`
      : 'Unknown';

  let tz = 'IST';
  try {
    tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Kolkata';
  } catch {
    tz = 'Asia/Kolkata';
  }

  return {
    browser,
    os,
    browserSummary: `${browser} on ${os}`,
    defaultDeviceName: `${os} ${browser} Workstation`,
    screenInfo: `${screenStr} • ${tz}`,
  };
}
