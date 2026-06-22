const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface FeedCursor {
  createdAt: Date;
  id: string;
}

export function encodeFeedCursor(item: { createdAt: Date; id: string }): string {
  return Buffer
    .from(JSON.stringify({ createdAt: item.createdAt.toISOString(), id: item.id }))
    .toString("base64url");
}

export function decodeFeedCursor(cursor: string): FeedCursor {
  try {
    const value = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")) as {
      createdAt?: unknown;
      id?: unknown;
    };
    if (typeof value.createdAt !== "string" || typeof value.id !== "string" || !UUID_PATTERN.test(value.id)) {
      throw new Error("Invalid cursor");
    }
    const createdAt = new Date(value.createdAt);
    if (Number.isNaN(createdAt.getTime())) {
      throw new Error("Invalid cursor");
    }
    return { createdAt, id: value.id };
  } catch {
    throw new Error("Invalid cursor");
  }
}
