import { Prisma } from '@prisma/client';

export type DecimalLike = Prisma.Decimal | number | string;

export const toNumber = (v: DecimalLike | null | undefined): number =>
  v === null || v === undefined ? 0 : Number(v);

export const decimal = (v: DecimalLike) => new Prisma.Decimal(v);

/** Round to 2 decimals using decimal arithmetic. */
export const roundMoney = (v: Prisma.Decimal) => v.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
