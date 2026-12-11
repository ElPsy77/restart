import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  // Этот ID нельзя менять после публикации в сторах
  appId: 'kz.restart.app',
  appName: 'Restart',
  webDir: 'dist',
  plugins: {
    SplashScreen: {
      launchShowDuration: 1200,
      backgroundColor: '#0082ff',
      showSpinner: false,
    },
  },
}

export default config
