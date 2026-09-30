import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  changeEmailSchema,
  updateProfileSchema,
  type ChangeEmailInput,
  type UpdateProfileInput,
} from '@shared/schemas/user';
import { applyServerErrors } from '@/lib/forms';
import { formatMonthYear } from '@/lib/format';
import { useAuth } from '@/features/auth/AuthProvider';
import { accountService } from '@/services/account';
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardHeader,
  Field,
  Input,
  Textarea,
  useToast,
} from '@/components/ui';
import { PageHeader } from '@/layouts/DashboardLayout';
import { FormAlert } from '@/features/auth/AuthCard';
import { PasswordInput } from '@/features/auth/PasswordInput';
import { ImageUploadButton } from '@/features/account/ImageUploadButton';

function EmailForm() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<ChangeEmailInput>({
    resolver: zodResolver(changeEmailSchema),
    defaultValues: { email: user!.email, currentPassword: '' },
  });
  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const u = await accountService.changeEmail(values);
      setUser(u);
      reset({ email: u.email, currentPassword: '' });
      toast.success('Email updated', `You'll sign in with ${u.email} from now on.`);
    } catch (err) {
      setFormError(applyServerErrors(err, setError, ['email', 'currentPassword']));
    }
  });
  return (
    <Card>
      <CardHeader title="Email address" description="Used to sign in and for order updates." />
      <form onSubmit={onSubmit} noValidate className="space-y-4 p-5">
        <FormAlert message={formError} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Email" htmlFor="email" error={errors.email?.message}>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              aria-invalid={Boolean(errors.email)}
              aria-describedby="email-msg"
              {...register('email')}
            />
          </Field>
          <Field
            label="Current password"
            htmlFor="email-password"
            error={errors.currentPassword?.message}
            hint="Required to change your email"
          >
            <PasswordInput
              id="email-password"
              autoComplete="current-password"
              aria-invalid={Boolean(errors.currentPassword)}
              aria-describedby="email-password-msg"
              {...register('currentPassword')}
            />
          </Field>
        </div>
        <div className="flex justify-end">
          <Button type="submit" loading={isSubmitting} disabled={!isDirty}>
            Update email
          </Button>
        </div>
      </form>
    </Card>
  );
}

export default function ProfilePage() {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    setValue,
    watch,
    reset,
    formState: { errors, isSubmitting, isDirty },
  } = useForm<UpdateProfileInput>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: {
      name: user!.name,
      phone: user!.phone ?? '',
      bio: user!.bio ?? '',
      avatarUrl: user!.avatarUrl ?? '',
    },
  });
  const avatarUrl = watch('avatarUrl');
  const name = watch('name');

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const u = await accountService.updateProfile(values);
      setUser(u);
      reset({ name: u.name, phone: u.phone ?? '', bio: u.bio ?? '', avatarUrl: u.avatarUrl ?? '' });
      toast.success('Profile saved');
    } catch (err) {
      setFormError(applyServerErrors(err, setError, ['name', 'phone', 'bio', 'avatarUrl']));
    }
  });

  return (
    <>
      <PageHeader
        title="Profile"
        description={
          <>
            Member since {formatMonthYear(user!.createdAt)} ·{' '}
            <Badge tone="primary">{user!.role.toLowerCase()}</Badge>
          </>
        }
      />
      <div className="space-y-6">
        <Card>
          <CardHeader
            title="Personal details"
            description="Your name and photo appear on reviews and messages."
          />
          <form onSubmit={onSubmit} noValidate className="space-y-5 p-5">
            <FormAlert message={formError} />
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <Avatar name={name || user!.name} src={avatarUrl || null} size="xl" />
              <div className="flex-1 space-y-2">
                <div className="flex flex-wrap gap-2">
                  <ImageUploadButton
                    onUploaded={([url]) => url && setValue('avatarUrl', url, { shouldDirty: true })}
                  >
                    Upload photo
                  </ImageUploadButton>
                  {avatarUrl && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setValue('avatarUrl', '', { shouldDirty: true })}
                    >
                      Remove
                    </Button>
                  )}
                </div>
                <Field
                  label="Or paste an image URL"
                  htmlFor="avatarUrl"
                  error={errors.avatarUrl?.message}
                >
                  <Input
                    id="avatarUrl"
                    placeholder="https://…"
                    aria-invalid={Boolean(errors.avatarUrl)}
                    aria-describedby="avatarUrl-msg"
                    {...register('avatarUrl')}
                  />
                </Field>
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name" htmlFor="name" error={errors.name?.message} required>
                <Input
                  id="name"
                  autoComplete="name"
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby="name-msg"
                  {...register('name')}
                />
              </Field>
              <Field label="Phone" htmlFor="phone" error={errors.phone?.message}>
                <Input
                  id="phone"
                  type="tel"
                  autoComplete="tel"
                  placeholder="+63 9xx xxx xxxx"
                  aria-invalid={Boolean(errors.phone)}
                  aria-describedby="phone-msg"
                  {...register('phone')}
                />
              </Field>
            </div>
            <Field
              label="Bio"
              htmlFor="bio"
              error={errors.bio?.message}
              hint="Up to 500 characters"
            >
              <Textarea
                id="bio"
                rows={3}
                maxLength={500}
                aria-invalid={Boolean(errors.bio)}
                aria-describedby="bio-msg"
                {...register('bio')}
              />
            </Field>
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" disabled={!isDirty} onClick={() => reset()}>
                Discard
              </Button>
              <Button type="submit" loading={isSubmitting} disabled={!isDirty}>
                Save changes
              </Button>
            </div>
          </form>
        </Card>
        <EmailForm />
      </div>
    </>
  );
}
