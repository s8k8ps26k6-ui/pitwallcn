import assert from "node:assert/strict";
import { test } from "node:test";
import { getDriverStandings } from "../src/lib/standings-service.ts";

const team = { name: "Test Racing" };
const driver = {
  Driver: { code: "TST", givenName: "Alex", familyName: "Test" },
  Constructors: [team],
  position: "1",
  points: "18.5",
  wins: "1",
};

function standings(table) {
  return Response.json({
    MRData: { StandingsTable: { StandingsLists: [table] } },
  });
}

test("driver pages need only the driver feed, even if constructors are offline", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async (url) =>
    url.endsWith("/driverstandings/")
      ? standings({ DriverStandings: [driver] })
      : new Response(null, { status: 503 }),
  );

  const result = await getDriverStandings("drivers");
  assert.equal(fetch.mock.callCount(), 1);
  assert.equal(result.source, "jolpica");
  assert.equal(result.drivers[0].team, team.name);
  assert.equal(result.drivers[0].href, "/drivers/TST");
  assert.equal(result.drivers[0].points, 18.5);
  assert.deepEqual(result.constructors, []);

  // The combined championship page still requires both standings.
  assert.equal((await getDriverStandings()).source, "unavailable");
});

test("an empty driver feed still shows the unavailable state", async (t) => {
  t.mock.method(globalThis, "fetch", async () => standings({ DriverStandings: [] }));
  const result = await getDriverStandings("drivers");
  assert.equal(result.source, "unavailable");
  assert.deepEqual(result.drivers, []);
});

test("the combined standings keep the team-to-driver mapping", async (t) => {
  t.mock.method(globalThis, "fetch", async (url) =>
    url.endsWith("/driverstandings/")
      ? standings({ DriverStandings: [driver] })
      : standings({
          ConstructorStandings: [{ Constructor: team, position: "1", points: "18.5" }],
        }),
  );
  const result = await getDriverStandings();
  assert.equal(result.source, "jolpica");
  assert.deepEqual(result.constructors[0].drivers, ["TST"]);
});
