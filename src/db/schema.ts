
import { relations, sql } from 'drizzle-orm';
import {
  type AnyPgColumn,
  boolean,
  check,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';

// ============================================================
// ENUMS
// ============================================================

export const userRoleEnum = pgEnum('user_role', [
  'user',
  'admin',
  'superadmin',
]);

export const languageEnum = pgEnum('language', ['en', 'sw']);

export const listingStatusEnum = pgEnum('listing_status', [
  'draft',
  'published',
  'sold',
  'hidden',
]);

export const listingCategoryEnum = pgEnum('listing_category', [
  'books',
  'electronics',
  'clothes',
  'utensils',
  'other',
]);

export const listingConditionEnum = pgEnum('listing_condition', [
  'new',
  'like_new',
  'used',
  'refurbished',
]);

export const orderTypeEnum = pgEnum('order_type', [
  'subscription',
  'featured',
  'boost',
]);

export const orderStatusEnum = pgEnum('order_status', [
  'pending',
  'completed',
  'failed',
  'cancelled',
]);

export const communityPostTypeEnum = pgEnum('community_post_type', [
  'material',
  'room',
  'lost_found',
]);

export const reportStatusEnum = pgEnum('report_status', [
  'open',
  'reviewing',
  'resolved',
  'dismissed',
]);

export const pointEventTypeEnum = pgEnum('point_event_type', [
  'daily_login',
  'referral',
  'redemption',
  'admin_adjustment',
  'notes_post',
  'answer_post',
]);

export const housingListingTypeEnum = pgEnum('housing_listing_type', [
  'room',
  'hostel',
  'bed_space',
]);

export const housingRoomTypeEnum = pgEnum('housing_room_type', [
  'single',
  'shared',
  'self_contained',
  'hostel',
]);

export const housingListingStatusEnum = pgEnum('housing_listing_status', [
  'published',
  'filled',
  'hidden',
]);

export const roommateRequestStatusEnum = pgEnum('roommate_request_status', [
  'active',
  'closed',
]);

export const libraryMaterialTypeEnum = pgEnum('library_material_type', [
  'notes',
  'past_paper',
  'study_guide',
  'assignment',
  'revision',
]);

export const moderationStatusEnum = pgEnum('moderation_status', [
  'pending',
  'approved',
  'rejected',
  'removed',
]);

export const alertCategoryEnum = pgEnum('alert_category', [
  'academic_deadline',
  'registration',
  'examinations',
  'scholarships',
  'events',
  'announcements',
  'lost_found',
]);

export const alertTrustEnum = pgEnum('alert_trust', [
  'official',
  'community',
  'unverified',
]);

export const campusAlertStatusEnum = pgEnum('campus_alert_status', [
  'published',
  'removed',
]);

export const serviceCategoryEnum = pgEnum('service_category', [
  'web_development',
  'graphic_design',
  'photography',
  'tutoring',
  'typing',
  'technical_support',
  'other',
]);

export const serviceListingStatusEnum = pgEnum('service_listing_status', [
  'published',
  'paused',
  'closed',
  'removed',
]);

// ============================================================
// SHARED COLUMNS
// ============================================================

const timestamps = () => ({
  createdAt: timestamp('created_at', {
    withTimezone: true,
  })
    .notNull()
    .defaultNow(),

  updatedAt: timestamp('updated_at', {
    withTimezone: true,
  })
    .notNull()
    .defaultNow(),
});

// ============================================================
// MULTI-UNIVERSITY DIRECTORY
// ============================================================
export const universities = pgTable('universities', {
  id: uuid('id').defaultRandom().primaryKey(),
  slug: varchar('slug', { length: 80 }).notNull().unique(),
  name: varchar('name', { length: 180 }).notNull(),
  acronym: varchar('acronym', { length: 32 }).notNull(),
  region: varchar('region', { length: 80 }).notNull(),
  campus: varchar('campus', { length: 120 }).notNull(),
  sortOrder: integer('sort_order').notNull().default(0),
  active: boolean('active').notNull().default(true),
  ...timestamps(),
});

// ============================================================
// MARKETPLACE USERS
// ============================================================

export const users = pgTable(
  'users',
  {
    id: uuid('id').defaultRandom().primaryKey(),

    authUserId: text('auth_user_id').unique(),

    profileImageUrl: text('profile_image_url'),

    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }),

    universityId: uuid('university_id').references(() => universities.id, { onDelete: 'set null' }),

    username: varchar('username', { length: 32 })
      .notNull()
      .unique(),

    passwordHash: text('password_hash').notNull(),

    role: userRoleEnum('role').notNull().default('user'),

    whatsapp: varchar('whatsapp', { length: 20 }),

    language: languageEnum('language').notNull().default('en'),

    points: integer('points').notNull().default(0),

    featuredDaysCredit: integer('featured_days_credit')
      .notNull()
      .default(0),

    referredBy: uuid('referred_by').references(
      (): AnyPgColumn => users.id,
      { onDelete: 'set null' },
    ),

    banned: boolean('banned').notNull().default(false),

    // Lifetime Free listing entitlement.
    // Once claimed, it is never restored.
    freeListingClaimed: boolean('free_listing_claimed')
      .notNull()
      .default(false),

    ...timestamps(),
  },
  (t) => [
    index('users_referred_by_idx').on(t.referredBy),
    index('users_university_idx').on(t.universityId),
  ],
);

// ============================================================
// FOUNDING LAUNCH OFFER
// ============================================================

export const launchOfferCampaigns = pgTable(
  'launch_offer_campaigns',
  {
    code: varchar('code', { length: 64 }).primaryKey(),
    maxUsers: integer('max_users').notNull(),
    freeListingsPerUser: integer('free_listings_per_user').notNull(),
    active: boolean('active').notNull().default(true),
    ...timestamps(),
  },
  (t) => [
    check('launch_offer_campaigns_max_users_check', sql`${t.maxUsers} > 0`),
    check('launch_offer_campaigns_free_listings_check', sql`${t.freeListingsPerUser} > 0`),
  ],
);

export const launchOfferEnrollments = pgTable(
  'launch_offer_enrollments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    campaignCode: varchar('campaign_code', { length: 64 })
      .notNull()
      .references(() => launchOfferCampaigns.code, { onDelete: 'restrict' }),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    slotNumber: integer('slot_number').notNull(),
    freeListingsUsed: integer('free_listings_used').notNull().default(0),
    enrolledAt: timestamp('enrolled_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex('launch_offer_enrollments_campaign_user_unique').on(
      t.campaignCode,
      t.userId,
    ),
    uniqueIndex('launch_offer_enrollments_campaign_slot_unique').on(
      t.campaignCode,
      t.slotNumber,
    ),
    index('launch_offer_enrollments_user_idx').on(t.userId),
    check('launch_offer_enrollments_used_check', sql`${t.freeListingsUsed} >= 0 AND ${t.freeListingsUsed} <= 5`),
  ],
);

// ============================================================
// SELLER PLANS
// ============================================================

export const plans = pgTable('plans', {
  id: uuid('id').defaultRandom().primaryKey(),

  code: varchar('code', { length: 32 })
    .notNull()
    .unique(),

  name: varchar('name', { length: 80 }).notNull(),

  priceTsh: integer('price_tsh').notNull(),

  durationDays: integer('duration_days').notNull(),

  // null means unlimited listings.
  listingLimit: integer('listing_limit'),

  businessBadge: boolean('business_badge')
    .notNull()
    .default(false),

  priorityPlacement: boolean('priority_placement')
    .notNull()
    .default(false),

  active: boolean('active').notNull().default(true),

  ...timestamps(),
});

