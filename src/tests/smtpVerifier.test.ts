import net from 'net';
import { verifySmtpMailbox } from '../core/smtpVerifier';

jest.mock('net');

describe('SMTP Verifier', () => {
  let mockSocket: any;
  let listeners: Record<string, Function> = {};

  beforeEach(() => {
    jest.clearAllMocks();
    listeners = {};

    mockSocket = {
      write: jest.fn((_cmd, callback) => {
        if (callback) {
          process.nextTick(() => callback());
        }
        return true;
      }),
      destroy: jest.fn(),
      setTimeout: jest.fn(),
      on: jest.fn((event: string, cb: Function) => {
        listeners[event] = cb;
        return mockSocket;
      }),
    };

    (net.createConnection as jest.Mock).mockReturnValue(mockSocket);
  });

  const nextTick = () => new Promise((resolve) => process.nextTick(resolve));

  function triggerData(data: string) {
    if (listeners['data']) {
      listeners['data'](Buffer.from(data));
    }
  }

  function triggerError(err: Error) {
    if (listeners['error']) {
      listeners['error'](err);
    }
  }

  function triggerTimeout() {
    if (listeners['timeout']) {
      listeners['timeout']();
    }
  }

  it('should return valid if SMTP returns 250 for RCPT TO', async () => {
    const promise = verifySmtpMailbox(['mx.example.com'], 'target@example.com');

    await nextTick();

    // Step 1: Banner greeting
    triggerData('220 mx.example.com ESMTP Postfix\r\n');
    await nextTick();

    // Step 2: EHLO response
    expect(mockSocket.write).toHaveBeenLastCalledWith('EHLO verify-service.com\r\n', expect.any(Function));
    triggerData('250-mx.example.com\r\n250-8BITMIME\r\n250 HELP\r\n');
    await nextTick();

    // Step 3: MAIL FROM response
    expect(mockSocket.write).toHaveBeenLastCalledWith('MAIL FROM:<verify@verify-service.com>\r\n', expect.any(Function));
    triggerData('250 2.1.0 Ok\r\n');
    await nextTick();

    // Step 4: RCPT TO response (success)
    expect(mockSocket.write).toHaveBeenLastCalledWith('RCPT TO:<target@example.com>\r\n', expect.any(Function));
    triggerData('250 2.1.5 Ok\r\n');
    await nextTick();

    // Step 5: QUIT response
    expect(mockSocket.write).toHaveBeenLastCalledWith('QUIT\r\n', expect.any(Function));
    triggerData('221 2.0.0 Bye\r\n');

    const res = await promise;
    expect(res.result).toBe('valid');
    expect(res.subresult).toBe('mailbox_exists');
    expect(res.error).toBeNull();
  });

  it('should return invalid if SMTP returns 550 for RCPT TO on an unrestricted domain', async () => {
    const promise = verifySmtpMailbox(['mx.example.com'], 'target@example.com');

    await nextTick();
    triggerData('220 mx.example.com ESMTP Postfix\r\n');
    await nextTick();

    triggerData('250-mx.example.com\r\n250 HELP\r\n');
    await nextTick();

    triggerData('250 2.1.0 Ok\r\n');
    await nextTick();

    triggerData('550 5.1.1 Mailbox unavailable\r\n');
    await nextTick();

    triggerData('221 Bye\r\n');

    const res = await promise;
    expect(res.result).toBe('invalid');
    expect(res.subresult).toBe('mailbox_does_not_exist');
    expect(res.error).toContain('SMTP 550');
  });

  it('should return unknown with provider_restricted if SMTP returns 550 on a restricted domain (Gmail)', async () => {
    const promise = verifySmtpMailbox(['gmail-smtp-in.l.google.com'], 'test@gmail.com');

    await nextTick();
    triggerData('220 mx.google.com ESMTP Postfix\r\n');
    await nextTick();

    triggerData('250-mx.google.com\r\n250 HELP\r\n');
    await nextTick();

    triggerData('250 2.1.0 Ok\r\n');
    await nextTick();

    triggerData('550 5.1.1 Mailbox unavailable\r\n');
    await nextTick();

    triggerData('221 Bye\r\n');

    const res = await promise;
    expect(res.result).toBe('unknown');
    expect(res.subresult).toBe('provider_restricted');
    expect(res.error).toContain('ambiguous for restricted provider');
  });

  it('should return unknown with temporary_failure if SMTP returns 450/451', async () => {
    const promise = verifySmtpMailbox(['mx.example.com'], 'target@example.com');

    await nextTick();
    triggerData('220 mx.example.com ESMTP Postfix\r\n');
    await nextTick();

    triggerData('250-mx.example.com\r\n250 HELP\r\n');
    await nextTick();

    triggerData('250 2.1.0 Ok\r\n');
    await nextTick();

    triggerData('451 4.7.1 Please try again later\r\n');
    await nextTick();

    triggerData('221 Bye\r\n');

    const res = await promise;
    expect(res.result).toBe('unknown');
    expect(res.subresult).toBe('temporary_failure');
    expect(res.error).toContain('SMTP 451');
  });

  it('should return unknown with temporary_failure if SMTP returns 421', async () => {
    const promise = verifySmtpMailbox(['mx.example.com'], 'target@example.com');

    await nextTick();
    triggerData('220 mx.example.com ESMTP Postfix\r\n');
    await nextTick();

    triggerData('250-mx.example.com\r\n250 HELP\r\n');
    await nextTick();

    triggerData('250 2.1.0 Ok\r\n');
    await nextTick();

    triggerData('421 4.3.0 Service unavailable\r\n');
    await nextTick();

    triggerData('221 Bye\r\n');

    const res = await promise;
    expect(res.result).toBe('unknown');
    expect(res.subresult).toBe('temporary_failure');
    expect(res.error).toContain('SMTP 421');
  });

  it('should return unknown with smtp_timeout if TCP connection times out', async () => {
    const promise = verifySmtpMailbox(['mx.example.com'], 'target@example.com');

    await nextTick();
    triggerTimeout();

    const res = await promise;
    expect(res.result).toBe('unknown');
    expect(res.subresult).toBe('smtp_timeout');
    expect(res.error).toContain('timeout');
  });

  it('should return unknown with smtp_connection_failed if connection is refused', async () => {
    const promise = verifySmtpMailbox(['mx.example.com'], 'target@example.com');

    await nextTick();
    const connError = new Error('Connect ECONNREFUSED');
    (connError as any).code = 'ECONNREFUSED';
    triggerError(connError);

    const res = await promise;
    expect(res.result).toBe('unknown');
    expect(res.subresult).toBe('smtp_connection_failed');
    expect(res.error).toContain('ECONNREFUSED');
  });

  it('should return provider_restricted if connection is refused on a restricted domain (Outlook)', async () => {
    const promise = verifySmtpMailbox(['mail.protection.outlook.com'], 'test@outlook.com');

    await nextTick();
    const connError = new Error('Connect ECONNREFUSED');
    (connError as any).code = 'ECONNREFUSED';
    triggerError(connError);

    const res = await promise;
    expect(res.result).toBe('unknown');
    expect(res.subresult).toBe('provider_restricted');
    expect(res.error).toContain('blocked by provider');
  });

  it('should detect catch-all domain when checkCatchAll is true', async () => {
    const promise = verifySmtpMailbox(['mx.example.com'], 'target@example.com', { checkCatchAll: true });

    await nextTick();
    // Greeting
    triggerData('220 mx.example.com ESMTP Postfix\r\n');
    await nextTick();

    // EHLO
    triggerData('250-mx.example.com\r\n250 HELP\r\n');
    await nextTick();

    // MAIL FROM
    triggerData('250 2.1.0 Ok\r\n');
    await nextTick();

    // RCPT TO for random catch-all test (should be triggered)
    expect(mockSocket.write).toHaveBeenLastCalledWith(expect.stringMatching(/verify_catchall/), expect.any(Function));
    triggerData('250 2.1.5 Ok (Accept All)\r\n'); // Server says OK to random email
    await nextTick();

    // RCPT TO for actual target
    expect(mockSocket.write).toHaveBeenLastCalledWith('RCPT TO:<target@example.com>\r\n', expect.any(Function));
    triggerData('250 2.1.5 Ok\r\n');
    await nextTick();

    // QUIT
    triggerData('221 Bye\r\n');

    const res = await promise;
    expect(res.result).toBe('unknown');
    expect(res.subresult).toBe('catch_all_detected');
    expect(res.error).toContain('Catch-all domain detected');
  });
});
