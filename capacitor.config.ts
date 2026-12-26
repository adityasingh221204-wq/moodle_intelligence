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
// The Android shell loads the live web app from this origin. The default is
// the Vercel deployment, so the WebView and the API share one origin. Set
// SIT_APP_URL before `npx cap sync` to point a new APK at another domain.
// The web app itself always calls relative /api paths.
const appUrl = (process.env.SIT_APP_URL ?? 'https://sit-zine.vercel.app').replace(/\/$/, '')

const config: CapacitorConfig = {
  appId: 'in.edu.sit.intelligence',
  appName: 'SIT Zine',
  webDir: 'dist/client',
  server: {
    // Load the deployed web app inside the native shell, so the Worker API
    // stays same-origin and the session cookie keeps working. A bundled copy
    // would break /api calls, because the WebView origin is not the Worker.
    url: `${appUrl}/m`,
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
