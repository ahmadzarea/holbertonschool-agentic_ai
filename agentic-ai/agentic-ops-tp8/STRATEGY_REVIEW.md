# Strategy review: licenses and MegaShop-B2B

Decision for the CTO: approve AI licenses for the team of five, and approve the split storage design, with the cart-snapshot edge removed. Both approvals have conditions at the end.

## ROI from the three measured tasks

Classic delivery of the three tasks is 88 hours and €4,800.00. The same tasks with an agent are 17 developer hours (€950.00) plus €39.50 of tokens, so €989.50. Savings are €3,810.50, which is 79.4%.

| Task | Rate | Classic | Agentic | Saved |
| --- | ---: | ---: | ---: | ---: |
| Authentication module | €50/h | €1,600.00 | €202.50 | €1,397.50 |
| BDD migration script | €50/h | €800.00 | €162.00 | €638.00 |
| Legacy refactoring | €60/h | €2,400.00 | €625.00 | €1,775.00 |
| Total |  | €4,800.00 | €989.50 | €3,810.50 |

## Where the saving actually sits

The saving is developer time: 71 hours. Token spend is €39.50, about 4% of the agentic bill. A decision that turns on the price of API calls is aimed at the smallest line. Legacy refactoring produces the largest euro saving. The migration script produces the smallest, and it is still profitable on its own.

That result holds only while a developer still reviews the output. Those 17 hours are most of the agentic cost. They are also the control that keeps generated code out of authentication, data migration, and legacy modules unchecked.

## Architecture in brief

MegaShop-B2B is a wholesale platform for 50,000 concurrent buyers. The cart must answer in under 50 ms and stay up if the main database is down. The legal history must be immutable. The bank answers in about 4 seconds and must not sit on the buyer’s request.

The proposed shape follows those constraints:

- Active carts live in Redis. The cart API does not call PostgreSQL.
- PostgreSQL keeps the catalog master, orders, and payment status.
- Checkout writes the order, enqueues the bank call, and returns “payment pending.” Workers perform the bank call.
- Each business action is appended to a log and shipped to object storage with a retention lock. That archive is the legal copy.

## Technical choices

- Redis is the authority for the live cart, with persistence and replicas for durability.
- A catalog projection serves prices to the cart, so a PostgreSQL outage does not empty the cart page.
- PostgreSQL is the system of record once a buyer checks out.
- The bank is called from workers behind a queue. Each payment intent has an idempotency key.
- The legal record is retention-locked object storage, fed by an append-only log, separate from the database administrators can edit.

## Choice kept from the AI

I keep Redis as the source of truth for the active cart.

The brief requires the cart to keep answering while the main database is unavailable. A cart whose live copy is in PostgreSQL fails that sentence as soon as PostgreSQL stops. The same split protects the 50 ms budget: the cart is a key lookup in the same region, and the peak of cart edits never becomes a transactional write on the order database.

## Choice rejected

I reject the async snapshot of live carts into PostgreSQL that the diagram draws as a dotted edge.

That spare copy sits in the database the cart is supposed to survive without. In the outage the snapshot is meant to cover, writes to PostgreSQL have already stopped, so the spare copy is stale exactly then. Cart durability is Redis persistence and replicas. PostgreSQL receives the cart when checkout creates the order, and at no earlier point.

I also refuse to share one Redis memory pool between cart keys and the catalog projection until those workloads are isolated. A large catalog publish must not be able to push cart latency past 50 ms. Separate them, or give the projection a memory cap whose eviction cannot touch cart keys.

## Trade-offs

**Cost.** Delivery cost falls sharply on the measured tasks. Run cost goes up: managed Redis, a queue, a log, and locked object storage, on top of PostgreSQL. That run cost is the price of the latency and legal constraints. Cutting it by returning to one database breaks the cart requirement.

**Complexity.** A team of five can carry this only as managed services, with a documented failure mode per store. Operating the cluster software ourselves is the wrong trade.

**Performance.** The cart path is fast because it is narrow. Checkout is fast because it does not wait for the bank. Prices on the cart are as fresh as the projection, not as fresh as the last PostgreSQL commit. For wholesale, that delay has to be visible to the buyer when a price has just changed.

**Resilience.** The cart survives a PostgreSQL outage. Checkout and payment do not. Payment status lags the bank until a worker writes the outcome. The product has to say this in the interface. A single “all or nothing” availability target would fight the brief.

**Security.** The retention lock is what makes the history a legal record: an administrator who can edit orders still cannot rewrite the archive. The archive will hold buyer and payment actions, so encryption, access, and the retention schedule are a legal decision taken before the first object is written. Idempotency keys are part of the same bar: a redelivered queue message must not charge a buyer twice.

## Conclusion

I would recommend this approach to the company under the following conditions.

1. Buy the licenses on the labor case. Three tasks already return €3,810.50 against €39.50 of tokens. Repeat the same measurement on the next three tasks before adding seats.
2. Keep a named developer accountable for every merged result. The saving includes review time on purpose.
3. Build the cart on Redis as its own authority. Do not snapshot live carts into PostgreSQL.
4. Isolate cart memory from the catalog projection, and measure cart latency at peak, including the audit append, before launch. The bar is under 50 ms.
5. Have legal name the actions and the retention period before retention lock is enabled.
6. Have the business accept a cart that works while checkout is down, and a payment that stays “pending” until the bank answers.
7. Use managed services for Redis, PostgreSQL, the queue, and object storage.

I would not recommend letting an agent merge payment or audit changes without review. I would not recommend collapsing the stores to reduce the operational bill. The license pays for itself on hours already measured. The architecture pays for itself only if the cart, the legal archive, and the bank stay on separate paths.
