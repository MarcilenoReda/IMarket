import { api } from '@/lib/api';
import type {
  AddressInput,
  BecomeSellerInput,
  ChangeEmailInput,
  UpdateProfileInput,
} from '@shared/schemas/user';
import type { AddressDTO, SessionUser, UploadResultDTO } from '@shared/types';

export const accountService = {
  updateProfile: (input: UpdateProfileInput) =>
    api.patch<{ user: SessionUser }>('/users/me', input).then((r) => r.user),
  changeEmail: (input: ChangeEmailInput) =>
    api.post<{ user: SessionUser }>('/users/me/email', input).then((r) => r.user),
  addresses: () => api.get<AddressDTO[]>('/users/me/addresses'),
  createAddress: (input: AddressInput) => api.post<AddressDTO>('/users/me/addresses', input),
  updateAddress: (id: string, input: AddressInput) =>
    api.patch<AddressDTO>(`/users/me/addresses/${id}`, input),
  deleteAddress: (id: string) => api.delete(`/users/me/addresses/${id}`),
  becomeSeller: (input: BecomeSellerInput) =>
    api.post<{ user: SessionUser }>('/users/me/become-seller', input).then((r) => r.user),
};

export const uploadService = {
  config: () =>
    api.get<{ enabled: boolean; provider: string | null; maxBytes: number; types: string[] }>(
      '/uploads/config',
    ),
  upload: (file: File) => {
    const form = new FormData();
    form.append('file', file);
    return api.upload<UploadResultDTO>('/uploads', form);
  },
};
