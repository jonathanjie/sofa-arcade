// The build supplies a fixed list of local assets. There are no user-controlled
// filenames and no requests to external services.
declare const __SOFA_ARCHIVE_PARTS__: { name: string; size: number }[];

export async function portableDownload(request: Request, assets: Fetcher) {
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  }
  const parts = __SOFA_ARCHIVE_PARTS__;
  const total = parts.reduce((sum, part) => sum + part.size, 0);
  const headers = {
    "Content-Type": "application/zip",
    "Content-Disposition": 'attachment; filename="sofa-arcade-local.zip"',
    "Content-Length": String(total),
    "Cache-Control": "no-cache",
    "X-Content-Type-Options": "nosniff",
  };
  // Check every part before starting the download. Only read one response
  // body at a time, at the rate the browser consumes it.
  const responses = await Promise.all(parts.map(({ name }) =>
    assets.fetch(new URL("/" + name, request.url).href, { method: request.method })
  ));
  const complete = responses.every((part, index) => {
    // The asset binding can omit Content-Length, particularly on HEAD.
    // FixedLengthStream enforces the assembled size even in that case.
    const length = part.headers.get("Content-Length");
    return part.status === 200 && (length === null || Number(length) === parts[index].size);
  });
  if (!complete) {
    await Promise.all(responses.map(part => part.body?.cancel()));
    return new Response("The portable download is unavailable.", { status: 503 });
  }
  if (request.method === "HEAD") return new Response(null, { headers });
  const { readable, writable } = new FixedLengthStream(total);
  async function send() {
    for (const part of responses) {
      await part.body!.pipeTo(writable, { preventClose: true });
    }
    await writable.close();
  }
  void send().catch(() => writable.abort());
  return new Response(readable, { headers });
}

export const splitArchive = __SOFA_ARCHIVE_PARTS__.length > 0;