// ============================================================
// SELLER SUBSCRIPTIONS
// ============================================================

export const subscriptions = pgTable(
  'subscriptions',
  {
    id: uuid('id').defaultRandom().primaryKey(),

    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, {
        onDelete: 'cascade',
      }),

    planId: uuid('plan_id')
      .notNull()
      .references(() => plans.id, {
        onDelete: 'restrict',
      }),

    // Supports queued subscriptions.
    startsAt: timestamp('starts_at', {
      withTimezone: true,
    }).notNull(),

    subscriptionUntil: timestamp('subscription_until', {
      withTimezone: true,
    }).notNull(),

    ...timestamps(),
  },
  (t) => [
    index('subscriptions_user_until_idx').on(
      t.userId,
      t.subscriptionUntil,
    ),
  ],
);

// ============================================================
// MARKETPLACE LISTINGS
// ============================================================

export const listings = pgTable(
  'listings',
  {
    id: uuid('id').defaultRandom().primaryKey(),

    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id, {
        onDelete: 'cascade',
      }),

    universityId: uuid('university_id').references(() => universities.id, { onDelete: 'set null' }),

    title: varchar('title', { length: 140 }).notNull(),

    description: text('description').notNull(),

    status: listingStatusEnum('status')
      .notNull()
      .default('draft'),

    category: listingCategoryEnum('category').notNull(),

    condition: listingConditionEnum('condition').notNull().default('used'),

    // A seller can reserve a published item without taking it off the marketplace.
    isReserved: boolean('is_reserved').notNull().default(false),

    priceTsh: integer('price_tsh').notNull(),

    meetingPlace: varchar('meeting_place', { length: 180 })
      .notNull(),

    featuredUntil: timestamp('featured_until', {
      withTimezone: true,
    }),

    boostedAt: timestamp('boosted_at', {
      withTimezone: true,
    }),

    // True when hidden automatically because a plan expired.
    planHidden: boolean('plan_hidden')
      .notNull()
      .default(false),

    // Identifies the one lifetime Free listing.
    isFreeLifetime: boolean('is_free_lifetime')
      .notNull()
      .default(false),

    ...timestamps(),
  },
  (t) => [
    index('listings_owner_status_idx').on(
      t.ownerId,
      t.status,
    ),

    index('listings_category_status_idx').on(
      t.category,
      t.status,
    ),

    index('listings_created_at_idx').on(t.createdAt),
    index('listings_university_status_idx').on(t.universityId, t.status),
  ],
);

// ============================================================
// LISTING IMAGES
// ============================================================

export const listingImages = pgTable(
  'listing_images',
  {
    id: uuid('id').defaultRandom().primaryKey(),

    listingId: uuid('listing_id')
      .notNull()
      .references(() => listings.id, {
        onDelete: 'cascade',
      }),

    fileUrl: text('file_url').notNull(),

    sortOrder: integer('sort_order').notNull().default(0),

    ...timestamps(),
  },
  (t) => [
    index('listing_images_listing_idx').on(t.listingId),
  ],
);

// ============================================================
// FAVORITES
// ============================================================

export const favorites = pgTable(
  'favorites',
  {
    id: uuid('id').defaultRandom().primaryKey(),

    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, {
        onDelete: 'cascade',
      }),

    listingId: uuid('listing_id')
      .notNull()
      .references(() => listings.id, {
        onDelete: 'cascade',
      }),

    createdAt: timestamp('created_at', {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex('favorites_user_listing_unique').on(
      t.userId,
      t.listingId,
    ),

    index('favorites_listing_idx').on(t.listingId),
  ],
);

// ============================================================
// REPORTS
// ============================================================

export const reports = pgTable(
  'reports',
  {
    id: uuid('id').defaultRandom().primaryKey(),

    reporterId: uuid('reporter_id')
      .notNull()
      .references(() => users.id, {
        onDelete: 'cascade',
      }),

    listingId: uuid('listing_id').references(
      () => listings.id,
      { onDelete: 'set null' },
    ),

    communityPostId: uuid('community_post_id').references(
      (): AnyPgColumn => communityPosts.id,
      { onDelete: 'set null' },
    ),

    reportedUserId: uuid('reported_user_id').references(
      () => users.id,
      { onDelete: 'set null' },
    ),

    housingListingId: uuid('housing_listing_id').references((): AnyPgColumn => housingListings.id, { onDelete: 'set null' }),

    roommateRequestId: uuid('roommate_request_id').references((): AnyPgColumn => roommateRequests.id, { onDelete: 'set null' }),

    studyMaterialId: uuid('study_material_id').references((): AnyPgColumn => studyMaterials.id, { onDelete: 'set null' }),

    campusAlertId: uuid('campus_alert_id').references((): AnyPgColumn => campusAlerts.id, { onDelete: 'set null' }),

    serviceListingId: uuid('service_listing_id').references((): AnyPgColumn => serviceListings.id, { onDelete: 'set null' }),

    reason: varchar('reason', { length: 80 }).notNull(),

    details: text('details'),

    status: reportStatusEnum('status')
      .notNull()
      .default('open'),

    ...timestamps(),
  },
  (t) => [
    index('reports_status_created_idx').on(
      t.status,
      t.createdAt,
    ),

    index('reports_community_post_idx').on(
      t.communityPostId,
    ),
    index('reports_housing_listing_idx').on(t.housingListingId),
    index('reports_roommate_request_idx').on(t.roommateRequestId),
    index('reports_study_material_idx').on(t.studyMaterialId),
    index('reports_campus_alert_idx').on(t.campusAlertId),
    index('reports_service_listing_idx').on(t.serviceListingId),

    uniqueIndex('reports_reporter_listing_unique')
      .on(t.reporterId, t.listingId)
      .where(sql`${t.listingId} IS NOT NULL`),
    uniqueIndex('reports_reporter_housing_unique').on(t.reporterId, t.housingListingId).where(sql`${t.housingListingId} IS NOT NULL`),
    uniqueIndex('reports_reporter_roommate_unique').on(t.reporterId, t.roommateRequestId).where(sql`${t.roommateRequestId} IS NOT NULL`),
    uniqueIndex('reports_reporter_material_unique').on(t.reporterId, t.studyMaterialId).where(sql`${t.studyMaterialId} IS NOT NULL`),
    uniqueIndex('reports_reporter_alert_unique').on(t.reporterId, t.campusAlertId).where(sql`${t.campusAlertId} IS NOT NULL`),
    uniqueIndex('reports_reporter_service_unique').on(t.reporterId, t.serviceListingId).where(sql`${t.serviceListingId} IS NOT NULL`),
  ],
);

// ============================================================
// PAYMENTS AND ORDERS
// ============================================================

export const orders = pgTable(
  'orders',
  {
    id: uuid('id').defaultRandom().primaryKey(),

    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, {
        onDelete: 'restrict',
      }),

    listingId: uuid('listing_id').references(
      () => listings.id,
      { onDelete: 'set null' },
    ),

    planId: uuid('plan_id').references(
      () => plans.id,
      { onDelete: 'set null' },
    ),

    type: orderTypeEnum('type').notNull(),

    amountTsh: integer('amount_tsh').notNull(),

    status: orderStatusEnum('status')
      .notNull()
      .default('pending'),

    pesapalTrackingId: varchar('pesapal_tracking_id', {
      length: 128,
    }).unique(),

    pesapalMerchantReference: varchar(
      'pesapal_merchant_reference',
      { length: 128 },
    ).unique(),

    paymentMethod: varchar('payment_method', {
      length: 40,
    }),

    confirmationCode: varchar('confirmation_code', {
      length: 120,
    }),

    receiptNumber: varchar('receipt_number', {
      length: 40,
    }),

    pesapalStatus: varchar('pesapal_status', {
      length: 40,
    }),

    verifiedAt: timestamp('verified_at', {
      withTimezone: true,
    }),

    ...timestamps(),
  },
  (t) => [
    index('orders_user_created_idx').on(
      t.userId,
      t.createdAt,
    ),

    index('orders_status_idx').on(t.status),
  ],
);

