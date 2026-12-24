/** Inline images, so the demos work offline. */
export const AVATAR_SVG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 80"><rect width="80" height="80" rx="40" fill="#3b82f6"/><circle cx="40" cy="31" r="14" fill="#dbeafe"/><path d="M16 68c4-14 14-20 24-20s20 6 24 20" fill="#dbeafe"/></svg>`,
  );

export const BANNER_SVG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 220"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#2563eb"/><stop offset="100%" stop-color="#0ea5e9"/></linearGradient></defs><rect width="480" height="220" fill="url(#g)"/><circle cx="380" cy="60" r="42" fill="rgba(255,255,255,0.22)"/><path d="M0 175 L120 110 L240 165 L350 95 L480 155 L480 220 L0 220Z" fill="rgba(255,255,255,0.18)"/></svg>`,
  );
