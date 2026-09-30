import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Search, Users } from 'lucide-react';
import { ROLES, USER_STATUSES, type Role, type UserStatus } from '@shared/constants';
import type { AdminUserDTO } from '@shared/types';
import { errorMessage } from '@/lib/api';
import { formatDate, formatDateTime } from '@/lib/format';
import { qk } from '@/lib/queryClient';
import { useSearchParamInput } from '@/hooks/useSearchParamInput';
import { useAuth } from '@/features/auth/AuthProvider';
import { adminService } from '@/services/admin';
import {
  Avatar,
  Badge,
  Button,
  EmptyState,
  ErrorState,
  Input,
  Modal,
  Pagination,
  Select,
  Skeleton,
  Table,
  TableSkeleton,
  TBody,
  TD,
  TH,
  THead,
  TR,
  useToast,
} from '@/components/ui';
import { PageHeader } from '@/layouts/DashboardLayout';

const statusTone = (s: UserStatus) =>
  s === 'ACTIVE' ? 'success' : s === 'RESTRICTED' ? 'warning' : 'danger';
const roleTone = (r: Role) => (r === 'ADMIN' ? 'danger' : r === 'SELLER' ? 'primary' : 'neutral');

function UserDetail({ userId, onClose }: { userId: string | null; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const { user: me } = useAuth();
  const detail = useQuery({
    queryKey: qk.admin.user(userId ?? ''),
    queryFn: () => adminService.user(userId!),
    enabled: Boolean(userId),
  });
  const onDone = (msg: string) => (d: Awaited<ReturnType<typeof adminService.user>>) => {
    qc.setQueryData(qk.admin.user(d.id), d);
    void qc.invalidateQueries({ queryKey: ['admin', 'users'] });
    toast.success(msg);
  };
  const setStatus = useMutation({
    mutationFn: (s: UserStatus) => adminService.setUserStatus(userId!, s),
    onSuccess: onDone('User status updated'),
    onError: (e) => toast.error('Not updated', errorMessage(e)),
  });
  const promote = useMutation({
    mutationFn: () => adminService.promote(userId!),
    onSuccess: onDone('User promoted to seller'),
    onError: (e) => toast.error('Not promoted', errorMessage(e)),
  });
  const u = detail.data;
  const self = u?.id === me?.id;
  return (
    <Modal open={Boolean(userId)} onClose={onClose} title="User details" size="lg">
      {!u ? (
        <div className="space-y-3">
          <Skeleton className="h-16" />
          <Skeleton className="h-32" />
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex items-center gap-4">
            <Avatar name={u.name} src={u.avatarUrl} size="lg" />
            <div className="min-w-0">
              <p className="text-lg font-semibold">{u.name}</p>
              <p className="text-muted truncate text-sm">
                {u.email}
                {u.phone && ` · ${u.phone}`}
              </p>
              <div className="mt-1 flex gap-2">
                <Badge tone={roleTone(u.role)}>{u.role.toLowerCase()}</Badge>
                <Badge tone={statusTone(u.status)}>{u.status.toLowerCase()}</Badge>
              </div>
            </div>
          </div>
          {u.bio && <p className="text-muted text-sm">{u.bio}</p>}
          <dl className="bg-surface-2 grid grid-cols-2 gap-3 rounded-xl p-4 text-sm sm:grid-cols-4">
            <div>
              <dt className="text-muted">Orders</dt>
              <dd className="tabular font-semibold">{u.counts.orders}</dd>
            </div>
            <div>
              <dt className="text-muted">Reviews</dt>
              <dd className="tabular font-semibold">{u.counts.reviews}</dd>
            </div>
            <div>
              <dt className="text-muted">Favorites</dt>
              <dd className="tabular font-semibold">{u.counts.favorites}</dd>
            </div>
            <div>
              <dt className="text-muted">Sessions</dt>
              <dd className="tabular font-semibold">{u.counts.sessions}</dd>
            </div>
          </dl>
          <dl className="grid gap-2 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted">Joined</dt>
              <dd>{formatDateTime(u.createdAt)}</dd>
            </div>
            <div>
              <dt className="text-muted">Last sign-in</dt>
              <dd>{u.lastLoginAt ? formatDateTime(u.lastLoginAt) : 'Never'}</dd>
            </div>
            {u.sellerProfile && (
              <div>
                <dt className="text-muted">Store</dt>
                <dd>
                  {u.sellerProfile.storeName} · {u.sellerProfile.productCount} products
                </dd>
              </div>
            )}
            {u.addresses.length > 0 && (
              <div>
                <dt className="text-muted">Addresses</dt>
                <dd>{u.addresses.map((a) => `${a.label} (${a.city})`).join(', ')}</dd>
              </div>
            )}
          </dl>
          {self ? (
            <p className="text-muted text-sm">You can't change your own account here.</p>
          ) : (
            <div className="border-border flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <label htmlFor="user-status" className="mb-1.5 block text-sm font-medium">
                  Account status
                </label>
                <Select
                  id="user-status"
                  value={u.status}
                  disabled={setStatus.isPending || u.role === 'ADMIN'}
                  onChange={(e) => setStatus.mutate(e.target.value as UserStatus)}
                >
                  {USER_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s.charAt(0) + s.slice(1).toLowerCase()}
                    </option>
                  ))}
                </Select>
                <p className="text-muted mt-1 text-xs">
                  Restricted users can browse but not buy or sell. Suspended users can't sign in.
                </p>
              </div>
              {u.role === 'USER' && (
                <Button
                  variant="outline"
                  onClick={() => promote.mutate()}
                  loading={promote.isPending}
                >
                  Promote to seller
                </Button>
              )}
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

export function AdminUsersView({ fixedRole }: { fixedRole?: Role }) {
  const [params, setParams] = useSearchParams();
  const role =
    fixedRole ??
    ((ROLES as readonly string[]).includes(params.get('role') ?? '')
      ? (params.get('role') as Role)
      : undefined);
  const status = (USER_STATUSES as readonly string[]).includes(params.get('status') ?? '')
    ? (params.get('status') as UserStatus)
    : undefined;
  const page = Math.max(1, Number(params.get('page')) || 1);
  const [search, setSearch] = useSearchParamInput('q');
  const [selected, setSelected] = useState<string | null>(null);
  const set = (patch: Record<string, string | undefined>) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (!('page' in patch)) next.delete('page');
    setParams(next, { replace: true });
  };
  const filters = { role, status, page, q: params.get('q') ?? undefined };
  const users = useQuery({
    queryKey: qk.admin.users(filters),
    queryFn: () => adminService.users(filters),
    placeholderData: keepPreviousData,
  });

  const row = (u: AdminUserDTO) => (
    <TR key={u.id} className="cursor-pointer" onClick={() => setSelected(u.id)}>
      <TD>
        <div className="flex items-center gap-3">
          <Avatar name={u.name} src={u.avatarUrl} size="sm" />
          <div className="min-w-0">
            <button
              type="button"
              className="block max-w-[14rem] truncate text-left font-medium hover:underline"
              onClick={(e) => {
                e.stopPropagation();
                setSelected(u.id);
              }}
            >
              {u.name}
            </button>
            <span className="text-muted block max-w-[14rem] truncate text-xs">{u.email}</span>
          </div>
        </div>
      </TD>
      <TD>
        <Badge tone={roleTone(u.role)}>{u.role.toLowerCase()}</Badge>
      </TD>
      <TD>
        <Badge tone={statusTone(u.status)}>{u.status.toLowerCase()}</Badge>
      </TD>
      {fixedRole === 'SELLER' ? (
        <TD>
          <span className="block max-w-[12rem] truncate">{u.sellerProfile?.storeName}</span>
        </TD>
      ) : (
        <TD className="tabular">{u.orderCount}</TD>
      )}
      {fixedRole === 'SELLER' && <TD className="tabular">{u.sellerProfile?.productCount ?? 0}</TD>}
      <TD className="text-muted whitespace-nowrap">{formatDate(u.createdAt)}</TD>
    </TR>
  );

  return (
    <>
      <div className="mb-4 flex flex-col gap-2 sm:flex-row">
        <div className="flex-1">
          <label htmlFor="au-search" className="sr-only">
            Search users
          </label>
          <Input
            id="au-search"
            type="search"
            placeholder={
              fixedRole === 'SELLER' ? 'Search by name, email or store' : 'Search by name or email'
            }
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            leftIcon={<Search className="size-4" />}
          />
        </div>
        <div className="grid grid-cols-2 gap-2 sm:flex">
          {!fixedRole && (
            <>
              <label htmlFor="au-role" className="sr-only">
                Role
              </label>
              <Select
                id="au-role"
                value={role ?? ''}
                onChange={(e) => set({ role: e.target.value || undefined })}
              >
                <option value="">All roles</option>
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r.charAt(0) + r.slice(1).toLowerCase()}
                  </option>
                ))}
              </Select>
            </>
          )}
          <label htmlFor="au-status" className="sr-only">
            Status
          </label>
          <Select
            id="au-status"
            value={status ?? ''}
            onChange={(e) => set({ status: e.target.value || undefined })}
          >
            <option value="">All statuses</option>
            {USER_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s.charAt(0) + s.slice(1).toLowerCase()}
              </option>
            ))}
          </Select>
        </div>
      </div>
      {users.isError ? (
        <ErrorState error={users.error} onRetry={() => users.refetch()} />
      ) : !users.data ? (
        <TableSkeleton rows={8} cols={5} />
      ) : users.data.items.length === 0 ? (
        <EmptyState
          icon={<Users />}
          title="No users found"
          description="Try a different search or filter."
        />
      ) : (
        <div className={users.isFetching ? 'opacity-60' : undefined}>
          <Table>
            <THead>
              <tr>
                <TH>User</TH>
                <TH>Role</TH>
                <TH>Status</TH>
                {fixedRole === 'SELLER' ? (
                  <>
                    <TH>Store</TH>
                    <TH>Products</TH>
                  </>
                ) : (
                  <TH>Orders</TH>
                )}
                <TH>Joined</TH>
              </tr>
            </THead>
            <TBody>{users.data.items.map(row)}</TBody>
          </Table>
          <Pagination
            className="mt-6"
            meta={users.data.meta}
            onPageChange={(n) => set({ page: String(n) })}
          />
        </div>
      )}
      <UserDetail userId={selected} onClose={() => setSelected(null)} />
    </>
  );
}

export default function AdminUsersPage() {
  return (
    <>
      <PageHeader title="Users" description="Search accounts, review activity and manage access." />
      <AdminUsersView />
    </>
  );
}

export function AdminSellersPage() {
  return (
    <>
      <PageHeader title="Sellers" description="Every account with an open store." />
      <AdminUsersView fixedRole="SELLER" />
    </>
  );
}
