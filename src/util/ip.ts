import { Request } from 'express';
 
export function getClientIp(req: Request): string {
  return (
    (req.headers['x-forwarded-for'] as string)?.split(',')[0].trim() ||
    req.socket.remoteAddress ||
    req.ip ||
    'Unknown'
  );
}
 
export function maskIpAddress(ip: string | null): string {
  if (!ip || ip === 'Unknown') return ip ?? 'Unknown';
 
  if (ip.includes(':')) {
    const parts = ip.split(':');
    if (parts.length > 4) return parts.slice(0, -4).join(':') + ':xxxx:xxxx:xxxx:xxxx';
    return 'xxxx:xxxx:xxxx:xxxx';
  }
 
  const parts = ip.split('.');
  if (parts.length === 4) return `${parts[0]}.${parts[1]}.x.x`;
  return 'x.x.x.x';
}
