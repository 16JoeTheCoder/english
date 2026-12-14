import { json, type Env } from '../_lib';
export const onRequestGet: PagesFunction<Env> = ({ env }) => json({
  firebase: { apiKey: env.FIREBASE_API_KEY, authDomain: env.FIREBASE_AUTH_DOMAIN, projectId: env.FIREBASE_PROJECT_ID, appId: env.FIREBASE_APP_ID },
  turnstile: env.TURNSTILE_SITE_KEY,
});
