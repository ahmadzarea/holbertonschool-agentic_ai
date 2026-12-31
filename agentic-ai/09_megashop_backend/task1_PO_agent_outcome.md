# Task 1 — PO Agent Outcome

I created [`SPECIFICATION.md`](./SPECIFICATION.md) at the root of `09_megashop_backend/`. It has 9 functional requirements, 14 non-functional requirements, 6 constraints, 8 decisions and 27 Given/When/Then acceptance criteria. It contains no code or technology choices.

**Behaviour it defines**
- **Webhook:** `POST /webhooks/payments` answers a valid notification with 200 and `{"received": true}`. At least 95 of 100 consecutive requests must complete within 200 ms, and all within 1 second.
- **Trace:** each accepted or rejected notification produces one JSON line on the console, never including the raw body or unlisted fields.
- **Container:** it runs as a non-root user by default, with a read-only filesystem, no added privileges, pinned image versions and no secrets in the image.

**Please check these decisions, since the backlog item didn't cover them**
- **Payload format (D-1):** I assumed four required fields: `transaction_id`, `status`, `amount` and `currency`. If the bank's real format differs, its notifications would be rejected with a 400, so compare this with its documentation first.
- **Sender authentication (D-2):** none was requested, so anyone who can reach the endpoint could send a fake notification. The spec says not to expose it to the public internet until sender verification is specified.
- **Business processing (D-3, D-5):** none is included, and notifications are not stored. The console trace is the only record.
- **Langfuse and Gemini (D-6):** neither is used, although both appear in `.env.example`. I took "trace" to mean the console line only.

`.env.example` doesn't list `PORT` yet, which the spec requires. I left that for the Developer Agent, since the Product Owner role only delivers the specification.
