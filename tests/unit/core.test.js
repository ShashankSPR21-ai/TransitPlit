import { describe, expect, it } from "vitest";
import { applyBooking, bookingState, canTransition, seatsLeft } from "../../src/utils/booking.js";
import { perPerson, fareBreakdown } from "../../src/utils/fare.js";
import { haversineKm, isValidCoord, shouldWriteLocation } from "../../src/utils/geo.js";
import { parseRideRequest } from "../../src/utils/nlParser.js";
import { searchRides } from "../../src/utils/search.js";
import { validateRide } from "../../src/utils/validation.js";
import { dedupePlaces, fromPhoton } from "../../src/services/map/geocoding.js";
import { parseOsrm } from "../../src/services/map/routing.js";
import { validSignature } from "../../api/_lib/razorpay.js";
import { createHmac } from "node:crypto";

const ride = (over = {}) => ({ hostUid: "h", riders: ["h"], pendingRequests: [], maxSeats: 3, status: "open", ...over });

describe("booking state machine", () => {
  it("allows only legal transitions", () => {
    expect(canTransition("passenger", "none", "pending")).toBe(true);
    expect(canTransition("passenger", "pending", "accepted")).toBe(false);
    expect(canTransition("passenger", "rejected", "pending")).toBe(false);
    expect(canTransition("host", "pending", "accepted")).toBe(true);
  });
  it("never overfills: the second approval of the last seat fails", () => {
    let r = ride({ maxSeats: 2, pendingRequests: ["a", "b"] });
    r = { ...r, ...applyBooking(r, { actorUid: "h", passengerUid: "a", from: "pending", to: "accepted" }) };
    expect(seatsLeft(r)).toBe(0);
    expect(() => applyBooking(r, { actorUid: "h", passengerUid: "b", from: "pending", to: "accepted" })).toThrow(/No seats/);
  });
  it("blocks other users, the host, and closed rides", () => {
    expect(() => applyBooking(ride(), { actorUid: "x", passengerUid: "a", from: "none", to: "pending" })).toThrow();
    expect(() => applyBooking(ride(), { actorUid: "h", passengerUid: "h", from: "none", to: "pending" })).toThrow();
    expect(() => applyBooking(ride({ status: "started" }), { actorUid: "a", passengerUid: "a", from: "none", to: "pending" })).toThrow(/no longer open/);
  });
  it("releases a seat on cancel and derives state from the ride", () => {
    const r = ride({ riders: ["h", "a"] });
    expect(bookingState(r, "a", { status: "accepted" })).toBe("accepted");
    expect(applyBooking(r, { actorUid: "a", passengerUid: "a", from: "accepted", to: "cancelled" }).riders).toEqual(["h"]);
  });
});

describe("fares and geography", () => {
  it("rounds shares up", () => {
    expect(perPerson(100, 3)).toBe(34);
    expect(perPerson(0, 3)).toBe(0);
    expect(fareBreakdown({ quotedFare: 180, finalFare: 200, riders: ["a", "b"], maxSeats: 4 })).toMatchObject({ total: 200, share: 100, shareIfFull: 50 });
  });
  it("validates coordinates and distance", () => {
    expect(isValidCoord({ lat: 91, lng: 0 })).toBe(false);
    expect(isValidCoord({ lat: null, lng: 0 })).toBe(false);
    expect(haversineKm({ lat: 13.0285, lng: 77.5409 }, { lat: 13.0836, lng: 77.4844 })).toBeGreaterThan(8);
  });
  it("throttles location writes", () => {
    const at = { lat: 13, lng: 77 };
    expect(shouldWriteLocation(null, at, 0)).toBe(true);
    expect(shouldWriteLocation({ ...at, at: 0 }, { lat: 13.01, lng: 77 }, 5000)).toBe(false);
    expect(shouldWriteLocation({ ...at, at: 0 }, at, 20000)).toBe(false);
    expect(shouldWriteLocation({ ...at, at: 0 }, { lat: 13.001, lng: 77 }, 20000)).toBe(true);
    expect(shouldWriteLocation({ ...at, at: 0 }, at, 61000)).toBe(true);
  });
});

