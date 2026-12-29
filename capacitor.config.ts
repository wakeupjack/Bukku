import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.bukku.app',
  appName: 'Bukku',
  webDir: 'dist',
  plugins: {
    CapacitorHttp: {
      // Keep window.fetch native to WebView so foliate-js blob: URLs work cleanly;
      // cross-origin downloads call CapacitorHttp.get() explicitly in src/platform/http.ts.
      enabled: false
    }
  },
  android: {
    allowMixedContent: false,
    backgroundColor: '#ffffff'
  }
};

export default config;
