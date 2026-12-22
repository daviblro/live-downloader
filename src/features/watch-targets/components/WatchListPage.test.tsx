import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { demoPayload } from "../../../mocks/demoPayload";
import { I18nProvider } from "../../../shared/i18n";
import { WatchListPage } from "./WatchListPage";

const actions = { onCheck: vi.fn(), onEdit: vi.fn(), onToggle: vi.fn(), onRemove: vi.fn() };

describe("WatchListPage", () => {
  afterEach(cleanup);

  it("filters by the state shown in the user's language", async () => {
    const user = userEvent.setup();
    render(
      <I18nProvider locale="pt-BR">
        <WatchListPage
          onOpenChannel={vi.fn()}
          targets={demoPayload.targets}
          monitoring
          onAdd={vi.fn()}
          actions={actions}
        />
      </I18nProvider>,
    );
    await user.type(screen.getByRole("searchbox"), "gravando");
    expect(screen.getByText("3 de 6 fontes")).toBeInTheDocument();
    expect(screen.queryByText("CodeCove")).not.toBeInTheDocument();
  });

  it("does not call the list empty when nothing matches", async () => {
    const user = userEvent.setup();
    render(
      <I18nProvider locale="en">
        <WatchListPage
          onOpenChannel={vi.fn()}
          targets={demoPayload.targets}
          monitoring
          onAdd={vi.fn()}
          actions={actions}
        />
      </I18nProvider>,
    );
    await user.type(screen.getByRole("searchbox"), "zzz");
    expect(screen.getByText("No sources match “zzz”.")).toBeInTheDocument();
    expect(screen.queryByText("Your watch list is empty.")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Clear filter" }));
    expect(screen.getByText("CodeCove")).toBeInTheDocument();
  });
});
