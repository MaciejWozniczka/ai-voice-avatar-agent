import { describe, expect, it } from "vitest";
import { canConnect, canSend, isConnected, type SessionStatus } from "./training-session";

const ALL: SessionStatus[] = [
  "disconnected",
  "connecting",
  "ready",
  "listening",
  "responding",
  "error",
];

const allowed = (predicate: (status: SessionStatus) => boolean) => ALL.filter(predicate);

describe("status sesji", () => {
  it("pozwala wysyłać pytania tylko w gotowej sesji", () => {
    expect(allowed(canSend)).toEqual(["ready", "listening"]);
  });

  it("pozwala łączyć się tylko z rozłączonej sesji lub po błędzie", () => {
    expect(allowed(canConnect)).toEqual(["disconnected", "error"]);
  });

  it("traktuje sesję jako połączoną od gotowości do odpowiadania", () => {
    expect(allowed(isConnected)).toEqual(["ready", "listening", "responding"]);
  });
});
