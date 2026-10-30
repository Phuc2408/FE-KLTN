/**
 * Stores the mock conference backend's files — submitted PDF versions and
 * images attached to comments. IndexedDB holds Blobs natively and has room for
 * real papers, unlike localStorage; when it is unavailable (private mode,
 * tests) the vault falls back to memory.
 */

// Name predates comment images; kept so earlier submissions stay readable.
const DB_NAME = "kltn-mock-pdfs";
const STORE_NAME = "pdfs";

const memory = new Map<string, Blob>();

const openDb = () =>
    new Promise<IDBDatabase | null>((resolve) => {
        if (typeof indexedDB === "undefined") {
            resolve(null);
            return;
        }

        try {
            const request = indexedDB.open(DB_NAME, 1);
            request.onupgradeneeded = () => request.result.createObjectStore(STORE_NAME);
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => resolve(null);
        } catch {
            resolve(null);
        }
    });

const run = async <T>(
    mode: IDBTransactionMode,
    action: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T | undefined> => {
    const database = await openDb();
    if (!database) {
        return undefined;
    }

    return new Promise<T | undefined>((resolve, reject) => {
        const request = action(database.transaction(STORE_NAME, mode).objectStore(STORE_NAME));
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    }).finally(() => database.close());
};

export const fileVault = {
    async put(id: string, blob: Blob) {
        memory.set(id, blob);
        await run("readwrite", (store) => store.put(blob, id)).catch(() => undefined);
    },

    async get(id: string): Promise<Blob | null> {
        const cached = memory.get(id);
        if (cached) {
            return cached;
        }

        const stored = await run<Blob>("readonly", (store) => store.get(id)).catch(() => undefined);
        return stored ?? null;
    },

    async remove(ids: string[]) {
        ids.forEach((id) => memory.delete(id));
        await Promise.all(
            ids.map((id) => run("readwrite", (store) => store.delete(id)).catch(() => undefined))
        );
    },
};
