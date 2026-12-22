import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { WatchTarget } from "../../../shared/contracts";
import { I18nProvider } from "../../../shared/i18n";
import { WatchTable } from "./WatchTable";

const target: WatchTarget = {
  id: "target-1",
  name: "Example",
  url: "https://example.com/live",
  enabled: true,
  state: "Watching",
  statusDetail: "Waiting for live stream",
  nextCheckAt: null,
  lastCheckedAt: null,
  lastRecordingAt: null,
  activeJobId: null,
  createdAt: "2024-01-01T00:00:00Z",
  providerUserId: null,
  avatarUrl: null,
};

describe("WatchTable", () => {
  afterEach(cleanup);

  it("invokes row actions", async () => {
    const user = userEvent.setup();
    const onCheck = vi.fn();
    const onEdit = vi.fn();
    const onToggle = vi.fn();
    const onRemove = vi.fn();
    render(
      <I18nProvider locale="en">
        <WatchTable
          onOpenChannel={vi.fn()}
          targets={[target]}
          monitoring
          actions={{ onCheck, onEdit, onToggle, onRemove }}
        />
      </I18nProvider>,
    );

    await user.click(screen.getByRole("button", { name: "Check Example now" }));
    await user.click(screen.getByRole("button", { name: "Edit Example" }));
    await user.click(screen.getByRole("button", { name: "Pause Example" }));
    await user.click(screen.getByRole("button", { name: "Remove Example" }));

    expect(onCheck).toHaveBeenCalledWith(target);
    expect(onEdit).toHaveBeenCalledWith(target);
    expect(onToggle).toHaveBeenCalledWith(target);
    expect(onRemove).toHaveBeenCalledWith(target);
  });

  it("selects a source from the keyboard", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    render(
      <I18nProvider locale="en">
        <WatchTable
          onOpenChannel={vi.fn()}
          targets={[target]}
          monitoring
          selection={{ selectedId: null, onSelect }}
        />
      </I18nProvider>,
    );
    await user.tab();
    await user.keyboard("{Enter}");
    expect(onSelect).toHaveBeenCalledExactlyOnceWith(target);
  });

  it("opens a channel without selecting its row", async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const onOpenChannel = vi.fn();
    render(
      <I18nProvider locale="en">
        <WatchTable
          targets={[target]}
          monitoring
          onOpenChannel={onOpenChannel}
          selection={{ selectedId: null, onSelect }}
        />
      </I18nProvider>,
    );
    await user.click(screen.getByRole("button", { name: "Open Example in the browser" }));
    expect(onOpenChannel).toHaveBeenCalledExactlyOnceWith(target);
    expect(onSelect).not.toHaveBeenCalled();
  });

  it("explains why a source needs attention, in the user's language", () => {
    const failing: WatchTarget = {
      ...target,
      state: "Needs attention",
      statusDetail: "yt-dlp could not check the stream: ERROR: subscribers only",
    };
    render(
      <I18nProvider locale="pt-BR">
        <WatchTable onOpenChannel={vi.fn()} targets={[failing]} monitoring />
      </I18nProvider>,
    );
    expect(
      screen.getByText("O yt-dlp não conseguiu verificar a stream: subscribers only"),
    ).toBeInTheDocument();
  });

  it("does not show sources as watched while monitoring is paused", () => {
    render(
      <I18nProvider locale="en">
        <WatchTable onOpenChannel={vi.fn()} targets={[target]} monitoring={false} />
      </I18nProvider>,
    );
    expect(screen.getByText("Paused")).toBeInTheDocument();
    expect(screen.queryByText("Watching")).not.toBeInTheDocument();
  });
});
