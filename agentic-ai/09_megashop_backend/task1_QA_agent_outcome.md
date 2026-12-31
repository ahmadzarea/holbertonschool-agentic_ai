# Task 1 — QA Agent Outcome

# QA report: MegaShop payment webhook

**Verdict: not ready to sign off.** One reliability requirement (NFR-6) fails in testing, and the container criteria are unverified because Docker isn't running here. I found no root execution, committed secrets or known dependency vulnerabilities. No project files were changed.

Findings marked *confirmed* were reproduced against the server running directly on Node 24. The others come from reading the files.

## Findings

### 1. Webhook accepts notifications from anyone
- **Severity:** High
- **Location:** `src/app.js:82-123`
- **Impact:** Anyone who can reach the endpoint can forge a "succeeded" payment trace, or flood the console since there is no rate limit.
- **Spec alignment:** `Required by spec` (D-2)
- **Required fix:** Have the Product Owner specify sender verification before any public exposure or business use.

### 2. Slow clients can hold connections past the limit (*confirmed*)
- **Severity:** Medium
- **Location:** `src/index.js:40-45`
- **Impact:** A client sending one byte per second stayed connected for **28.7 s**, against a 15 s limit. Many such clients could exhaust connections. The socket timeout only catches silent clients, and the total request timeout is enforced by a periodic check that runs too rarely.
- **Spec alignment:** `Contradicts spec` (NFR-6, AC-19)
- **Required fix:** Enforce the total request deadline often enough that every unfinished request is closed within 15 seconds of the connection opening.

### 3. Webhook port is published on all host interfaces
- **Severity:** Medium
- **Location:** `docker-compose.yml:7`
- **Impact:** On a host with a public address and no firewall, the default launch exposes the unauthenticated endpoint that D-2 says must stay private.
- **Spec alignment:** `Silent in spec` (D-2 forbids public exposure but sets no binding rule)
- **Required fix:** Publish the port on the host's loopback interface by default.

### 4. Outdated Node.js runtime
- **Severity:** Medium
- **Location:** `Dockerfile:1`
- **Impact:** Node 22.14.0 predates later Node 22 security releases, starting with 22.15.1, so known runtime flaws remain. I did not run an image scan.
- **Spec alignment:** `Silent in spec`
- **Required fix:** Move to a currently supported, patched Node.js LTS image with an explicit version.

### 5. Path variants are accepted (*confirmed*)
- **Severity:** Low
- **Location:** `src/app.js:78-82`
- **Impact:** `/WEBHOOKS/PAYMENTS` and `/webhooks/payments/` return 200 instead of 404, which could bypass exact-path proxy rules. An internal error on these variants would also go untraced, because `src/app.js:139` compares the exact path.
- **Spec alignment:** `Contradicts spec` (section 3.2, FR-5)
- **Required fix:** Make route matching case-sensitive and strict about trailing slashes.

### 6. Invalid UTF-8 is silently accepted (*confirmed*)
- **Severity:** Low
- **Location:** `src/app.js:110`
- **Impact:** Corrupted bytes are replaced rather than rejected, so a damaged notification can receive 200.
- **Spec alignment:** `Contradicts spec` (C-1, section 3.2)
- **Required fix:** Reject bodies that are not valid UTF-8 as `invalid_json`.

### 7. Reception time is recorded late (*confirmed*)
- **Severity:** Low
- **Location:** `src/trace.js:14`, `src/trace.js:27`
- **Impact:** `received_at` is set when the trace is written. A body arriving over 3 seconds was stamped 3 seconds after the request began, which can mislead incident timelines.
- **Spec alignment:** `Silent in spec` (FR-6 does not say whether reception means the start or end of the request)
- **Required fix:** Have the Product Owner define the moment of reception, then capture the time at that point.

### 8. Forced shutdown reports success
- **Severity:** Low
- **Location:** `src/index.js:61-63`
- **Impact:** Requests still open after 9 seconds are dropped while the process exits with code 0, hiding the loss from operators.
- **Spec alignment:** `Contradicts spec` (NFR-14 requires requests in progress to complete)
- **Required fix:** Bound in-progress requests so they finish before the shutdown deadline, and log any forced termination.

### 9. Package manager remains in the final image
- **Severity:** Low
- **Location:** `Dockerfile:1`, `Dockerfile:8`
- **Impact:** The single-stage build ships npm, which the server doesn't need, adding attack surface and scan noise.
- **Spec alignment:** `Silent in spec`
- **Required fix:** Use a final stage without package-management tools.

### 10. Base image tag is mutable
- **Severity:** Low
- **Location:** `Dockerfile:1`
- **Impact:** The version is explicit, but the tag can be republished, so two builds may differ.
- **Spec alignment:** `Silent in spec` (NFR-13 is met by the explicit version)
- **Required fix:** Pin the image by digest as well as version.

### 11. Declared port is fixed at 3000
- **Severity:** Low
- **Location:** `Dockerfile:14`
- **Impact:** With another `PORT` value, the image metadata declares a port the server isn't using, which can mislead deployment tools.
- **Spec alignment:** `Contradicts spec` (C-3)
- **Required fix:** Remove the fixed declaration or keep it aligned with the configured port.

## Checks with no finding

| Check | Result | Evidence |
|---|---|---|
| Non-root user | No finding | `Dockerfile:12`: `USER node`, not root or `0`. In the official image, `node` is UID 1000. No later line switches back. |
| Runtime privileges | No finding | `docker-compose.yml:10-14`: `read_only: true`, `cap_drop` `ALL`, `no-new-privileges:true` |
| Unpinned `latest` tag | No finding | `Dockerfile:1`: `node:22.14.0-alpine3.21` |
| `.env` in Git | No finding | `.gitignore:1`: `.env`. It is untracked and has no commit history. |
| Secrets in the example file | No finding | `.env.example:1-6`: only `PORT=3000` has a value |
| Secrets in the image | No finding | `.dockerignore:4-5`: `.env`, `.env.*`. `Dockerfile:7,10` copies only the manifests and `src`. |
| Sensitive data in logs | No finding | `src/trace.js:10-19,23-30`: fixed fields only |
| Field validation | No finding | `src/validation.js:17-31`: type, format and range checked without conversion |
| Body size limit | No finding | `src/app.js:7`: `MAX_BODY_BYTES = 65536` |
| Log injection | No finding | `src/validation.js:4`: restricted characters. `src/trace.js:6`: JSON-encoded output. |
| SQL, command, path or prompt injection | No finding | `src/app.js:116-123`: input reaches only validation and the trace |
| Leaked internal errors | No finding | `src/app.js:143`: generic `internal_error` |
| Unhandled rejections | No finding | `src/app.js:124-125`: caught and forwarded |
| External call timeouts | No finding | `src/app.js:3-5`: no external service client is loaded |
| Dependencies | No finding | `package.json:11`: `express` `4.22.3`. `npm audit` reports 0 vulnerabilities. |

## Not verified

- **Container criteria:** AC-17 and AC-20 to AC-23 have never been run, including image size and actual process user IDs. The other criteria were tested outside the specified container.
- **Correction to my developer summary:** I reported AC-19 as passed, but that test covered only a silent client. Finding 2 shows the requirement fails for a slow one. I also listed AC-27 as passed without checking Git; this audit has now confirmed it.

## Summary

| Critical | High | Medium | Low | Total |
|---|---|---|---|---|
| 0 | 1 | 3 | 7 | 11 |
