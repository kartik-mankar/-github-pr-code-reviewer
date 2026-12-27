import { createHmac } from "node:crypto";
import { verifyGithubSignature } from "../src/security/signature";

describe("verifyGithubSignature", () => {
  const secret = "test-secret";
  const body = Buffer.from('{"action":"opened"}');
  const valid = "sha256=" + createHmac("sha256", secret).update(body).digest("hex");

  it("accepts a valid signature", () => {
    expect(verifyGithubSignature(body, valid, secret)).toBe(true);
  });

  it("rejects an invalid signature", () => {
    expect(verifyGithubSignature(body, valid, "wrong-secret")).toBe(false);
  });

  it("rejects a missing or malformed signature", () => {
    expect(verifyGithubSignature(body, undefined, secret)).toBe(false);
    expect(verifyGithubSignature(body, "sha1=bad", secret)).toBe(false);
  });
});
