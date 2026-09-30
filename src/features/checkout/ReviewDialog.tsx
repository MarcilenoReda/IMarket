import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { errorMessage } from '@/lib/api';
import { orderService } from '@/services/shop';
import { Button, Field, Modal, StarInput, Textarea, useToast } from '@/components/ui';

export function ReviewDialog({
  item,
  onClose,
}: {
  item: { id: string; productTitle: string; productId: string } | null;
  onClose: () => void;
}) {
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [error, setError] = useState<string | null>(null);
  const qc = useQueryClient();
  const toast = useToast();
  const submit = useMutation({
    mutationFn: () =>
      orderService.review({ orderItemId: item!.id, rating, comment: comment || undefined }),
    onSuccess: () => {
      toast.success('Thanks for your review');
      void qc.invalidateQueries({ queryKey: ['orders'] });
      void qc.invalidateQueries({ queryKey: ['products'] });
      void qc.invalidateQueries({ queryKey: ['sellers'] });
      setRating(0);
      setComment('');
      onClose();
    },
    onError: (err) => setError(errorMessage(err)),
  });
  return (
    <Modal
      open={Boolean(item)}
      onClose={onClose}
      title="Write a review"
      description={item?.productTitle}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            loading={submit.isPending}
            onClick={() =>
              rating ? (setError(null), submit.mutate()) : setError('Choose a star rating.')
            }
          >
            Submit review
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        <Field label="Your rating" htmlFor="review-rating" error={error ?? undefined} required>
          <StarInput id="review-rating" value={rating} onChange={setRating} />
        </Field>
        <Field
          label="Comment (optional)"
          htmlFor="review-comment"
          hint="What did you like? How was the seller?"
        >
          <Textarea
            id="review-comment"
            rows={4}
            maxLength={2000}
            value={comment}
            onChange={(e) => setComment(e.target.value)}
          />
        </Field>
      </div>
    </Modal>
  );
}
