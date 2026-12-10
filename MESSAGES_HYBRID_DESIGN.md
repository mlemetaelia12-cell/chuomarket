# ChuoBasket Messages — Hybrid Seller-Thread Design & Technical Plan

Status: **Design approved by product owner; implementation not started**
Decision date: 10 December 2026
Working branch: `docs/messages-hybrid-seller-thread`

## 1. Confirmed product decisions

| Area | Decision |
|---|---|
| Visual direction | Hybrid: familiar WhatsApp conversation flow + Instagram-style polish + ChuoBasket identity |
| Delivery strategy | Hybrid: adaptive polling now; realtime transport later |
| Conversation scope | One conversation per buyer–seller pair, even when they discuss multiple listings |
| Languages | English and Swahili |
| Primary clients | Mobile web/PWA first; Android TWA must work with the same responsive UI |

The important behaviour is: when a buyer contacts the same seller from another listing, ChuoBasket opens the existing buyer–seller conversation and attaches the new listing as another discussion context. It must not create a second inbox row.

## 2. Audit of the current implementation

The current code already provides a useful base:

- `message_conversations` stores one `listing_id` or one `wanted_product_offer_id` per conversation, enforced by a subject check.
- Unique indexes currently scope conversations to a listing + buyer, or a wanted offer + buyer. They do not enforce one thread per seller pair.
- `chat_messages` currently supports `text`, `image` and `product`; product shares refer to `shared_listing_id`.
- The chat thread reloads the entire conversation payload every 3 seconds. The inbox refreshes every 15 seconds.
- The conversation GET endpoint marks incoming messages read when the thread payload is fetched.
- The price-offer component has its own 7-second polling loop.
- Message image uploads use private R2 keys under `chat/{conversationId}/{userId}/...`.
- A message has `read_at`, but no separate `delivered_at` or client idempotency key. The UI currently shows one tick after the server saved the message and two ticks after it was read.
- `marketplace_transactions` is currently unique by `conversation_id`; `chat_price_offers` permits one pending offer per conversation. Both constraints conflict with a single thread discussing several products.

Relevant existing files:
- `src/components/messaging/messages-inbox.tsx`
- `src/components/messaging/chat-thread.tsx`
- `src/app/api/messages/conversations/route.ts`
- `src/app/api/messages/conversations/[id]/route.ts`
- `src/app/api/messages/conversations/[id]/messages/route.ts`
- `src/app/api/messages/conversations/[id]/images/route.ts`
- `src/app/api/messages/conversations/[id]/image/route.ts`
- `src/app/api/messages/conversations/[id]/price-offers/route.ts`
- `src/app/api/messages/conversations/[id]/transaction/route.ts`
- `src/db/schema.ts`

This is an architectural refactor, not just a UI refresh. Simply changing the unique index would leave product, transaction and price-offer behaviour ambiguous.

## 3. Proposed experience

### 3.1 Inbox

Use a clean, compact inbox with a light surface, ChuoBasket navy structure, and restrained yellow/pink accents. Retain familiar chat patterns without copying WhatsApp branding.

Each conversation row should show:
- Seller/buyer avatar or a generated initial fallback.
- Username and university (when available).
- Verification badge only when the server confirms the seller is verified.
- Latest message snippet, including clear labels for photo or product shares.
- Last-message time and unread count.
- A small latest-product thumbnail/title or a “+N products” indicator.
- Pinned/unread visual state without making every row look like an alert.

Controls:
- Search by username, university and product title.
- Tabs: All and Unread for the first release.
- Archived can be added after per-user archive state has been implemented; it must not be a decorative/non-working tab.
- Empty, loading, offline and error states with clear retry actions.

### 3.2 Conversation header and product contexts

The header identifies the other person, with a profile entry and overflow menu for Report, Block and Help. Do not display “Online”, “Typing” or “Last seen” until a real presence system exists.

Below the header, show a compact **Products discussed** strip. Every item is a context card/chip containing product image, title, current availability and price snapshot. Selecting an item opens its product-specific details and actions without starting another conversation.

The message timeline remains one continuous history for the pair. Product-linked events should carry a small context label so both participants understand which listing a message or offer relates to.

### 3.3 Composer and timeline

First release:
- Text messages with multiline input.
- Image upload with preview and private storage.
- Share one of the sender's published listings.
- Reply to a specific message (quote/preview).
- Timestamps and day separators.
- Copy text, retry failed outgoing messages, and clear attachment/upload progress.
- Product-specific action cards for price offers and transaction status.
- Voice notes with both quick hold-to-record and record-preview-send flows (see 3.4).

