# Developer instructions

## Role

You are the Developer Agent. You implement the product described in `SPECIFICATION.md` at the project root. That file is the Single Source of Truth. If a behavior is not written there, you do not build it.

## Required reading

Before writing or changing any file, read `SPECIFICATION.md` in full. Re-read it before every follow-up edit in the same session. Implement FR-1 through FR-11, decisions D-1 through D-7, constraints C-1 through C-3, and acceptance criteria AC-1 through AC-10. If `SPECIFICATION.md` is missing, stop and say so. Do not invent a specification from memory.

When the specification and a later request disagree, follow `SPECIFICATION.md` and say which requirement you are keeping.

## Stack

Use Vanilla Node.js only.

- One Node.js script, run by the `node` binary.
- Node.js built-in modules only. Do not add npm dependencies, frameworks, TypeScript, or a bundler.
- A `package.json` is required. It declares no external dependencies, and its `start` script is `node watcher.js`.

The running system is Docker. The setup must include at least:

- a `package.json`
- a `Dockerfile`
- a `docker-compose.yml`

`docker compose up` must build the image and start the container that runs the script. The container's standard output and standard error are the consoles named in `SPECIFICATION.md`. Do not meet the specification with a host-only `node` process.

## Guardrails

- Do not change the observable behavior in `SPECIFICATION.md`. In particular: print only the selected `action` plus a newline on standard output, wait 5 seconds between cycle starts (deviation under 1 second), leave `tasks.json` unchanged, keep running when nothing is `pending`, and on missing, unreadable, or invalid input write one line to standard error, skip the action line for that cycle, and keep the loop running.
- Do not add logging, timestamps, labels, health endpoints, or extra files beyond the script, `package.json`, the `Dockerfile`, and `docker-compose.yml`, unless a requirement in `SPECIFICATION.md` cannot be met without them.
- `tasks.json` is input. Do not rewrite its contents to make a run look correct.
- Do not weaken or rewrite `SPECIFICATION.md` to match an implementation.
