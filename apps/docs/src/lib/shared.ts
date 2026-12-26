export const appName = 'autoskel';
export const repoUrl = 'https://github.com/rizrmdhn/autoskel';
export const siteUrl = 'https://autoskel.rizrmdhn.com/';

export const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

/** The Vite app in `apps/playground`. It has its own dev server. */
export const playgroundUrl =
  process.env.NODE_ENV === 'development' ? 'http://localhost:5173/' : `${basePath}/playground/`;

/** The guide for AI agents. The playground builds it, and its dev server serves it. */
export const llmsUrl =
  process.env.NODE_ENV === 'development' ? 'http://localhost:5173/llms.txt' : `${basePath}/llms.txt`;
