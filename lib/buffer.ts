/**
 * Buffer GraphQL (INTEGRATIONS §1). Field names checked against Buffer's live schema on 10 Dec 2026:
 * CreatePostInput needs `needsApproval`, `assets` and `mode`; images go in as `{ image: { id, metadata: { altText } } }`.
 */
import { getState, setState } from "./state";
import { absoluteUrl } from "./links";
import type { Asset } from "@/types";

export class BufferError extends Error {}

type Channel = { id: string; name: string; displayName: string | null; service: string };

async function gql<T>(query: string, variables?: Record<string, unknown>): Promise<T> {
  if (!process.env.BUFFER_API_KEY) throw new BufferError("BUFFER_API_KEY is not set on this server");
  const res = await fetch("https://api.buffer.com", {
    method: "POST", cache: "no-store",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.BUFFER_API_KEY}` },
    body: JSON.stringify({ query, variables }),
  });
  const j = (await res.json().catch(() => ({}))) as { data?: T; errors?: { message: string }[] };
  if (j.errors?.length) throw new BufferError(j.errors[0].message);
  if (!res.ok || !j.data) throw new BufferError(`Buffer answered HTTP ${res.status}`);
  return j.data;
}

/** Org + channels, cached in app_state (free plan ≈ 3,000 requests / 30 days). */
export async function bufferSetup(refresh = false): Promise<{ organizationId: string; channels: Channel[] }> {
  const cached = await getState<{ organizationId: string; channels: Channel[] }>("buffer_channels");
  if (cached?.value.channels?.length && !refresh) return cached.value;
  const o = await gql<{ account: { organizations: { id: string }[] } }>("query { account { organizations { id } } }");
  const organizationId = o.account.organizations[0]?.id;
  if (!organizationId) throw new BufferError("The Buffer account has no organization");
  const c = await gql<{ channels: Channel[] }>(
    "query($id: OrganizationId!) { channels(input: { organizationId: $id }) { id name displayName service } }", { id: organizationId });
  const value = { organizationId, channels: c.channels };
  await setState("buffer_channels", value);
  return value;
}

/** Which Buffer service each schedulable asset goes to. Everything else isn't a Buffer post. */
export const BUFFER_SERVICE: Partial<Record<Asset["channel"], string>> = { linkedin: "linkedin", x_thread: "twitter", short_video: "instagram" };

async function uploadImage(url: string, organizationId: string): Promise<string> {
  const res = await fetch("https://uploads.buffer.com/uploads/url", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${process.env.BUFFER_API_KEY}`, Prefer: "wait=10" },
    body: JSON.stringify({ url: absoluteUrl(url), metadata: { name: url.includes(".jpg") ? "image.jpg" : "card.png", organizationId } }),
  });
  const j = (await res.json().catch(() => ({}))) as { id?: string; status?: string; message?: string; error?: string };
  if (!res.ok || !j.id) throw new BufferError(`Image upload failed (HTTP ${res.status}): ${j.message ?? j.error ?? "no asset id returned"}`);
  // 202 → still processing: poll the assets query until ready (Hosting Media guide).
  for (let i = 0; j.status !== "ready" && i < 6; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    const a = await gql<{ assets: { edges: { node: { status: string } }[] } }>(
      "query($in: AssetsInput!) { assets(input: $in) { edges { node { status } } } }", { in: { ids: [j.id], organizationId } });
    j.status = a.assets.edges[0]?.node.status;
    if (j.status === "failed") throw new BufferError("Buffer could not process the image. Try another image.");
  }
  if (j.status !== "ready") throw new BufferError("Buffer is still processing the image. Try again in a minute.");
  return j.id;
}

const tags = (a: Asset) => (a.hashtags ?? []).join(" ");

