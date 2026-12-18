'use client';

import { AudioLines, MessageCircle, Package, ShieldCheck } from 'lucide-react';
import { useLocale } from 'next-intl';
import { MessagesInbox } from '@/components/messaging/messages-inbox';
import { ChatThread } from '@/components/messaging/chat-thread';
import styles from './messages-workspace.module.css';

export function MessagesWorkspace({
  viewerId,
  activeConversationId,
}: {
  viewerId: string;
  activeConversationId: string | null;
}) {
  const locale = useLocale();
  const sw = locale === 'sw';

  return (
    <main className={styles.workspace + ' messages-workspace fixed inset-0 z-[65] flex min-h-0 w-full overflow-hidden pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]'}>
      <aside className={styles.inboxPane + (activeConversationId ? ' hidden md:flex' : ' flex') + ' h-full min-h-0 w-full shrink-0 flex-col border-r border-slate-200 bg-white'}>
        <MessagesInbox viewerId={viewerId} />
      </aside>
      <section className={styles.chatPane + (activeConversationId ? ' flex' : ' hidden md:flex') + ' min-h-0 min-w-0 flex-1 flex-col'}>
        {activeConversationId ? (
          <ChatThread conversationId={activeConversationId} embedded />
        ) : (
          <div
            aria-label={sw ? 'Karibu kwenye ChuoBasket Messages' : 'Welcome to ChuoBasket Messages'}
            className={styles.emptyState}
            role="region"
          >
            <div aria-hidden="true" className={styles.auroraLayer}>
              <span className={styles.auroraOne} />
              <span className={styles.auroraTwo} />
              <span className={styles.auroraThree} />
              <span className={styles.auroraGrain} />
            </div>

            <div className={styles.emptyContent}>
              <div aria-hidden="true" className={styles.visualStage}>
                <span className={styles.visualHalo} />
                <div className={styles.glassSculpture}>
                  <span className={styles.glassRingOne} />
                  <span className={styles.glassRingTwo} />
                  <span className={styles.glassCore} />
                  <span className={styles.glassOrb} />
                </div>
                <span className={styles.floatingChipOne}><MessageCircle /></span>
                <span className={styles.floatingChipTwo}><Package /></span>
                <span className={styles.floatingChipThree}><AudioLines /></span>
              </div>

              <p className={styles.eyebrow}>CHUOBASKET <span /> MESSAGES</p>
              <h2 className={styles.emptyTitle}>
                {sw ? 'Mazungumzo yako, kwa muonekano mpya.' : 'Your conversations, beautifully connected.'}
              </h2>
              <p className={styles.emptyDescription}>
                {sw
                  ? 'Chagua chat upande wa kushoto ili kuendelea ulipoishia.'
                  : 'Choose a conversation from your inbox to pick up right where you left off.'}
              </p>

              <div className={styles.featureRow}>
                <span><ShieldCheck />{sw ? 'Chats za faragha' : 'Private chats'}</span>
                <span><Package />{sw ? 'Kushiriki bidhaa' : 'Product sharing'}</span>
                <span><AudioLines />Voice notes</span>
              </div>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
