export const environment = {
  production: false,
  enableDemoMode: true,
  /**
   * Empty string in local web dev uses proxy.conf.json (/api -> http://localhost:3000).
   * For Capacitor Android/iOS builds, set this to your deployed HTTPS API origin
   * (e.g., 'https://api.professorowl.app') so mobile WebViews connect directly.
   */
  apiBaseUrl: '',
};
