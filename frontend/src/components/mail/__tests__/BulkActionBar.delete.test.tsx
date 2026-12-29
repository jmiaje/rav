import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { isFolder, siblingFolder } from "@/lib/shared-folders";

const { ui, move, del } = vi.hoisted(() => ({
  ui: {
    activeFolder: "INBOX", selectedMessageUids: [1, 2], selectedMessageUid: null, bulkSelectMode: true,
    effectiveAnimationMode: "off", clearBulkSelection: vi.fn(), selectMessage: vi.fn(),
  },
  move: vi.fn(async () => ({ failed_uids: [] })),
  del: vi.fn(async () => ({ failed_uids: [] })),
}));

vi.mock("@/stores/useUiStore", () => ({ useUiStore: (s: (state: typeof ui) => unknown) => s(ui) }));
vi.mock("@/hooks/useMessages", () => ({
  useBulkUpdateFlags: () => ({ mutateAsync: vi.fn() }),
  useBulkMoveMessages: () => ({ mutateAsync: move }),
  useBulkDeleteMessages: () => ({ mutateAsync: del }),
  useMoveMessage: () => ({ mutate: vi.fn() }),
}));
vi.mock("@/hooks/useFolders", () => ({ useFolders: () => ({ data: { folders: [] } }), useRenameFolder: () => ({}) }));
vi.mock("@/hooks/useTags", () => ({ useTags: () => ({ data: { tags: [] } }), useBulkAddTag: () => ({ mutate: vi.fn() }) }));
vi.mock("../FolderTree", () => ({ formatFolderName: (n: string) => n }));

import { BulkActionBar } from "../BulkActionBar";

describe("bulk delete", () => {
  beforeEach(() => { move.mockClear(); del.mockClear(); });

  it.each([
    ["INBOX", "Trash"],
    ["Shared/sales@example.com/INBOX", "Shared/sales@example.com/Trash"],
  ])("moves messages from %s to %s", async (folder, trash) => {
    ui.activeFolder = folder;
    render(<BulkActionBar />);
    fireEvent.click(screen.getByLabelText("Delete"));
    await waitFor(() => expect(move).toHaveBeenCalledWith({ fromFolder: folder, toFolder: trash, uids: [1, 2] }));
    expect(del).not.toHaveBeenCalled();
  });

  it.each(["Trash", "Shared/sales@example.com/Trash"])("deletes for good from %s", async (folder) => {
    ui.activeFolder = folder;
    render(<BulkActionBar />);
    fireEvent.click(screen.getByLabelText("Delete"));
    await waitFor(() => expect(del).toHaveBeenCalledWith({ folder, uids: [1, 2] }));
    expect(move).not.toHaveBeenCalled();
  });
});

describe("siblingFolder", () => {
  it("stays within the mailbox", () => {
    expect(siblingFolder("Projects", "Archive")).toBe("Archive");
    expect(siblingFolder("Shared/a@example.com/Projects/Work", "Archive")).toBe("Shared/a@example.com/Archive");
    expect(isFolder("Shared/a@example.com/Trash", "Trash")).toBe(true);
    expect(isFolder("Shared/a@example.com/Projects/Trash", "Trash")).toBe(false);
  });
});
