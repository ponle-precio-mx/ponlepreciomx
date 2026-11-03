import { cookies } from "next/headers";
import { redirect } from "next/navigation";

const API = process.env.BACKEND_URL ?? "http://localhost:4000";

// Called only from Server Components; forward just the API's session cookie.
export async function fetchOwnerApi(path: string) {
  const token = (await cookies()).get("marketplace_token");
  if (!token) redirect("/auth/login");
  const response = await fetch(`${API}${path}`, {
    headers: { Cookie: `marketplace_token=${token.value}` },
    cache: "no-store",
    signal: AbortSignal.timeout(20000),
  });
  if (response.status === 401) redirect("/auth/login");
  return response;
}
