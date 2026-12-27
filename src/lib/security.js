/**
 * Strict input sanitization, SQLi/XSS/command-injection guard,
 * SSRF protection, and safe media-type validation for VeloSave 4K.
 */

// Allowlist of safe downloadable media extensions (blocks .exe, .sh, .js, .html, .svg, .apk, etc.)
export const SAFE_MEDIA_EXTENSIONS = new Set([
  'mp4',
  'webm',
  'mp3',
  'm4a',
  'jpg',
  'jpeg',
  'png',
  'webp',
  'gif',
  'm3u8',
]);

// Blocked MIME prefixes/types that could deliver scripts, HTML phishing, or executables
const DANGEROUS_CONTENT_TYPES = [
  'text/html',
  'application/xhtml',
  'application/javascript',
  'text/javascript',
  'image/svg+xml',
  'application/x-msdownload',
  'application/x-dosexec',
  'application/x-executable',
  'application/x-sh',
  'application/x-bat',
  'application/vnd.android.package-archive',
  'application/java-archive',
  'application/octet-stream+exe',
];

// Detects SQL injection, XSS, template/command injection, and path traversal payloads
const INJECTION_PATTERNS = [
  /\0/, // Null byte
  /[\u0000-\u001F\u007F]/, // Control characters
  /<\s*\/?\s*(script|iframe|object|embed|svg|img|style|link|meta|form|input|base)\b/i,
  /javascript\s*:/i,
  /vbscript\s*:/i,
  /data\s*:\s*(text|application|image\/svg)/i,
  /\bon(?:error|load|click|mouseover|focus|blur|submit)\s*=/i,
  /(\bunion\b\s+\b(all\s+)?select\b|\bselect\b.+\bfrom\b|\binsert\b\s+\binto\b|\bupdate\b\s+\w+\s+\bset\b|\bdelete\b\s+\bfrom\b|\bdrop\b\s+\b(table|database)\b|\balter\b\s+\btable\b|\bexec\s*\(|\bxp_cmdshell\b)/i,
  /(['"`]\s*(or|and)\s*['"`\d]\s*=\s*['"`\d]|--\s|\/\*|\*\/|;\s*(drop|select|insert|delete|update|shutdown)\b)/i,
  /(\$\{[^}]*\}|`[^`]*`|\|\||&&|\.\.[/\\])/,
];

// Simple in-memory per-IP sliding window rate limiter
const rateStore = new Map();

export function checkRateLimit(ip, { limit = 40, windowMs = 60_000 } = {}) {
  const key = ip || 'unknown';
  const now = Date.now();
  const entry = rateStore.get(key);

  if (!entry || now - entry.start > windowMs) {
    rateStore.set(key, { start: now, count: 1 });
    // Prevent unbounded growth
    if (rateStore.size > 1000) {
      for (const [k, v] of rateStore.entries()) {
        if (now - v.start > windowMs) rateStore.delete(k);
      }
    }
    return { allowed: true };
  }

  if (entry.count >= limit) {
    return { allowed: false, retryAfter: Math.ceil((windowMs - (now - entry.start)) / 1000) };
  }

  entry.count += 1;
  return { allowed: true };
}

export function getClientIp(req) {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0].trim();
  return req.headers.get('x-real-ip') || 'local';
}

/**
 * Checks whether a string contains SQLi, XSS, or command injection payloads.
 */
export function containsMaliciousPayload(input) {
  if (typeof input !== 'string') return true;
  let decoded = input;
  try {
    decoded = decodeURIComponent(input);
  } catch {
    // Keep raw string if malformed percent-encoding
  }
  return INJECTION_PATTERNS.some((rx) => rx.test(input) || rx.test(decoded));
}

/**
 * Sanitizes a user search keyword (removes SQL/XSS/shell characters).
 */
export function sanitizeSearchQuery(raw) {
  if (typeof raw !== 'string') return { ok: false, error: 'Invalid search input.' };
  const trimmed = raw.trim();
  if (trimmed.length < 2 || trimmed.length > 120) {
    return { ok: false, error: 'Search keyword must be 2–120 characters.' };
  }
  if (containsMaliciousPayload(trimmed)) {
    return { ok: false, error: 'Blocked unsafe characters or injection attempt.' };
  }
  // Allow letters, numbers, spaces, Bengali/Unicode letters, basic punctuation (- _ . + & ? !)
  const cleaned = trimmed.replace(/[^\p{L}\p{N}\s\-_.+&?!]/gu, '').trim();
  if (cleaned.length < 2) {
    return { ok: false, error: 'Please enter a clean search keyword.' };
  }
  return { ok: true, value: cleaned };
}

/**
 * Detects obfuscated IPv4 hostnames (decimal, hex, octal) and private/internal hosts (SSRF protection).
 */
function isPrivateOrObfuscatedHost(hostname) {
  const host = hostname.toLowerCase().replace(/^\[|\]$/g, '');

  // Block pure integer / hex / octal IP representations (e.g. 2130706433, 0x7f000001, 0177.0.0.1)
  if (/^\d+$/.test(host) || /^0x[0-9a-f]+$/i.test(host) || /^0[0-7]+\./.test(host)) {
    return true;
  }

  // Must contain a valid dot-separated domain or public IPv4
  if (!host.includes('.')) {
    return true;
  }

  if (
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.home.arpa') ||
    host.startsWith('127.') ||
    host.startsWith('10.') ||
    host.startsWith('192.168.') ||
    host.startsWith('169.254.') ||
    host.startsWith('0.') ||
    /^100\.(6[4-9]|[7-9]\d|1[0-1]\d|12[0-7])\./.test(host) || // CGNAT 100.64.0.0/10
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
    host.startsWith('fc') ||
    host.startsWith('fd') ||
    host.startsWith('fe80:')
  ) {
    return true;
  }

  return false;
}

/**
 * Validates and sanitizes an incoming public HTTP/HTTPS URL against SQLi, XSS, and SSRF.
 */
export function validateSafeMediaUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') {
    return { ok: false, error: 'Please paste a valid video URL.' };
  }

  const trimmed = rawUrl.trim();
  if (trimmed.length === 0 || trimmed.length > 2048) {
    return { ok: false, error: 'URL is too long or empty.' };
  }

  if (containsMaliciousPayload(trimmed)) {
    return { ok: false, error: 'Unsafe input blocked (SQLi / XSS / script injection detected).' };
  }

  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  let parsed;
  try {
    parsed = new URL(candidate);
  } catch {
    return { ok: false, error: 'Please enter a valid video link.' };
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return { ok: false, error: 'Only HTTP and HTTPS links are allowed.' };
  }

  // Block embedded credentials in URLs (e.g. https://user:pass@host)
  if (parsed.username || parsed.password) {
    return { ok: false, error: 'URLs with embedded credentials are not allowed.' };
  }

  if (isPrivateOrObfuscatedHost(parsed.hostname)) {
    return { ok: false, error: 'Private or local network URLs are blocked.' };
  }

  return { ok: true, url: parsed.toString() };
}

