import React, { useEffect, useMemo, useState } from 'react';

function getIstTimestamp() {
  return (
    new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date()) + ' IST'
  );
}

export default function SecurityWatermark({ user, ip, deviceToken }) {
  const [stamp, setStamp] = useState(getIstTimestamp);

  useEffect(() => {
    const timer = setInterval(() => setStamp(getIstTimestamp()), 30000);
    return () => clearInterval(timer);
  }, []);

  const watermarkDataUri = useMemo(() => {
    const line1 = `${user?.employeeCode || 'STAFF'} • ${(user?.name || 'AUTHORIZED').toUpperCase()}`;
    const line2 = `${ip || '10.24.16.42'} • ${deviceToken || 'CAMPUS'} • ${stamp}`;

    const svg = `
      <svg xmlns="http://www.w3.org/2000/svg" width="440" height="240" viewBox="0 0 440 240">
        <g transform="translate(220 120) rotate(-20) translate(-220 -120)" fill="#141413" fill-opacity="0.036" font-family="ui-monospace, Consolas, monospace" font-size="10.5" font-weight="600">
          <text x="24" y="102" letter-spacing="0.8">${line1}</text>
          <text x="24" y="120" letter-spacing="0.4">${line2}</text>
          <text x="24" y="136" font-size="8.5" letter-spacing="1.1">EDUCRM ZERO-LEAK • DPDP PROTECTED</text>
        </g>
      </svg>
    `.trim();

    return `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}")`;
  }, [user?.employeeCode, user?.name, ip, deviceToken, stamp]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-30"
      style={{
        backgroundImage: watermarkDataUri,
        backgroundRepeat: 'repeat',
      }}
    />
  );
}