// ============================================================
// LISTING STATISTICS
// ============================================================

export const listingStats = pgTable('listing_stats', {
  listingId: uuid('listing_id')
    .primaryKey()
    .references(() => listings.id, {
      onDelete: 'cascade',
    }),

  views: integer('views').notNull().default(0),

  whatsappClicks: integer('whatsapp_clicks')
    .notNull()
    .default(0),

  updatedAt: timestamp('updated_at', {
    withTimezone: true,
  })
    .notNull()
    .defaultNow(),
});

// ============================================================
// WHATSAPP REVEALS
// ============================================================

export const whatsappReveals = pgTable(
  'whatsapp_reveals',
  {
    id: uuid('id').defaultRandom().primaryKey(),

    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, {
        onDelete: 'cascade',
      }),

    listingId: uuid('listing_id')
      .notNull()
      .references(() => listings.id, {
        onDelete: 'cascade',
      }),

    createdAt: timestamp('created_at', {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('whatsapp_reveals_user_created_idx').on(
      t.userId,
      t.createdAt,
    ),
  ],
);

export const whatsappRevealLimits = pgTable(
  'whatsapp_reveal_limits',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, {
        onDelete: 'cascade',
      }),

    usageDate: date('usage_date').notNull(),

    revealCount: integer('reveal_count')
      .notNull()
      .default(0),
  },
  (t) => [
    uniqueIndex('whatsapp_reveal_limits_user_date_unique').on(
      t.userId,
      t.usageDate,
    ),
  ],
);

// ============================================================
// COMMUNITY POSTS
// ============================================================

export const communityPosts = pgTable(
  'community_posts',
  {
    id: uuid('id').defaultRandom().primaryKey(),

    authorId: uuid('author_id')
      .notNull()
      .references(() => users.id, {
        onDelete: 'cascade',
      }),

    type: communityPostTypeEnum('type').notNull(),

    title: varchar('title', { length: 160 }).notNull(),

    description: text('description').notNull(),

    course: varchar('course', { length: 120 }),

    year: integer('year'),

    fileUrl: text('file_url'),

    meetingPlace: varchar('meeting_place', {
      length: 180,
    }),

    photoUrl: text('photo_url'),

    postStatus: varchar('post_status', { length: 20 })
      .notNull()
      .default('open'),

    lostFoundType: varchar('lost_found_type', {
      length: 10,
    }),

    ...timestamps(),
  },
  (t) => [
    index('community_posts_type_created_idx').on(
      t.type,
      t.createdAt,
    ),

    index('community_posts_course_year_idx').on(
      t.course,
      t.year,
    ),
  ],
);

// ============================================================
// POINT EVENTS
// ============================================================

export const pointEvents = pgTable(
  'point_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),

    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, {
        onDelete: 'cascade',
      }),

    type: pointEventTypeEnum('type').notNull(),

    points: integer('points').notNull(),

    description: varchar('description', {
      length: 180,
    }),

    referenceId: uuid('reference_id'),

    metadata: jsonb('metadata').$type<
      Record<string, string | number | boolean | null>
    >(),

    createdAt: timestamp('created_at', {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('point_events_user_created_idx').on(
      t.userId,
      t.createdAt,
    ),
  ],
);

// ============================================================
// COMMUNITY ANSWERS
// ============================================================

export const communityAnswers = pgTable(
  'community_answers',
  {
    id: uuid('id').defaultRandom().primaryKey(),

    postId: uuid('post_id')
      .notNull()
      .references(() => communityPosts.id, {
        onDelete: 'cascade',
      }),

    authorId: uuid('author_id')
      .notNull()
      .references(() => users.id, {
        onDelete: 'cascade',
      }),

    body: text('body').notNull(),

    createdAt: timestamp('created_at', {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('community_answers_post_created_idx').on(
      t.postId,
      t.createdAt,
    ),

    uniqueIndex('community_answers_post_author_unique').on(
      t.postId,
      t.authorId,
    ),
  ],
);

// ============================================================
// CHUO MARKET V2 — HOUSING
// ============================================================

export const housingListings = pgTable(
  'housing_listings',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    ownerId: uuid('owner_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    listingType: housingListingTypeEnum('listing_type').notNull(),
    title: varchar('title', { length: 140 }).notNull(),
    description: text('description').notNull(),
    university: varchar('university', { length: 160 }).notNull(),
    campus: varchar('campus', { length: 160 }).notNull(),
    area: varchar('area', { length: 180 }).notNull(),
    monthlyPriceTsh: integer('monthly_price_tsh').notNull(),
    roomType: housingRoomTypeEnum('room_type').notNull(),
    availableSpaces: integer('available_spaces').notNull().default(1),
    status: housingListingStatusEnum('status').notNull().default('published'),
    ...timestamps(),
  },
  (t) => [
    index('housing_listings_status_created_idx').on(t.status, t.createdAt),
    index('housing_listings_campus_status_idx').on(t.campus, t.status),
    index('housing_listings_owner_idx').on(t.ownerId),
    index('housing_listings_price_idx').on(t.monthlyPriceTsh),
  ],
);

export const housingImages = pgTable(
  'housing_images',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    housingListingId: uuid('housing_listing_id').notNull().references(() => housingListings.id, { onDelete: 'cascade' }),
    objectKey: varchar('object_key', { length: 500 }).notNull().unique(),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('housing_images_listing_idx').on(t.housingListingId)],
);

export const roommateRequests = pgTable(
  'roommate_requests',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    ownerId: uuid('owner_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    introduction: varchar('introduction', { length: 600 }).notNull(),
    university: varchar('university', { length: 160 }).notNull(),
    campus: varchar('campus', { length: 160 }).notNull(),
    preferredArea: varchar('preferred_area', { length: 180 }).notNull(),
    minBudgetTsh: integer('min_budget_tsh').notNull(),
    maxBudgetTsh: integer('max_budget_tsh').notNull(),
    requirements: varchar('requirements', { length: 800 }).notNull(),
    moveInPeriod: varchar('move_in_period', { length: 120 }).notNull(),
    status: roommateRequestStatusEnum('status').notNull().default('active'),
    ...timestamps(),
  },
  (t) => [
    index('roommate_requests_status_created_idx').on(t.status, t.createdAt),
    index('roommate_requests_campus_status_idx').on(t.campus, t.status),
    index('roommate_requests_owner_idx').on(t.ownerId),
  ],
);

// ============================================================
// CHUO MARKET V2 — PRIVATE STUDY LIBRARY
// ============================================================

export const studyMaterials = pgTable(
  'study_materials',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    uploaderId: uuid('uploader_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 160 }).notNull(),
    description: varchar('description', { length: 1200 }).notNull(),
    university: varchar('university', { length: 160 }).notNull(),
    program: varchar('program', { length: 160 }).notNull(),
    studyYear: integer('study_year').notNull(),
    subject: varchar('subject', { length: 160 }).notNull(),
    materialType: libraryMaterialTypeEnum('material_type').notNull(),
    objectKey: varchar('object_key', { length: 500 }).notNull().unique(),
    fileName: varchar('file_name', { length: 255 }).notNull(),
    fileSize: integer('file_size').notNull(),
    mimeType: varchar('mime_type', { length: 100 }).notNull().default('application/pdf'),
    moderationStatus: moderationStatusEnum('moderation_status').notNull().default('pending'),
    downloadCount: integer('download_count').notNull().default(0),
    ...timestamps(),
  },
  (t) => [
    index('study_materials_status_created_idx').on(t.moderationStatus, t.createdAt),
    index('study_materials_university_program_idx').on(t.university, t.program),
    index('study_materials_year_subject_idx').on(t.studyYear, t.subject),
    index('study_materials_popular_idx').on(t.downloadCount),
    index('study_materials_uploader_idx').on(t.uploaderId),
  ],
);

// ============================================================
// CHUO MARKET V2 — CAMPUS ALERTS
// ============================================================

export const campusAlerts = pgTable(
  'campus_alerts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    publisherId: uuid('publisher_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 160 }).notNull(),
    description: varchar('description', { length: 3000 }).notNull(),
    category: alertCategoryEnum('category').notNull(),
    university: varchar('university', { length: 160 }),
    campus: varchar('campus', { length: 160 }),
    trustLabel: alertTrustEnum('trust_label').notNull().default('community'),
    sourceName: varchar('source_name', { length: 180 }),
    sourceUrl: varchar('source_url', { length: 1000 }),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    status: campusAlertStatusEnum('status').notNull().default('published'),
    ...timestamps(),
  },
  (t) => [
    index('campus_alerts_current_idx').on(t.status, t.publishedAt, t.expiresAt),
    index('campus_alerts_campus_category_idx').on(t.campus, t.category),
    index('campus_alerts_publisher_idx').on(t.publisherId),
  ],
);

