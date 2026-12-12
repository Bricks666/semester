// Vite supplies the deployment path for browser and pre-rendered builds.
export const siteBase = import.meta.env.BASE_URL;
export const sitePath = (path = '') => siteBase + path;
