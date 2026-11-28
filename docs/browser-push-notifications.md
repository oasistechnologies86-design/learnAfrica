# Browser push notifications

LearnAfrica uses standard browser Web Push with VAPID authentication. No paid notification vendor is required.

## Render backend configuration

Generate a VAPID key pair in a trusted local environment:

```bash
npx web-push generate-vapid-keys
```

Add these environment variables to the Render backend service:

- `VAPID_PUBLIC_KEY`: generated public key
- `VAPID_PRIVATE_KEY`: generated private key (secret)
- `VAPID_SUBJECT`: a contact URI such as `mailto:support@your-domain.example`

Redeploy the backend after setting the variables. The frontend receives only the public key through the app API. Never commit the private key or place it in Vercel.

## Behaviour

A signed-in user enables notifications in Settings. The browser requests permission only after that user action. The subscription is saved against that user's account. Turning the setting off removes the subscription for that browser. Existing in-app and WebSocket notifications continue independently.

The service worker displays a browser notification when LearnAfrica is not already in a focused visible tab. Clicking the notification opens LearnAfrica. Delivery timing depends on the browser and operating system. A sleeping free Render instance can delay sending until the service wakes.

## Database

The idempotent `CREATE TABLE IF NOT EXISTS push_subscriptions` definition is part of normal SQLite and PostgreSQL initialization. It is additive and does not rewrite existing account, notification, payment, or settings records.
