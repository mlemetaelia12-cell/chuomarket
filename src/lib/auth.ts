import 'server-only';

import { randomUUID } from 'node:crypto';

import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { admin, username } from 'better-auth/plugins';
import { createAccessControl } from 'better-auth/plugins/access';
import {
  adminAc,
  defaultStatements,
} from 'better-auth/plugins/admin/access';

import { db } from '@/db';
import {
  authAccounts,
  authSessions,
  authUsers,
  authVerifications,
} from '@/db/schema';

const authSecret = process.env.BETTER_AUTH_SECRET;
const googleClientId = process.env.GOOGLE_CLIENT_ID;
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;

if (!authSecret || authSecret.length < 32) {
  throw new Error(
    'BETTER_AUTH_SECRET must be set to a value of at least 32 characters.',
  );
}

const statement = {
  ...defaultStatements,
} as const;

const ac = createAccessControl(statement);
const userRole = ac.newRole({});
const adminRole = ac.newRole({ ...adminAc.statements });
const superadminRole = ac.newRole({ ...adminAc.statements });

const isShortsPreviewBranch =
  process.env.VERCEL_ENV === 'preview' &&
  process.env.VERCEL_GIT_COMMIT_REF === 'feat/chuobasket-reels-r2-20261213';

const trustedOrigins = [
  'https://chuobasket.vercel.app',
  ...(process.env.BETTER_AUTH_URL ? [process.env.BETTER_AUTH_URL] : []),
  ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : []),
  // The sandbox preview reaches the dev server through the public proxy host.
  ...(process.env.BASE44_PREVIEW_MODE === '1' && process.env.BASE44_PUBLIC_HOST_SUFFIX
    ? [`https://3000-${process.env.BASE44_PUBLIC_HOST_SUFFIX}`]
    : []),
  ...(isShortsPreviewBranch ? ['https://chuomarket-git-feat-chuobasket-reels-r-808c42-brellbook-company.vercel.app'] : []),
];

export const auth = betterAuth({
  appName: 'Chuobasket',
  secret: authSecret,

  baseURL:
    process.env.BETTER_AUTH_URL ??
    (process.env.VERCEL_URL
      ? `https://${process.env.VERCEL_URL}`
      : 'http://localhost:3000'),

  // Keep CSRF protection enabled and trust only the canonical app URL,
  // the configured Better Auth URL, and this deployment's own Vercel URL.
  trustedOrigins,


  rateLimit: {
    enabled: true,
    window: 60,
    max: 100,
    customRules: {
      '/sign-in/username': { window: 60, max: 5 },
      '/sign-up/email': { window: 3600, max: 5 },
    },
  },

  database: drizzleAdapter(db, {
    provider: 'pg',
    schema: {
      user: authUsers,
      session: authSessions,
      account: authAccounts,
      verification: authVerifications,
    },
  }),

  emailAndPassword: {
    enabled: true,
    minPasswordLength: 6,
    maxPasswordLength: 128,
    requireEmailVerification: false,
  },

  // Google OAuth is enabled only after both credentials are configured.
  ...(googleClientId && googleClientSecret
    ? {
        socialProviders: {
          google: {
            clientId: googleClientId,
            clientSecret: googleClientSecret,
            prompt: 'select_account',
          },
        },
      }
    : {}),

  // Username is NOT NULL in the existing auth_users table. Google does not
  // provide our marketplace username, so create a unique internal username
  // for first-time OAuth users without changing existing password accounts.
  databaseHooks: {
    user: {
      create: {
        before: async (user) => {
          const authUser = user as typeof user & {
            username?: string;
            displayUsername?: string | null;
          };

          if (authUser.username) return { data: user };

          // OAuth providers may omit the adapter-generated user ID at this
          // hook stage. Supply one explicitly so username generation never
          // calls .replace() on undefined and the user row has a stable ID.
          const sourceEmail = typeof user.email === 'string' ? user.email : '';
          const sourceName = typeof user.name === 'string' ? user.name.trim() : '';
          const emailPrefix = (sourceEmail.split('@')[0] || sourceName || 'student')
            .toLowerCase()
            .replace(/[^a-z0-9_.]/g, '')
            .replace(/^[._]+|[._]+$/g, '')
            .slice(0, 18) || 'student';
          const userId =
            typeof user.id === 'string' && user.id.length > 0
              ? user.id
              : randomUUID();
          const uniqueSuffix = userId
            .replace(/[^a-z0-9]/gi, '')
            .slice(-10)
            .toLowerCase();
          const generatedUsername = `${emailPrefix}_${uniqueSuffix}`.slice(0, 32);
          const displayName = sourceName || emailPrefix;

          return {
            data: {
              ...user,
              id: userId,
              username: generatedUsername,
              displayUsername:
                authUser.displayUsername ?? displayName.slice(0, 32),
            },
          };
        },
      },
    },
  },

  user: {
    deleteUser: {
      enabled: true,
      beforeDelete: async (user) => {
        const { cleanupAccountStorage } = await import('@/lib/account-deletion');
        await cleanupAccountStorage(user.id);
      },
      afterDelete: async (user) => {
        const { removeMarketplaceProfile } = await import('@/lib/account-deletion');
        await removeMarketplaceProfile(user.id);
      },
    },
    additionalFields: {
      role: {
        type: 'string',
        required: false,
        defaultValue: 'user',
        input: false,
      },
      whatsapp: {
        type: 'string',
        required: false,
      },
      language: {
        type: 'string',
        required: false,
        defaultValue: 'en',
      },
    },
  },

  plugins: [
    username({
      minUsernameLength: 3,
      maxUsernameLength: 32,
    }),
    admin({
      ac,
      roles: {
        user: userRole,
        admin: adminRole,
        superadmin: superadminRole,
      },
      adminRoles: ['admin', 'superadmin'],
    }),
  ],
});
