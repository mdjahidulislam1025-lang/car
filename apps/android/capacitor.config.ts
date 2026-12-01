import type { CapacitorConfig } from '@capacitor/cli';

/**
 * Android-only Capacitor configuration for STREET RACING.
 * iOS configuration is intentionally excluded per project requirements.
 */
const config: CapacitorConfig = {
  appId: 'com.streetracing.apex',
  appName: 'STREET RACING',
  webDir: '../../dist',
  android: {
    allowMixedContent: false,
    backgroundColor: '#090a0d',
    buildOptions: {
      keystorePath: 'release.keystore',
      keystoreAlias: 'streetracing',
    },
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: true,
      backgroundColor: '#090a0d',
      showSpinner: false,
    },
  },
};

export default config;
