'use client';

import { MessageCircle } from 'lucide-react';
import { useLocale } from 'next-intl';
import { MessagesInbox } from '@/components/messaging/messages-inbox';
import { ChatThread } from '@/components/messaging/chat-thread';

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
    <main className="messages-workspace fixed inset-0 z-[65] flex min-h-0 w-full overflow-hidden bg-[#f5f7fa] pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
      <aside className={(activeConversationId ? 'hidden md:flex ' : 'flex ') + 'h-full w-full shrink-0 flex-col border-r border-slate-200 bg-white md:w-[340px] lg:w-[380px] xl:w-[410px]'}>
        <MessagesInbox viewerId={viewerId} />
      </aside>
      <section className={(activeConversationId ? 'flex ' : 'hidden md:flex ') + 'min-h-0 min-w-0 flex-1 flex-col bg-white'}>
        {activeConversationId ? (
          <ChatThread conversationId={activeConversationId} embedded />
        ) : (
          <div className="hidden h-full flex-col items-center justify-center bg-[#f7f9fc] text-center md:flex">
            <span className="flex size-16 items-center justify-center rounded-[22px] bg-white text-[#102d5b] shadow-sm"><MessageCircle className="size-7" /></span>
            <h2 className="mt-5 text-lg font-black text-[#102d5b]">{sw ? 'Chagua mazungumzo' : 'Select a conversation'}</h2>
            <p className="mt-2 max-w-xs text-xs leading-5 text-slate-500">{sw ? 'Chagua chat upande wa kushoto ili kuendelea kuwasiliana.' : 'Choose a chat on the left to continue your conversation.'}</p>
          </div>
        )}
      </section>
    </main>
  );
}
