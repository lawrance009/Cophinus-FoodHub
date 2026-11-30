# Order State Machine

Product: ChopDrop  
Version: V1  
Developed By: NexSolveX Team  
Client: [CLIENT NAME]  
Status: In Development  

## Current Status

Sprint 2 implemented the domain state-machine foundation in `ChopDrop-Backend/src/modules/orders/order-status.ts`.

The API commands that use this state machine are planned for later order and vendor sprints. Sprint 2 proves the valid transition rules in unit tests.

## Shared Flow

```text
PLACED -> ACCEPTED -> PREPARING
```

## Delivery Flow

```text
PREPARING -> READY_FOR_DELIVERY -> OUT_FOR_DELIVERY -> DELIVERED -> COMPLETED
```

## Pickup Flow

```text
PREPARING -> READY_FOR_PICKUP -> PICKED_UP -> COMPLETED
```

## Exception States

```text
REJECTED
CANCELLED
```

## Rules

- Customer may self-cancel only while order status is `PLACED`.
- Vendor may reject only while order status is `PLACED`.
- Invalid transitions return conflict.
- Every transition creates `OrderStatusHistory`.
- The API must expose explicit commands, not generic arbitrary status updates.

## Implemented Tests

- Vendor delivery flow.
- Vendor pickup flow.
- Invalid jumps such as `PLACED -> PREPARING`.
- Invalid reverse transitions such as `PREPARING -> ACCEPTED`.
- Fulfillment-specific blocking for pickup-only and delivery-only statuses.
- Customer cancellation only from `PLACED`.