// ============================================================
// CHUO MARKET V2 — STUDENT SERVICES
// ============================================================

export const serviceListings = pgTable(
  'service_listings',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    providerId: uuid('provider_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 140 }).notNull(),
    description: varchar('description', { length: 1600 }).notNull(),
    category: serviceCategoryEnum('category').notNull(),
    priceFromTsh: integer('price_from_tsh'),
    priceToTsh: integer('price_to_tsh'),
    university: varchar('university', { length: 160 }).notNull(),
    campus: varchar('campus', { length: 160 }).notNull(),
    availability: varchar('availability', { length: 80 }).notNull(),
    contactMethod: varchar('contact_method', { length: 24 }).notNull().default('whatsapp'),
    status: serviceListingStatusEnum('status').notNull().default('published'),
    ...timestamps(),
  },
  (t) => [
    index('service_listings_status_created_idx').on(t.status, t.createdAt),
    index('service_listings_category_campus_idx').on(t.category, t.campus),
    index('service_listings_provider_idx').on(t.providerId),
  ],
);

export const serviceImages = pgTable(
  'service_images',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    serviceListingId: uuid('service_listing_id').notNull().references(() => serviceListings.id, { onDelete: 'cascade' }),
    objectKey: varchar('object_key', { length: 500 }).notNull().unique(),
    sortOrder: integer('sort_order').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('service_images_listing_idx').on(t.serviceListingId)],
);

// ============================================================
// MARKETPLACE RELATIONS
// ============================================================

export const housingListingsRelations = relations(housingListings, ({ one, many }) => ({
  owner: one(users, { fields: [housingListings.ownerId], references: [users.id] }),
  images: many(housingImages),
}));

export const housingImagesRelations = relations(housingImages, ({ one }) => ({
  listing: one(housingListings, { fields: [housingImages.housingListingId], references: [housingListings.id] }),
}));

export const roommateRequestsRelations = relations(roommateRequests, ({ one }) => ({
  owner: one(users, { fields: [roommateRequests.ownerId], references: [users.id] }),
}));

export const studyMaterialsRelations = relations(studyMaterials, ({ one }) => ({
  uploader: one(users, { fields: [studyMaterials.uploaderId], references: [users.id] }),
}));

export const campusAlertsRelations = relations(campusAlerts, ({ one }) => ({
  publisher: one(users, { fields: [campusAlerts.publisherId], references: [users.id] }),
}));

export const serviceListingsRelations = relations(serviceListings, ({ one, many }) => ({
  provider: one(users, { fields: [serviceListings.providerId], references: [users.id] }),
  images: many(serviceImages),
}));

export const serviceImagesRelations = relations(serviceImages, ({ one }) => ({
  listing: one(serviceListings, { fields: [serviceImages.serviceListingId], references: [serviceListings.id] }),
}));

export const universitiesRelations = relations(universities, ({ many }) => ({
  users: many(users),
  listings: many(listings),
}));

export const usersRelations = relations(
  users,
  ({ many, one }) => ({
    university: one(universities, { fields: [users.universityId], references: [universities.id] }),
    referrer: one(users, {
      fields: [users.referredBy],
      references: [users.id],
      relationName: 'referrals',
    }),

    referrals: many(users, {
      relationName: 'referrals',
    }),

    listings: many(listings),

    subscriptions: many(subscriptions),

    favorites: many(favorites),

    pointEvents: many(pointEvents),
  }),
);

export const listingsRelations = relations(
  listings,
  ({ one, many }) => ({
    owner: one(users, {
      fields: [listings.ownerId],
      references: [users.id],
    }),

    university: one(universities, { fields: [listings.universityId], references: [universities.id] }),

    images: many(listingImages),

    stats: one(listingStats),
  }),
);

export const listingImagesRelations = relations(
  listingImages,
  ({ one }) => ({
    listing: one(listings, {
      fields: [listingImages.listingId],
      references: [listings.id],
    }),
  }),
);

export const favoritesRelations = relations(
  favorites,
  ({ one }) => ({
    user: one(users, {
      fields: [favorites.userId],
      references: [users.id],
    }),

    listing: one(listings, {
      fields: [favorites.listingId],
      references: [listings.id],
    }),
  }),
);

export const subscriptionsRelations = relations(
  subscriptions,
  ({ one }) => ({
    user: one(users, {
      fields: [subscriptions.userId],
      references: [users.id],
    }),

    plan: one(plans, {
      fields: [subscriptions.planId],
      references: [plans.id],
    }),
  }),
);

export const ordersRelations = relations(
  orders,
  ({ one }) => ({
    user: one(users, {
      fields: [orders.userId],
      references: [users.id],
    }),

    listing: one(listings, {
      fields: [orders.listingId],
      references: [listings.id],
    }),

    plan: one(plans, {
      fields: [orders.planId],
      references: [plans.id],
    }),
  }),
);

export const listingStatsRelations = relations(
  listingStats,
  ({ one }) => ({
    listing: one(listings, {
      fields: [listingStats.listingId],
      references: [listings.id],
    }),
  }),
);

export const communityPostsRelations = relations(
  communityPosts,
  ({ one }) => ({
    author: one(users, {
      fields: [communityPosts.authorId],
      references: [users.id],
    }),
  }),
);

