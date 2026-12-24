export const appName = 'autoskel';
export const repoUrl = 'https://github.com/rizrmdhn/autoskel';
export const siteUrl = 'https://rizrmdhn.github.io/autoskel/';

export const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

/** The Vite app in `apps/playground`. It has its own dev server. */
export const playgroundUrl =
  process.env.NODE_ENV === 'development' ? 'http://localhost:5173/' : `${basePath}/playground/`;