describe("natural language parser", () => {
  const now = new Date(2026, 11, 28, 12, 0);
  it("handles the example from the brief", () => {
    expect(parseRideRequest("I need a ride from REVA University to Yeshwanthpur tomorrow morning.", now))
      .toMatchObject({ pickup: "REVA University", destination: "Yeshwanthpur", date: "2026-12-29", timeFrom: "06:00", timeTo: "11:59" });
  });
  it("handles clock times, weekdays and dates", () => {
    expect(parseRideRequest("from Kempegowda Airport to Majestic today after 6 pm", now))
      .toMatchObject({ pickup: "Kempegowda Airport", destination: "Majestic", date: "2026-12-28", timeFrom: "18:00" });
    expect(parseRideRequest("cab to MG Road on friday at 9am", now)).toMatchObject({ destination: "MG Road", date: "2027-01-01", timeFrom: "08:00", timeTo: "10:00" });
    expect(parseRideRequest("from A Town to B City on 3 jan", now).date).toBe("2027-01-03");
  });
});

describe("ride search", () => {
  const at = (h) => ({ toDate: () => new Date(Date.now() + h * 3600e3) });
  const rides = [
    ride({ id: "1", departureAt: at(2), quotedFare: 300, pickupHub: "REVA University", dropHub: "Yeshwanthpur", pickupCoords: { lat: 13.11, lng: 77.63 }, dropCoords: { lat: 13.02, lng: 77.54 } }),
    ride({ id: "2", departureAt: at(1), quotedFare: 90, pickupHub: "Paris", dropHub: "Lyon", pickupCoords: { lat: 48.85, lng: 2.35 }, dropCoords: { lat: 45.76, lng: 4.83 } }),
    ride({ id: "3", departureAt: at(-5), quotedFare: 90 }),
    ride({ id: "4", departureAt: at(3), status: "cancelled" }),
  ];
  it("hides departed and cancelled rides and sorts by fare", () => {
    expect(searchRides(rides, { sort: "fare" }).map((r) => r.ride.id)).toEqual(["2", "1"]);
  });
  it("matches by proximity and nearby", () => {
    expect(searchRides(rides, { pickup: { name: "Somewhere", lat: 13.115, lng: 77.632 } }).map((r) => r.ride.id)).toEqual(["1"]);
    expect(searchRides(rides, { near: { lat: 48.86, lng: 2.35 } }).map((r) => r.ride.id)).toEqual(["2"]);
  });
});

describe("validation and provider parsing", () => {
  const form = { pickup: { lat: 1, lng: 1 }, drop: { lat: 2, lng: 2 }, date: "2030-01-01", time: "09:00", seats: 3, fare: 100 };
  const now = new Date("2029-12-30").getTime();
  it("validates rides", () => {
    expect(validateRide(form, { now })).toBe("");
    expect(validateRide({ ...form, drop: null }, { now })).toMatch(/Choose both/);
    expect(validateRide({ ...form, date: "2020-01-01" }, { now })).toMatch(/past/);
    expect(validateRide({ ...form, seats: 0 }, { now })).toMatch(/seats/);
  });
  it("parses and de-duplicates geocoder results", () => {
    const f = { geometry: { coordinates: [2.29, 48.85] }, properties: { osm_type: "W", osm_id: 1, name: "Eiffel Tower", city: "Paris", country: "France" } };
    expect(fromPhoton(f)).toMatchObject({ name: "Eiffel Tower", displayName: "Eiffel Tower, Paris, France", lat: 48.85 });
    expect(dedupePlaces([fromPhoton(f), fromPhoton(f)])).toHaveLength(1);
  });
  it("parses routes and rejects failures", () => {
    const [r] = parseOsrm({ code: "Ok", routes: [{ distance: 1500, duration: 300, geometry: { coordinates: [[77, 13]] } }] });
    expect(r).toEqual({ distanceKm: 1.5, durationMin: 5, points: [[13, 77]] });
    expect(() => parseOsrm({ code: "NoRoute" })).toThrow();
  });
  it("verifies gateway signatures", () => {
    const good = createHmac("sha256", "s").update("order_1|pay_1").digest("hex");
    expect(validSignature("order_1", "pay_1", good, "s")).toBe(true);
    expect(validSignature("order_1", "pay_2", good, "s")).toBe(false);
    expect(validSignature("order_1", "pay_1", undefined, "s")).toBe(false);
  });
});