export const pointEventsRelations = relations(
  pointEvents,
  ({ one }) => ({
    user: one(users, {
      fields: [pointEvents.userId],
      references: [users.id],
    }),
  }),
);

// ============================================================
// BETTER AUTH TABLES
// These are separate from marketplace users.
// ============================================================

export const authUsers = pgTable('auth_users', {
  id: text('id').primaryKey(),

  name: text('name').notNull(),

  email: text('email').notNull().unique(),

  emailVerified: boolean('email_verified')
    .notNull()
    .default(false),

  image: text('image'),

  username: varchar('username', { length: 32 })
    .notNull()
    .unique(),

  displayUsername: varchar('display_username', {
    length: 32,
  }),

  whatsapp: varchar('whatsapp', { length: 20 }),

  language: languageEnum('language').notNull().default('en'),

  role: userRoleEnum('role').notNull().default('user'),

  banned: boolean('banned').notNull().default(false),

  banReason: text('ban_reason'),

  banExpires: timestamp('ban_expires', {
    withTimezone: true,
  }),

  createdAt: timestamp('created_at', {
    withTimezone: true,
  })
    .notNull()
    .defaultNow(),

  updatedAt: timestamp('updated_at', {
    withTimezone: true,
  })
    .notNull()
    .defaultNow(),
});

