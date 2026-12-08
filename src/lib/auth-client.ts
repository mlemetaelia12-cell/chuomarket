'use client';

import { createAuthClient } from 'better-auth/react';
import { usernameClient } from 'better-auth/client/plugins';

export const authClient = createAuthClient({
  // Bind browser auth requests to the exact host currently serving the app.
  baseURL: typeof window !== 'undefined' ? window.location.origin : undefined,
  plugins: [usernameClient()],
});
