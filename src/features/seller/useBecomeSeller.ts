import { useNavigate } from 'react-router';
import { useQueryClient } from '@tanstack/react-query';
import type { BecomeSellerInput } from '@shared/schemas/user';
import { useAuth } from '@/features/auth/AuthProvider';
import { accountService } from '@/services/account';
import { useToast } from '@/components/ui';

export function useBecomeSeller() {
  const { setUser } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();
  return async (values: BecomeSellerInput) => {
    const user = await accountService.becomeSeller(values);
    setUser(user);
    void qc.invalidateQueries({ queryKey: ['seller'] });
    toast.success('Your store is open', 'Add your first product to start selling.');
    navigate('/seller/products/new');
  };
}
