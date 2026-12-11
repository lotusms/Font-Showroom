export const SESSION_COOKIE = '__session';
export const SESSION_MAX_AGE = 60 * 60 * 24 * 7;

export function serializeSessionCookie(value, options = {}) {
  const maxAge = options.maxAge ?? SESSION_MAX_AGE;
  const parts = [
    `${SESSION_COOKIE}=${value}`,
    `Max-Age=${maxAge}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Strict',
  ];
  if (process.env.NODE_ENV === 'production') parts.push('Secure');
  return parts.join('; ');
}

export function getCookie(request, name) {
  const cookies = request.headers.cookie?.split(';') || [];
  for (const item of cookies) {
    const [key, ...value] = item.trim().split('=');
    if (key === name) return decodeURIComponent(value.join('='));
  }
  return null;
}
