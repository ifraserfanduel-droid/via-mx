import "server-only";

import { lookup as dnsLookup } from "node:dns";
import http from "node:http";
import https from "node:https";
import { isIP, type LookupFunction } from "node:net";
import { brotliDecompressSync, gunzipSync, inflateSync } from "node:zlib";

import { isPublicAddress } from "@/lib/sources/public-address";

const MAX_BYTES = 1_500_000;
const MAX_REDIRECTS = 4;
const TIMEOUT_MS = 7000;

export type PublicPage = { url: string; type: string; body: string };

/** Checked at connection time, so a name cannot pass a check and then resolve somewhere private. */
const publicLookup: LookupFunction = (hostname, options, callback) => {
  dnsLookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error, "", 4);
    const safe = addresses.filter((item) => isPublicAddress(item.address));
    if (safe.length === 0) return callback(new Error("That address is not public."), "", 4);
    if (options.all) return callback(null, safe);
    callback(null, safe[0].address, safe[0].family);
  });
};

function get(url: URL): Promise<{ status: number; location: string | null; type: string; body: string }> {
  return new Promise((resolve, reject) => {
    const client = url.protocol === "https:" ? https : http;
    const request = client.get(
      url,
      {
        lookup: publicLookup,
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: {
          "User-Agent": "ViaMX/1.0 (+https://via-mx.vercel.app)",
          Accept: "text/html",
          "Accept-Encoding": "gzip, br",
          "Accept-Language": "en;q=0.9,*;q=0.5",
        },
      },
      (response) => {
        const status = response.statusCode ?? 0;
        const type = response.headers["content-type"] ?? "";
        const location = response.headers.location ?? null;
        if (status !== 200 || !type.includes("html")) {
          response.destroy();
          resolve({ status, location, type, body: "" });
          return;
        }
        const chunks: Buffer[] = [];
        let size = 0;
        response.on("data", (chunk: Buffer) => {
          size += chunk.length;
          if (size > MAX_BYTES) {
            resolve({ status, location, type, body: "" });
            response.destroy();
          } else chunks.push(chunk);
        });
        response.on("error", reject);
        response.on("end", () => {
          try {
            const raw = Buffer.concat(chunks);
            const limit = { maxOutputLength: MAX_BYTES * 4 };
            const encoding = response.headers["content-encoding"];
            const body =
              encoding === "gzip" ? gunzipSync(raw, limit) : encoding === "br" ? brotliDecompressSync(raw, limit) : encoding === "deflate" ? inflateSync(raw, limit) : raw;
            resolve({ status, location, type, body: body.toString("utf8") });
          } catch (error) {
            reject(error);
          }
        });
      },
    );
    request.on("error", reject);
  });
}

/**
 * Follows a link to where it ends, public addresses only. The body is empty when the site refuses or the page
 * is not readable, so a short link still gives its real address. Null when it is private or cannot be reached.
 */
export async function followPublicLink(raw: string): Promise<PublicPage | null> {
  try {
    let url = new URL(raw);
    for (let hop = 0; hop <= MAX_REDIRECTS; hop += 1) {
      if (url.protocol !== "https:" && url.protocol !== "http:") return null;
      if (url.port || url.username || url.password) return null;
      const host = url.hostname.replace(/^\[|\]$/g, "");
      if (isIP(host) && !isPublicAddress(host)) return null;
      const page = await get(url);
      if (page.status >= 300 && page.status < 400 && page.location) {
        url = new URL(page.location, url);
        continue;
      }
      return { url: url.href, type: page.type, body: page.body };
    }
    return null;
  } catch {
    return null;
  }
}

/** Reads one public web page. Returns null when it is private, missing, too large, or slow. */
export async function readPublicPage(raw: string): Promise<PublicPage | null> {
  const page = await followPublicLink(raw);
  return page?.body ? page : null;
}
