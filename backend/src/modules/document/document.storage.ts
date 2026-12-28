import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { dirname, isAbsolute, relative, resolve, sep } from "node:path";
import { config } from "../../config/env.js";
import { DocumentError } from "./document.validation.js";

function localPath(storageKey: string): string {
  const root = resolve(config.storageLocalDir);
  const destination = resolve(root, ...storageKey.split("/"));
  const relativeDestination = relative(root, destination);
  if (
    !relativeDestination ||
    relativeDestination === ".." ||
    relativeDestination.startsWith(`..${sep}`) ||
    isAbsolute(relativeDestination)
  ) {
    throw new DocumentError(500, "Kunci penyimpanan dokumen tidak valid.");
  }
  return destination;
}

function supabaseObjectUrl(storageKey: string): string {
  const url = config.supabaseUrl;
  if (!url || !config.supabaseServiceRoleKey) {
    throw new DocumentError(503, "Konfigurasi Supabase Storage belum lengkap.");
  }
  const bucket = encodeURIComponent(config.supabaseStorageBucket);
  const key = storageKey.split("/").map(encodeURIComponent).join("/");
  return `${url}/storage/v1/object/${bucket}/${key}`;
}

async function supabaseRequest(storageKey: string, init: RequestInit): Promise<Response> {
  if (!config.supabaseServiceRoleKey) {
    throw new DocumentError(503, "Konfigurasi Supabase Storage belum lengkap.");
  }
  return fetch(supabaseObjectUrl(storageKey), {
    ...init,
    headers: {
      apikey: config.supabaseServiceRoleKey,
      Authorization: `Bearer ${config.supabaseServiceRoleKey}`,
      ...init.headers,
    },
  });
}

export class DocumentStorage {
  async put(storageKey: string, bytes: Buffer, mimeType: string): Promise<void> {
    if (config.storageDriver === "local") {
      const destination = localPath(storageKey);
      await mkdir(dirname(destination), { recursive: true });
      try {
        await writeFile(destination, bytes, { flag: "wx", mode: 0o600 });
      } catch (error: unknown) {
        try {
          await rm(destination, { force: true });
        } catch (cleanupError: unknown) {
          throw new AggregateError(
            [error, cleanupError],
            "Unggahan lokal gagal dan file parsial tidak dapat dibersihkan."
          );
        }
        throw error;
      }
      return;
    }

    const uploadBytes = new ArrayBuffer(bytes.length);
    new Uint8Array(uploadBytes).set(bytes);
    const response = await supabaseRequest(storageKey, {
      method: "POST",
      headers: { "Content-Type": mimeType, "x-upsert": "false" },
      body: uploadBytes,
    });
    if (!response.ok) {
      throw new DocumentError(502, "Supabase Storage menolak penyimpanan dokumen.");
    }
  }

  async get(storageKey: string): Promise<Buffer> {
    if (config.storageDriver === "local") {
      try {
        return await readFile(localPath(storageKey));
      } catch (error: unknown) {
        if (error && typeof error === "object" && "code" in error && error.code === "ENOENT") {
          throw new DocumentError(404, "File dokumen tidak ditemukan di penyimpanan.");
        }
        throw error;
      }
    }

    const response = await supabaseRequest(storageKey, { method: "GET" });
    if (response.status === 404) {
      throw new DocumentError(404, "File dokumen tidak ditemukan di penyimpanan.");
    }
    if (!response.ok) {
      throw new DocumentError(502, "Supabase Storage gagal mengambil dokumen.");
    }
    return Buffer.from(await response.arrayBuffer());
  }

  async remove(storageKey: string): Promise<void> {
    if (config.storageDriver === "local") {
      await rm(localPath(storageKey), { force: true });
      return;
    }

    const response = await supabaseRequest(storageKey, { method: "DELETE" });
    if (!response.ok && response.status !== 404) {
      throw new DocumentError(502, "Supabase Storage gagal menghapus unggahan yang tidak tersimpan.");
    }
  }
}

export const documentStorage = new DocumentStorage();
