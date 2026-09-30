import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router';
import { errorMessage } from '@/lib/api';
import { qk } from '@/lib/queryClient';
import { useAuth } from '@/features/auth/AuthProvider';
import { useToast } from '@/components/ui';
import { cartService } from '@/services/shop';

export function useCart() {
  const { user } = useAuth();
  return useQuery({
    queryKey: qk.cart,
    queryFn: cartService.get,
    enabled: Boolean(user),
    staleTime: 15_000,
  });
}

export function useCartMutations() {
  const qc = useQueryClient();
  const toast = useToast();
  const onError = (err: unknown) => toast.error('Cart not updated', errorMessage(err));
  const setCart = (data: Awaited<ReturnType<typeof cartService.get>>) =>
    qc.setQueryData(qk.cart, data);

  return {
    update: useMutation({
      mutationFn: ({ itemId, quantity }: { itemId: string; quantity: number }) =>
        cartService.update(itemId, quantity),
      onSuccess: setCart,
      onError,
    }),
    remove: useMutation({
      mutationFn: (itemId: string) => cartService.remove(itemId),
      onSuccess: (data) => {
        setCart(data);
        toast.success('Removed from cart');
      },
      onError,
    }),
    clear: useMutation({
      mutationFn: cartService.clear,
      onSuccess: (data) => {
        setCart(data);
        toast.success('Cart cleared');
      },
      onError,
    }),
  };
}

/** Add-to-cart that sends anonymous visitors to login first. */
export function useAddToCart() {
  const qc = useQueryClient();
  const toast = useToast();
  const { user } = useAuth();
  const navigate = useNavigate();
  const mutation = useMutation({
    mutationFn: ({
      productId,
      quantity,
    }: {
      productId: string;
      quantity: number;
      buyNow?: boolean;
    }) => cartService.add({ productId, quantity }),
    onSuccess: (cart, vars) => {
      qc.setQueryData(qk.cart, cart);
      if (vars.buyNow) navigate('/checkout');
      else
        toast.success('Added to cart', undefined, {
          label: 'View cart',
          onClick: () => navigate('/cart'),
        });
    },
    onError: (err) => toast.error('Could not add to cart', errorMessage(err)),
  });
  return {
    ...mutation,
    add: (productId: string, quantity = 1, buyNow = false) => {
      if (!user) {
        navigate(`/login?next=${encodeURIComponent(window.location.pathname)}`);
        return;
      }
      mutation.mutate({ productId, quantity, buyNow });
    },
  };
}
