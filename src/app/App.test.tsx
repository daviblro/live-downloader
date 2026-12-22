import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { RecordingJob } from "../shared/contracts";
import { demoPayload } from "../mocks/demoPayload";
import App from "./App";

const apiMock = vi.hoisted(() => ({
  bootstrap: vi.fn(),
  listenEngine: vi.fn(),
  checkForUpdate: vi.fn(),
  pauseAll: vi.fn(),
  updateTarget: vi.fn(),
  updateSettings: vi.fn(),
  twitchStatus: vi.fn(),
  activeRecordingSize: vi.fn(),
  notify: vi.fn(),
  history: vi.fn(),
  renameRecording: vi.fn(),
  deleteRecordings: vi.fn(),
  removeRecordings: vi.fn(),
}));

vi.mock("../shared/tauri/client", () => ({ api: apiMock, isDesktop: true }));

const finished: RecordingJob = {
  id: "finished",
  targetId: "5",
  targetName: "CodeCove",
  targetAvatarUrl: null,
  state: "Completed",
  startedAt: "2026-01-01T10:00:00Z",
  finishedAt: "2026-01-01T11:00:00Z",
  outputPath: "C:\\Videos\\CodeCove v1.5.mp4",
  fileExists: true,
  fileSizeBytes: 2_000_000_000,
  message: "Recording completed",
  processId: null,
};
const recordings: RecordingJob[] = [
  {
    ...finished,
    id: "active",
    state: "Recording",
    finishedAt: null,
    outputPath: null,
    fileExists: false,
    fileSizeBytes: null,
  },
  finished,
  {
    ...finished,
    id: "no-file",
    state: "Failed",
    outputPath: null,
    fileExists: false,
    fileSizeBytes: null,
  },
];

// Skipping visibility checks keeps role queries fast on a whole page in jsdom.
const button = (name: string) => screen.getByRole("button", { name, hidden: true });
const findButton = (name: string) => screen.findByRole("button", { name, hidden: true });

describe("App", () => {
  beforeAll(() => {
    window.matchMedia ??= vi.fn().mockReturnValue({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
  });
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    apiMock.bootstrap.mockResolvedValue(demoPayload);
    apiMock.listenEngine.mockResolvedValue(vi.fn());
    apiMock.checkForUpdate.mockResolvedValue({ configured: true, update: null });
    apiMock.twitchStatus.mockResolvedValue({ available: true, connected: false, login: null });
    apiMock.activeRecordingSize.mockResolvedValue(1_500_000_000);
    apiMock.history.mockResolvedValue(recordings);
  });
  afterEach(cleanup);

  it("shows an error with a retry instead of sample data when loading fails", async () => {
    const user = userEvent.setup();
    apiMock.bootstrap.mockRejectedValueOnce("database is locked");
    render(<App />);

    expect(await screen.findByRole("alert")).toHaveTextContent("database is locked");
    expect(screen.queryByText("Northernlight")).not.toBeInTheDocument();

    await user.click(button("Try again"));
    expect((await screen.findAllByText("Northernlight")).length).toBeGreaterThan(0);
  });

  it("asks before pausing everything while recordings are active", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(await findButton("Pause all"));
    expect(screen.getByRole("dialog")).toHaveTextContent("3 recordings are in progress");
    await user.click(button("Cancel"));
    expect(apiMock.pauseAll).not.toHaveBeenCalled();

    await user.click(button("Pause all"));
    await user.click(button("Pause and stop"));
    await waitFor(() => expect(apiMock.pauseAll).toHaveBeenCalledOnce());
  });

  it("pauses only the selected source from the inspector", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(await findButton("CodeCove"));
    await user.click(button("Pause source"));
    await waitFor(() =>
      expect(apiMock.updateTarget).toHaveBeenCalledWith({
        id: "5",
        name: "CodeCove",
        url: "https://www.twitch.tv/codecove",
        enabled: false,
      }),
    );
    expect(apiMock.pauseAll).not.toHaveBeenCalled();
  });

  it("asks before leaving settings with unsaved changes", async () => {
    const user = userEvent.setup();
    render(<App />);
    const nav = await screen.findByRole("navigation", { hidden: true });
    await user.click(within(nav).getByText("Settings"));
    await user.type(screen.getByLabelText("Download directory"), "2");
    await user.click(within(nav).getByText("Help"));
    await user.click(button("Keep editing"));
    expect(screen.getByLabelText("Download directory")).toBeInTheDocument();

    await user.click(within(nav).getByText("Help"));
    await user.click(button("Discard changes"));
    expect(await screen.findByRole("heading", { name: "Help" })).toBeInTheDocument();
  });

  const openRecordings = async () => {
    const user = userEvent.setup();
    render(<App />);
    const nav = await screen.findByRole("navigation", { hidden: true });
    await user.click(within(nav).getByText("Recordings"));
    await screen.findByText("CodeCove v1.5.mp4");
    return user;
  };

  it("renames a recording and explains a refused name", async () => {
    const user = await openRecordings();
    apiMock.renameRecording.mockRejectedValueOnce("A file with that name already exists.");
    await user.click(button("Rename: CodeCove v1.5.mp4"));
    const field = screen.getByLabelText(/File name/);
    expect(field).toHaveValue("CodeCove v1.5");
    await user.clear(field);
    await user.type(field, "Finals");
    await user.click(button("Rename"));
    expect(await screen.findByRole("alert")).toHaveTextContent("already exists");

    apiMock.history.mockClear();
    await user.click(button("Rename"));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(apiMock.renameRecording).toHaveBeenLastCalledWith("finished", "Finals");
    await waitFor(() => expect(apiMock.history).toHaveBeenCalled());
  });

  it("deletes selected recordings only after confirming, never active ones", async () => {
    const user = await openRecordings();
    apiMock.deleteRecordings.mockResolvedValue({ deleted: 2, kept: 0 });
    await user.click(
      screen.getByRole("checkbox", { name: "Select all recordings on this page", hidden: true }),
    );
    expect(screen.getByText(/2 selected/)).toBeInTheDocument();
    await user.click(button("Delete"));
    const dialog = within(screen.getByRole("dialog"));
    expect(dialog.getByRole("heading")).toHaveTextContent("Delete 2 recordings?");
    expect(apiMock.deleteRecordings).not.toHaveBeenCalled();
    await user.click(dialog.getByRole("button", { name: "Delete", hidden: true }));
    await waitFor(() =>
      expect(apiMock.deleteRecordings).toHaveBeenCalledWith(["finished", "no-file"]),
    );
  });
});
