import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { registerSchema, type RegisterInput } from '@shared/schemas/auth';
import { applyServerErrors } from '@/lib/forms';
import { usePageMeta } from '@/lib/seo';
import { useAuth } from '@/features/auth/AuthProvider';
import { AuthCard, FormAlert } from '@/features/auth/AuthCard';
import { PasswordInput, PasswordRules } from '@/features/auth/PasswordInput';
import { Button, Field, Input, useToast } from '@/components/ui';
import { safeNext } from './LoginPage';

export default function RegisterPage() {
  usePageMeta({
    title: 'Create account',
    description: 'Join MarketHub to buy and sell with people near you.',
  });
  const { register: signUp } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const toast = useToast();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<RegisterInput>({ resolver: zodResolver(registerSchema), mode: 'onTouched' });
  const password = watch('password') ?? '';

  const onSubmit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await signUp(values);
      toast.success('Account created', 'Welcome to MarketHub!');
      navigate(safeNext(params.get('next')), { replace: true });
    } catch (err) {
      setFormError(
        applyServerErrors(err, setError, ['name', 'email', 'password', 'confirmPassword']),
      );
    }
  });

  return (
    <AuthCard
      title="Create your account"
      description="It's free. Start buying right away, and open a store whenever you're ready."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="text-primary font-medium hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <FormAlert message={formError} />
      <form onSubmit={onSubmit} noValidate className="space-y-4">
        <Field label="Full name" htmlFor="name" error={errors.name?.message} required>
          <Input
            id="name"
            autoComplete="name"
            aria-invalid={Boolean(errors.name)}
            aria-describedby="name-msg"
            {...register('name')}
          />
        </Field>
        <Field label="Email" htmlFor="email" error={errors.email?.message} required>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            aria-invalid={Boolean(errors.email)}
            aria-describedby="email-msg"
            {...register('email')}
          />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password?.message} required>
          <PasswordInput
            id="password"
            autoComplete="new-password"
            aria-invalid={Boolean(errors.password)}
            aria-describedby="password-msg"
            {...register('password')}
          />
          <PasswordRules value={password} />
        </Field>
        <Field
          label="Confirm password"
          htmlFor="confirmPassword"
          error={errors.confirmPassword?.message}
          required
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
          Create account
        </Button>
      </form>
    </AuthCard>
  );
}