export const authSessions = pgTable(
  'auth_sessions',
  {
    id: text('id').primaryKey(),

    expiresAt: timestamp('expires_at', {
      withTimezone: true,
    }).notNull(),

    token: text('token').notNull().unique(),

    createdAt: timestamp('created_at', {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp('updated_at', {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    ipAddress: text('ip_address'),

    userAgent: text('user_agent'),

    impersonatedBy: text('impersonated_by'),

    userId: text('user_id')
      .notNull()
      .references(() => authUsers.id, {
        onDelete: 'cascade',
      }),
  },
  (t) => [
    index('auth_sessions_user_idx').on(t.userId),
  ],
);

export const authAccounts = pgTable(
  'auth_accounts',
  {
    id: text('id').primaryKey(),

    accountId: text('account_id').notNull(),

    providerId: text('provider_id').notNull(),

    userId: text('user_id')
      .notNull()
      .references(() => authUsers.id, {
        onDelete: 'cascade',
      }),

    accessToken: text('access_token'),

    refreshToken: text('refresh_token'),

    idToken: text('id_token'),

    accessTokenExpiresAt: timestamp(
      'access_token_expires_at',
      { withTimezone: true },
    ),

    refreshTokenExpiresAt: timestamp(
      'refresh_token_expires_at',
      { withTimezone: true },
    ),

    scope: text('scope'),

    password: text('password'),

    createdAt: timestamp('created_at', {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp('updated_at', {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('auth_accounts_user_idx').on(t.userId),
  ],
);

export const authVerifications = pgTable(
  'auth_verifications',
  {
    id: text('id').primaryKey(),

    identifier: text('identifier').notNull(),

    value: text('value').notNull(),

    expiresAt: timestamp('expires_at', {
      withTimezone: true,
    }).notNull(),

    createdAt: timestamp('created_at', {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp('updated_at', {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('auth_verifications_identifier_idx').on(
      t.identifier,
    ),
  ],
);

// ============================================================
// PAYMENT INTEGRATIONS
// ============================================================

export const paymentIntegrations = pgTable(
  'payment_integrations',
  {
    provider: varchar('provider', { length: 32 }).primaryKey(),

    notificationId: varchar('notification_id', {
      length: 64,
    }).notNull(),

    endpointUrl: text('endpoint_url').notNull(),

    registeredAt: timestamp('registered_at', {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    updatedAt: timestamp('updated_at', {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
);

// ============================================================
// API RATE LIMITS
// ============================================================

export const apiRateLimits = pgTable('api_rate_limits', {
  key: varchar('key', { length: 200 }).primaryKey(),

  windowStartedAt: timestamp('window_started_at', {
    withTimezone: true,
  }).notNull(),

  count: integer('count').notNull().default(0),

  updatedAt: timestamp('updated_at', {
    withTimezone: true,
  })
    .notNull()
    .defaultNow(),
});

// ChuoBasket Intelligence Engine: metadata-only usage telemetry.
// Prompts, generated content and provider secrets are never stored.
export const aiUsageEvents = pgTable(
  'ai_usage_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    provider: varchar('provider', { length: 16 }).notNull(),
    model: varchar('model', { length: 120 }).notNull(),
    feature: varchar('feature', { length: 40 }).notNull(),
    status: varchar('status', { length: 16 }).notNull(),
    inputTokens: integer('input_tokens').notNull().default(0),
    outputTokens: integer('output_tokens').notNull().default(0),
    totalTokens: integer('total_tokens').notNull().default(0),
    latencyMs: integer('latency_ms').notNull().default(0),
    errorCode: varchar('error_code', { length: 80 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('ai_usage_events_created_idx').on(t.createdAt),
    index('ai_usage_events_provider_created_idx').on(t.provider, t.createdAt),
    index('ai_usage_events_feature_created_idx').on(t.feature, t.createdAt),
    check('ai_usage_events_provider_check', sql`${t.provider} IN ('groq', 'openai')`),
    check('ai_usage_events_feature_check', sql`${t.feature} IN ('generate_listing', 'improve_title', 'improve_description', 'search_products')`),
    check('ai_usage_events_status_check', sql`${t.status} IN ('success', 'error')`),
    check('ai_usage_events_tokens_check', sql`${t.inputTokens} >= 0 AND ${t.outputTokens} >= 0 AND ${t.totalTokens} >= 0`),
    check('ai_usage_events_latency_check', sql`${t.latencyMs} >= 0`),
  ],
);

// ============================================================
// USER NOTIFICATIONS
// ============================================================

export const userNotifications = pgTable(
  'user_notifications',
  {
    id: uuid('id').defaultRandom().primaryKey(),

    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, {
        onDelete: 'cascade',
      }),

    subscriptionId: uuid('subscription_id')
      .notNull()
      .references(() => subscriptions.id, {
        onDelete: 'cascade',
      }),

    kind: varchar('kind', { length: 40 }).notNull(),

    message: varchar('message', { length: 240 }).notNull(),

    createdAt: timestamp('created_at', {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),

    readAt: timestamp('read_at', {
      withTimezone: true,
    }),
  },
  (t) => [
    uniqueIndex('user_notifications_subscription_kind_unique').on(
      t.subscriptionId,
      t.kind,
    ),

    index('user_notifications_user_created_idx').on(
      t.userId,
      t.createdAt,
    ),
  ],
);


// ============================================================
// WANTED PRODUCTS & SELLER OFFERS
// ============================================================

export const wantedProducts = pgTable(
  'wanted_products',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    buyerId: uuid('buyer_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    title: varchar('title', { length: 140 }).notNull(),
    category: listingCategoryEnum('category').notNull(),
    description: text('description').notNull(),
    minBudgetTsh: integer('min_budget_tsh'),
    maxBudgetTsh: integer('max_budget_tsh'),
    universityId: uuid('university_id').references(() => universities.id, { onDelete: 'set null' }),
    preferredLocation: varchar('preferred_location', { length: 180 }).notNull(),
    condition: varchar('condition', { length: 24 }).notNull().default('any'),
    photoUrls: jsonb('photo_urls').$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    deadlineAt: timestamp('deadline_at', { withTimezone: true }),
    status: varchar('status', { length: 20 }).notNull().default('open'),
    ...timestamps(),
  },
  (t) => [
    index('wanted_products_status_created_idx').on(t.status, t.createdAt),
    index('wanted_products_university_status_idx').on(t.universityId, t.status),
    index('wanted_products_location_idx').on(t.preferredLocation),
    index('wanted_products_buyer_created_idx').on(t.buyerId, t.createdAt),
    check('wanted_products_budget_check', sql`${t.minBudgetTsh} IS NULL OR ${t.maxBudgetTsh} IS NULL OR ${t.minBudgetTsh} <= ${t.maxBudgetTsh}`),
    check('wanted_products_condition_check', sql`${t.condition} IN ('any', 'new', 'like_new', 'used', 'refurbished')`),
    check('wanted_products_status_check', sql`${t.status} IN ('open', 'negotiating', 'fulfilled', 'cancelled', 'expired')`),
  ],
);

export const wantedProductOffers = pgTable(
  'wanted_product_offers',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    requestId: uuid('request_id').notNull().references(() => wantedProducts.id, { onDelete: 'cascade' }),
    sellerId: uuid('seller_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    offeredPriceTsh: integer('offered_price_tsh').notNull(),
    condition: varchar('condition', { length: 24 }).notNull().default('used'),
    sellerLocation: varchar('seller_location', { length: 180 }).notNull(),
    details: text('details').notNull(),
    photoUrls: jsonb('photo_urls').$type<string[]>().notNull().default(sql`'[]'::jsonb`),
    status: varchar('status', { length: 20 }).notNull().default('pending'),
    ...timestamps(),
  },
  (t) => [
    uniqueIndex('wanted_product_offers_request_seller_unique').on(t.requestId, t.sellerId),
    index('wanted_product_offers_request_status_idx').on(t.requestId, t.status),
    index('wanted_product_offers_seller_created_idx').on(t.sellerId, t.createdAt),
    check('wanted_product_offers_price_check', sql`${t.offeredPriceTsh} > 0`),
    check('wanted_product_offers_status_check', sql`${t.status} IN ('pending', 'accepted', 'rejected', 'withdrawn')`),
    check('wanted_product_offers_condition_check', sql`${t.condition} IN ('new', 'like_new', 'used', 'refurbished')`),
  ],
);

export const wantedProductSaved = pgTable(
  'wanted_product_saved',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    requestId: uuid('request_id').notNull().references(() => wantedProducts.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('wanted_product_saved_request_user_unique').on(t.requestId, t.userId),
    index('wanted_product_saved_user_created_idx').on(t.userId, t.createdAt),
  ],
);

// ============================================================
// MARKETPLACE MESSAGING
// ============================================================

export const messageConversations = pgTable(
  'message_conversations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    listingId: uuid('listing_id').references(() => listings.id, { onDelete: 'cascade' }),
    wantedProductOfferId: uuid('wanted_product_offer_id').references(() => wantedProductOffers.id, { onDelete: 'cascade' }),
    buyerId: uuid('buyer_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    sellerId: uuid('seller_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    ...timestamps(),
  },
  (t) => [
    uniqueIndex('message_conversations_listing_buyer_unique').on(t.listingId, t.buyerId).where(sql`${t.listingId} IS NOT NULL`),
    uniqueIndex('message_conversations_wanted_offer_buyer_unique').on(t.wantedProductOfferId, t.buyerId).where(sql`${t.wantedProductOfferId} IS NOT NULL`),
    index('message_conversations_buyer_updated_idx').on(t.buyerId, t.updatedAt),
    index('message_conversations_seller_updated_idx').on(t.sellerId, t.updatedAt),
    check('message_conversations_participants_check', sql`${t.buyerId} <> ${t.sellerId}`),
    check('message_conversations_subject_check', sql`(${t.listingId} IS NOT NULL AND ${t.wantedProductOfferId} IS NULL) OR (${t.listingId} IS NULL AND ${t.wantedProductOfferId} IS NOT NULL)`),
  ],
);

export const chatPriceOffers = pgTable(
  'chat_price_offers',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    conversationId: uuid('conversation_id').notNull().references(() => messageConversations.id, { onDelete: 'cascade' }),
    proposerId: uuid('proposer_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    recipientId: uuid('recipient_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    amountTsh: integer('amount_tsh').notNull(),
    previousOfferId: uuid('previous_offer_id').references((): AnyPgColumn => chatPriceOffers.id, { onDelete: 'set null' }),
    status: varchar('status', { length: 20 }).notNull().default('pending'),
    respondedAt: timestamp('responded_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('chat_price_offers_conversation_created_idx').on(t.conversationId, t.createdAt),
    uniqueIndex('chat_price_offers_one_pending_per_conversation').on(t.conversationId).where(sql`${t.status} = 'pending'`),
    check('chat_price_offers_amount_check', sql`${t.amountTsh} > 0`),
    check('chat_price_offers_participants_check', sql`${t.proposerId} <> ${t.recipientId}`),
    check('chat_price_offers_status_check', sql`${t.status} IN ('pending', 'accepted', 'rejected', 'countered')`),
  ],
);

export const messageThreads = pgTable(
  'message_threads',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    participantLowId: uuid('participant_low_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    participantHighId: uuid('participant_high_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    ...timestamps(),
  },
  (t) => [
    uniqueIndex('message_threads_pair_unique').on(t.participantLowId, t.participantHighId),
    index('message_threads_low_participant_idx').on(t.participantLowId, t.updatedAt),
    index('message_threads_high_participant_idx').on(t.participantHighId, t.updatedAt),
    check('message_threads_distinct_participants_check', sql`${t.participantLowId} < ${t.participantHighId}`),
  ],
);

export const messageThreadConversations = pgTable(
  'message_thread_conversations',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    threadId: uuid('thread_id').notNull().references(() => messageThreads.id, { onDelete: 'cascade' }),
    conversationId: uuid('conversation_id').notNull().references(() => messageConversations.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('message_thread_conversations_conversation_unique').on(t.conversationId),
    uniqueIndex('message_thread_conversations_pair_unique').on(t.threadId, t.conversationId),
    index('message_thread_conversations_thread_idx').on(t.threadId, t.createdAt),
  ],
);

export const messageThreadUserState = pgTable(
  'message_thread_user_state',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    threadId: uuid('thread_id').notNull().references(() => messageThreads.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    isPinned: boolean('is_pinned').notNull().default(false),
    isArchived: boolean('is_archived').notNull().default(false),
    isMuted: boolean('is_muted').notNull().default(false),
    ...timestamps(),
  },
  (t) => [
    uniqueIndex('message_thread_user_state_user_thread_unique').on(t.userId, t.threadId),
    index('message_thread_user_state_user_flags_idx').on(t.userId, t.isArchived, t.isPinned),
  ],
);

export const messageConversationUserState = pgTable(
  'message_conversation_user_state',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    conversationId: uuid('conversation_id').notNull().references(() => messageConversations.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    isPinned: boolean('is_pinned').notNull().default(false),
    isArchived: boolean('is_archived').notNull().default(false),
    isMuted: boolean('is_muted').notNull().default(false),
    ...timestamps(),
  },
  (t) => [
    uniqueIndex('message_conversation_user_state_user_conversation_unique').on(t.userId, t.conversationId),
    index('message_conversation_user_state_user_flags_idx').on(t.userId, t.isArchived, t.isPinned),
  ],
);

export const chatMessages = pgTable(
  'chat_messages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    conversationId: uuid('conversation_id').notNull().references(() => messageConversations.id, { onDelete: 'cascade' }),
    senderId: uuid('sender_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    kind: varchar('kind', { length: 20 }).notNull().default('text'),
    body: text('body'),
    imageUrl: text('image_url'),
    sharedListingId: uuid('shared_listing_id').references(() => listings.id, { onDelete: 'set null' }),
    replyToMessageId: uuid('reply_to_message_id').references((): AnyPgColumn => chatMessages.id, { onDelete: 'set null' }),
    audioObjectKey: text('audio_object_key'),
    audioMimeType: varchar('audio_mime_type', { length: 100 }),
    audioDurationMs: integer('audio_duration_ms'),
    audioSizeBytes: integer('audio_size_bytes'),
    audioWaveform: jsonb('audio_waveform').$type<number[]>(),
    deliveredAt: timestamp('delivered_at', { withTimezone: true }),
    readAt: timestamp('read_at', { withTimezone: true }),
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('chat_messages_conversation_created_idx').on(t.conversationId, t.createdAt),
    index('chat_messages_sender_read_idx').on(t.senderId, t.readAt),
    index('chat_messages_reply_to_idx').on(t.replyToMessageId),
    check('chat_messages_kind_check', sql`${t.kind} IN ('text', 'image', 'product', 'audio')`),
    check('chat_messages_audio_metadata_check', sql`(${t.kind} <> 'audio') OR (${t.audioObjectKey} IS NOT NULL AND ${t.audioMimeType} IS NOT NULL AND ${t.audioDurationMs} BETWEEN 1 AND 120000 AND ${t.audioSizeBytes} BETWEEN 1 AND 5242880)`),
  ],
);


export const chatMessageUserStates = pgTable(
  'chat_message_user_states',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    messageId: uuid('message_id').notNull().references(() => chatMessages.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    deletedForMeAt: timestamp('deleted_for_me_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('chat_message_user_states_message_user_unique').on(t.messageId, t.userId),
    index('chat_message_user_states_user_idx').on(t.userId, t.deletedForMeAt),
  ],
);

export const chatMessageReactions = pgTable(
  'chat_message_reactions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    messageId: uuid('message_id').notNull().references(() => chatMessages.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    emoji: varchar('emoji', { length: 16 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('chat_message_reactions_message_user_emoji_unique').on(t.messageId, t.userId, t.emoji),
    index('chat_message_reactions_message_idx').on(t.messageId, t.createdAt),
  ],
);

export const messageTypingStates = pgTable(
  'message_typing_states',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    threadId: uuid('thread_id').notNull().references(() => messageThreads.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    typingUntil: timestamp('typing_until', { withTimezone: true }).notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('message_typing_states_thread_user_unique').on(t.threadId, t.userId),
    index('message_typing_states_thread_until_idx').on(t.threadId, t.typingUntil),
  ],
);

export const userBlocks = pgTable(
  'user_blocks',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    blockerId: uuid('blocker_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    blockedUserId: uuid('blocked_user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('user_blocks_pair_unique').on(t.blockerId, t.blockedUserId),
    index('user_blocks_blocked_user_idx').on(t.blockedUserId, t.createdAt),
    check('user_blocks_no_self_check', sql`${t.blockerId} <> ${t.blockedUserId}`),
  ],
);

// General app notifications are kept separate from subscription reminders.
export const appNotifications = pgTable(
  'app_notifications',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    kind: varchar('kind', { length: 40 }).notNull(),
    title: varchar('title', { length: 140 }).notNull(),
    message: varchar('message', { length: 280 }).notNull(),
    href: text('href'),
    readAt: timestamp('read_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('app_notifications_user_created_idx').on(t.userId, t.createdAt),
    index('app_notifications_user_read_idx').on(t.userId, t.readAt),
  ],
);

export const sellerVerifications = pgTable(
  'seller_verifications',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').notNull().unique().references(() => users.id, { onDelete: 'cascade' }),
    status: varchar('status', { length: 20 }).notNull().default('pending'),
    requestNote: text('request_note'),
    reviewerNote: text('reviewer_note'),
    reviewerId: uuid('reviewer_id').references(() => users.id, { onDelete: 'set null' }),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    ...timestamps(),
  },
  (t) => [
    index('seller_verifications_status_created_idx').on(t.status, t.createdAt),
    check('seller_verifications_status_check', sql`${t.status} IN ('pending', 'verified', 'rejected')`),
  ],
);

export const sellerReviews = pgTable(
  'seller_reviews',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    listingId: uuid('listing_id').notNull().references(() => listings.id, { onDelete: 'cascade' }),
    sellerId: uuid('seller_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    reviewerId: uuid('reviewer_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    rating: integer('rating').notNull(),
    comment: varchar('comment', { length: 500 }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('seller_reviews_listing_reviewer_unique').on(t.listingId, t.reviewerId),
    index('seller_reviews_seller_created_idx').on(t.sellerId, t.createdAt),
    check('seller_reviews_rating_range', sql`${t.rating} BETWEEN 1 AND 5`),
    check('seller_reviews_not_self', sql`${t.sellerId} <> ${t.reviewerId}`),
  ],
);

// ============================================================
// DAILY POINT CLAIMS
// ============================================================

export const dailyPointClaims = pgTable(
  'daily_point_claims',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, {
        onDelete: 'cascade',
      }),

    claimDate: date('claim_date').notNull(),

    createdAt: timestamp('created_at', {
      withTimezone: true,
    })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex('daily_point_claims_user_date_unique').on(
      t.userId,
      t.claimDate,
    ),
  ],
);

// ============================================================
// LEGAL ACCEPTANCE
// ============================================================

export const legalAcceptances = pgTable(
  'legal_acceptances',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').notNull().unique().references(() => users.id, { onDelete: 'cascade' }),
    termsVersion: varchar('terms_version', { length: 40 }).notNull(),
    privacyVersion: varchar('privacy_version', { length: 40 }).notNull(),
    acceptedAt: timestamp('accepted_at', { withTimezone: true }).notNull().defaultNow(),
    ...timestamps(),
  },
  (t) => [
    index('legal_acceptances_versions_idx').on(t.termsVersion, t.privacyVersion),
  ],
);


export const pushSubscriptions = pgTable(
  'push_subscriptions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    endpoint: text('endpoint').notNull().unique(),
    p256dh: text('p256dh').notNull(),
    auth: text('auth').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('push_subscriptions_user_idx').on(t.userId)],
);

export const marketplaceTransactions = pgTable(
  'marketplace_transactions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    conversationId: uuid('conversation_id').notNull().unique().references(() => messageConversations.id, { onDelete: 'cascade' }),
    listingId: uuid('listing_id').notNull().references(() => listings.id, { onDelete: 'cascade' }),
    buyerId: uuid('buyer_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    sellerId: uuid('seller_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    status: varchar('status', { length: 24 }).notNull().default('agreed'),
    meetingPlace: varchar('meeting_place', { length: 180 }),
    meetingAt: timestamp('meeting_at', { withTimezone: true }),
    buyerCompletedAt: timestamp('buyer_completed_at', { withTimezone: true }),
    sellerCompletedAt: timestamp('seller_completed_at', { withTimezone: true }),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('marketplace_transactions_buyer_created_idx').on(t.buyerId, t.createdAt),
    index('marketplace_transactions_seller_created_idx').on(t.sellerId, t.createdAt),
    index('marketplace_transactions_status_updated_idx').on(t.status, t.updatedAt),
    check('marketplace_transactions_status_check', sql`${t.status} IN ('agreed', 'meeting_arranged', 'completed', 'cancelled')`),
    check('marketplace_transactions_participants_check', sql`${t.buyerId} <> ${t.sellerId}`),
  ],
);


export const userListingEvents = pgTable(
  'user_listing_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    listingId: uuid('listing_id').notNull().references(() => listings.id, { onDelete: 'cascade' }),
    eventType: varchar('event_type', { length: 16 }).notNull().default('view'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('user_listing_events_user_created_idx').on(t.userId, t.createdAt),
    index('user_listing_events_listing_created_idx').on(t.listingId, t.createdAt),
    check('user_listing_events_type_check', sql`${t.eventType} IN ('view')`),
  ],
);

// ============================================================
// EXPORTS
// ============================================================

// ============================================================
// PRODUCT REELS (SHORT PRODUCT VIDEOS)
// ============================================================

export const productReels = pgTable(
  'product_reels',
  {
    id: uuid('id').defaultRandom().primaryKey(),

    ownerId: uuid('owner_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),

    listingId: uuid('listing_id')
      .notNull()
      .references(() => listings.id, { onDelete: 'cascade' }),

    objectKey: varchar('object_key', { length: 500 }).notNull().unique(),

    caption: varchar('caption', { length: 180 }).notNull().default(''),

    status: varchar('status', { length: 16 }).notNull().default('published'),

    ...timestamps(),
  },
  (t) => [
    check('product_reels_status_check', sql`${t.status} IN ('published', 'hidden', 'removed')`),
    index('product_reels_feed_idx').on(t.status, t.createdAt),
    index('product_reels_owner_created_idx').on(t.ownerId, t.createdAt),
    index('product_reels_listing_idx').on(t.listingId),
  ],
);


// ============================================================
// REELS ENGAGEMENT (LIKES, VIEWS, COMMENTS, SAVES, FOLLOWS)
// ============================================================

export const productReelLikes = pgTable(
  'product_reel_likes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    reelId: uuid('reel_id').notNull().references(() => productReels.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('product_reel_likes_reel_user_unique').on(t.reelId, t.userId),
    index('product_reel_likes_user_created_idx').on(t.userId, t.createdAt),
  ],
);

export const productReelFavorites = pgTable(
  'product_reel_favorites',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    reelId: uuid('reel_id').notNull().references(() => productReels.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('product_reel_favorites_reel_user_unique').on(t.reelId, t.userId),
    index('product_reel_favorites_user_created_idx').on(t.userId, t.createdAt),
  ],
);

export const productReelViews = pgTable(
  'product_reel_views',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    reelId: uuid('reel_id').notNull().references(() => productReels.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
    visitorId: uuid('visitor_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('product_reel_views_reel_user_unique').on(t.reelId, t.userId).where(sql`${t.userId} IS NOT NULL`),
    uniqueIndex('product_reel_views_reel_visitor_unique').on(t.reelId, t.visitorId).where(sql`${t.userId} IS NULL AND ${t.visitorId} IS NOT NULL`),
    index('product_reel_views_reel_created_idx').on(t.reelId, t.createdAt),
    check('product_reel_views_viewer_check', sql`(${t.userId} IS NOT NULL AND ${t.visitorId} IS NULL) OR (${t.userId} IS NULL AND ${t.visitorId} IS NOT NULL)`),
  ],
);

export const productReelFeedback = pgTable(
  'product_reel_feedback',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    reelId: uuid('reel_id').notNull().references(() => productReels.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    feedbackType: varchar('feedback_type', { length: 32 }).notNull().default('not_interested'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('product_reel_feedback_user_reel_unique').on(t.userId, t.reelId),
    index('product_reel_feedback_user_created_idx').on(t.userId, t.createdAt),
    check('product_reel_feedback_type_check', sql`${t.feedbackType} IN ('not_interested')`),
  ],
);

export const productReelWatchEvents = pgTable(
  'product_reel_watch_events',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    sessionId: uuid('session_id').notNull().unique(),
    reelId: uuid('reel_id').notNull().references(() => productReels.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').references(() => users.id, { onDelete: 'cascade' }),
    watchDurationMs: integer('watch_duration_ms').notNull().default(0),
    completion: boolean('completion').notNull().default(false),
    skipped: boolean('skipped').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('product_reel_watch_events_reel_created_idx').on(t.reelId, t.createdAt),
    index('product_reel_watch_events_user_created_idx').on(t.userId, t.createdAt),
    check('product_reel_watch_events_duration_check', sql`${t.watchDurationMs} >= 0 AND ${t.watchDurationMs} <= 60000`),
  ],
);

export const productReelComments = pgTable(
  'product_reel_comments',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    reelId: uuid('reel_id').notNull().references(() => productReels.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    parentCommentId: uuid('parent_comment_id').references((): AnyPgColumn => productReelComments.id, { onDelete: 'cascade' }),
    body: varchar('body', { length: 500 }).notNull(),
    status: varchar('status', { length: 16 }).notNull().default('published'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('product_reel_comments_reel_created_idx').on(t.reelId, t.createdAt),
    index('product_reel_comments_user_created_idx').on(t.userId, t.createdAt),
    check('product_reel_comments_status_check', sql`${t.status} IN ('published', 'removed')`),
  ],
);

export const productReelCommentLikes = pgTable(
  'product_reel_comment_likes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    commentId: uuid('comment_id').notNull().references(() => productReelComments.id, { onDelete: 'cascade' }),
    userId: uuid('user_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('product_reel_comment_likes_comment_user_unique').on(t.commentId, t.userId),
    index('product_reel_comment_likes_user_created_idx').on(t.userId, t.createdAt),
  ],
);

export const userFollows = pgTable(
  'user_follows',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    followerId: uuid('follower_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    followingId: uuid('following_id').notNull().references(() => users.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('user_follows_pair_unique').on(t.followerId, t.followingId),
    index('user_follows_following_created_idx').on(t.followingId, t.createdAt),
    index('user_follows_follower_created_idx').on(t.followerId, t.createdAt),
    check('user_follows_no_self_check', sql`${t.followerId} <> ${t.followingId}`),
  ],
);

// Admin security: two-step sign-in and an append-only record of admin actions.
export const adminTwoFactor = pgTable('admin_two_factor', {
  authUserId: text('auth_user_id').primaryKey(),
  secretEncrypted: text('secret_encrypted').notNull(),
  confirmedAt: timestamp('confirmed_at', { withTimezone: true }),
  recoveryHashes: text('recovery_hashes').array().notNull().default(sql`'{}'::text[]`),
  lastUsedStep: integer('last_used_step'),
  failedAttempts: integer('failed_attempts').notNull().default(0),
  lockedUntil: timestamp('locked_until', { withTimezone: true }),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const adminTwoFactorSessions = pgTable('admin_two_factor_sessions', {
  sessionId: text('session_id').primaryKey(),
  authUserId: text('auth_user_id').notNull(),
  expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
});

export const adminAuditLog = pgTable('admin_audit_log', {
  id: uuid('id').defaultRandom().primaryKey(),
  actorAuthUserId: text('actor_auth_user_id').notNull(),
  actorUsername: text('actor_username'),
  actorRole: text('actor_role').notNull(),
  action: text('action').notNull(),
  details: jsonb('details').notNull().default(sql`'{}'::jsonb`),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});
