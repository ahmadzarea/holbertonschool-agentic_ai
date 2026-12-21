# MegaShop-B2B infrastructure

Peak load is 50,000 concurrent professional buyers. The cart is served only from Redis, so it stays under 50 ms and stays up when PostgreSQL is down. Checkout writes the order to PostgreSQL and returns as soon as the payment is queued. Workers call the bank, whose average response is 4 seconds. Every business action is appended to an event log and shipped to object storage that rejects overwrites.

```mermaid
flowchart TB
  buyers["Professional buyers<br/>50,000 concurrent at peak"]
  lb["Load balancer"]

  subgraph app ["Stateless application tier"]
    cart["Cart API"]
    catalog["Catalog publisher"]
    checkout["Checkout API"]
  end

  subgraph stores ["Stores"]
    redis[("Redis Cluster<br/>active carts and catalog projection")]
    pg[("PostgreSQL<br/>catalog master, orders, payment state")]
    queue["Payment queue"]
    log["Append-only event log"]
    archive[("Object storage with retention lock<br/>legal audit archive")]
  end

  workers["Payment workers"]
  bank["External banking API<br/>average response 4 seconds"]

  buyers --> lb
  lb --> cart
  lb --> checkout
  catalog --> pg
  catalog --> log
  cart --> redis
  cart --> log
  checkout --> redis
  checkout --> pg
  checkout --> queue
  checkout --> log
  queue --> workers
  workers --> bank
  workers --> pg
  workers --> log
  log --> archive
  redis -.->|"async cart snapshot<br/>not on the cart path"| pg
```

## Request paths

**Cart.** The Cart API reads and writes the active cart in Redis, and reads prices from the catalog projection in the same cluster. It publishes the action to the event log. It does not call PostgreSQL. A Redis reply inside the region is a few milliseconds, inside the 50 ms budget. If PostgreSQL is unavailable, carts and the last published catalog projection keep serving. The dotted snapshot copies carts out for recovery later. A failed snapshot does not fail the cart request.

**Catalog.** PostgreSQL holds the master product and price records. The catalog publisher emits changes onto the event log, and the projection in Redis is updated from that log. Buyers never read the master database to render a cart.

**Checkout and payment.** Checkout reads the cart from Redis, writes the order and a payment intent to PostgreSQL, and enqueues one payment command. The API response is "payment pending". It does not wait for the bank. Workers consume the queue, call the banking API, and write the final status back to PostgreSQL. The queue absorbs the 4 second average latency and any retries, so 50,000 open sessions do not hold a connection to the bank. Each payment intent carries an idempotency key so a retry cannot charge twice.

**Legal history.** Cart, catalog, checkout, and payment workers append every action to the event log. A shipper writes those records to object storage with a retention lock. The archive is the legal copy: objects cannot be updated or deleted for the retention period. PostgreSQL being down does not stop new audit records, because the log is a separate system.
