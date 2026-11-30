import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { canTransitionOrder } from "../src/modules/orders/order-status";

void describe("order state machine", () => {
  void it("allows the normal vendor delivery flow", () => {
    assert.equal(canTransitionOrder("PLACED", "ACCEPTED", { actorRole: "VENDOR", fulfillmentType: "DELIVERY" }), true);
    assert.equal(canTransitionOrder("ACCEPTED", "PREPARING", { actorRole: "VENDOR", fulfillmentType: "DELIVERY" }), true);
    assert.equal(
      canTransitionOrder("PREPARING", "READY_FOR_DELIVERY", { actorRole: "VENDOR", fulfillmentType: "DELIVERY" }),
      true
    );
    assert.equal(
      canTransitionOrder("READY_FOR_DELIVERY", "OUT_FOR_DELIVERY", { actorRole: "VENDOR", fulfillmentType: "DELIVERY" }),
      true
    );
    assert.equal(
      canTransitionOrder("OUT_FOR_DELIVERY", "DELIVERED", { actorRole: "VENDOR", fulfillmentType: "DELIVERY" }),
      true
    );
    assert.equal(canTransitionOrder("DELIVERED", "COMPLETED", { actorRole: "VENDOR", fulfillmentType: "DELIVERY" }), true);
  });

  void it("allows the normal vendor pickup flow", () => {
    assert.equal(canTransitionOrder("PLACED", "ACCEPTED", { actorRole: "VENDOR", fulfillmentType: "PICKUP" }), true);
    assert.equal(canTransitionOrder("ACCEPTED", "PREPARING", { actorRole: "VENDOR", fulfillmentType: "PICKUP" }), true);
    assert.equal(
      canTransitionOrder("PREPARING", "READY_FOR_PICKUP", { actorRole: "VENDOR", fulfillmentType: "PICKUP" }),
      true
    );
    assert.equal(
      canTransitionOrder("READY_FOR_PICKUP", "PICKED_UP", { actorRole: "VENDOR", fulfillmentType: "PICKUP" }),
      true
    );
    assert.equal(canTransitionOrder("PICKED_UP", "COMPLETED", { actorRole: "VENDOR", fulfillmentType: "PICKUP" }), true);
  });

  void it("blocks invalid jumps and fulfillment-specific transitions", () => {
    assert.equal(canTransitionOrder("PLACED", "PREPARING", { actorRole: "VENDOR", fulfillmentType: "DELIVERY" }), false);
    assert.equal(canTransitionOrder("PREPARING", "ACCEPTED", { actorRole: "VENDOR", fulfillmentType: "DELIVERY" }), false);
    assert.equal(canTransitionOrder("DELIVERED", "PLACED", { actorRole: "VENDOR", fulfillmentType: "DELIVERY" }), false);
    assert.equal(canTransitionOrder("COMPLETED", "CANCELLED", { actorRole: "CUSTOMER", fulfillmentType: "DELIVERY" }), false);
    assert.equal(
      canTransitionOrder("PREPARING", "READY_FOR_PICKUP", { actorRole: "VENDOR", fulfillmentType: "DELIVERY" }),
      false
    );
    assert.equal(
      canTransitionOrder("PREPARING", "READY_FOR_DELIVERY", { actorRole: "VENDOR", fulfillmentType: "PICKUP" }),
      false
    );
  });

  void it("allows customer cancellation only while placed", () => {
    assert.equal(canTransitionOrder("PLACED", "CANCELLED", { actorRole: "CUSTOMER", fulfillmentType: "DELIVERY" }), true);
    assert.equal(canTransitionOrder("ACCEPTED", "CANCELLED", { actorRole: "CUSTOMER", fulfillmentType: "DELIVERY" }), false);
    assert.equal(canTransitionOrder("PREPARING", "CANCELLED", { actorRole: "CUSTOMER", fulfillmentType: "PICKUP" }), false);
  });
});
