/* Made By Aditya Singh */
import type { CapacitorConfig } from '@capacitor/cli'

/*
  Android shell for the same React app.

    npm i
    npm run build
    npx cap add android
    npx cap sync android
    cd android && ./gradlew assembleDebug

  The APK lands in android/app/build/outputs/apk/debug/app-debug.apk.
  Copy it to public/downloads/sit-intelligence.apk to publish it from the web
  gateway. Add android/app/google-services.json (Firebase) before you enable
  @capacitor/push-notifications; without it FCM cannot register the device.
*/
const config: CapacitorConfig = {
  appId: 'in.edu.sit.intelligence',
  appName: 'SIT Zine',
  webDir: 'dist/client',
  server: {
    // Load the deployed web app inside the native shell, so the Worker API
    // stays same-origin and the session cookie keeps working. A bundled copy
    // would break /api calls, because the WebView origin is not the Worker.
    url: 'https://moodle-tracker-y6bl0m-preview.freebuff.site/m',
    androidScheme: 'https',
    // Only the app itself may load inside the WebView. Every other host opens
    // in the phone browser, so a Moodle page can never trap the app with no
    // way back.
    allowNavigation: [],
  },
  android: {
    allowMixedContent: false,
    // Ink zine shell: near-black launch window, bone content loads on top.
    backgroundColor: '#0a0a0a',
  },
  plugins: {
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert'],
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_sit',
      iconColor: '#e03131',
    },
    SplashScreen: {
      launchAutoHide: true,
      backgroundColor: '#0a0a0a',
      showSpinner: false,
    },
  },
}

export default config
