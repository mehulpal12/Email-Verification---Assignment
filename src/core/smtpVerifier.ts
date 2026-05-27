import net from 'net';
import { VerificationOptions, VerificationSubResult } from '../types/email.types';
import {
  DEFAULT_SMTP_PORT,
  DEFAULT_SMTP_TIMEOUT,
  DEFAULT_HELO_DOMAIN,
  DEFAULT_SENDER_EMAIL,
} from '../utils/constants';

export interface SmtpVerificationResult {
  result: 'valid' | 'invalid' | 'unknown';
  subresult: VerificationSubResult;
  error: string | null;
}

const RESTRICTED_PROVIDERS = new Set([
  'gmail.com',
  'yahoo.com',
  'hotmail.com',
  'outlook.com',
  'icloud.com',
  'aol.com',
]);

/**
 * Parses the 3-digit SMTP status code from a server response string.
 */
export function parseSmtpCode(response: string): number {
  const cleanResponse = response.trim();
  const match = cleanResponse.match(/(?:^|\n)(\d{3})(?:\s|-|$)/);
  if (match) {
    return parseInt(match[1], 10);
  }
  const fallbackMatch = cleanResponse.match(/^(\d{3})/);
  if (fallbackMatch) {
    return parseInt(fallbackMatch[1], 10);
  }
  return 0;
}

/**
 * Raw TCP client wrapped in Promise state machine to communicate with SMTP servers.
 */
export class SmtpClient {
  private socket: net.Socket | null = null;
  private responseBuffer = '';
  private currentResolver: ((response: string) => void) | null = null;
  private currentRejecter: ((err: Error) => void) | null = null;
  private isClosed = false;

  constructor(
    private host: string,
    private port: number,
    private timeoutMs: number
  ) {}

  public async connect(): Promise<string> {
    return new Promise((resolve, reject) => {
      this.socket = net.createConnection({ host: this.host, port: this.port });
      this.socket.setTimeout(this.timeoutMs);

      this.currentResolver = resolve;
      this.currentRejecter = reject;

      this.socket.on('data', (data) => {
        this.responseBuffer += data.toString();
        if (this.hasCompleteResponse(this.responseBuffer)) {
          const response = this.responseBuffer;
          this.responseBuffer = '';
          this.resolvePromise(response);
        }
      });

      this.socket.on('error', (err) => {
        this.cleanup();
        this.rejectPromise(err);
      });

      this.socket.on('timeout', () => {
        this.cleanup();
        this.rejectPromise(new Error(`SMTP connection timeout of ${this.timeoutMs}ms exceeded`));
      });

      this.socket.on('close', () => {
        this.isClosed = true;
        this.cleanup();
        this.rejectPromise(new Error('SMTP connection closed by remote host'));
      });
    });
  }

  private resolvePromise(response: string): void {
    if (this.currentResolver) {
      const resolveFn = this.currentResolver;
      this.currentResolver = null;
      this.currentRejecter = null;
      resolveFn(response);
    }
  }

  private rejectPromise(err: Error): void {
    if (this.currentRejecter) {
      const rejectFn = this.currentRejecter;
      this.currentResolver = null;
      this.currentRejecter = null;
      rejectFn(err);
    }
  }

  /**
   * Helper to identify if the SMTP response buffer contains a complete message.
   * SMTP multi-line responses end with a line where the code is followed by a space (' ').
   */
  private hasCompleteResponse(buffer: string): boolean {
    const splitLines = buffer.split(/\r?\n/);
    if (splitLines[splitLines.length - 1] === '') {
      splitLines.pop();
    }
    if (splitLines.length === 0) return false;

    const lastLine = splitLines[splitLines.length - 1];
    if (lastLine.length < 4) return false;

    const code = lastLine.substring(0, 3);
    const separator = lastLine.charAt(3);

    return /^\d{3}$/.test(code) && separator === ' ';
  }

  public async sendCommand(cmd: string): Promise<string> {
    if (this.isClosed || !this.socket) {
      throw new Error('Socket is closed');
    }

    return new Promise((resolve, reject) => {
      this.currentResolver = resolve;
      this.currentRejecter = reject;

      this.socket!.write(cmd + '\r\n', (err) => {
        if (err) {
          this.cleanup();
          this.rejectPromise(err);
        }
      });
    });
  }

  public cleanup(): void {
    if (this.socket) {
      this.socket.destroy();
      this.socket = null;
    }
  }
}

/**
 * Checks if target mailbox exists by establishing SMTP connection to the domain's MX servers.
 */
