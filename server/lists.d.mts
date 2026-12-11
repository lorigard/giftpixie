export interface ListsStore {
  get(userId: string): Promise<{ updatedAt: number; data: unknown } | null>;
  put(userId: string, record: { updatedAt: number; data: unknown }, expectedAt: number): Promise<boolean>;
}
export function handle(args: { method: string; body?: string; userId: string | null; store: ListsStore; now?: number }): Promise<{ status: number; body: unknown }>;
