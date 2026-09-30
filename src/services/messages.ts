import { api } from '@/lib/api';
import type { ConversationDTO, MessageDTO } from '@shared/types';

export const messageService = {
  list: () => api.get<ConversationDTO[]>('/messages'),
  unread: () => api.get<{ count: number }>('/messages/unread-count').then((r) => r.count),
  thread: (id: string) => api.get<MessageDTO[]>(`/messages/${id}`),
  start: (productId: string, body: string) =>
    api.post<{ id: string }>('/messages', { productId, body }),
  send: (id: string, body: string) => api.post<MessageDTO>(`/messages/${id}`, { body }),
};
