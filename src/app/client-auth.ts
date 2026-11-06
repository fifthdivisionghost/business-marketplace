export async function authRequest(action: string, payload?: object) {
  return fetch(`/api/auth/${action}`, payload === undefined ? { cache: "no-store" } : {
    method: "POST",
    headers: { "content-type": "application/json", "x-marketplace-csrf": "1" },
    body: JSON.stringify(payload),
    cache: "no-store",
  });
}
