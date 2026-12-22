import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { WatchTarget } from "../../../shared/contracts";
import { I18nProvider } from "../../../shared/i18n";
import { AddStreamDialog } from "./AddStreamDialog";

describe("AddStreamDialog", () => {
  afterEach(cleanup);

  it("submits valid stream details and closes", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();
    render(
      <I18nProvider locale="en">
        <AddStreamDialog onClose={onClose} onSubmit={onSubmit} />
      </I18nProvider>,
    );

    await user.type(screen.getByLabelText("Source name"), "Example");
    await user.type(screen.getByLabelText("Stream URL"), "https://example.com/live");
    await user.click(screen.getByRole("button", { name: "Add stream" }));

    expect(onSubmit).toHaveBeenCalledWith({ name: "Example", url: "https://example.com/live" });
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("names the source after its channel and accepts a URL without a scheme", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(
      <I18nProvider locale="en">
        <AddStreamDialog onClose={vi.fn()} onSubmit={onSubmit} />
      </I18nProvider>,
    );
    await user.type(screen.getByLabelText("Stream URL"), "twitch.tv/northernlight");
    expect(screen.getByLabelText("Source name")).toHaveValue("northernlight");
    await user.click(screen.getByRole("button", { name: "Add stream" }));
    expect(onSubmit).toHaveBeenCalledWith({
      name: "northernlight",
      url: "https://twitch.tv/northernlight",
    });
  });

  it("keeps typed details when the user clicks outside", async () => {
    const user = userEvent.setup();
    const onClose = vi.fn();
    render(
      <I18nProvider locale="en">
        <AddStreamDialog onClose={onClose} onSubmit={vi.fn()} />
      </I18nProvider>,
    );
    const dialog = screen.getByRole("dialog");
    await user.type(screen.getByLabelText("Stream URL"), "not a url");
    await user.click(dialog);
    expect(onClose).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Add stream" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Enter a web address");

    await user.clear(screen.getByLabelText("Stream URL"));
    await user.click(dialog);
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("prefills and submits an existing stream", async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    const target: WatchTarget = {
      id: "target-1",
      name: "Old name",
      url: "https://www.twitch.tv/oldname",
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
    render(
      <I18nProvider locale="en">
        <AddStreamDialog target={target} onClose={vi.fn()} onSubmit={onSubmit} />
      </I18nProvider>,
    );

    expect(screen.getByRole("heading", { name: "Edit stream" })).toBeInTheDocument();
    const name = screen.getByLabelText("Source name");
    await user.clear(name);
    await user.type(name, "New name");
    await user.click(screen.getByRole("button", { name: "Save changes" }));

    expect(onSubmit).toHaveBeenCalledWith({
      name: "New name",
      url: "https://www.twitch.tv/oldname",
    });
  });
});
