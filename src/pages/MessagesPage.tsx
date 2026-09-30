import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, MessageCircle, Send } from 'lucide-react';
import type { ConversationDTO, MessageDTO } from '@shared/types';
import { errorMessage } from '@/lib/api';
import { cn } from '@/lib/cn';
import { formatDateTime, timeAgo } from '@/lib/format';
import { qk } from '@/lib/queryClient';
import { usePageMeta } from '@/lib/seo';
import { useAuth } from '@/features/auth/AuthProvider';
import { messageService } from '@/services/messages';
import { Avatar, Button, EmptyState, ErrorState, Skeleton, useToast } from '@/components/ui';

function counterpart(c: ConversationDTO, userId: string) {
  return c.buyer.id === userId
    ? { name: c.seller.storeName, avatarUrl: null, role: 'Seller' }
    : { name: c.buyer.name, avatarUrl: c.buyer.avatarUrl, role: 'Buyer' };
}

function ConversationList({
  items,
  activeId,
  userId,
}: {
  items: ConversationDTO[];
  activeId?: string;
  userId: string;
}) {
  return (
    <ul className="divide-border divide-y">
      {items.map((c) => {
        const other = counterpart(c, userId);
        return (
          <li key={c.id}>
            <Link
              to={`/messages/${c.id}`}
              aria-current={c.id === activeId ? 'page' : undefined}
              className={cn(
                'hover:bg-surface-2 flex gap-3 px-4 py-3.5 transition-colors',
                c.id === activeId && 'bg-primary-soft/50',
              )}
            >
              <Avatar name={other.name} src={other.avatarUrl} size="md" />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p
                    className={cn(
                      'truncate text-sm',
                      c.unreadCount ? 'font-semibold' : 'font-medium',
                    )}
                  >
                    {other.name}
                  </p>
                  <span className="text-faint shrink-0 text-xs">{timeAgo(c.lastMessageAt)}</span>
                </div>
                <p className="text-muted truncate text-xs">{c.product.title}</p>
                <p
                  className={cn(
                    'mt-0.5 truncate text-sm',
                    c.unreadCount ? 'text-text' : 'text-muted',
                  )}
                >
                  {c.lastMessage
                    ? `${c.lastMessage.senderId === userId ? 'You: ' : ''}${c.lastMessage.body}`
                    : 'No messages yet'}
                </p>
              </div>
              {c.unreadCount > 0 && (
                <span
                  className="bg-primary text-primary-fg mt-1 flex size-5 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold"
                  aria-label={`${c.unreadCount} unread`}
                >
                  {c.unreadCount}
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function Thread({ conversation, userId }: { conversation: ConversationDTO; userId: string }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [body, setBody] = useState('');
  const endRef = useRef<HTMLDivElement>(null);
  // Short polling keeps the thread fresh without a persistent server (Vercel-friendly).
  const messages = useQuery({
    queryKey: qk.conversation(conversation.id),
    queryFn: () => messageService.thread(conversation.id),
    refetchInterval: 5000,
  });
  const send = useMutation({
    mutationFn: (text: string) => messageService.send(conversation.id, text),
    onSuccess: (m) => {
      qc.setQueryData<MessageDTO[]>(qk.conversation(conversation.id), (prev = []) => [...prev, m]);
      void qc.invalidateQueries({ queryKey: ['messages', 'list'] });
      setBody('');
    },
    onError: (e) => toast.error('Message not sent', errorMessage(e)),
  });
  useEffect(() => {
    endRef.current?.scrollIntoView({ block: 'end' });
    if (messages.data) {
      void qc.invalidateQueries({ queryKey: ['messages', 'list'] });
      void qc.invalidateQueries({ queryKey: ['messages', 'unread'] });
    }
  }, [messages.data?.length, qc, messages.data]);
  const other = counterpart(conversation, userId);
  const submit = () => {
    const t = body.trim();
    if (t) send.mutate(t);
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="border-border flex items-center gap-3 border-b px-4 py-3">
        <Link
          to="/messages"
          className="text-muted hover:bg-surface-2 rounded-md p-1.5 md:hidden"
          aria-label="Back to conversations"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <Avatar name={other.name} src={other.avatarUrl} size="sm" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold">
            {other.name} <span className="text-faint font-normal">· {other.role}</span>
          </p>
          <Link
            to={`/products/${conversation.product.id}`}
            className="text-primary block truncate text-xs hover:underline"
          >
            {conversation.product.title}
          </Link>
        </div>
        {conversation.product.image && (
          <img
            src={conversation.product.image}
            alt=""
            className="size-10 rounded-md object-cover"
          />
        )}
      </div>
      <div className="bg-bg flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
        {messages.isError ? (
          <ErrorState error={messages.error} onRetry={() => messages.refetch()} />
        ) : !messages.data ? (
          <div className="space-y-3">
            <Skeleton className="h-10 w-2/3" />
            <Skeleton className="ml-auto h-10 w-1/2" />
          </div>
        ) : (
          messages.data.map((m) => {
            const mine = m.senderId === userId;
            return (
              <div key={m.id} className={cn('flex', mine ? 'justify-end' : 'justify-start')}>
                <div
                  className={cn(
                    'max-w-[80%] rounded-2xl px-3.5 py-2 text-sm',
                    mine
                      ? 'bg-primary text-primary-fg rounded-br-md'
                      : 'border-border bg-surface rounded-bl-md border',
                  )}
                >
                  <p className="break-words whitespace-pre-line">{m.body}</p>
                  <time
                    className={cn(
                      'mt-1 block text-[11px]',
                      mine ? 'text-primary-fg/70' : 'text-faint',
                    )}
                    dateTime={m.createdAt}
                  >
                    {formatDateTime(m.createdAt)}
                  </time>
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>
      <form
        className="border-border flex items-end gap-2 border-t p-3"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <label htmlFor="msg-body" className="sr-only">
          Message
        </label>
        <textarea
          id="msg-body"
          rows={1}
          maxLength={2000}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              submit();
            }
          }}
          placeholder="Write a message…"
          className="border-border-strong bg-surface focus:border-primary focus:ring-primary/20 max-h-32 min-h-11 flex-1 resize-none rounded-xl border px-3.5 py-2.5 text-sm outline-none focus:ring-2"
        />
        <Button
          type="submit"
          size="icon"
          aria-label="Send message"
          loading={send.isPending}
          disabled={!body.trim()}
        >
          <Send className="size-4" />
        </Button>
      </form>
    </div>
  );
}

export default function MessagesPage() {
  const { id } = useParams();
  const { user } = useAuth();
  usePageMeta({ title: 'Messages', noIndex: true });
  const list = useQuery({
    queryKey: ['messages', 'list'],
    queryFn: messageService.list,
    refetchInterval: 15000,
  });
  const active = list.data?.find((c) => c.id === id);

  return (
    <div className="container-app py-6">
      <h1 className={cn('mb-4 text-2xl font-semibold', id && 'hidden md:block')}>Messages</h1>
      <div className="border-border bg-surface grid h-[calc(100dvh-13rem)] min-h-[420px] overflow-hidden rounded-2xl border md:h-[calc(100dvh-11rem)] md:grid-cols-[320px_1fr]">
        <aside
          className={cn('border-border min-h-0 overflow-y-auto border-r', id && 'hidden md:block')}
          aria-label="Conversations"
        >
          {list.isError ? (
            <ErrorState className="m-4" error={list.error} onRetry={() => list.refetch()} />
          ) : !list.data ? (
            <div className="space-y-3 p-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-16" />
              ))}
            </div>
          ) : list.data.length === 0 ? (
            <EmptyState
              className="m-4"
              icon={<MessageCircle />}
              title="No conversations"
              description="Message a seller from any product page."
            />
          ) : (
            <ConversationList items={list.data} activeId={id} userId={user!.id} />
          )}
        </aside>
        <section className={cn('min-h-0', !id && 'hidden md:block')}>
          {active ? (
            <Thread key={active.id} conversation={active} userId={user!.id} />
          ) : id && list.data ? (
            <EmptyState
              className="m-6"
              icon={<MessageCircle />}
              title="Conversation not found"
              action={
                <Link to="/messages" className="text-primary text-sm font-medium">
                  Back to inbox
                </Link>
              }
            />
          ) : (
            <div className="text-muted flex h-full items-center justify-center p-6 text-center text-sm">
              <div>
                <MessageCircle className="text-faint mx-auto size-8" aria-hidden="true" />
                <p className="mt-2">Select a conversation to read it.</p>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
