# Specification: Pending-task watcher

## Problem

Operators need a continuously running process that watches `tasks.json` and shows, on the console, the `action` of the first task whose `status` is `pending`. The process repeats that check on a fixed 5-second rhythm, and the running system is a Docker container.

## Scope

In scope:

- A long-running process that reads `tasks.json`, selects one task, and writes that task’s `action` to the console.
- Repetition of that read-and-display cycle on a 5-second interval.
- Execution of that process as a Docker container whose console is the container’s standard output.
- A `package.json` at the project root, with no external dependencies, whose start script is `node watcher.js`.

Out of scope:

- Changing `tasks.json`, including any update to `status`.
- Displaying `id`, `status`, or any field other than `action`.
- Processing more than one pending task per cycle.
- Any interface other than the container console.

## Input

The product reads a file named `tasks.json`.

The file is a JSON array of task objects. Each task object has:

| Field    | Meaning                                                         |
| -------- | --------------------------------------------------------------- |
| `id`     | Task identifier. Present in the file. Not displayed.            |
| `action` | Text the product may write to the console.                      |
| `status` | Task state. The only value that selects a task is `pending`.    |

Example currently shipped with the product:

```json
[
  { "id": 1, "action": "sync_database", "status": "pending" },
  { "id": 2, "action": "clear_cache", "status": "pending" },
  { "id": 3, "action": "send_daily_reports", "status": "done" }
]
```

With that content, the selected action is `sync_database`.

## Decisions

These behaviors are fixed so the product is deterministic. The request did not state them.

- **D-1. First task.** “First” means the earliest object in the array whose `status` is exactly `pending`. Comparison is case-sensitive. `Pending`, `PENDING`, and any other value do not match.
- **D-2. Fresh read.** Every cycle reads the current contents of `tasks.json`. The process does not keep a previous copy.
- **D-3. Immediate first cycle.** The first read-and-display happens when the container starts. The 5-second wait occurs after a cycle, before the next one.
- **D-4. Console line.** When a pending task exists, the cycle writes exactly one line to standard output. The line is the `action` value and a newline. No other characters are written on that line.
- **D-5. No pending task.** When the array contains no object with `status` equal to `pending`, the cycle writes no line to standard output. The process keeps running.
- **D-6. Unreadable input.** When `tasks.json` is missing, unreadable, or not a JSON array of objects that each contain `action` and `status`, the process writes one error line to standard error and writes no action line for that cycle. The process does not exit. The next cycle still runs after the normal wait. A later cycle that can read a valid file selects and displays a pending action again.
- **D-7. Same file the container is running against.** The container’s `tasks.json` is the file the loop reads. Updating that file is visible on the next cycle without restarting the container.

## Functional requirements

- **FR-1.** On each cycle, the process reads the current `tasks.json`.
- **FR-2.** The process selects the first task object in array order whose `status` is exactly `pending`.
- **FR-3.** When a task is selected, the process writes that object’s `action` as one line on standard output.
- **FR-4.** Tasks whose `status` is not exactly `pending` are ignored, including `done`.
- **FR-5.** The process does not modify `tasks.json`.
- **FR-6.** After each cycle, the process waits 5 seconds, then starts the next cycle.
- **FR-7.** The wait between the start of one cycle and the start of the next is 5 seconds, with an allowed deviation of less than 1 second.
- **FR-8.** The process repeats until the container is stopped. A missing, unreadable, or invalid `tasks.json` does not stop the loop (D-6).
- **FR-9.** The process runs inside a Docker container. The lines required by FR-3 appear on that container’s standard output. An error required by D-6 appears on that container’s standard error, and the container keeps running after that error.
- **FR-10.** Stopping the container stops the loop. The container does not exit while cycles succeed, including cycles that find no pending task.
- **FR-11.** The project root contains `package.json`. It declares no external dependencies. Its `start` script is `node watcher.js`. The container runs that same command with the `node` binary.

## Constraints

- **C-1.** The whole running system is the Docker container. A host process that only reads the file, with no container, does not meet this specification.
- **C-2.** `status` must equal `pending` and `action` must be the displayed field. No other status value and no other field may be substituted.
- **C-3.** The interval is 5 seconds, within the deviation in FR-7. A different interval does not meet this specification.

## Acceptance criteria

**AC-1. First pending action**

- Given the shipped `tasks.json` (two leading `pending` tasks, then one `done` task)
- When the container has completed its first cycle
- Then standard output shows one line whose text is `sync_database`
- And `clear_cache` is not shown
- And `send_daily_reports` is not shown

**AC-2. Five-second rhythm**

- Given a `tasks.json` that stays unchanged and contains at least one `pending` task
- When the container runs long enough for three successful cycles
- Then standard output shows the same `action` on three successive lines
- And the time from the first line to the second is 5 seconds, deviation less than 1 second
- And the time from the second line to the third is 5 seconds, deviation less than 1 second

**AC-3. Array order**

- Given `tasks.json` lists a `done` task before a `pending` task whose `action` is `clear_cache`, and no earlier task has `status` `pending`
- When a cycle completes
- Then standard output shows one line whose text is `clear_cache`

**AC-4. File change without restart**

- Given the container is already running and printing `sync_database`
- When the container’s `tasks.json` is updated so the first `pending` task has `action` `clear_cache`
- Then a later cycle writes one line whose text is `clear_cache`
- And the container was not restarted between the two lines

**AC-5. No pending task**

- Given every task has `status` `done`
- When a cycle completes
- Then that cycle adds no line to standard output
- And the container is still running
- And a later edit that introduces a `pending` task causes a subsequent cycle to print that task’s `action`

**AC-6. Status is exact**

- Given the only non-`done` task has `status` `Pending` and `action` `sync_database`
- When a cycle completes
- Then standard output gains no line for that cycle

**AC-7. File is not modified**

- Given a known `tasks.json`
- When the container completes three cycles
- Then the file contents are unchanged

**AC-8. Temporarily unreadable or invalid input**

- Given the container is running
- When `tasks.json` is missing, unreadable, or not a JSON array of objects with `action` and `status` for one or more cycles
- Then each such cycle writes one line to standard error
- And that cycle adds no action line to standard output
- And the container stays running
- And when a later cycle can read a valid file that contains a pending task, standard output shows that task’s `action`

**AC-9. Container lifecycle**

- Given a readable `tasks.json` with at least one `pending` task
- When the container is started
- Then it stays running after the first printed `action`
- When the container is stopped
- Then the loop ends and no further `action` lines appear

**AC-10. Package manifest**

- Given the project root
- When the product files are inspected
- Then `package.json` exists
- And it declares no external dependencies
- And its `start` script is `node watcher.js`
