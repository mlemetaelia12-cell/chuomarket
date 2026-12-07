
import 'server-only';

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

/**
 * Authentication environment configuration.
 */
const authSecret = process.env.BETTER_AUTH_SECRET;
const googleClientId = process.env.GOOGLE_CLIENT_ID;
const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;

if (!authSecret || authSecret.length < 32) {
  throw new Error(
    'BETTER_AUTH_SECRET must be set to a value of at least 32 characters.',
  );
}

/**
 * Better Auth Admin access control.
 *
 * Preserve Better Auth's default admin permissions.
 * Explicitly define all supported roles so that
 * "superadmin" is a recognized role.
 */
const statement = {
  ...defaultStatements,
} as const;

const ac = createAccessControl(statement);

/**
 * Regular users have no administrative permissions.
 */
const userRole = ac.newRole({});

/**
 * Admin receives the standard Better Auth admin permissions.
 */
const adminRole = ac.newRole({
  ...adminAc.statements,
});

/**
 * Superadmin receives the standard Better Auth admin permissions.
 *
 * Additional superadmin-only application permissions remain
 * enforced by the existing marketplace authorization logic.
 */
const superadminRole = ac.newRole({
  ...adminAc.statements,
});

/**
 * Main Better Auth configuration.
 */
export const auth = betterAuth({
  appName: 'Chuobasket',

  secret: authSecret,

  baseURL:
    process.env.BETTER_AUTH_URL ??
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : 'http://localhost:3000'),

  // Allow requests from both the canonical production site and the stable
  // preview alias. Preview deployments may otherwise reject the production
  // origin when Better Auth resolves its base URL from Vercel environment.
  trustedOrigins: [
    'https://chuobasket.vercel.app',
    'https://chuomarket-git-feat-chuobasket-cinemat-20bc48-brellbook-company.vercel.app',
    ...(process.env.BETTER_AUTH_URL ? [process.env.BETTER_AUTH_URL] : []),
    ...(process.env.VERCEL_URL ? [`https://${process.env.VERCEL_URL}`] : []),
  ],

  rateLimit: {
    enabled: true,
    window: 60,
    max: 100,
    customRules: {
      '/sign-in/username': {
        window: 60,
        max: 5,
      },
      '/sign-up/email': {
        window: 3600,
        max: 5,
      },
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

          const emailPrefix = (user.email.split('@')[0] ?? 'student')
            .toLowerCase()
            .replace(/[^a-z0-9_.]/g, '')
            .replace(/^[._]+|[._]+$/g, '')
            .slice(0, 18) || 'student';
          const uniqueSuffix = user.id
            .replace(/[^a-z0-9]/gi, '')
            .slice(-10)
            .toLowerCase();
          const generatedUsername = `${emailPrefix}_${uniqueSuffix}`.slice(0, 32);

          return {
            data: {
              ...user,
              username: generatedUsername,
              displayUsername: authUser.displayUsername ?? user.name.slice(0, 32),
            },
          };
        },
      },
    },
  },

  user: {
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
