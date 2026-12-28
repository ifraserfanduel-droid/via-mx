import assert from "node:assert/strict";
import test from "node:test";

import { everydayCityName } from "./city-name";

test("council and district names become the everyday city name", () => {
  assert.equal(everydayCityName({ city: "City of Edinburgh" }), "Edinburgh");
  assert.equal(everydayCityName({ city: "City of Westminster" }), "London");
  assert.equal(everydayCityName({ city: "Greater London" }), "London");
  assert.equal(everydayCityName({ city: "Chiyoda", "ISO3166-2-lvl4": "JP-13" }), "Tokyo");
  assert.equal(everydayCityName({ city: "Mexico City" }), "Mexico City");
  assert.equal(everydayCityName({ town: "Peebles" }), "Peebles");
  assert.equal(everydayCityName(undefined), null);
});
