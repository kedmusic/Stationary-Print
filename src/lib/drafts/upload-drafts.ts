import type { UploadDraft } from "@/types/upload-draft";

const DATABASE_NAME = "printdesk-upload-drafts";
const DATABASE_VERSION = 1;
const STORE_NAME = "drafts";

function openDraftDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("Draft recovery is unavailable in this browser."));
      return;
    }

    const request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION);
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, { keyPath: "shopId" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () =>
      reject(request.error || new Error("Could not open draft storage."));
  });
}

async function runDraftRequest<T>(
  mode: IDBTransactionMode,
  action: (store: IDBObjectStore) => IDBRequest<T>
): Promise<T | undefined> {
  const database = await openDraftDatabase();

  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, mode);
    const request = action(transaction.objectStore(STORE_NAME));
    let result: T | undefined;
    request.onsuccess = () => {
      result = request.result;
    };
    request.onerror = () =>
      reject(request.error || new Error("Could not access the saved draft."));
    transaction.onabort = () => {
      database.close();
      reject(transaction.error || new Error("Draft storage transaction failed."));
    };
    transaction.oncomplete = () => {
      database.close();
      resolve(result);
    };
    transaction.onerror = () => {
      database.close();
      reject(transaction.error || new Error("Draft storage transaction failed."));
    };
  });
}

export function loadUploadDraft(shopId: string): Promise<UploadDraft | undefined> {
  return runDraftRequest<UploadDraft | undefined>(
    "readonly",
    (store) => store.get(shopId)
  );
}

export async function saveUploadDraft(draft: UploadDraft): Promise<void> {
  await runDraftRequest<IDBValidKey>(
    "readwrite",
    (store) => store.put(draft)
  );
}

export async function clearUploadDraft(shopId: string): Promise<void> {
  await runDraftRequest<undefined>("readwrite", (store) =>
    store.delete(shopId)
  );
}
