import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { describe, expect, it, vi } from "vitest";
import registerMessageTimestamps from "../extensions/message-timestamps.js";

type EntryRenderer = Parameters<ExtensionAPI["registerEntryRenderer"]>[1];
type TurnEndHandler = Parameters<ExtensionAPI["on"]>[1];

function setup() {
  const registerEntryRenderer = vi.fn();
  const on = vi.fn();
  const appendEntry = vi.fn();

  registerMessageTimestamps({
    registerEntryRenderer,
    on,
    appendEntry,
  } as unknown as ExtensionAPI);

  return {
    appendEntry,
    on,
    registerEntryRenderer,
    renderer: registerEntryRenderer.mock.calls[0]?.[1] as EntryRenderer,
    turnEnd: on.mock.calls[0]?.[1] as TurnEndHandler,
  };
}

describe("message timestamps", () => {
  it("registers one timestamp renderer and one turn-end handler", () => {
    const { on, registerEntryRenderer } = setup();

    expect(registerEntryRenderer).toHaveBeenCalledOnce();
    expect(registerEntryRenderer).toHaveBeenCalledWith(
      "assistant-timestamp",
      expect.any(Function),
    );
    expect(on).toHaveBeenCalledOnce();
    expect(on).toHaveBeenCalledWith("turn_end", expect.any(Function));
  });

  it("ignores non-assistant turns", () => {
    const { appendEntry, turnEnd } = setup();

    turnEnd({
      message: { role: "user", timestamp: 1_700_000_000_000 },
    } as never, {} as never);

    expect(appendEntry).not.toHaveBeenCalled();
  });

  it("preserves the assistant message timestamp", () => {
    const { appendEntry, turnEnd } = setup();
    const timestamp = 1_700_000_000_123;

    turnEnd({
      message: { role: "assistant", timestamp },
    } as never, {} as never);

    expect(appendEntry).toHaveBeenCalledOnce();
    expect(appendEntry).toHaveBeenCalledWith("assistant-timestamp", {
      timestamp,
    });
  });

  it("renders the stored timestamp using the current locale", () => {
    const { renderer } = setup();
    const timestamp = 1_700_000_000_123;
    const theme = {
      fg: vi.fn((_color: string, text: string) => `dim:${text}`),
    };

    const rendered = renderer(
      { data: { timestamp } } as never,
      {} as never,
      theme as never,
    );

    expect(theme.fg).toHaveBeenCalledWith(
      "dim",
      new Date(timestamp).toLocaleString(),
    );
    expect(rendered?.render(200)[0]?.trimEnd()).toBe(
      ` dim:${new Date(timestamp).toLocaleString()}`,
    );
  });
});
