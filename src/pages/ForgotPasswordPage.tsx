import { useState } from 'react';
import { Link } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { MailCheck } from 'lucide-react';
import { forgotPasswordSchema, type ForgotPasswordInput } from '@shared/schemas/auth';
import { errorMessage } from '@/lib/api';
import { usePageMeta } from '@/lib/seo';
import { authService } from '@/services/auth';
import { AuthCard, FormAlert } from '@/features/auth/AuthCard';
import { Button, Field, Input } from '@/components/ui';

export default function ForgotPasswordPage() {
  usePageMeta({ title: 'Forgot password' });
  const [sent, setSent] = useState<{ message: string; devResetUrl?: string } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ForgotPasswordInput>({ resolver: zodResolver(forgotPasswordSchema) });

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      setSent(await authService.forgotPassword(values));
    } catch (err) {
      setFormError(errorMessage(err));
    }
  });

  return (
    <AuthCard
      title="Reset your password"
      description="Enter your email and we'll send you a link to choose a new password."
      footer={
        <Link to="/login" className="text-primary font-medium hover:underline">
          Back to sign in
        </Link>
      }
    >
      {sent ? (
        <div className="space-y-4" role="status">
          <div className="bg-success-soft text-success flex items-start gap-3 rounded-lg p-4 text-sm">
            <MailCheck className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
            <p>{sent.message}</p>
          </div>
          {sent.devResetUrl && (
            <div className="border-border-strong rounded-lg border border-dashed p-4 text-sm">
              <p className="font-medium">Development mode</p>
              <p className="text-muted mt-1">
                No email provider is configured, so the reset link is shown here instead of being
                emailed. This never happens in production.
              </p>
              <a
                href={sent.devResetUrl}
                className="text-primary mt-2 inline-block font-medium break-all hover:underline"
              >
                Open reset link
              </a>
            </div>
          )}
        </div>
      ) : (
        <>
          <FormAlert message={formError} />
          <form onSubmit={onSubmit} noValidate className="space-y-4">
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
            <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
              Send reset link
            </Button>
          </form>
        </>
      )}
    </AuthCard>
  );
}