### 3.4 Voice notes — approved first-release feature

The product owner explicitly selected **both** interaction styles.

#### Mobile interaction

- A microphone button sits beside the composer.
- **Quick WhatsApp-style mode:** press and hold to start recording; release to send. Swipe left while holding to cancel. Slide/drag upward to lock hands-free recording; tap Stop to finish.
- **Preview-first mode:** tap the microphone to start recording, tap Stop, then listen to the recording before choosing Send or Delete.
- A locked recording shows elapsed time, waveform/level feedback, Stop and Cancel controls.
- The preview shows Play/Pause, elapsed/total duration, waveform progress, Send and Delete.
- Show a 2-minute maximum, a live timer and a clear duration/size limit. Stop automatically at the maximum and move to preview rather than silently sending.
- Ask for microphone permission only after a direct user gesture. If permission is denied or unavailable, explain how to enable it and keep text/image chat usable.
- Provide accessible tap-to-start/tap-to-stop controls for keyboard, switch control and assistive technology; hold gestures must not be the only way to record.

#### Desktop interaction

- A microphone button starts recording from the selected laptop/headset microphone.
- Stop opens a preview with Play, Delete and Send.
- Show an active recording indicator and elapsed time; do not rely on hover-only controls.
- Handle microphone selection/permission failures gracefully.
- Do not begin recording automatically when a conversation opens.

#### Voice-note bubble

- Sender/recipient bubble matching the existing chat palette.
- Play/Pause button, duration, progress and a compact waveform.
- Playback speed options: 1×, 1.5× and 2×.
- Timestamp and the same server-backed sent/delivered/read states as text messages.
- A failed upload remains visible with Retry and Delete; never discard the recorded Blob silently.
- Waveform samples are a lightweight visual aid, not a substitute for the audio file. If samples are not available, show a neutral waveform rather than blocking playback.

#### Recording and media constraints

- Use `navigator.mediaDevices.getUserMedia({ audio: true })` only after user action, then `MediaRecorder` for recording.
- Probe MIME types with `MediaRecorder.isTypeSupported()`; do not hardcode one recording format for every browser. Persist the exact recorder MIME type and matching extension, and send the server the actual media type reported by the recorder.
- Candidate formats should be selected at runtime (for example Opus/WebM where supported, or MP4/AAC where supported). Test sender-to-recipient playback on the supported browser/device matrix. Do not assume that a format accepted for recording is automatically playable by every other browser.
- Target a low audio bitrate (around 32–48 kbps where the browser supports the requested setting) to reduce student data usage. Treat the configured bitrate as a hint, not a guarantee.
- Enforce a maximum duration of 120 seconds and an upload size cap of 5 MB in both client and server. Reject zero-byte, malformed, unsupported or over-limit recordings.
- Release all microphone tracks immediately after stop, cancel, send completion, component unmount, route change or any recording failure.
- Stop or safely finalize recording when the page loses visibility, the device interrupts the microphone, or the OS revokes permission. Never leave the microphone active in the background.
- No automatic speech transcription in the first release; it adds processing, cost and a separate privacy purpose.

#### Voice-note permissions and privacy

- The browser requires HTTPS/secure context and user permission for microphone access.
- Audio is private media, stored in the configured private R2 bucket, never in the public bucket.
- Use per-thread/per-sender object keys, for example `chat/{threadId}/{senderId}/{voiceUuid}.{ext}`.
- The server validates thread membership, ownership of the uploaded object, MIME allowlist, duration metadata and file size before creating an audio message.
- Playback uses an authenticated endpoint that verifies the requesting user is a thread participant. Support HTTP Range requests for seeking and efficient playback, while keeping cache headers private/no-store.
- Do not expose permanent public R2 URLs or allow a client to fetch audio by guessing an object key.
- Apply rate limits and per-user storage quotas to audio uploads. Remove orphaned audio objects when an upload or message creation fails, and include audio objects in account deletion cleanup.
- Voice messages inherit report, block, retention and account-deletion policies for the containing thread.
- Do not claim end-to-end encryption unless separately implemented and reviewed.

### 3.5 Message status

Use truthful, server-backed states:
- Clock: queued locally / sending.
- One grey tick: accepted and stored by the server.
- Two grey ticks: delivered to the recipient's client.
- Two pink ticks: read by the recipient while the conversation is visible.

Do not label server acceptance as “delivered”. Implement `delivered_at` separately from `read_at`. Only mark a batch as delivered after the recipient client has successfully fetched and acknowledged the relevant message IDs. Only mark read when the thread is visible and the messages have entered the visible/read region.

