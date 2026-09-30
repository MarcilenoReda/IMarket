import { Prisma } from '@prisma/client';
import type { CategoryInput } from '../../shared/schemas/admin.js';
import { Errors } from '../lib/errors.js';
import { prisma } from '../lib/prisma.js';
import { toCategoryDTO } from '../serializers/product.js';
import { publicProductWhere } from './product.service.js';

export async function listCategories() {
  const rows = await prisma.category.findMany({
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    include: { _count: { select: { products: { where: publicProductWhere } } } },
  });
  return rows.map(toCategoryDTO);
}

function uniqueViolation(err: unknown) {
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
    const target = (err.meta?.target as string[] | undefined)?.join(', ') ?? 'field';
    return Errors.conflict(`A category with this ${target} already exists.`, 'CATEGORY_EXISTS');
  }
  return err;
}

type ParsedCategory = Omit<CategoryInput, 'sortOrder'> & { sortOrder: number };

export async function createCategory(input: ParsedCategory) {
  try {
    return toCategoryDTO(
      await prisma.category.create({
        data: { ...input, description: input.description ?? null, icon: input.icon ?? null },
      }),
    );
  } catch (err) {
    throw uniqueViolation(err);
  }
}

export async function updateCategory(id: string, input: ParsedCategory) {
  const existing = await prisma.category.findUnique({ where: { id } });
  if (!existing) throw Errors.notFound('Category');
  try {
    return toCategoryDTO(
      await prisma.category.update({
        where: { id },
        data: { ...input, description: input.description ?? null, icon: input.icon ?? null },
      }),
    );
  } catch (err) {
    throw uniqueViolation(err);
  }
}

export async function deleteCategory(id: string) {
  const category = await prisma.category.findUnique({
    where: { id },
    include: { _count: { select: { products: true } } },
  });
  if (!category) throw Errors.notFound('Category');
  if (category._count.products > 0) {
    throw Errors.conflict(
      `This category still has ${category._count.products} product(s). Move them to another category first.`,
      'CATEGORY_IN_USE',
    );
  }
  await prisma.category.delete({ where: { id } });
}
