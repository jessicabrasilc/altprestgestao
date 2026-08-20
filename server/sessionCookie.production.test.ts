import { afterEach, describe, expect, it, vi } from "vitest";
import { getSessionCookieOptions } from "./_core/cookies";

function makeRequest(protocol: string, forwardedProto?: string) {
  return {
    protocol,
    headers: forwardedProto ? { "x-forwarded-proto": forwardedProto } : {},
  } as never;
}

describe("cookies de sessão", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("mantém o cookie seguro no domínio publicado mesmo atrás de proxy HTTP interno", () => {
    vi.stubEnv("NODE_ENV", "production");

    expect(getSessionCookieOptions(makeRequest("http"))).toMatchObject({
      httpOnly: true,
      path: "/",
      sameSite: "none",
      secure: true,
    });
  });

  it("reconhece HTTPS encaminhado durante o desenvolvimento", () => {
    vi.stubEnv("NODE_ENV", "development");

    expect(getSessionCookieOptions(makeRequest("http", "https"))).toMatchObject({
      secure: true,
      sameSite: "none",
    });
  });
});

