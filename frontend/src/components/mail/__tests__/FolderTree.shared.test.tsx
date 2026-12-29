import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
import type { Folder } from "@/types/folder";

const { ui, folders } = vi.hoisted(() => ({
  ui: { activeFolder: "INBOX", setActiveFolder: vi.fn(), setViewMode: vi.fn(), effectiveAnimationMode: "off" },
  folders: { current: [] as unknown[] },
}));

vi.mock("@/stores/useUiStore", () => ({ useUiStore: (s: (state: typeof ui) => unknown) => s(ui) }));
vi.mock("@tanstack/react-query", () => ({ useIsFetching: () => 0 }));
vi.mock("@/hooks/useFolders", () => ({
  useFolders: () => ({ data: { folders: folders.current }, isLoading: false, isError: false, refetch: vi.fn() }),
  useRenameFolder: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock("@/hooks/useQuota", () => ({ useQuota: () => ({ data: undefined }) }));
vi.mock("@/hooks/useMessages", () => ({ useMoveMessage: () => ({ mutate: vi.fn() }) }));
vi.mock("@/components/mail/FolderContextMenu", async () => ({
  FolderContextMenu: ({ children }: { children: ReactNode }) => <>{children}</>,
  isSystemFolder: () => true,
}));
vi.mock("@/components/mail/CreateFolderDialog", () => ({ CreateFolderDialog: () => null }));
vi.mock("@/components/accounts/AccountSwitcher", () => ({ AccountSwitcher: () => null }));
vi.mock("@/components/mail/TagSection", () => ({ TagSection: () => null }));
vi.mock("@/components/shared/OutboxFolderRow", () => ({ OutboxFolderRow: () => null }));

import { FolderTree, buildFolderTree, formatFolderName } from "../FolderTree";

function folder(name: string, unread = 0, attributes: string[] = []): Folder {
  return {
    id: name, name, delimiter: "/", attributes, is_subscribed: true,
    total_count: unread, unread_count: unread, recent_messages: [],
  } as unknown as Folder;
}

// As listed by mailcow's Dovecot: no entries for "Shared" or the mailboxes.
const list = [
  folder("Drafts", 0, ["\\Drafts"]),
  folder("INBOX", 3),
  folder("Sent", 0, ["\\Sent"]),
  folder("Shared/abuse@example.com/Drafts"),
  folder("Shared/abuse@example.com/INBOX", 4),
  folder("Shared/abuse@example.com/Junk", 1),
  folder("Shared/sales@example.com/INBOX"),
  folder("Shared/sales@example.com/Sent"),
  folder("Zebra"),
];

describe("shared mailboxes in the folder tree", () => {
  beforeEach(() => {
    folders.current = list;
    ui.setActiveFolder.mockClear();
  });

  it("groups each shared mailbox under its address, after the user's own folders", () => {
    const tree = buildFolderTree(list);
    expect(tree.map((n) => n.folder.name)).toEqual(["INBOX", "Drafts", "Sent", "Zebra", "Shared"]);
    const shared = tree[4].children;
    expect(shared.map((n) => n.displayName)).toEqual(["abuse@example.com", "sales@example.com"]);
    expect(shared[0].children.map((n) => n.displayName)).toEqual(["INBOX", "Drafts", "Junk"]);
  });

  it("leaves accounts without shared mailboxes unchanged", () => {
    expect(buildFolderTree([folder("INBOX"), folder("Sent")]).map((n) => n.folder.name)).toEqual(["INBOX", "Sent"]);
  });

  it("starts collapsed with an unread count, and opens the right folder", () => {
    render(<FolderTree />);
    expect(screen.getByText("Shared mailboxes")).toBeTruthy();
    expect(screen.getAllByText("Drafts")).toHaveLength(1);
    expect(screen.getByText("5")).toBeTruthy();

    fireEvent.click(screen.getByText("abuse@example.com"));
    expect(ui.setActiveFolder).not.toHaveBeenCalled();
    expect(screen.getAllByText("Drafts")).toHaveLength(2);

    fireEvent.click(screen.getAllByText("Inbox")[1]);
    expect(ui.setActiveFolder).toHaveBeenCalledWith("Shared/abuse@example.com/INBOX");
  });

  it("names the mailbox outside the tree", () => {
    expect(formatFolderName("Shared/abuse@example.com/INBOX")).toBe("abuse@example.com / Inbox");
    expect(formatFolderName("INBOX")).toBe("Inbox");
  });

  it("protects system folders of shared mailboxes", async () => {
    const { isSystemFolder } = await vi.importActual<typeof import("../FolderContextMenu")>("../FolderContextMenu");
    expect(isSystemFolder("Shared/abuse@example.com/INBOX")).toBe(true);
    expect(isSystemFolder("Shared/abuse@example.com/Projects")).toBe(false);
  });
});
