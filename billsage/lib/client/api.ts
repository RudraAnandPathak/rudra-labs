export class ApiError extends Error {
  constructor(public code: string, message: string, public status: number) {
    super(message);
  }
}

async function parse(res: Response) {
  let data: any = null;
  try {
    data = await res.json();
  } catch {
    /* non-JSON error page */
  }
  if (!res.ok || !data?.ok) throw new ApiError(data?.error?.code ?? "request_failed", data?.error?.message ?? "The request failed. Check your connection and try again.", res.status);
  return data;
}

export async function postJson<T = any>(path: string, body: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  } catch {
    throw new ApiError("network", "Could not reach BillSage. Check your connection and try again.", 0);
  }
  return parse(res);
}

export async function getJson<T = any>(path: string): Promise<T> {
  try {
    return await parse(await fetch(path));
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError("network", "Could not reach BillSage.", 0);
  }
}

export async function postFile(path: string, file: File): Promise<any> {
  const fd = new FormData();
  fd.set("file", file);
  try {
    return await parse(await fetch(path, { method: "POST", body: fd }));
  } catch (e) {
    if (e instanceof ApiError) throw e;
    throw new ApiError("network", "Could not reach BillSage.", 0);
  }
}
