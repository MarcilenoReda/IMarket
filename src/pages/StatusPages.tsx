import { Compass, ShieldX } from 'lucide-react';
import { usePageMeta } from '@/lib/seo';
import { ButtonLink, EmptyState } from '@/components/ui';

export function NotFoundPage() {
  usePageMeta({ title: 'Page not found', noIndex: true });
  return (
    <div className="container-app py-20">
      <EmptyState
        icon={<Compass />}
        title="We couldn't find that page."
        description="The link may be broken or the page may have moved."
        action={
          <div className="flex gap-2">
            <ButtonLink to="/">Go home</ButtonLink>
            <ButtonLink to="/marketplace" variant="outline">
              Browse marketplace
            </ButtonLink>
          </div>
        }
      />
    </div>
  );
}

export function ForbiddenPage() {
  usePageMeta({ title: 'Access denied', noIndex: true });
  return (
    <div className="container-app py-20">
      <EmptyState
        icon={<ShieldX />}
        title="You don't have access to this page."
        description="If you think this is a mistake, sign in with a different account."
        action={<ButtonLink to="/">Go home</ButtonLink>}
      />
    </div>
  );
}
