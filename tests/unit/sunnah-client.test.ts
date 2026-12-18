import { describe, expect, test, vi } from "vitest";

vi.mock("server-only", () => ({}));
import {
  SunnahApiError,
  SunnahClient,
  SunnahError,
  SunnahNotConfiguredError,
  SunnahValidationError,
  createSunnahClient,
  getSunnahClient,
  sunnahConfigured,
} from "@/lib/sunnah/client";
import { gradesDiffer, htmlToParagraphs, recordedGrades, sunnahSourceUrl } from "@/lib/sunnah/format";
import type { SunnahHadithRecord } from "@/lib/sunnah/types";

/**
 * Sunnah.com client tests. Fixture payloads only (shapes from spec.v1.yml, invented FIXTURE values,
 * never real hadith text). No network: fetch is mocked and every request is inspected.
 */

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...headers } });

const paged = { data: [], total: 0, limit: 50, previous: null, next: null };
const single = { collection: "fixture", hadithNumber: "1", hadith: [] };

function recordingFetch(response: () => Response | Promise<Response>) {
  const calls: Array<{ url: string; init?: RequestInit }> = [];
  const fetchFn = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init });
    return response();
  });
  return { calls, fetchFn: fetchFn as unknown as typeof fetch };
}

const clientWith = (fetchFn: typeof fetch, extra: object = {}) =>
  new SunnahClient({ apiKey: "fixture-key", fetchFn, sleep: async () => {}, ...extra });

describe("sunnah client: every spec v1 endpoint", () => {
  test("paths, X-API-Key header and no-store cache for all thirteen endpoints", async () => {
    const { calls, fetchFn } = recordingFetch(() => json(paged));
    const client = clientWith(fetchFn);
    // Single-object endpoints share the paged fixture shape check only for data endpoints; use a
    // second client whose fixture is a plain object for those.
    const singleCalls = recordingFetch(() => json(single));
    const singleClient = clientWith(singleCalls.fetchFn);

    await client.listCollections({ page: 2, limit: 25 });
    await singleClient.getCollection("bukhari");
    await client.listBooks("bukhari", { page: 1, limit: 50 });
    await singleClient.getBook("bukhari", 1);
    await client.listChapters("bukhari", "1", { page: 3 });
    await singleClient.getChapter("bukhari", "1", "2");
    await client.listBookHadiths("bukhari", "1", { limit: 20, page: 1 });
    await singleClient.getHadithByRef("bukhari", "1");
    await client.listHadiths({
      collection: "bukhari",
      bookNumber: "1",
      chapterId: 2,
      hadithNumber: "1",
      page: 1,
      limit: 10,
    });
    await singleClient.getHadithByUrn(305);
    await client.getHadithsByUrns([305, 306]);
    await client.getHadithsByRefs([{ collection: "bukhari", hadithNumber: "1" }, "muslim:2"]);
    await singleClient.getRandomHadith();

    const urls = [...calls, ...singleCalls.calls].map((c) => new URL(c.url));
    const paths = urls.map((u) => `${u.pathname}${u.search}`);
    expect(paths).toEqual(
      expect.arrayContaining([
        "/v1/collections?page=2&limit=25".replace("page=2&limit=25", "limit=25&page=2"),
        "/v1/collections/bukhari",
        "/v1/collections/bukhari/books?limit=50&page=1",
        "/v1/collections/bukhari/books/1",
        "/v1/collections/bukhari/books/1/chapters?page=3",
        "/v1/collections/bukhari/books/1/chapters/2",
        "/v1/collections/bukhari/books/1/hadiths?limit=20&page=1",
        "/v1/collections/bukhari/hadiths/1",
        "/v1/hadiths?limit=10&page=1&collection=bukhari&bookNumber=1&chapterId=2&hadithNumber=1",
        "/v1/hadiths/305",
        "/v1/hadiths/urns?urns=305%2C306",
        "/v1/hadiths/refs?refs=bukhari%3A1%2Cmuslim%3A2",
        "/v1/hadiths/random",
      ]),
    );
    expect(paths).toHaveLength(13);
    for (const call of [...calls, ...singleCalls.calls]) {
      expect(call.init?.headers).toMatchObject({ "X-API-Key": "fixture-key", Accept: "application/json" });
      expect(call.init?.cache).toBe("no-store");
      expect(call.url).not.toContain("fixture-key");
    }
    // Bulk parameters decode to the spec's comma-separated form.
    const urns = urls.find((u) => u.pathname.endsWith("/urns"));
    expect(urns?.searchParams.get("urns")).toBe("305,306");
    const refs = urls.find((u) => u.pathname.endsWith("/refs"));
    expect(refs?.searchParams.get("refs")).toBe("bukhari:1,muslim:2");
  });

  test("path segments are encoded and the base URL is honoured", async () => {
    const { calls, fetchFn } = recordingFetch(() => json(single));
    const client = new SunnahClient({
      apiKey: "fixture-key",
      baseUrl: "https://example.invalid/v1/",
      fetchFn,
      sleep: async () => {},
    });
    await client.getCollection("a collection");
    expect(calls[0]?.url).toBe("https://example.invalid/v1/collections/a%20collection");
  });
});