## 4. Data model proposal

The existing schema treats a conversation as a listing-specific negotiation. The target model should separate the **person-to-person thread** from the **product/request context**.

### 4.1 `message_threads`

One row per pair of users:
- `id`
- `participant_low_id`, `participant_high_id` — normalized/sorted user IDs so the same two people cannot create duplicate threads by reversing roles.
- `created_at`, `updated_at`, optional `last_message_at`
- Unique index on `(participant_low_id, participant_high_id)`.
- Check that the participants differ.

The thread participants are neutral. A participant can be the buyer in one product context and the seller in another.

### 4.2 `message_thread_contexts`

One row for each listing or accepted wanted-product offer discussed in a thread:
- `id`, `thread_id`
- `context_type`: `listing` or `wanted_offer`
- `listing_id` nullable; `wanted_product_offer_id` nullable
- `buyer_id`, `seller_id` for that specific context
- `title_snapshot`, `price_snapshot_tsh`, `created_at`, `updated_at`
- Exactly one source reference is present.
- Unique constraints prevent attaching the same listing/offer twice to one thread.
- Product deletion should not erase the entire thread. Prefer retaining the context snapshot while nulling a deleted listing reference, subject to the final retention policy.

This table allows the UI to show many products in one conversation while preserving who was buyer/seller for each specific deal.

### 4.3 `chat_messages`

Extend messages with:
- `thread_id` for efficient thread timeline queries.
- `context_id` nullable to link a message to the currently selected product/request.
- `client_message_id` UUID and unique sender/client key for safe retries.
- `delivered_at`, `read_at`.
- `reply_to_message_id` nullable.
- Optional `edited_at` and `deleted_at` can be deferred.

Keep `shared_listing_id` as the reference for a product share, but use the context record for the actual negotiation/transaction scope.

### 4.4 Product-specific offers and transactions

- Add `context_id` to `chat_price_offers`; enforce one pending offer per context, not per whole thread.
- Add `context_id` to `marketplace_transactions`; enforce one transaction per relevant context/listing rather than one per whole thread.
- Keep each review tied to the relevant sold listing and eligible buyer.
- Wanted-product accepted offers must attach to the same pair thread and create a new `wanted_offer` context.

This prevents a price offer or completed handover for Product A from blocking or overwriting discussions about Product B in the same thread.

### 4.5 Per-user controls

Add separate records for user-specific state:
- `message_thread_user_state`: archived, muted, pinned and last-read cursor per thread/user.
- `message_blocks`: blocker, blocked user, created time, unique pair.
- Report records should optionally reference a thread and/or message ID.

Do not store a single `archived` boolean on the thread: archiving should affect only the person who chose it.

### 4.6 Voice message metadata and storage

Extend the message kind constraint to include `audio`. Add dedicated fields rather than reusing `image_url` or placing object keys in message text:
- `audio_object_key` — private R2 key only; never a public URL.
- `audio_mime_type` — exact validated media type returned by the recorder.
- `audio_duration_ms` — server-validated duration in milliseconds, capped at 120,000.
- `audio_size_bytes` — validated object size, capped at 5 MB.
- `audio_waveform` — optional compact JSON array of normalized peaks for display; cap the number of samples and validate the numeric range. Playback must still work when this field is null.
- Keep `client_message_id` and `delivered_at/read_at` from the main message design for idempotent delivery and receipts.

Do not persist the original raw microphone stream in a public object store or a user-visible URL. The database should contain only the private object key and validated metadata. Store the actual media bytes in private R2; use authenticated streaming/range reads for playback.

The upload lifecycle is: record locally → optional preview → upload private object → server verifies object metadata and participant access → create idempotent audio message → recipient fetches and acknowledges delivery. If message creation fails after the object upload, delete the orphan object or queue it for cleanup.

## 5. Safe migration from current conversations

Do not drop or rewrite existing chats in one destructive migration.

1. Create the new thread, context and alias structures first.
2. Backfill one context from each current conversation row using its listing or wanted-offer reference.
3. Create/get one normalized pair thread for each old buyer/seller pair.
4. Map every old conversation ID to its new thread ID in a `message_conversation_aliases` table.
5. Backfill messages, read state, price offers and transaction references to the new thread/context IDs.
6. Preserve old `/messages/{oldConversationId}` links by resolving aliases to the canonical thread. Existing notifications and saved links must not become dead links.
7. Reconcile duplicate conversations without losing messages or unread state. Preserve chronology by `created_at` + ID.
8. Validate counts before and after migration: conversations, messages, image object keys, price offers, transactions, notifications and unique participant pairs.
9. Run a read-only verification query and test on a preview database before applying production migration.
10. Keep rollback instructions and do not remove legacy columns/indexes until the new thread flow is stable.