export async function verifySmtpMailbox(
  mxRecords: string[],
  email: string,
  options: VerificationOptions = {}
): Promise<SmtpVerificationResult> {
  const timeoutMs = options.smtpTimeout ?? DEFAULT_SMTP_TIMEOUT;
  const senderEmail = options.senderEmail ?? DEFAULT_SENDER_EMAIL;
  const heloDomain = options.heloDomain ?? DEFAULT_HELO_DOMAIN;
  const checkCatchAll = options.checkCatchAll ?? false;

  if (mxRecords.length === 0) {
    return {
      result: 'invalid',
      subresult: 'no_mx_records',
      error: 'No MX records found',
    };
  }

  const parts = email.split('@');
  const domain = parts[1].toLowerCase();

  let lastError: any = null;
  let connectionRefused = false;
  let connectionTimeout = false;

  for (const mxServer of mxRecords) {
    const client = new SmtpClient(mxServer, DEFAULT_SMTP_PORT, timeoutMs);
    try {
      // Step 1: Connect and wait for 220 banner
      await client.connect();

      // Step 2: EHLO / HELO
      let heloResp = await client.sendCommand(`EHLO ${heloDomain}`);
      let heloCode = parseSmtpCode(heloResp);
      if (heloCode !== 250) {
        heloResp = await client.sendCommand(`HELO ${heloDomain}`);
        heloCode = parseSmtpCode(heloResp);
      }

      // Step 3: MAIL FROM
      const mailFromResp = await client.sendCommand(`MAIL FROM:<${senderEmail}>`);
      const mailFromCode = parseSmtpCode(mailFromResp);
      if (mailFromCode !== 250) {
        throw new Error(`MAIL FROM rejected by SMTP server: ${mailFromResp.trim()}`);
      }

      // Step 4: Optional Catch-All Verification
      let isCatchAll = false;
      if (checkCatchAll) {
        // Send to a random long string at the target domain
        const randomString = `verify_catchall_${Math.random().toString(36).substring(2, 10)}`;
        const catchAllResp = await client.sendCommand(`RCPT TO:<${randomString}@${domain}>`);
        const catchAllCode = parseSmtpCode(catchAllResp);
        if (catchAllCode === 250) {
          isCatchAll = true;
        }
      }

      // Step 5: RCPT TO (actual target)
      const rcptResp = await client.sendCommand(`RCPT TO:<${email}>`);
      const rcptCode = parseSmtpCode(rcptResp);

      // Step 6: QUIT
      try {
        await client.sendCommand('QUIT');
      } catch {
        // Ignore failure during QUIT
      }
      client.cleanup();

      // Step 7: Parse SMTP response code mapping
      if (isCatchAll) {
        return {
          result: 'unknown',
          subresult: 'catch_all_detected',
          error: 'Catch-all domain detected',
        };
      }

      if (rcptCode === 250) {
        return {
          result: 'valid',
          subresult: 'mailbox_exists',
          error: null,
        };
      } else if (
        rcptCode === 550 ||
        rcptCode === 551 ||
        rcptCode === 552 ||
        rcptCode === 553 ||
        rcptCode === 554
      ) {
        // Check if it's a restricted provider where 550 is ambiguous
        if (RESTRICTED_PROVIDERS.has(domain)) {
          return {
            result: 'unknown',
            subresult: 'provider_restricted',
            error: `SMTP verification returned ${rcptCode} but is ambiguous for restricted provider: ${domain}`,
          };
        }
        return {
          result: 'invalid',
          subresult: 'mailbox_does_not_exist',
          error: `Mailbox does not exist (SMTP ${rcptCode})`,
        };
      } else if (rcptCode === 450 || rcptCode === 451 || rcptCode === 452 || rcptCode === 421) {
        return {
          result: 'unknown',
          subresult: 'temporary_failure',
          error: `Greylisting, rate limit, or temporary delivery failure (SMTP ${rcptCode})`,
        };
      } else {
        return {
          result: 'unknown',
          subresult: 'unknown_error',
          error: `Unexpected SMTP response code: ${rcptCode}`,
        };
      }
    } catch (err: any) {
      client.cleanup();
      lastError = err;

      // If it's a restricted provider, any connection/probing failure is mapped to provider_restricted
      if (RESTRICTED_PROVIDERS.has(domain)) {
        return {
          result: 'unknown',
          subresult: 'provider_restricted',
          error: `SMTP verification blocked by provider: ${err.message}`,
        };
      }

      if (err.code === 'ECONNREFUSED') {
        connectionRefused = true;
      }
      if (err.message && err.message.includes('timeout')) {
        connectionTimeout = true;
      }
      // Fallback: try the next MX record if available
    }
  }

  // Handle failure if none of the MX records could verify
  if (connectionTimeout) {
    return {
      result: 'unknown',
      subresult: 'smtp_timeout',
      error: lastError?.message || 'SMTP Connection Timeout',
    };
  }

  if (connectionRefused) {
    return {
      result: 'unknown',
      subresult: 'smtp_connection_failed',
      error: `SMTP Connection Refused on port 25 for all MX servers: ${lastError?.message || 'ECONNREFUSED'}`,
    };
  }

  return {
    result: 'unknown',
    subresult: 'smtp_connection_failed',
    error: lastError?.message || 'Failed to verify SMTP mailbox',
  };
}