/** The post text, assembled the same way the previews show it. */
function postInput(a: Asset, channelId: string, dueAt: string, img: { id: string; alt: string } | null) {
  const image = img ? [{ image: { id: img.id, metadata: { altText: img.alt || a.alt_text || "Image" } } }] : [];
  const base = { channelId, schedulingType: "automatic", mode: "customScheduled", dueAt, needsApproval: false, aiAssisted: true, source: "sbl-distribution-engine" };
  if (a.channel === "linkedin") {
    const body = a.body ?? "";
    const text = [a.hook && !body.startsWith(a.hook) ? a.hook : null, body, tags(a) || null].filter(Boolean).join("\n\n");
    return { ...base, text, assets: image, metadata: { linkedin: { firstComment: a.first_comment ?? undefined } } };
  }
  if (a.channel === "x_thread") {
    const posts = (a.body ?? "").split(/\n---\n/).map((t) => t.trim()).filter(Boolean);
    const last = posts.length - 1;
    if (tags(a) && posts[last] && posts[last].length + tags(a).length + 1 <= 280) posts[last] = `${posts[last]} ${tags(a)}`;
    // Every post goes in `thread`, the image on the first; top-level text must equal post 1.
    const thread = posts.map((text, i) => ({ text, assets: i === 0 ? image : [] }));
    return { ...base, text: posts[0], assets: [], metadata: { twitter: { thread } } };
  }
  // short_video → Instagram: no rendered MP4 on the server, so the cover goes out as a Story (9:16 fits; feed posts reject it).
  const text = [a.caption ?? a.hook ?? "", tags(a)].filter(Boolean).join("\n\n");
  return { ...base, text, assets: image, metadata: { instagram: { type: "story", shouldShareToFeed: false, firstComment: a.first_comment ?? undefined } } };
}

const RESULT = "... on PostActionSuccess { post { id dueAt } } ... on MutationError { message }";

export async function schedulePost(a: Asset, dueAt: string): Promise<{ postId: string; dueAt: string; channelName: string; firstCommentInBody: boolean }> {
  const service = BUFFER_SERVICE[a.channel];
  if (!service) throw new BufferError(`${a.channel} isn't posted through Buffer`);
  const { organizationId, channels } = await bufferSetup();
  const ch = channels.find((c) => c.service === service) ?? (await bufferSetup(true)).channels.find((c) => c.service === service);
  if (!ch) throw new BufferError(`No ${service} channel is connected in Buffer. Connect one at publish.buffer.com.`);
  const img = a.media.find((m) => m.type === "image");
  const image = img ? { id: await uploadImage(img.url, organizationId), alt: img.alt } : null;
  const create = (input: ReturnType<typeof postInput>) => gql<{ createPost: { post?: { id: string; dueAt: string }; message?: string } }>(
    `mutation($input: CreatePostInput!) { createPost(input: $input) { ${RESULT} } }`, { input });
  const input = postInput(a, ch.id, dueAt, image);
  let d = await create(input);
  let firstCommentInBody = false;
  // Buffer's free plan rejects LinkedIn first comments. Retry once with the comment's link at the end of the post, and say so.
  if (!d.createPost.post && a.channel === "linkedin" && a.first_comment && /first comment requires a paid plan/i.test(d.createPost.message ?? "")) {
    d = await create({ ...input, text: `${input.text}\n\n${a.first_comment}`, metadata: { linkedin: { firstComment: undefined } } });
    firstCommentInBody = !!d.createPost.post;
  }
  if (!d.createPost.post) throw new BufferError(d.createPost.message ?? "Buffer did not confirm the post");
  return { postId: d.createPost.post.id, dueAt: d.createPost.post.dueAt, channelName: ch.displayName ?? ch.name, firstCommentInBody };
}

export async function reschedulePost(postId: string, dueAt: string) {
  const d = await gql<{ editPost: { post?: { id: string; dueAt: string }; message?: string } }>(
    `mutation($input: EditPostInput!) { editPost(input: $input) { ${RESULT} } }`, { input: { id: postId, dueAt, mode: "customScheduled" } });
  if (!d.editPost.post) throw new BufferError(d.editPost.message ?? "Buffer did not confirm the new time");
  return d.editPost.post;
}

export async function deletePost(postId: string) {
  const d = await gql<{ deletePost: { __typename: string; message?: string } }>(
    "mutation($input: DeletePostInput!) { deletePost(input: $input) { __typename ... on VoidMutationError { message } } }", { input: { id: postId } });
  if (d.deletePost.__typename !== "DeletePostSuccess") throw new BufferError(d.deletePost.message ?? "Buffer did not confirm the delete");
}

export type BufferPostStats = { status: string; sentAt: string | null; externalLink: string | null; metrics: { name: string; value: number; unit: string | null; description: string | null }[]; metricsUpdatedAt: string | null };

/** Post status + whatever metrics Buffer returns (an empty list until the post is sent and Buffer has pulled stats). */
export async function postStats(postId: string): Promise<BufferPostStats> {
  const d = await gql<{ post: BufferPostStats }>(
    "query($id: PostId!) { post(input: { id: $id }) { status sentAt externalLink metricsUpdatedAt metrics { name value unit description } } }", { id: postId });
  return { ...d.post, metrics: d.post.metrics ?? [] };
}
