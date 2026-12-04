# Android push notification setup

Push notifications need the app and backend to use the same Firebase project.

1. In Firebase Console, add the Android app ID `com.shrijibazaar.app` and enable Cloud Messaging.
2. Add these Dart defines to the Android release build from the Firebase app configuration: `FIREBASE_API_KEY`, `FIREBASE_ANDROID_APP_ID`, `FIREBASE_MESSAGING_SENDER_ID`, and `FIREBASE_PROJECT_ID`.
3. Set the Firebase service account JSON on the backend as the secret `FIREBASE_SERVICE_ACCOUNT_JSON`. For local development only, you can instead set `FIREBASE_SERVICE_ACCOUNT_PATH` to the key file path (relative paths resolve from the backend working directory). Do not commit the service account key. For a deployed backend, use its secret store or mount the key securely; a path on your Mac will not exist on the server.
4. Apply `database/sync/025_jantri_winnings_notifications.sql` after migrations 020–024, deploy the backend and admin panel, then build and install the Android app with the four Dart defines.
5. Sign in and allow notifications. The app registers its FCM device token with the backend. Admin sends and declared results are then saved to the in-app inbox and sent to registered Android devices.

The admin notification response reports inbox recipients, successful Android pushes, and failed pushes separately. If Firebase credentials are absent, the inbox still receives the notification and the admin page reports that Android push is not configured.
