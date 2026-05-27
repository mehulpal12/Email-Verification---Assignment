# Email Verification Module

This project is a Node.js + TypeScript email verification module that checks whether an email address is valid, invalid, or unknown using a combination of:

* syntax validation
* DNS MX lookup
* SMTP mailbox verification
* typo detection

I built this project to better understand how real email verification systems work behind the scenes, especially around SMTP communication and DNS resolution.

The module is written in a modular way so different parts like syntax validation, DNS lookup, SMTP handling, and typo detection can be tested independently.

---

# What This Module Does

The verifier checks emails in multiple stages:

1. Validates email format
2. Checks whether the domain has MX records
3. Connects to the mail server using SMTP
4. Verifies mailbox existence using `RCPT TO`
5. Detects common domain typos like `gmial.com`
6. Detects disposable email providers
7. Handles restricted providers like Gmail and Outlook safely

The final response is returned in a structured JSON format.

---

# Features

* Email syntax validation
* DNS MX lookup using `dns/promises`
* SMTP verification using raw TCP sockets
* Typo detection with Levenshtein distance
* Disposable email detection
* Catch-all domain detection
* Retry support for temporary SMTP failures
* Timeout handling
* Jest unit tests
* TypeScript support

---

# Folder Structure

```txt
src/
├── core/
├── utils/
├── tests/
├── types/
```

Main files:

```txt
verifyEmail.ts      -> main verification flow
smtpVerifier.ts     -> SMTP connection handling
dnsLookup.ts        -> MX record lookup
syntaxValidator.ts  -> email format validation
typoDetector.ts     -> typo suggestion logic
```

---

# Installation

Clone the project and install dependencies:

```bash
npm install
```

Build the project:

```bash
npm run build
```

---

# Running the Demo

```bash
npm run demo
```

Example output:

```json
{
  "email": "alice@gmial.com",
  "result": "invalid",
  "resultcode": 6,
  "subresult": "typo_detected",
  "didyoumean": "alice@gmail.com"
}
```

---

# Running Tests

```bash
npm test
```

Current test coverage includes:

* syntax validation
* DNS lookup
* SMTP response handling
* typo detection
* edge cases
* timeout handling

35 tests are currently passing.

---

# Example Usage

```ts
import { verifyEmail } from "./src/core/verifyEmail";

async function run() {
  const result = await verifyEmail("john.doe@gmail.com");

  console.log(result);
}

run();
```

---

# Response Format

```json
{
  "email": "john@example.com",
  "result": "valid",
  "resultcode": 1,
  "subresult": "mailbox_exists",
  "domain": "example.com",
  "mxRecords": [],
  "executiontimeMs": 1200,
  "error": null,
  "timestamp": "2026-05-27T12:00:00.000Z"
}
```

---

# Notes About SMTP Verification

One important thing I learned while building this project is that SMTP verification is not always reliable for providers like Gmail, Outlook, Yahoo, etc.

Many providers intentionally block or restrict mailbox verification requests to prevent abuse and spam harvesting.

Because of that, some results are classified as:

```txt
provider_restricted
```

instead of directly marking the mailbox as invalid.

---

# Known Limitations

* Some providers block SMTP verification completely
* Catch-all domains can accept fake mailboxes
* SMTP verification is not guaranteed to be 100% accurate
* Port 25 is blocked on many cloud providers and ISPs

---

# Tech Stack

* Node.js
* TypeScript
* Jest
* dns/promises
* net (TCP sockets)

---

# Future Improvements

Some improvements I’d add later:

* Redis caching for MX lookups
* REST API layer
* Bulk email verification
* Queue-based retries
* SMTP connection pooling
* Docker support

---

# Why I Built This

I mainly built this project to get hands-on experience with:

* SMTP protocol
* TCP sockets
* DNS resolution
* backend error handling
* async networking in Node.js
* modular backend architecture

It ended up being a really good backend systems exercise.
