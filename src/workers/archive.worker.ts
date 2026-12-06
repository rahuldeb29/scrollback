/// <reference lib="webworker" />
/**
 * Archive worker: unzips and parses Instagram exports off the main thread.
 * Nothing here touches the network.
 */
import { strToU8, zipSync } from "fflate";
import { processFiles, type PipelineEvent, type InputFile } from "../lib/parser/pipeline";
import { ArchiveError } from "../lib/parser/zip";
import { generateDemoFiles } from "../lib/demo/fixture";
import type { ImportSource, NormalizedArchive } from "../lib/types";

export type WorkerRequest =
  | { type: "process"; files: File[]; source: ImportSource }
  | { type: "demo" };

export type WorkerResponse =
  | { type: "progress"; event: PipelineEvent }
  | { type: "done"; archive: NormalizedArchive }
  | { type: "error"; code: string; message: string };

const ctx = self as unknown as DedicatedWorkerGlobalScope;

ctx.onmessage = async (e: MessageEvent<WorkerRequest>) => {
  const post = (msg: WorkerResponse) => ctx.postMessage(msg);
  const emit = (event: PipelineEvent) => post({ type: "progress", event });
  try {
    let inputs: InputFile[];
    let source: ImportSource;
    if (e.data.type === "demo") {
      emit({ stage: "unpack", progress: 0.02, filesProcessed: 0, filesTotal: null });
      const files = generateDemoFiles();
      const zipped = zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)])), { level: 1 });
      inputs = [{ name: "instagram-demo.scroller-2026-12-01-demo.zip", bytes: zipped }];
      source = "demo";
    } else {
      inputs = [];
      for (const f of e.data.files) inputs.push({ name: f.name, bytes: new Uint8Array(await f.arrayBuffer()) });
      source = e.data.source;
    }
    const archive = processFiles(inputs, source, emit);
    post({ type: "done", archive });
  } catch (err) {
    if (err instanceof ArchiveError) post({ type: "error", code: err.code, message: err.message });
    else if (err instanceof RangeError) post({ type: "error", code: "TOO_LARGE", message: "Your browser ran out of memory while reading this archive. Try a smaller date range or a desktop browser." });
    else post({ type: "error", code: "UNKNOWN", message: "Something went wrong while reading this archive." });
  }
};
