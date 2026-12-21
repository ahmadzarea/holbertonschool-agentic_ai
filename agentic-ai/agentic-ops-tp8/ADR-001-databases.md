# ADR-001: Storage for cart, system of record, and legal history

- Status: Accepted
- Date: 2026-12-21
- Context file: `business-context.md`

## Context

MegaShop-B2B is a wholesale purchasing platform. Peak traffic is 50,000 concurrent users. Three constraints govern storage:

1. The shopping cart must respond in under 50 ms and must stay available when the main database is unavailable.
2. The complete history of actions must be kept as an immutable legal record.
3. Payment talks to an external banking API that answers in about 4 seconds. That latency must not become the latency of the cart or of the checkout response.

One database cannot meet all three. A cart row in the main database is unreachable when that database is down, and a transactional write under 50,000 concurrent cart updates will not hold a 50 ms budget. A legal history stored as ordinary rows can be updated or deleted by anyone who can write to that database. A payment status that is written only after the bank answers forces every checkout to wait about 4 seconds.

## Decision

Use three stores, each with one job.

| Job | Store | What it holds |
| --- | --- | --- |
| Cart hot path | Redis Cluster | Active carts, and a catalog projection the cart reads |
| System of record | PostgreSQL | Catalog master data, customer accounts, orders, payment intent and final payment status |
| Legal history | Append-only event log, shipped to object storage with a retention lock | Every business action, retained for the legal period |

The payment queue is a buffer between checkout and the bank. It is not a system of record and it is not the legal archive. The durable payment state is the payment intent in PostgreSQL. The durable history is the object archive.

### Cart in Redis

The Cart API reads and writes Redis only. A same-region Redis command completes in milliseconds, inside the 50 ms limit. Redis stays up when PostgreSQL does not, so the cart constraint is met by keeping the cart's source of truth out of the main database.

The catalog projection lives in the same cluster. Product and price data the cart needs are copied there from the event log. The cart never queries PostgreSQL for a price, so a database outage does not turn into a cart outage.

An asynchronous snapshot may copy carts into PostgreSQL for later recovery. That copy is off the request path. If PostgreSQL is down, the snapshot fails and the cart request still succeeds.

### Orders and payments in PostgreSQL

Orders, accounts, and money need transactions and constraints. PostgreSQL is the system of record for the catalog master, the order, and the payment intent. Checkout writes the intent and enqueues the bank call in the same user request, then returns "payment pending". Workers perform the 4 second bank call and update the payment status afterward. The buyer is not held for the bank, and a bank timeout does not lock cart traffic.

### Legal history outside the transactional database

Every action is appended to an event log. A consumer writes those entries to object storage with a retention lock, so objects cannot be overwritten or removed during the retention period. That archive is the legal copy.

The log is independent of PostgreSQL. Cart actions are still recorded while the main database is down. Append latency for a log in the same zone fits the cart budget. The cart path does not wait on an object-storage round trip; the shipper moves sealed log records to the archive after the append.

## Consequences

- Operators run three data systems. Each outage has a bounded blast radius: Redis down stops the cart, PostgreSQL down stops checkout and catalog mastering, the log down stops the claim that an action was legally recorded.
- Catalog reads on the cart are only as fresh as the projection. A price change is visible on carts after the event is applied, not in the same instant as the PostgreSQL commit.
- Carts live in Redis first. A crash that also loses the async snapshot can lose carts that had not been copied. Redis persistence is required so a process restart does not drop active carts. The snapshot is a second copy, not the live path.
- Payment status is eventually consistent with the bank. The user-visible state is "pending" until a worker writes the outcome. Idempotency keys on the payment intent are mandatory, because the queue will redeliver.
- Legal proof is the locked object, not a row in PostgreSQL and not a key in Redis.

## Alternatives considered

**PostgreSQL for the cart as well.** Rejected. The cart would be down whenever the main database is down, which breaks constraint 1. Transactional cart writes at this concurrency also miss the 50 ms target.

**Redis as a cache in front of PostgreSQL, with the database still the cart's source of truth.** Rejected. A cache miss, a cold start, or a database outage sends the cart back to PostgreSQL. The constraint requires the cart to keep working in that outage, so Redis has to be the authority for the active cart.

**Audit rows in PostgreSQL.** Rejected as the legal record. The same database accepts updates and deletes, and administrators of the store can change history. Volume from 50,000 concurrent users would also sit on the transactional system. A table of audit rows may be derived for internal search. It does not replace the locked archive.

**The event log or the payment queue as the only copy of orders.** Rejected. Orders and payment status need transactional updates. The log is append-only on purpose. The queue deletes messages once they are consumed. Neither is the system of record for money.

**Waiting for the bank inside the checkout request.** Rejected. An average of 4 seconds exceeds the cart budget and pins connections across the peak of 50,000 users. The bank call belongs on a worker behind the queue.