/**
 * Validates that a downloaded upstream Content-Type is safe media (blocks HTML/scripts/executables).
 */
export function isSafeMediaContentType(contentType, { imageOnly = false } = {}) {
  const lower = (contentType || '').toLowerCase().split(';')[0].trim();
  if (!lower) return !imageOnly;

  if (DANGEROUS_CONTENT_TYPES.some((bad) => lower.startsWith(bad))) {
    return false;
  }

  if (imageOnly) {
    return (
      lower.startsWith('image/') &&
      !lower.includes('svg')
    );
  }

  return (
    lower.startsWith('video/') ||
    lower.startsWith('audio/') ||
    (lower.startsWith('image/') && !lower.includes('svg')) ||
    lower === 'application/octet-stream' ||
    lower === 'binary/octet-stream' ||
    lower === 'application/vnd.apple.mpegurl' ||
    lower === 'application/x-mpegurl'
  );
}

/**
 * Sanitizes a download filename and enforces an allowlisted safe media extension.
 */
export function sanitizeDownloadFilename(rawName, rawExt) {
  const cleanExt = (rawExt || 'mp4').toLowerCase().replace(/[^a-z0-9]/g, '');
  const ext = SAFE_MEDIA_EXTENSIONS.has(cleanExt) ? cleanExt : 'mp4';

  const base = (rawName || `velosave_${Date.now()}`)
    .replace(/\.[a-z0-9]{1,5}$/i, '')
    .replace(/[^\w\s-]/g, '')
    .replace(/\s+/g, '_')
    .trim()
    .slice(0, 75);

  return {
    ext,
    filename: `${base || `velosave_${Date.now()}`}.${ext}`,
  };
}
