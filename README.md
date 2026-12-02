# Relay Chat

Real-time one-to-one and group messaging web application built with React, TypeScript, Vite, Tailwind CSS, Firebase Authentication, and Cloud Firestore.

## Features

- Google Sign-In and Email/Password sign-up and login with readable auth error messages
- Automatic user profile sync (`users/{uid}`) on login with lowercased, trimmed email
- One-to-one chats by email lookup and multi-member group chats
- Real-time messaging with `onSnapshot` and `serverTimestamp()`
- WhatsApp-style per-member `unreadCount` badges, sound/toast alerts, and automatic reset when viewing a chat
- Delete sent messages individually or clear older messages in a chat
- Responsive WhatsApp Web-inspired white & blue UI for desktop and mobile

## Local Development

1. Install dependencies:
   ```bash
   npm install
   ```
2. Copy `.env.example` to `.env` and fill in your Firebase Web App credentials:
   ```bash
   cp .env.example .env
   ```
3. In the Firebase Console:
   - Enable **Google** and **Email/Password** under **Authentication → Sign-in method**.
   - Create a **Cloud Firestore** database and deploy `firestore.rules`.
4. Start the development server:
   ```bash
   npm run dev
   ```

## Deploy to Vercel

1. **Push your code** to a GitHub, GitLab, or Bitbucket repository (make sure `.env` is ignored via `.gitignore`).
2. **Import the repository in Vercel**:
   - Framework Preset: **Vite**
   - Build Command: `npm run build`
   - Output Directory: `dist`
3. **Set the Firebase environment variables** in Vercel under **Project Settings → Environment Variables**:
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
   - *(Optional)* `VITE_FIREBASE_DATABASE_ID` (only needed if using a named Firestore database instead of `(default)`)
4. **Deploy the project** on Vercel to get your production URL (for example, `your-app.vercel.app`).
5. **Add the Vercel domain to Firebase Authorized domains**:
   - Open **Firebase Console → Authentication → Settings → Authorized domains**.
   - Click **Add domain** and enter your Vercel domain (e.g., `your-app.vercel.app` and any custom domain you attach).
6. **Deploy Firestore rules** (`firestore.rules`) to your Firebase project:
   ```bash
   firebase deploy --only firestore:rules
   ```
