import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Laptop, LogOut, Smartphone } from 'lucide-react';
import { changePasswordSchema, type ChangePasswordInput } from '@shared/schemas/auth';
import { errorMessage } from '@/lib/api';
import { applyServerErrors } from '@/lib/forms';
import { timeAgo } from '@/lib/format';
import { authService } from '@/services/auth';
import { Badge, Button, Card, CardHeader, Field, Skeleton, useToast } from '@/components/ui';
import { PageHeader } from '@/layouts/DashboardLayout';
import { FormAlert } from '@/features/auth/AuthCard';
import { PasswordInput, PasswordRules } from '@/features/auth/PasswordInput';

function describeAgent(ua: string | null) {
  if (!ua) return 'Unknown device';
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /Chrome\//.test(ua)
      ? 'Chrome'
      : /Firefox\//.test(ua)
        ? 'Firefox'
        : /Safari\//.test(ua)
          ? 'Safari'
          : 'Browser';
  const os = /Android/.test(ua)
    ? 'Android'
    : /iPhone|iPad/.test(ua)
      ? 'iOS'
      : /Windows/.test(ua)
        ? 'Windows'
        : /Mac OS/.test(ua)
          ? 'macOS'
          : /Linux/.test(ua)
            ? 'Linux'
            : 'Unknown OS';
  return `${browser} on ${os}`;
}

export default function SecurityPage() {
  const toast = useToast();
  const qc = useQueryClient();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    reset,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordInput>({ resolver: zodResolver(changePasswordSchema) });
  const sessions = useQuery({ queryKey: ['auth', 'sessions'], queryFn: authService.sessions });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await authService.changePassword(values);
      reset({ currentPassword: '', newPassword: '', confirmPassword: '' });
      toast.success('Password changed', 'Other devices have been signed out.');
      void qc.invalidateQueries({ queryKey: ['auth', 'sessions'] });
    } catch (err) {
      setFormError(
        applyServerErrors(err, setError, ['currentPassword', 'newPassword', 'confirmPassword']),
      );
    }
  });

  const revoke = useMutation({
    mutationFn: authService.revokeSession,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['auth', 'sessions'] });
      toast.success('Device signed out');
    },
    onError: (err) => toast.error('Could not sign out device', errorMessage(err)),
  });
  const revokeOthers = useMutation({
    mutationFn: authService.revokeOthers,
    onSuccess: (r) => {
      void qc.invalidateQueries({ queryKey: ['auth', 'sessions'] });
      toast.success(`Signed out ${r.revoked} other ${r.revoked === 1 ? 'device' : 'devices'}`);
    },
    onError: (err) => toast.error('Could not sign out devices', errorMessage(err)),
  });

  const others = sessions.data?.filter((s) => !s.current).length ?? 0;

  return (
    <>
      <PageHeader title="Security" description="Manage your password and signed-in devices." />
      <div className="space-y-6">
        <Card>
          <CardHeader
            title="Change password"
            description="Changing your password signs out all other devices."
          />
          <form onSubmit={onSubmit} noValidate className="space-y-4 p-5">
            <FormAlert message={formError} />
            <Field
              label="Current password"
              htmlFor="currentPassword"
              error={errors.currentPassword?.message}
            >
              <PasswordInput
                id="currentPassword"
                autoComplete="current-password"
                aria-invalid={Boolean(errors.currentPassword)}
                aria-describedby="currentPassword-msg"
                {...register('currentPassword')}
              />
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="New password" htmlFor="newPassword" error={errors.newPassword?.message}>
                <PasswordInput
                  id="newPassword"
                  autoComplete="new-password"
                  aria-invalid={Boolean(errors.newPassword)}
                  aria-describedby="newPassword-msg"
                  {...register('newPassword')}
                />
                <PasswordRules value={watch('newPassword') ?? ''} />
              </Field>
              <Field
                label="Confirm new password"
                htmlFor="confirmPassword"
                error={errors.confirmPassword?.message}
              >
                <PasswordInput
                  id="confirmPassword"
                  autoComplete="new-password"
                  aria-invalid={Boolean(errors.confirmPassword)}
                  aria-describedby="confirmPassword-msg"
                  {...register('confirmPassword')}
                />
              </Field>
            </div>
            <div className="flex justify-end">
              <Button type="submit" loading={isSubmitting}>
                Update password
              </Button>
            </div>
          </form>
        </Card>

        <Card>
          <CardHeader
            title="Active sessions"
            description="Devices currently signed in to your account."
            action={
              others > 0 ? (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => revokeOthers.mutate()}
                  loading={revokeOthers.isPending}
                >
                  Sign out others
                </Button>
              ) : undefined
            }
          />
          {!sessions.data ? (
            <div className="space-y-3 p-5">
              <Skeleton className="h-12" />
              <Skeleton className="h-12" />
            </div>
          ) : (
            <ul className="divide-border divide-y">
              {sessions.data.map((s) => {
                const mobile = /Mobile|Android|iPhone/.test(s.userAgent ?? '');
                const Icon = mobile ? Smartphone : Laptop;
                return (
                  <li key={s.id} className="flex items-center gap-4 px-5 py-4">
                    <Icon className="text-muted size-5 shrink-0" aria-hidden="true" />
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
                        {describeAgent(s.userAgent)}{' '}
                        {s.current && <Badge tone="success">This device</Badge>}
                      </p>
                      <p className="text-muted text-xs">
                        {s.ipAddress ?? 'Unknown IP'} · active {timeAgo(s.lastUsedAt)}
                      </p>
                    </div>
                    {!s.current && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => revoke.mutate(s.id)}
                        loading={revoke.isPending && revoke.variables === s.id}
                        leftIcon={<LogOut className="size-4" />}
                      >
                        Sign out
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </Card>
      </div>
    </>
  );
}