describe("sunnah client: configuration and validation", () => {
  test("missing key is a typed not-configured error, never a request", () => {
    expect(sunnahConfigured({})).toBe(false);
    expect(sunnahConfigured({ SUNNAH_API_KEY: "  " })).toBe(false);
    expect(getSunnahClient({})).toBeNull();
    expect(() => createSunnahClient({})).toThrow(SunnahNotConfiguredError);
    expect(() => new SunnahClient({ apiKey: "" })).toThrow(expect.objectContaining({ code: "not_configured" }));
    expect(sunnahConfigured({ SUNNAH_API_KEY: "fixture" })).toBe(true);
    expect(getSunnahClient({ SUNNAH_API_KEY: "fixture" })).toBeInstanceOf(SunnahClient);
  });

  test("invalid pagination, urns and refs are refused before fetching", async () => {
    const { calls, fetchFn } = recordingFetch(() => json(paged));
    const client = clientWith(fetchFn);
    await expect(client.listCollections({ limit: 101 })).rejects.toBeInstanceOf(SunnahValidationError);
    await expect(client.listCollections({ page: 0 })).rejects.toBeInstanceOf(SunnahValidationError);
    expect(() => client.getHadithByUrn(0)).toThrow(SunnahValidationError);
    expect(() => client.getHadithsByUrns([])).toThrow(SunnahValidationError);
    expect(() => client.getHadithsByRefs(["bukhari"])).toThrow(SunnahValidationError);
    expect(() => client.getCollection(" ")).toThrow(SunnahValidationError);
    expect(calls).toHaveLength(0);
  });
});

describe("sunnah client: errors, retry and timeout", () => {
  test("a 404 is a typed HTTP error and is not retried", async () => {
    const { calls, fetchFn } = recordingFetch(() => json({ error: "nope" }, 404));
    const client = clientWith(fetchFn);
    const error = await client.getCollection("nope").catch((e: unknown) => e);
    expect(error).toBeInstanceOf(SunnahApiError);
    expect(error).toMatchObject({ code: "http", status: 404 });
    expect(String((error as Error).message)).not.toContain("fixture-key");
    expect(calls).toHaveLength(1);
  });

  test("transient 503s are retried a bounded number of times, then succeed", async () => {
    let attempt = 0;
    const { calls, fetchFn } = recordingFetch(() => (++attempt < 3 ? json({}, 503) : json(paged)));
    const client = clientWith(fetchFn);
    await expect(client.listCollections()).resolves.toMatchObject({ data: [] });
    expect(calls).toHaveLength(3);
  });

  test("retry budget is exhausted on persistent network failure", async () => {
    const fetchFn = vi.fn(async () => {
      throw new Error("socket gone");
    }) as unknown as typeof fetch;
    const client = clientWith(fetchFn, { maxRetries: 2 });
    await expect(client.listCollections()).rejects.toMatchObject({ code: "network" });
    expect(fetchFn).toHaveBeenCalledTimes(3);
  });

  test("a slow response times out as a typed error", async () => {
    const fetchFn = ((_url: string, init?: RequestInit) =>
      new Promise((_resolve, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
      })) as unknown as typeof fetch;
    const client = clientWith(fetchFn, { timeoutMs: 5, maxRetries: 0 });
    await expect(client.getRandomHadith()).rejects.toMatchObject({ code: "timeout" });
  });

  test("non-JSON and wrong-shape responses are invalid_response", async () => {
    const badJson = clientWith(recordingFetch(() => new Response("not json", { status: 200 })).fetchFn);
    await expect(badJson.listCollections()).rejects.toMatchObject({ code: "invalid_response" });
    const wrongShape = clientWith(recordingFetch(() => json({ nope: true })).fetchFn);
    await expect(wrongShape.listCollections()).rejects.toBeInstanceOf(SunnahError);
    await expect(wrongShape.listCollections()).rejects.toMatchObject({ code: "invalid_response" });
  });
});

describe("sunnah format helpers (fixtures only)", () => {
  const record: SunnahHadithRecord = {
    collection: "fixture",
    hadithNumber: "7",
    hadith: [
      {
        lang: "en",
        body: "<p>FIXTURE-EN &amp; more</p><p>Second&nbsp;paragraph</p><script>alert(1)</script>",
        grades: [
          { graded_by: "Fixture Scholar A", grade: "Sahih" },
          { graded_by: "Fixture Scholar B", grade: "Hasan" },
          { graded_by: "", grade: "Sahih" },
        ],
      },
      {
        lang: "ar",
        body: "<p>FIXTURE-AR</p>",
        grades: [{ graded_by: "Fixture Scholar A", grade: "Sahih" }],
      },
    ],
  };

  test("provider HTML becomes plain paragraphs, script text never becomes markup", () => {
    expect(htmlToParagraphs(record.hadith?.[0]?.body)).toEqual(["FIXTURE-EN & more", "Second paragraph", "alert(1)"]);
    expect(htmlToParagraphs(undefined)).toEqual([]);
    expect(htmlToParagraphs("  ")).toEqual([]);
  });

  test("gradings keep named graders, deduplicate, and report disagreement", () => {
    const grades = recordedGrades(record);
    expect(grades).toEqual([
      { grader: "Fixture Scholar A", grade: "Sahih" },
      { grader: "Fixture Scholar B", grade: "Hasan" },
    ]);
    expect(gradesDiffer(grades)).toBe(true);
    expect(recordedGrades({ collection: "fixture", hadithNumber: "1", hadith: [] })).toEqual([]);
  });

  test("canonical source URL, or null when the reference is incomplete", () => {
    expect(sunnahSourceUrl(record)).toBe("https://sunnah.com/fixture:7");
    expect(sunnahSourceUrl({ collection: "fixture" })).toBeNull();
  });
});
