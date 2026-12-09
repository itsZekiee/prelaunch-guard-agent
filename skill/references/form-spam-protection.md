> `developed by buildwithzeke & zypher studio - developer group`

# Form Validation & Spam Protection Templates

Covers Check #17 (Client + Server Validation) and Check #18 (Spam Protection).

---

## 1. Frontend Form with HTML5 Validation + Honeypot + Cloudflare Turnstile

```tsx
export function ContactForm() {
  return (
    <form method="POST" action="/api/contact" className="space-y-4">
      <input
        type="text"
        name="name"
        required
        minLength={2}
        maxLength={100}
        placeholder="Your name"
      />
      <input
        type="email"
        name="email"
        required
        placeholder="you@example.com"
      />
      <textarea
        name="message"
        required
        minLength={10}
        maxLength={2000}
        placeholder="How can we help?"
      />

      {/* Hidden Honeypot Field — real users never fill this */}
      <div style={{ display: 'none' }} aria-hidden="true">
        <label htmlFor="website_url">Website</label>
        <input id="website_url" name="website_url" type="text" tabIndex={-1} autoComplete="off" />
      </div>

      {/* Cloudflare Turnstile Widget */}
      <div className="cf-turnstile" data-sitekey={process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY} />

      <button type="submit">Send Message</button>
    </form>
  );
}
```

---

## 2. Server-Side Validation (Next.js App Router + Zod + Turnstile Verification)

```ts
import { NextResponse } from 'next/server';
import { z } from 'zod';

const ContactSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email(),
  message: z.string().trim().min(10).max(2000),
  website_url: z.string().max(0).optional(), // Honeypot must stay empty
  'cf-turnstile-response': z.string().min(1),
});

export async function POST(req: Request) {
  const body = await req.json();
  const parsed = ContactSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: 'Invalid input', details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  // Verify Cloudflare Turnstile token server-side
  const verifyRes = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      secret: process.env.TURNSTILE_SECRET_KEY,
      response: parsed.data['cf-turnstile-response'],
    }),
  });
  const verifyData = (await verifyRes.json()) as { success: boolean };
  if (!verifyData.success) {
    return NextResponse.json({ error: 'Spam verification failed' }, { status: 403 });
  }

  // Process valid, verified submission...
  return NextResponse.json({ ok: true });
}
```
