import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { resetPasswordSchema, type ResetPasswordInput } from '@shared/schemas/auth';
import { applyServerErrors } from '@/lib/forms';
import { usePageMeta } from '@/lib/seo';
import { authService } from '@/services/auth';
import { AuthCard, FormAlert } from '@/features/auth/AuthCard';
import { PasswordInput, PasswordRules } from '@/features/auth/PasswordInput';
import { Button, ButtonLink, Field, useToast } from '@/components/ui';

export default function ResetPasswordPage() {
  usePageMeta({ title: 'Choose a new password', noIndex: true });
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const navigate = useNavigate();
  const toast = useToast();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<ResetPasswordInput>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { token },
  });

  if (!token) {
    return (
      <AuthCard
        title="Invalid reset link"
        description="This link is missing its token. Request a new one to continue."
      >
        <ButtonLink to="/forgot-password" className="w-full">
          Request a new link
        </ButtonLink>
      </AuthCard>
    );
  }

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await authService.resetPassword(values);
      toast.success('Password updated', 'Sign in with your new password.');
      navigate('/login', { replace: true });
    } catch (err) {
      setFormError(applyServerErrors(err, setError, ['password', 'confirmPassword']));
    }
  });

  return (
    <AuthCard
      title="Choose a new password"
      description="For your security, all devices will be signed out."
      footer={
        <Link to="/login" className="text-primary font-medium hover:underline">
          Back to sign in
        </Link>
      }
    >
      <FormAlert message={formError} />
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <input type="hidden" {...register('token')} />
        <Field label="New password" htmlFor="password" error={errors.password?.message}>
          <PasswordInput
            id="password"
            autoComplete="new-password"
            aria-invalid={Boolean(errors.password)}
            aria-describedby="password-msg"
            {...register('password')}
          />
          <PasswordRules value={watch('password') ?? ''} />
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
        <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
          Update password
        </Button>
      </form>
    </AuthCard>
  );
}
