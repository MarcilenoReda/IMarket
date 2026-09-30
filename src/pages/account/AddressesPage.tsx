import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MapPin, Pencil, Plus, Star, Trash2 } from 'lucide-react';
import type { AddressDTO } from '@shared/types';
import { errorMessage } from '@/lib/api';
import { qk } from '@/lib/queryClient';
import { accountService } from '@/services/account';
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Modal,
  Skeleton,
  useToast,
} from '@/components/ui';
import { PageHeader } from '@/layouts/DashboardLayout';
import { AddressForm, AddressText } from '@/features/account/AddressForm';

export default function AddressesPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const addresses = useQuery({ queryKey: qk.addresses, queryFn: accountService.addresses });
  const [editing, setEditing] = useState<AddressDTO | 'new' | null>(null);
  const [deleting, setDeleting] = useState<AddressDTO | null>(null);

  const remove = useMutation({
    mutationFn: (id: string) => accountService.deleteAddress(id),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.addresses });
      toast.success('Address deleted');
      setDeleting(null);
    },
    onError: (err) => toast.error('Could not delete address', errorMessage(err)),
  });
  const makeDefault = useMutation({
    mutationFn: (a: AddressDTO) =>
      accountService.updateAddress(a.id, { ...a, line2: a.line2 ?? undefined, isDefault: true }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: qk.addresses });
      toast.success('Default address updated');
    },
    onError: (err) => toast.error('Could not update address', errorMessage(err)),
  });

  return (
    <>
      <PageHeader
        title="Addresses"
        description="Saved shipping addresses for faster checkout."
        actions={
          <Button onClick={() => setEditing('new')} leftIcon={<Plus className="size-4" />}>
            Add address
          </Button>
        }
      />
      {addresses.isError ? (
        <ErrorState error={addresses.error} onRetry={() => addresses.refetch()} />
      ) : !addresses.data ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <Skeleton className="h-40 rounded-xl" />
          <Skeleton className="h-40 rounded-xl" />
        </div>
      ) : addresses.data.length === 0 ? (
        <EmptyState
          icon={<MapPin />}
          title="No saved addresses"
          description="Add one now so checkout takes seconds."
          action={<Button onClick={() => setEditing('new')}>Add address</Button>}
        />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {addresses.data.map((a) => (
            <li key={a.id}>
              <Card className="flex h-full flex-col p-5">
                <div className="mb-2 flex items-center gap-2">
                  <p className="font-semibold">{a.label}</p>
                  {a.isDefault && <Badge tone="primary">Default</Badge>}
                </div>
                <AddressText a={a} />
                <div className="mt-auto flex flex-wrap gap-1 pt-4">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setEditing(a)}
                    leftIcon={<Pencil className="size-3.5" />}
                  >
                    Edit
                  </Button>
                  {!a.isDefault && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => makeDefault.mutate(a)}
                      loading={makeDefault.isPending && makeDefault.variables?.id === a.id}
                      leftIcon={<Star className="size-3.5" />}
                    >
                      Set default
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="sm"
                    className="text-danger"
                    onClick={() => setDeleting(a)}
                    leftIcon={<Trash2 className="size-3.5" />}
                  >
                    Delete
                  </Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
      <Modal
        open={editing !== null}
        onClose={() => setEditing(null)}
        title={editing === 'new' ? 'Add address' : 'Edit address'}
        size="lg"
      >
        {editing !== null && (
          <AddressForm
            address={editing === 'new' ? undefined : editing}
            onCancel={() => setEditing(null)}
            onDone={() => setEditing(null)}
          />
        )}
      </Modal>
      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
        loading={remove.isPending}
        title="Delete this address?"
        description={deleting ? `${deleting.label} — ${deleting.line1}, ${deleting.city}` : ''}
        confirmLabel="Delete"
      />
    </>
  );
}
