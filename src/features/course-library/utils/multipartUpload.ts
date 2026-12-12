// Uploads one file to the video pipeline (upload.rprdac.com) in parts.
// The backend gives a signed upload grant; this file never touches the backend.
//
// Flow: POST {url} -> { uploadId } ; PUT {url}/parts/{n}?uploadId= (one part each)
//       POST {url}/complete { uploadId, parts } ; DELETE {url}?uploadId= to cancel.
// A failed part is retried on its own, so a dropped connection only re-sends that part.

import type { UploadTarget } from "../types/courseLibrary.types";

const PARALLEL_PARTS = 3;
const MAX_ATTEMPTS = 6; // ~1 minute of retries per part
const RETRY_BASE_MS = 1000;

export class UploadCancelled extends Error {
  constructor() {
    super("Upload cancelled.");
    this.name = "UploadCancelled";
  }
}

class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

interface UploadOptions {
  signal: AbortSignal;
  onProgress: (uploadedBytes: number) => void;
  /** Called when the grant expired mid-upload; returns a fresh one. */
  renewGrant: () => Promise<UploadTarget>;
}

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener(
      "abort",
      () => {
        clearTimeout(timer);
        reject(new UploadCancelled());
      },
      { once: true },
    );
  });

async function readError(response: Response): Promise<string> {
  try {
    const body = (await response.json()) as { message?: string };
    if (body.message) return body.message;
  } catch {
    // not JSON
  }
  return `Upload server answered ${response.status}.`;
}

/** PUT with upload progress (fetch can't report upload progress). */
function putPart(
  url: string,
  token: string,
  body: Blob,
  signal: AbortSignal,
  onLoaded: (bytes: number) => void,
): Promise<{ partNumber: number; etag: string }> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Authorization", `Bearer ${token}`);
    xhr.upload.onprogress = (event) => onLoaded(event.loaded);
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText));
        } catch {
          reject(new HttpError(xhr.status, "Bad reply from upload server."));
        }
        return;
      }
      let message = `Upload server answered ${xhr.status}.`;
      try {
        message = JSON.parse(xhr.responseText).message ?? message;
      } catch {
        // not JSON
      }
      reject(new HttpError(xhr.status, message));
    };
    // Network drop or CORS failure: status 0, worth retrying.
    xhr.onerror = () => reject(new HttpError(0, "Network error."));
    xhr.ontimeout = () => reject(new HttpError(0, "Network timeout."));
    const abort = () => xhr.abort();
    signal.addEventListener("abort", abort, { once: true });
    xhr.onabort = () => reject(new UploadCancelled());
    xhr.onloadend = () => signal.removeEventListener("abort", abort);
    xhr.send(body);
  });
}

const isRetryable = (error: unknown) =>
  error instanceof HttpError &&
  (error.status === 0 || error.status === 429 || error.status >= 500);

export async function uploadFileInParts(
  file: File,
  initialTarget: UploadTarget,
  { signal, onProgress, renewGrant }: UploadOptions,
): Promise<void> {
  let target = initialTarget;
  const auth = () => ({ Authorization: `Bearer ${target.token}` });

  // Renews the grant once per expiry, even if several parts hit 401 together.
  let renewing: Promise<void> | null = null;
  const refreshGrant = () => {
    renewing ??= renewGrant().then((fresh) => {
      target = fresh;
      renewing = null;
    });
    return renewing;
  };

  const begin = await fetch(target.url, {
    method: "POST",
    headers: auth(),
    signal,
  });
  if (!begin.ok) throw new Error(await readError(begin));
  const { uploadId, partSizeBytes } = (await begin.json()) as {
    uploadId: string;
    partSizeBytes: number;
  };

  const partCount = Math.max(1, Math.ceil(file.size / partSizeBytes));
  const loaded = new Array<number>(partCount).fill(0);
  const report = () => onProgress(loaded.reduce((a, b) => a + b, 0));
  const parts: { partNumber: number; etag: string }[] = [];

  const cancelOnServer = () =>
    fetch(`${target.url}?uploadId=${encodeURIComponent(uploadId)}`, {
      method: "DELETE",
      headers: auth(),
      keepalive: true,
    }).catch(() => undefined);

  // Stops the other parts as soon as one part fails for good.
  const stopAll = new AbortController();
  const stopOnCancel = () => stopAll.abort();
  signal.addEventListener("abort", stopOnCancel, { once: true });

  async function sendPart(index: number) {
    const partNumber = index + 1;
    const start = index * partSizeBytes;
    const blob = file.slice(start, Math.min(start + partSizeBytes, file.size));

    let renewals = 0;
    for (let attempt = 1; ; attempt++) {
      if (stopAll.signal.aborted) throw new UploadCancelled();
      // Read the URL each time: a renewed grant keeps the same address.
      const url = `${target.url}/parts/${partNumber}?uploadId=${encodeURIComponent(uploadId)}`;
      const sentToken = target.token;
      try {
        const part = await putPart(
          url,
          sentToken,
          blob,
          stopAll.signal,
          (bytes) => {
            loaded[index] = bytes;
            report();
          },
        );
        loaded[index] = blob.size;
        report();
        parts.push(part);
        return;
      } catch (error) {
        loaded[index] = 0;
        report();
        if (error instanceof UploadCancelled) throw error;
        if (error instanceof HttpError && error.status === 401) {
          // Another part may already have fetched a new link; then just resend.
          if (sentToken !== target.token) continue;
          if (renewing) {
            await renewing;
            continue;
          }
          if (renewals < 2) {
            renewals++;
            await refreshGrant();
            continue;
          }
        }
        if (!isRetryable(error) || attempt >= MAX_ATTEMPTS) throw error;
        await sleep(RETRY_BASE_MS * 2 ** (attempt - 1), stopAll.signal);
      }
    }
  }

  try {
    let next = 0;
    const worker = async () => {
      while (next < partCount) {
        const index = next++;
        await sendPart(index);
      }
    };
    await Promise.all(
      Array.from({ length: Math.min(PARALLEL_PARTS, partCount) }, worker),
    );

    parts.sort((a, b) => a.partNumber - b.partNumber);
    const complete = await fetch(`${target.url}/complete`, {
      method: "POST",
      headers: { ...auth(), "Content-Type": "application/json" },
      body: JSON.stringify({ uploadId, parts }),
      signal,
    });
    if (!complete.ok) throw new Error(await readError(complete));
  } catch (error) {
    stopAll.abort();
    void cancelOnServer();
    if (signal.aborted) throw new UploadCancelled();
    throw error;
  } finally {
    signal.removeEventListener("abort", stopOnCancel);
  }
}
