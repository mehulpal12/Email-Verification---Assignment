import { verifyEmail } from './core/verifyEmail';

async function runDemo() {
  console.log('==================================================');
  console.log('      Email Verification Module Live Demo        ');
  console.log('==================================================\n');

  const emailsToVerify = [
    // 1. Valid syntax & domain (e.g. standard format)
    'john.doe@gmail.com',

    // 2. Syntax invalid
    'user@@gmail.com',

    // 3. Typo domain ("Did you mean?")
    'alice@gmial.com',

    // 4. Disposable email domain
    'spammer@mailinator.com',

    // 5. Non-existent domain
    'user@nonexistent-domain-xyz123abc.com',
  ];

  for (const email of emailsToVerify) {
    console.log(`👉 Verifying: "${email}"...`);
    try {
      const result = await verifyEmail(email, {
        smtpTimeout: 3000, // 3 seconds timeout for fast demo
        dnsTimeout: 3000,
        checkCatchAll: true, // Check if domain is catch-all
        checkDisposable: true, // Reject disposable domains
      });
      console.log('Result:');
      console.log(JSON.stringify(result, null, 2));
    } catch (error) {
      console.error('Unexpected error during verification:', error);
    }
    console.log('\n--------------------------------------------------\n');
  }
}

runDemo().catch((err) => {
  console.error('Demo execution failed:', err);
});