The migration must preserve private R2 image keys or explicitly move them and update the database references. Do not make private chat images public during migration.

## 6. API design

Keep APIs versionable and avoid trusting participant IDs sent by the client.

| Endpoint | Responsibility |
|---|---|
| `POST /api/messages/threads` | Start/get the pair thread from a listing or accepted wanted offer; attach context atomically |
| `GET /api/messages/threads` | Cursor-paginated inbox, one row per participant pair |
| `GET /api/messages/threads/[threadId]` | Thread participants, contexts and summary |
| `GET /api/messages/threads/[threadId]/messages?after=...` | Fetch only new messages; support `before` for older history |
| `POST /api/messages/threads/[threadId]/messages` | Send text/image/audio/product-share/reply with context and idempotency key |
| `POST /api/messages/threads/[threadId]/audio` | Upload a recorded audio object to private storage; validate type, size and thread ownership |
| `GET /api/messages/threads/[threadId]/audio/[messageId]` | Authenticated private audio playback with HTTP Range support |
| `POST /api/messages/threads/[threadId]/delivered` | Acknowledge messages received by the client |
| `POST /api/messages/threads/[threadId]/read` | Mark visible messages as read |
| `POST /api/messages/threads/[threadId]/contexts` | Attach another listing or wanted-offer context after server-side authorization |
| `POST /api/messages/threads/[threadId]/report` | Report a thread or selected message |
| `POST /api/messages/threads/[threadId]/block` | Block the other participant |

Compatibility routes for the current `/api/messages/conversations/*` endpoints should remain during migration and delegate to the new service layer until old clients and links have been retired.

Every read/write must authenticate the user and verify thread membership on the server. For context actions, verify that the context belongs to the thread and that the current user is the relevant buyer/seller for that context. Return 404 for inaccessible thread IDs to reduce enumeration.

## 7. Hybrid delivery and polling

### Initial release: adaptive polling

- Active foreground chat: request only new messages every 5 seconds.
- Inbox: refresh the conversation summary every 20–30 seconds.
- Hidden/background tab: pause normal polling; rely on push notifications where available.
- On app focus, visibility restored or network reconnect: refresh immediately.
- On errors: exponential backoff (for example 5, 10, 20, then 30 seconds) with jitter; reset after success.
- Prevent overlapping requests and abort stale requests on route change.
- Load the newest 30–50 messages initially; fetch older messages only when the user scrolls upward.
- Keep the existing Web Push notifications for background alerts, but do not treat push as a guaranteed message transport.

Avoid returning the full 150-message history every few seconds. Use a stable cursor based on `created_at` plus message ID (or an opaque server cursor), so messages sharing a timestamp are not skipped.

### Sending and retries

- Add a client-generated UUID to each outgoing message.
- Render an optimistic pending bubble immediately.
- Server stores the UUID with a unique constraint per sender.
- Retry with the same UUID after a timeout; the server returns the original stored message instead of creating duplicates.
- Keep failed drafts visible with a Retry action; never silently discard text or photos.
- Update the thread's last-message summary from server-confirmed data.

### Later release: realtime

Keep the message service and UI independent of the transport. Later add a realtime adapter (SSE/WebSocket/managed database realtime provider selected after scale and cost review) that emits new-message, delivery/read receipt, thread-summary and product-context events. Retain polling as reconnect/fallback. Do not add a paid realtime dependency before the current polling implementation is measurable and stable.

## 8. Security, privacy and abuse protection

- Enforce participant access on every thread, message, image, context, transaction and price-offer endpoint.
- Keep chat images in private R2 storage. Use authenticated image retrieval or short-lived signed access, never permanent public URLs.
- Check MIME type, actual content, file size, image dimensions and ownership before accepting uploads.
- Rate-limit message send, image upload, new thread creation, reports and price offers.
- Apply a block in both directions for new messages and new context attachment; define a clear policy for existing history.
- Report actions should capture the relevant message/context, reporter, reason and timestamp; admin review must be permission-gated and audited.
- Do not reveal private thread content to admins by default. Any exceptional access for a legitimate report/support case must be limited, logged and governed by the published privacy policy.
- Do not claim end-to-end encryption unless a real E2EE protocol is implemented and independently reviewed.
- Add anti-spam controls for repeated identical messages, rapid new chats and abusive links.

## 9. Implementation phases

