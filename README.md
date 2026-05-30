# PawNotes Mobile

React Native/Expo mobile version of the PawNotes web app.

## Run locally

1. Copy `.env.example` to `.env`.
2. Set `EXPO_PUBLIC_API_URL` to the same backend used by the web app.
   - iOS simulator can usually use `http://localhost:8000`.
   - Android emulator usually needs `http://10.0.2.2:8000`.
   - Physical devices need your computer's LAN IP, for example `http://192.168.1.25:8000`.
3. Install dependencies:

```sh
npm install
```

4. Start Expo:

```sh
npm run start
```

The mobile app keeps the same backend API paths as the web app and ports the core flows: auth, dashboard, clients, visit logging, report preview/send/share, history, and settings.
