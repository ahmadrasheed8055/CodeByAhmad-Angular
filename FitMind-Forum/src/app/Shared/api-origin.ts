/**
 * Where the API lives. With `ng serve` it is a separate program on port 5177; everywhere
 * else (serve-public.mjs, a tunnel, a real domain) it answers on the site's own address.
 */
export const API_ORIGIN =
  typeof window === 'undefined' || window.location.port === '4200'
    ? 'http://localhost:5177'
    : window.location.origin;
