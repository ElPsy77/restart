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
    // Напоминания о стрике в приложении (планируются на устройстве)
    LocalNotifications: {
      smallIcon: 'ic_stat_fire',
      iconColor: '#FF791D',
    },
  },
}

export default config
