import { HealthController } from "./health.controller";

describe("HealthController", () => {
  it("returns a healthy service response", () => {
    expect(new HealthController().getHealth()).toEqual({
      status: "ok",
      service: "bizpilot-api",
    });
  });
});
