import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { errorMessage } from '@/lib/api';
import { Button, Field, Modal, Textarea, useToast } from '@/components/ui';
import { messageService } from '@/services/messages';

export function ContactSellerDialog({
  open,
  onClose,
  productId,
  storeName,
  productTitle,
}: {
  open: boolean;
  onClose: () => void;
  productId: string;
  storeName: string;
  productTitle: string;
}) {
  const [body, setBody] = useState(`Hi! Is "${productTitle}" still available?`);
  const [error, setError] = useState<string | null>(null);
  const toast = useToast();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const send = useMutation({
    mutationFn: () => messageService.start(productId, body.trim()),
    onSuccess: ({ id }) => {
      toast.success('Message sent', `${storeName} will reply in your inbox.`);
      void qc.invalidateQueries({ queryKey: ['messages'] });
      onClose();
      navigate(`/messages/${id}`);
    },
    onError: (err) => setError(errorMessage(err)),
  });
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Message ${storeName}`}
      description="Ask about condition, meet-up or delivery. Keep payments on MarketHub."
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={() => (body.trim() ? send.mutate() : setError('Write a message.'))}
            loading={send.isPending}
          >
            Send message
          </Button>
        </>
      }
    >
      <Field label="Message" htmlFor="contact-body" error={error ?? undefined}>
        <Textarea
          id="contact-body"
          value={body}
          maxLength={2000}
          onChange={(e) => setBody(e.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby="contact-body-msg"
        />
      </Field>
    </Modal>
  );
}
