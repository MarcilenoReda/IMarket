import type { Address } from '@prisma/client';
import bcrypt from 'bcryptjs';
import type {
  AddressInput,
  ChangeEmailInput,
  UpdateProfileInput,
} from '../../shared/schemas/user.js';
import type { AddressDTO } from '../../shared/types.js';
import { Errors } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import { sessionUserSelect, toSessionUser } from '../serializers/user.js';

export async function updateProfile(userId: string, input: UpdateProfileInput) {
  const user = await prisma.user.update({
    where: { id: userId },
    data: {
      name: input.name,
      phone: input.phone ?? null,
      bio: input.bio ?? null,
      avatarUrl: input.avatarUrl ?? null,
    },
    select: sessionUserSelect,
  });
  return toSessionUser(user);
}

/** Changing the login email requires re-entering the current password. */
export async function changeEmail(userId: string, input: ChangeEmailInput) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: { passwordHash: true, email: true },
  });
  if (!user || !(await bcrypt.compare(input.currentPassword, user.passwordHash))) {
    throw Errors.validation({ currentPassword: ['Current password is incorrect.'] });
  }
  const email = input.email.toLowerCase();
  if (email === user.email)
    throw Errors.validation({ email: ['This is already your email address.'] });
  const taken = await prisma.user.findFirst({
    where: { email: { equals: email, mode: 'insensitive' }, NOT: { id: userId } },
    select: { id: true },
  });
  if (taken) throw Errors.validation({ email: ['An account with this email already exists.'] });
  const updated = await prisma.user.update({
    where: { id: userId },
    data: { email },
    select: sessionUserSelect,
  });
  return toSessionUser(updated);
}

const toAddressDTO = (a: Address): AddressDTO => ({
  id: a.id,
  label: a.label,
  fullName: a.fullName,
  phone: a.phone,
  line1: a.line1,
  line2: a.line2,
  city: a.city,
  province: a.province,
  postalCode: a.postalCode,
  country: a.country,
  isDefault: a.isDefault,
});

export async function listAddresses(userId: string) {
  const rows = await prisma.address.findMany({
    where: { userId },
    orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
  });
  return rows.map(toAddressDTO);
}

type ParsedAddress = Omit<AddressInput, 'country' | 'isDefault'> & {
  country: string;
  isDefault: boolean;
};

export async function createAddress(userId: string, input: ParsedAddress) {
  return prisma.$transaction(async (tx) => {
    const count = await tx.address.count({ where: { userId } });
    if (count >= 10) throw Errors.badRequest('You can save up to 10 addresses.', 'ADDRESS_LIMIT');
    const isDefault = input.isDefault || count === 0;
    if (isDefault) await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });
    const a = await tx.address.create({
      data: { ...input, line2: input.line2 ?? null, isDefault, userId },
    });
    return toAddressDTO(a);
  });
}

export async function updateAddress(userId: string, id: string, input: ParsedAddress) {
  const existing = await prisma.address.findFirst({ where: { id, userId } });
  if (!existing) throw Errors.notFound('Address');
  return prisma.$transaction(async (tx) => {
    if (input.isDefault)
      await tx.address.updateMany({
        where: { userId, id: { not: id } },
        data: { isDefault: false },
      });
    const a = await tx.address.update({
      where: { id },
      data: {
        ...input,
        line2: input.line2 ?? null,
        isDefault: input.isDefault || existing.isDefault,
      },
    });
    return toAddressDTO(a);
  });
}

export async function deleteAddress(userId: string, id: string) {
  const existing = await prisma.address.findFirst({ where: { id, userId } });
  if (!existing) throw Errors.notFound('Address');
  await prisma.$transaction(async (tx) => {
    await tx.address.delete({ where: { id } });
    if (existing.isDefault) {
      const next = await tx.address.findFirst({ where: { userId }, orderBy: { createdAt: 'asc' } });
      if (next) await tx.address.update({ where: { id: next.id }, data: { isDefault: true } });
    }
  });
}
