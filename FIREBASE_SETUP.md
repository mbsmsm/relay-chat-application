# Firebase Setup & Hosting Guide

## 1. Step-by-Step Firebase Project Setup

1. **Create or select a Firebase project**
   - Go to [Firebase Console](https://console.firebase.google.com/) and click **Add project** (or select your existing project).
2. **Register a Web App**
   - Open **Project settings** (gear icon) > **Your apps** > click the Web icon (`</>`).
   - Register your app and copy the `firebaseConfig` values (`apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, `appId`).
3. **Enable Authentication Providers**
   - In the left sidebar, go to **Build > Authentication > Get started**.
   - Open the **Sign-in method** tab and enable:
     - **Google**: Enable toggle, set a support email, and click **Save**.
     - **Email/Password**: Enable the **Email/Password** toggle and click **Save**.
   - Under **Authentication > Settings > Authorized domains**, ensure your local (`localhost`) and hosted domains are listed.
4. **Create Cloud Firestore Database**
   - Go to **Build > Firestore Database > Create database**.
   - Choose a region near your users and start in **Production mode**.
5. **Configure Environment Variables**
   - Copy `.env.example` to `.env`:
     ```bash
     cp .env.example .env
     ```
   - Fill in your `VITE_FIREBASE_*` values from step 2. (Leave `VITE_FIREBASE_DATABASE_ID` empty if using the `(default)` Firestore database.)

## 2. Deploy Firestore Security Rules

Before sharing the app broadly, review `firestore.rules` and deploy it using the Firebase CLI:

```bash
npm install -g firebase-tools
firebase login
firebase init firestore
# Select your project and choose firestore.rules as your rules file
firebase deploy --only firestore:rules
```

## 3. Deploy on Firebase Hosting (Free Spark Tier)

1. Build the production bundle:
   ```bash
   npm run build
   ```
2. Initialize Firebase Hosting in your project root:
   ```bash
   firebase init hosting
   ```
   - Choose **Use an existing project** and select your Firebase project.
   - Set **public directory** to `dist`.
   - Configure as a **single-page app (rewrite all urls to /index.html)**: **Yes**.
   - Set up automatic builds with GitHub: **No** (optional).
   - Do **not** overwrite `dist/index.html` if prompted.
3. Deploy to Firebase Hosting:
   ```bash
   firebase deploy --only hosting
   ```
4. Your app will be live on `https://<your-project-id>.web.app` under the Firebase Spark (free) plan.
