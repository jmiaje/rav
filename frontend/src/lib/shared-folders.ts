/**
 * Mailboxes other users have shared with this account.
 *
 * mailcow's Dovecot exposes them in a "Shared/%u/" namespace, so a folder is
 * named e.g. "Shared/sales@example.com/INBOX".
 */
export const SHARED_ROOT = "Shared";

export type SharedFolder = {
  /** Address of the mailbox the folder belongs to. */
  mailbox: string;
  /** Folder path within that mailbox, e.g. "INBOX" or "Projects/Work". */
  path: string;
};

/** Split a shared folder's name, or return null for the user's own folders. */
export function parseSharedFolder(name: string): SharedFolder | null {
  const match = /^Shared\/([^/]+@[^/]+)\/(.+)$/.exec(name);
  return match ? { mailbox: match[1], path: match[2] } : null;
}