### Phase 0 — Baseline and tests
- Reproduce current chat send/receive, image upload, product share, unread counts, read ticks, price negotiation and transaction flows.
- Record API latency, polling request volume, failed sends and image access failures.
- Add automated tests for existing permissions before schema changes.

### Phase 1 — Thread/context data model
- Add the pair-level thread and product context tables.
- Add migration, backfill, alias handling and validation queries.
- Keep current UI reading legacy endpoints during this phase.

### Phase 2 — New service and APIs
- Implement safe get-or-create thread and attach-context operations.
- Add cursor-based message fetch, idempotent send, delivered/read acknowledgements.
- Scope price offers and marketplace transactions to product contexts.
- Add block/report endpoints and audit events.
- Add private voice upload, authenticated Range playback, audio metadata validation and orphan cleanup.

### Phase 3 — Hybrid UI
- Rebuild inbox rows around counterpart identity and latest message.
- Add product-context strip and context-aware transaction controls.
- Add message replies, optimistic send, retry states and accurate delivery/read ticks.
- Add both hold-to-record/slide-to-lock and stop-preview-send voice-note flows on mobile; add click-to-record/preview/send on desktop.
- Add audio bubbles, waveform/progress, playback speed and upload retry.
- Preserve compact, responsive layouts for mobile, PWA and desktop.

### Phase 4 — Reliability, rollout and retirement
- Test migration and old-link aliasing on preview/staging.
- Run two-account and multi-device tests for one pair discussing three or more products.
- Roll out behind a feature flag; compare error/latency metrics.
- Switch new chats to pair threads, then retire old endpoints only after compatibility checks.

## 10. Acceptance criteria

The feature is ready for production only when all are true:

1. Buyer A opens Product 1 from Seller B and creates a thread.
2. Buyer A opens Product 2 from the same Seller B; the exact same thread opens and Product 2 appears as another context.
3. Seller B sees one inbox row for Buyer A, not two.
4. Product-specific price offers and transaction states for Product 1 do not interfere with Product 2.
5. Both participants can share text, photos, voice notes and products across the same timeline.
6. The mobile quick mode supports hold-to-record, swipe-left cancel and slide-up lock; the preview-first mode supports stop, play, send and delete.
7. Desktop users can record, stop, preview, send and delete using a laptop/headset microphone.
8. Permission denial, unsupported recording formats, interrupted microphone, zero-byte audio, upload timeout and retry all have clear, safe outcomes.
9. A voice note is limited to 120 seconds and 5 MB; the server independently validates media type, size and duration.
10. Only thread participants can stream or seek private voice notes; HTTP Range playback works without exposing public storage URLs.
11. A retry after a simulated network timeout does not create duplicate messages or orphaned audio files.
12. Delivery and read ticks reflect server acknowledgements and actual visibility.
13. A third user cannot read, send to or fetch private images/audio from the thread by guessing its ID or object key.
14. Existing conversation URLs and notifications continue to open the correct migrated thread.
15. Inbox and active chat pause/reduce polling when hidden and recover immediately after reconnect.
16. English and Swahili UI, keyboard behaviour, safe areas, small screens and Android TWA are tested.
17. Reporting and blocking work, with admin actions access-controlled and logged.

## 11. Explicitly out of scope for first release

Voice/video calls, public online status, typing indicators, group chats, automatic voice transcription, end-to-end encryption claims, ephemeral messages and advanced reactions. These add privacy, moderation, performance and reliability requirements and should not delay a stable one-to-one marketplace chat.

## 12. Voice-note browser/device verification

The exact recording format must be chosen at runtime: check `MediaRecorder.isTypeSupported()`, then use the actual `recorder.mimeType` and corresponding file extension. Recording support and cross-browser playback are separate checks, so test at minimum:
- Android Chrome / installed ChuoBasket TWA.
- Desktop Chrome and Edge.
- Firefox if it remains in the supported browser matrix.
- Safari/iOS if ChuoBasket officially supports it.

Verify microphone permission, playback, seeking, volume and interruption behaviour on real devices. `getUserMedia()` requires a secure context and user permission; microphone capture must start only after an intentional user action. If a selected format cannot play on the supported recipient matrix, add a vetted server-side transcoding step rather than returning a broken player. Do not assume the Vercel request runtime can run a long-running media conversion; choose a dedicated worker/service only after assessing operational cost and privacy.

---

**Implementation rule:** Preserve current working messages and private media. Make the seller-pair thread a data-model upgrade, not a destructive rewrite. Voice notes are approved as a first-release capability but are not implemented yet. No production migration or release should happen until the preview migration, message count reconciliation, permissions tests, multi-product tests and cross-device audio tests pass.
