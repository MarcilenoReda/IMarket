import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { z } from 'zod';
import { FolderTree, Pencil, Plus, Trash2 } from 'lucide-react';
import { categorySchema, type CategoryInput } from '@shared/schemas/admin';
import type { CategoryDTO } from '@shared/types';
import { errorMessage } from '@/lib/api';
import { applyServerErrors } from '@/lib/forms';
import { qk } from '@/lib/queryClient';
import { adminService } from '@/services/admin';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Field,
  Input,
  Modal,
  Select,
  Table,
  TableSkeleton,
  TBody,
  TD,
  TH,
  THead,
  TR,
  useToast,
} from '@/components/ui';
import { CATEGORY_ICON_NAMES, CategoryIcon } from '@/components/product/CategoryIcon';
import { PageHeader } from '@/layouts/DashboardLayout';
import { FormAlert } from '@/features/auth/AuthCard';

const slugify = (s: string) =>
  s
    .toLowerCase()
    .trim()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

function CategoryForm({ category, onDone }: { category?: CategoryDTO; onDone: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    watch,
    formState: { errors, isSubmitting, dirtyFields },
  } = useForm<CategoryInput, unknown, z.output<typeof categorySchema>>({
    resolver: zodResolver(categorySchema),
    defaultValues: category
      ? {
          name: category.name,
          slug: category.slug,
          description: category.description ?? '',
          icon: category.icon ?? 'tag',
          sortOrder: category.sortOrder,
        }
      : { name: '', slug: '', description: '', icon: 'tag', sortOrder: 0 },
  });
  const icon = watch('icon');
  const nameField = register('name');
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={handleSubmit(async (v) => {
        setFormError(null);
        try {
          if (category) await adminService.updateCategory(category.id, v);
          else await adminService.createCategory(v);
          void qc.invalidateQueries({ queryKey: qk.categories });
          void qc.invalidateQueries({ queryKey: ['admin', 'categories'] });
          toast.success(category ? 'Category updated' : 'Category created');
          onDone();
        } catch (err) {
          setFormError(
            applyServerErrors(err, setError, ['name', 'slug', 'description', 'icon', 'sortOrder']),
          );
        }
      })}
    >
      <FormAlert message={formError} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Name" htmlFor="cat-name" error={errors.name?.message} required>
          <Input
            id="cat-name"
            aria-invalid={Boolean(errors.name)}
            aria-describedby="cat-name-msg"
            {...nameField}
            onChange={(e) => {
              void nameField.onChange(e);
              if (!category && !dirtyFields.slug) setValue('slug', slugify(e.target.value));
            }}
          />
        </Field>
        <Field
          label="Slug"
          htmlFor="cat-slug"
          error={errors.slug?.message}
          required
          hint="Used in URLs, e.g. /marketplace?category=slug"
        >
          <Input
            id="cat-slug"
            aria-invalid={Boolean(errors.slug)}
            aria-describedby="cat-slug-msg"
            {...register('slug')}
          />
        </Field>
      </div>
      <Field label="Description" htmlFor="cat-desc" error={errors.description?.message}>
        <Input id="cat-desc" maxLength={255} {...register('description')} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Icon" htmlFor="cat-icon" error={errors.icon?.message}>
          <div className="flex items-center gap-2">
            <span className="bg-primary-soft text-primary flex size-11 shrink-0 items-center justify-center rounded-lg">
              <CategoryIcon name={icon ?? null} className="size-5" />
            </span>
            <Select id="cat-icon" {...register('icon')}>
              {CATEGORY_ICON_NAMES.map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </Select>
          </div>
        </Field>
        <Field
          label="Sort order"
          htmlFor="cat-sort"
          error={errors.sortOrder?.message}
          hint="Lower numbers appear first"
        >
          <Input id="cat-sort" type="number" min={0} {...register('sortOrder')} />
        </Field>
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <Button variant="outline" onClick={onDone}>
          Cancel
        </Button>
        <Button type="submit" loading={isSubmitting}>
          {category ? 'Save changes' : 'Create category'}
        </Button>
      </div>
    </form>
  );
}

export default function AdminCategoriesPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const categories = useQuery({
    queryKey: ['admin', 'categories'],
    queryFn: adminService.categories,
  });
  const [editing, setEditing] = useState<CategoryDTO | 'new' | null>(null);
  const [deleting, setDeleting] = useState<CategoryDTO | null>(null);
  const remove = useMutation({
    mutationFn: (id: string) => adminService.deleteCategory(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['admin', 'categories'] });
      void qc.invalidateQueries({ queryKey: qk.categories });
      toast.success('Category deleted');
      setDeleting(null);
    },
    onError: (e) => {
      toast.error('Could not delete', errorMessage(e));
      setDeleting(null);
    },
  });
  return (
    <>
      <PageHeader
        title="Categories"
        description="Categories are stored in the database and shown across the marketplace."
        actions={
          <Button onClick={() => setEditing('new')} leftIcon={<Plus className="size-4" />}>
            New category
          </Button>
        }
      />
      {categories.isError ? (
        <ErrorState error={categories.error} onRetry={() => categories.refetch()} />
      ) : !categories.data ? (
        <TableSkeleton rows={8} cols={4} />
      ) : categories.data.length === 0 ? (
        <EmptyState
          icon={<FolderTree />}
          title="No categories"
          action={<Button onClick={() => setEditing('new')}>Create one</Button>}
        />
      ) : (
        <Table>
          <THead>
            <tr>
              <TH>Category</TH>
              <TH>Slug</TH>
              <TH>Products</TH>
              <TH>Order</TH>
              <TH className="text-right">
                <span className="sr-only">Actions</span>
              </TH>
            </tr>
          </THead>
          <TBody>
            {categories.data.map((c) => (
              <TR key={c.id}>
                <TD>
                  <div className="flex items-center gap-3">
                    <span className="bg-primary-soft text-primary flex size-9 shrink-0 items-center justify-center rounded-lg">
                      <CategoryIcon name={c.icon} className="size-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-medium">{c.name}</p>
                      {c.description && (
                        <p className="text-muted max-w-xs truncate text-xs">{c.description}</p>
                      )}
                    </div>
                  </div>
                </TD>
                <TD className="font-mono text-xs">{c.slug}</TD>
                <TD className="tabular">{c.productCount ?? 0}</TD>
                <TD className="tabular">{c.sortOrder}</TD>
                <TD className="text-right whitespace-nowrap">
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    aria-label={`Edit ${c.name}`}
                    onClick={() => setEditing(c)}
                  >
                    <Pencil className="size-4" />
                  </Button>
                  <Button
                    size="icon-sm"
                    variant="ghost"
                    className="text-danger"
                    aria-label={`Delete ${c.name}`}
                    onClick={() => setDeleting(c)}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </TD>
              </TR>
            ))}
          </TBody>
        </Table>
      )}
      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'New category' : 'Edit category'}
        size="lg"
      >
        {editing !== null && (
          <CategoryForm
            category={editing === 'new' ? undefined : editing}
            onDone={() => setEditing(null)}
          />
        )}
      </Modal>
      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
        loading={remove.isPending}
        title={`Delete “${deleting?.name}”?`}
        description="Categories that still contain products can't be deleted — move those products first."
        confirmLabel="Delete"
      />
    </>
  );
}
