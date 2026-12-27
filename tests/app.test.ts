import request from "supertest";
import { app } from "../src/app";

describe("HTTP service", () => {
  it("returns health status", async () => {
    const response = await request(app).get("/health");
    expect(response.status).toBe(200);
    expect(response.body.status).toBe("ok");
  });

  it("returns 404 for unknown paths", async () => {
    const response = await request(app).get("/missing");
    expect(response.status).toBe(404);
  });
});
