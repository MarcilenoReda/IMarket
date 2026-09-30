import { logger } from '../../lib/logger.js';

export interface EmailMessage {
  to: string;
  subject: string;
  text: string;
}

/** Swap this implementation for Resend, Postmark, SES, … in production. */
export interface EmailProvider {
  send(message: EmailMessage): Promise<void>;
}

class ConsoleEmailProvider implements EmailProvider {
  async send(message: EmailMessage) {
    logger.info('email (console provider — not actually sent)', { ...message });
  }
}

export const emailProvider: EmailProvider = new ConsoleEmailProvider();
