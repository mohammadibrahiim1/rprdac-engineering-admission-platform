// Upload queue shared by every course-library screen. It lives outside React,
// so uploads keep going while the admin moves between pages inside ctrl.
// Closing or reloading the tab stops them; the browser warns before that.

import { useSyncExternalStore } from "react";
import { store } from "@/app/store";
import { courseLibraryApi } from "../services/courseLibraryApi";
import { errorMessage } from "../utils/format";
import { UploadCancelled, uploadFileInParts } from "../utils/multipartUpload";
import type { UploadTarget } from "../types/courseLibrary.types";

export type UploadState =
  "waiting" | "uploading" | "done" | "failed" | "cancelled";

export interface UploadItem {
  id: string;
  fileName: string;
  sizeBytes: number;
  uploadedBytes: number;
  courseId: string | null;
  videoId: string | null;
  state: UploadState;
  error: string | null;
}

const VIDEO_FILE = /\.(mp4|m4v|mov|mkv|webm)$/i;
export const MAX_UPLOAD_BYTES = 12 * 1024 ** 3;
export const ACCEPTED_VIDEO_TYPES = ".mp4,.m4v,.mov,.mkv,.webm";

let items: UploadItem[] = [];
const files = new Map<string, File>();
const controllers = new Map<string, AbortController>();
const listeners = new Set<() => void>();
let running = false;
let nextId = 1;

function emit() {
  for (const listener of listeners) listener();
}

function update(id: string, patch: Partial<UploadItem>) {
  items = items.map((item) => (item.id === id ? { ...item, ...patch } : item));
  emit();
}

const isActive = (item: UploadItem) =>
  item.state === "waiting" || item.state === "uploading";

function warnBeforeLeaving(event: BeforeUnloadEvent) {
  if (!items.some(isActive)) return;
  event.preventDefault();
  // Older browsers need a return value to show the prompt.
  event.returnValue = "";
}
if (typeof window !== "undefined") {
  window.addEventListener("beforeunload", warnBeforeLeaving);
}

async function renewGrant(videoId: string): Promise<UploadTarget> {
  const fresh = await store
    .dispatch(courseLibraryApi.endpoints.renewUploadGrant.initiate(videoId))
    .unwrap();
  return fresh.data.upload;
}

/** After a cancel: take the unfinished video out of its course and delete it. */
async function discardVideo(videoId: string, courseId: string | null) {
  try {
    if (courseId) {
      const course = await store
        .dispatch(
          courseLibraryApi.endpoints.getLibraryCourse.initiate(courseId, {
            forceRefetch: true,
            subscribe: false,
          }),
        )
        .unwrap();
      const ids = course.data.videos.map((v) => v._id);
      if (ids.includes(videoId)) {
        await store
          .dispatch(
            courseLibraryApi.endpoints.setLibraryCourseVideos.initiate({
              id: courseId,
              videoIds: ids.filter((id) => id !== videoId),
            }),
          )
          .unwrap();
      }
    }
    await store
      .dispatch(courseLibraryApi.endpoints.deleteLibraryVideo.initiate(videoId))
      .unwrap();
  } catch {
    // Left as "Upload not finished"; the admin can remove it by hand.
  }
}

async function uploadOne(item: UploadItem) {
  const file = files.get(item.id);
  if (!file) return;
  const controller = new AbortController();
  controllers.set(item.id, controller);
  update(item.id, { state: "uploading", error: null, uploadedBytes: 0 });

  let videoId = item.videoId;
  try {
    let target: UploadTarget | null = null;
    // A retried upload reuses its video, so no half-made copy is left behind.
    if (videoId) {
      target = await renewGrant(videoId).catch(() => null);
    }
    if (!videoId || !target) {
      const started = await store
        .dispatch(
          courseLibraryApi.endpoints.startVideoUpload.initiate({
            fileName: file.name,
            fileSizeBytes: file.size,
            ...(item.courseId ? { courseId: item.courseId } : {}),
          }),
        )
        .unwrap();
      videoId = started.data.video._id;
      target = started.data.upload;
      update(item.id, { videoId });
    }
    const uploadingVideoId = videoId;

    await uploadFileInParts(file, target, {
      signal: controller.signal,
      onProgress: (uploadedBytes) => update(item.id, { uploadedBytes }),
      renewGrant: () => renewGrant(uploadingVideoId),
    });

    update(item.id, { state: "done", uploadedBytes: file.size });
    files.delete(item.id);
  } catch (error) {
    if (error instanceof UploadCancelled || controller.signal.aborted) {
      update(item.id, { state: "cancelled", videoId: null });
      if (videoId) await discardVideo(videoId, item.courseId);
    } else {
      update(item.id, {
        state: "failed",
        error: errorMessage(error, "Upload failed."),
      });
    }
  } finally {
    controllers.delete(item.id);
    // Show the new status (Processing, or still Uploading if it failed).
    store.dispatch(
      courseLibraryApi.util.invalidateTags(["LibraryCourse", "LibraryVideo"]),
    );
  }
}

/** One file at a time; each file sends several parts in parallel. */
async function runQueue() {
  if (running) return;
  running = true;
  try {
    for (;;) {
      const next = items.find((item) => item.state === "waiting");
      if (!next) break;
      await uploadOne(next);
    }
  } finally {
    running = false;
  }
}

/** Returns a message for each file that was refused. */
export function addUploads(
  fileList: Iterable<File>,
  courseId: string | null,
): string[] {
  const refused: string[] = [];
  for (const file of fileList) {
    if (!VIDEO_FILE.test(file.name)) {
      refused.push(`${file.name}: upload an MP4, MOV, MKV or WebM video.`);
      continue;
    }
    if (file.size === 0) {
      refused.push(`${file.name}: the file is empty.`);
      continue;
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      refused.push(`${file.name}: videos can be at most 12 GB.`);
      continue;
    }
    const id = String(nextId++);
    files.set(id, file);
    items = [
      ...items,
      {
        id,
        fileName: file.name,
        sizeBytes: file.size,
        uploadedBytes: 0,
        courseId,
        videoId: null,
        state: "waiting",
        error: null,
      },
    ];
  }
  emit();
  void runQueue();
  return refused;
}

export function cancelUpload(id: string) {
  const item = items.find((i) => i.id === id);
  if (!item) return;
  if (item.state === "waiting") update(id, { state: "cancelled" });
  controllers.get(id)?.abort();
}

/** Tries a failed upload again. Only works while the file is still selected. */
export function retryUpload(id: string) {
  const item = items.find((i) => i.id === id);
  if (!item || !files.has(id)) return;
  if (item.state !== "failed" && item.state !== "cancelled") return;
  update(id, { state: "waiting", error: null });
  void runQueue();
}

export function clearFinishedUploads() {
  for (const item of items) {
    if (!isActive(item)) files.delete(item.id);
  }
  items = items.filter(isActive);
  emit();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useVideoUploads(): UploadItem[] {
  return useSyncExternalStore(subscribe, () => items);
}

/** Video ids this tab is uploading right now. */
export function activeUploadVideoIds(list: UploadItem[]): Set<string> {
  return new Set(
    list
      .filter((i) => i.state === "uploading" && i.videoId)
      .map((i) => i.videoId!),
  );
}
