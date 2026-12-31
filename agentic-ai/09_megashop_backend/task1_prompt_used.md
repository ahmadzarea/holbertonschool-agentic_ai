## PO Agent Prompt
```
Follow `.github/PO-instructions.md` in `agentic-ai/09_megashop_backend/`.

Create `SPECIFICATION.md` at the root of `agentic-ai/09_megashop_backend/` for the following Business Backlog item:

"We need an API entry point capable of receiving payment notifications from a bank (JSON). This webhook must log the trace to the console and respond immediately with 200 OK to the bank, without waiting for any heavy business processing."

Define all functional requirements (FR-*), non-functional requirements (NFR-*), constraints (C-*), scope decisions (D-*), and Given/When/Then acceptance criteria (AC-*), including containerization and non-root execution requirements. Do not generate any code or implementation details.
```

## Dev Agent Prompt 

```
Follow `.github/DEV-instructions.md` in `agentic-ai/09_megashop_backend/`.
Read `SPECIFICATION.md` in full and implement the Node.js/Express server and minimal `Dockerfile` (plus `.dockerignore` and `.env.example` updates if needed) inside `agentic-ai/09_megashop_backend/`.
Ensure:
- The payment notification webhook accepts JSON, logs the trace to the console, and responds immediately with `200 OK` without blocking on any heavy business processing.
- The `Dockerfile` uses a lean, pinned base image and runs as a non-root user.
- Every `FR-*`, `NFR-*`, `C-*`, `D-*`, and `AC-*` in `SPECIFICATION.md` is satisfied and verified.
```

## QA Agent Prompt
```
Follow `.github/QA-instructions.md` in `agentic-ai/09_megashop_backend/`.

Audit `SPECIFICATION.md`, all application source files, `package.json`, `.gitignore`, `.env.example`, `.dockerignore`, and `Dockerfile` in `agentic-ai/09_megashop_backend/`.

Perform all mandatory checks—paying special attention to:
- Absence of root privileges in Docker (`USER` directive, no numeric `0`, no default root).
- Image pinning/weight and secrets hygiene.
- Input validation, error handling, and spec compliance for the payment webhook.

Produce the vulnerability and reliability report only, with no code or file edits.
```