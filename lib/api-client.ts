/** Client fetch helper: never hides an error; surfaces the failing service. */
export class ApiError extends Error {
  constructor(message: string, public service: string, public status: number, public body: Record<string, unknown>) {
    super(message);
  }
}

export async function postJSON<T>(url: string, body: unknown, method = "POST"): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  } catch {
    throw new ApiError("Network error: the app server could not be reached.", "App server", 0, {});
  }
  const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  if (!res.ok) {
    throw new ApiError(String(json.error ?? `HTTP ${res.status}`), String(json.service ?? "App server"), res.status, json);
  }
  return json as T;
}
