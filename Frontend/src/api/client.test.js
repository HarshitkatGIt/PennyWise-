import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import client from "./client";

const respondOk = (config) => ({
  data: { ok: true },
  status: 200,
  statusText: "OK",
  headers: {},
  config,
});

const rejectWith401 = (config) =>
  Promise.reject({
    config,
    response: { status: 401, data: { message: "Not authorized" } },
  });

describe("API client auth handling", () => {
  beforeEach(() => {
    localStorage.clear();
    window.history.replaceState({}, "", "/login");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    client.defaults.adapter = undefined;
  });

  it("adds the bearer token to authenticated requests", async () => {
    localStorage.setItem("token", "abc123");
    let captured;
    client.defaults.adapter = async (config) => {
      captured = config;
      return respondOk(config);
    };

    const res = await client.get("/expenses");
    expect(res.data).toEqual({ ok: true });
    expect(captured.headers.Authorization).toBe("Bearer abc123");
  });

  it("does not clear session storage on a 401 from login", async () => {
    localStorage.setItem("token", "stale-token");
    localStorage.setItem("user", '{"name":"Asha"}');
    client.defaults.adapter = (config) => rejectWith401(config);

    await expect(
      client.post("/auth/login", { email: "a@example.com", password: "wrong" })
    ).rejects.toMatchObject({ response: { status: 401 } });
    expect(localStorage.getItem("token")).toBe("stale-token");
    expect(localStorage.getItem("user")).toBe('{"name":"Asha"}');
  });

  it("does not clear session storage on a tokenless 401", async () => {
    localStorage.setItem("user", '{"name":"Asha"}');
    client.defaults.adapter = (config) => rejectWith401(config);

    await expect(client.get("/expenses")).rejects.toMatchObject({
      response: { status: 401 },
    });
    expect(localStorage.getItem("token")).toBeNull();
    expect(localStorage.getItem("user")).toBe('{"name":"Asha"}');
  });

  it("clears storage and redirects once on an authenticated 401", async () => {
    localStorage.setItem("token", "expired-token");
    localStorage.setItem("user", '{"name":"Asha"}');
    const assign = vi.fn();
    vi.stubGlobal("window", {
      location: { pathname: "/expenses", assign },
    });
    client.defaults.adapter = (config) => rejectWith401(config);

    await expect(client.get("/expenses")).rejects.toMatchObject({
      response: { status: 401 },
    });
    expect(localStorage.getItem("token")).toBeNull();
    expect(localStorage.getItem("user")).toBeNull();
    expect(assign).toHaveBeenCalledTimes(1);
    expect(assign).toHaveBeenCalledWith("/login");

    await expect(client.get("/expenses")).rejects.toMatchObject({
      response: { status: 401 },
    });
    expect(assign).toHaveBeenCalledTimes(1);
  });
});
