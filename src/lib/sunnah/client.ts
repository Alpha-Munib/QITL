import "server-only";
import type {
  BulkHadiths,
  HadithRef,
  ListHadithsParams,
  Paginated,
  Pagination,
  SunnahBook,
  SunnahChapter,
  SunnahCollection,
  SunnahHadithRecord,
} from "./types";

/**
 * Server-only client for the Sunnah.com API v1 (every endpoint in sunnah-com/api's spec.v1.yml).
 *
 * Content-integrity and licensing rules (CLAUDE.md, docs/LICENSING.md):
 * - The API key comes from SUNNAH_API_KEY on the server only. It is never sent to the browser,
 *   never put in a URL and never logged; error messages carry no key and no response body.
 * - Responses are fetched with `cache: "no-store"`: QITL does not persistently cache or bulk-store
 *   Sunnah.com data until the terms in their emailed reply (attribution, caching, rate limits,
 *   languages) are recorded and signed off. Browsing is a live, attributed read-through.
 * - This client only reads. Importing narrations into QITL's own database stays with the gated
 *   importer in src/lib/importers/hadith.ts (licence-cleared edition, drafts, editorial review).
 */

export const SUNNAH_API_BASE_DEFAULT = "https://api.sunnah.com/v1";

export type SunnahErrorCode = "not_configured" | "validation" | "http" | "network" | "timeout" | "invalid_response";

export class SunnahError extends Error {
  readonly code: SunnahErrorCode;
  constructor(code: SunnahErrorCode, message: string) {
    super(message);
    this.name = "SunnahError";
    this.code = code;
  }
}

export class SunnahNotConfiguredError extends SunnahError {
  constructor() {
    super("not_configured", "SUNNAH_API_KEY is not configured on the server.");
    this.name = "SunnahNotConfiguredError";
  }
}

export class SunnahValidationError extends SunnahError {
  constructor(message: string) {
    super("validation", message);
    this.name = "SunnahValidationError";
  }
}

export class SunnahApiError extends SunnahError {
  readonly status: number;
  constructor(status: number, path: string) {
    super("http", `Sunnah.com API request failed with HTTP ${status} for ${path}.`);
    this.name = "SunnahApiError";
    this.status = status;
  }
}

export interface SunnahClientOptions {
  apiKey: string;
  baseUrl?: string;
  fetchFn?: typeof fetch;
  /** Per-attempt timeout in milliseconds. Default 10s. */
  timeoutMs?: number;
  /** Extra attempts after the first for transient failures. Default 2, capped at 4. */
  maxRetries?: number;
  /** Injectable for tests; defaults to a real timer. */
  sleep?: (ms: number) => Promise<void>;
}

const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);
const segment = (value: string | number) => encodeURIComponent(String(value).trim());

function requireSegment(value: string | number, label: string): string {
  const text = String(value).trim();
  if (!text) throw new SunnahValidationError(`${label} is required.`);
  return segment(text);
}

function paginationQuery(pagination: Pagination = {}): URLSearchParams {
  const query = new URLSearchParams();
  if (pagination.limit !== undefined) {
    if (!Number.isInteger(pagination.limit) || pagination.limit < 1 || pagination.limit > 100) {
      throw new SunnahValidationError("limit must be an integer between 1 and 100.");
    }
    query.set("limit", String(pagination.limit));
  }
  if (pagination.page !== undefined) {
    if (!Number.isInteger(pagination.page) || pagination.page < 1) {
      throw new SunnahValidationError("page must be a positive integer.");
    }
    query.set("page", String(pagination.page));
  }
  return query;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export class SunnahClient {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly fetchFn: typeof fetch;
  private readonly timeoutMs: number;
  private readonly maxRetries: number;
  private readonly sleep: (ms: number) => Promise<void>;

  constructor(options: SunnahClientOptions) {
    if (!options.apiKey?.trim()) throw new SunnahNotConfiguredError();
    this.apiKey = options.apiKey.trim();
    this.baseUrl = (options.baseUrl?.trim() || SUNNAH_API_BASE_DEFAULT).replace(/\/+$/, "");
    this.fetchFn = options.fetchFn ?? fetch;
    this.timeoutMs = options.timeoutMs ?? 10_000;
    this.maxRetries = Math.min(4, Math.max(0, options.maxRetries ?? 2));
    this.sleep = options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  }

  private async request<T>(path: string, validate: (value: unknown) => value is T): Promise<T> {
    const url = `${this.baseUrl}${path}`;
    let lastError: SunnahError | null = null;

    for (let attempt = 0; attempt <= this.maxRetries; attempt++) {
      if (attempt > 0) await this.sleep(Math.min(2_000, 250 * 2 ** (attempt - 1)));
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);
      try {
        const response = await this.fetchFn(url, {
          method: "GET",
          headers: {
            "X-API-Key": this.apiKey,
            Accept: "application/json",
            "User-Agent": "QITL Hadith Library (server)",
          },
          signal: controller.signal,
          // No persistent caching of provider data until Sunnah.com's terms are recorded.
          cache: "no-store",
        });
        if (!response.ok) {
          const error = new SunnahApiError(response.status, path);
          if (!RETRYABLE_STATUS.has(response.status) || attempt === this.maxRetries) throw error;
          lastError = error;
          const retryAfter = Number(response.headers.get("retry-after"));
          if (Number.isFinite(retryAfter) && retryAfter > 0) {
            await this.sleep(Math.min(5_000, retryAfter * 1_000));
          }
          continue;
        }
        let body: unknown;
        try {
          body = await response.json();
        } catch {
          throw new SunnahError("invalid_response", `Sunnah.com API returned non-JSON for ${path}.`);
        }
        if (!validate(body)) {
          throw new SunnahError("invalid_response", `Sunnah.com API returned an unexpected shape for ${path}.`);
        }
        return body;
      } catch (error) {
        if (error instanceof SunnahError) {
          if (error.code === "http" && attempt < this.maxRetries && lastError === error) continue;
          throw error;
        }
        const timedOut = controller.signal.aborted;
        lastError = new SunnahError(
          timedOut ? "timeout" : "network",
          timedOut
            ? `Sunnah.com API request timed out for ${path}.`
            : `Sunnah.com API request could not be completed for ${path}.`,
        );
        if (attempt === this.maxRetries) throw lastError;
      } finally {
        clearTimeout(timer);
      }
    }
    throw lastError ?? new SunnahError("network", `Sunnah.com API request could not be completed for ${path}.`);
  }

  private async paginated<T>(path: string, pagination?: Pagination): Promise<Paginated<T>> {
    const query = paginationQuery(pagination);
    const suffix = query.toString() ? `?${query.toString()}` : "";
    return this.request<Paginated<T>>(
      `${path}${suffix}`,
      (value): value is Paginated<T> => isRecord(value) && Array.isArray(value.data),
    );
  }

  private single<T>(path: string): Promise<T> {
    return this.request<T>(path, (value): value is T => isRecord(value));
  }

  /** GET /collections */
  listCollections(pagination?: Pagination): Promise<Paginated<SunnahCollection>> {
    return this.paginated("/collections", pagination);
  }

  /** GET /collections/{collectionName} */
  getCollection(collectionName: string): Promise<SunnahCollection> {
    return this.single(`/collections/${requireSegment(collectionName, "collectionName")}`);
  }

  /** GET /collections/{collectionName}/books */
  listBooks(collectionName: string, pagination?: Pagination): Promise<Paginated<SunnahBook>> {
    return this.paginated(`/collections/${requireSegment(collectionName, "collectionName")}/books`, pagination);
  }

  /** GET /collections/{collectionName}/books/{bookNumber} */
  getBook(collectionName: string, bookNumber: string | number): Promise<SunnahBook> {
    return this.single(
      `/collections/${requireSegment(collectionName, "collectionName")}/books/${requireSegment(bookNumber, "bookNumber")}`,
    );
  }

  /** GET /collections/{collectionName}/books/{bookNumber}/chapters */
  listChapters(
    collectionName: string,
    bookNumber: string | number,
    pagination?: Pagination,
  ): Promise<Paginated<SunnahChapter>> {
    return this.paginated(
      `/collections/${requireSegment(collectionName, "collectionName")}/books/${requireSegment(bookNumber, "bookNumber")}/chapters`,
      pagination,
    );
  }

  /** GET /collections/{collectionName}/books/{bookNumber}/chapters/{chapterId} */
  getChapter(collectionName: string, bookNumber: string | number, chapterId: string | number): Promise<SunnahChapter> {
    return this.single(
      `/collections/${requireSegment(collectionName, "collectionName")}/books/${requireSegment(bookNumber, "bookNumber")}/chapters/${requireSegment(chapterId, "chapterId")}`,
    );
  }

  /** GET /collections/{collectionName}/books/{bookNumber}/hadiths */
  listBookHadiths(
    collectionName: string,
    bookNumber: string | number,
    pagination?: Pagination,
  ): Promise<Paginated<SunnahHadithRecord>> {
    return this.paginated(
      `/collections/${requireSegment(collectionName, "collectionName")}/books/${requireSegment(bookNumber, "bookNumber")}/hadiths`,
      pagination,
    );
  }

  /** GET /collections/{collectionName}/hadiths/{hadithNumber} */
  getHadithByRef(collectionName: string, hadithNumber: string | number): Promise<SunnahHadithRecord> {
    return this.single(
      `/collections/${requireSegment(collectionName, "collectionName")}/hadiths/${requireSegment(hadithNumber, "hadithNumber")}`,
    );
  }

  /** GET /hadiths?collection=&bookNumber=&chapterId=&hadithNumber= */
  async listHadiths(params: ListHadithsParams = {}): Promise<Paginated<SunnahHadithRecord>> {
    const query = paginationQuery(params);
    if (params.collection?.trim()) query.set("collection", params.collection.trim());
    if (params.bookNumber?.trim()) query.set("bookNumber", params.bookNumber.trim());
    if (params.chapterId !== undefined && String(params.chapterId).trim()) {
      query.set("chapterId", String(params.chapterId).trim());
    }
    if (params.hadithNumber?.trim()) query.set("hadithNumber", params.hadithNumber.trim());
    const suffix = query.toString() ? `?${query.toString()}` : "";
    return this.request<Paginated<SunnahHadithRecord>>(
      `/hadiths${suffix}`,
      (value): value is Paginated<SunnahHadithRecord> => isRecord(value) && Array.isArray(value.data),
    );
  }

  /** GET /hadiths/{urn} */
  getHadithByUrn(urn: number): Promise<SunnahHadithRecord> {
    if (!Number.isInteger(urn) || urn < 1) {
      throw new SunnahValidationError("urn must be a positive integer.");
    }
    return this.single(`/hadiths/${urn}`);
  }

  /** GET /hadiths/urns?urns=305,306 */
  getHadithsByUrns(urns: number[]): Promise<BulkHadiths<number>> {
    if (!urns.length || urns.some((urn) => !Number.isInteger(urn) || urn < 1)) {
      throw new SunnahValidationError("urns must be a non-empty list of positive integers.");
    }
    const query = new URLSearchParams({ urns: urns.join(",") });
    return this.request<BulkHadiths<number>>(
      `/hadiths/urns?${query.toString()}`,
      (value): value is BulkHadiths<number> => isRecord(value) && Array.isArray(value.data),
    );
  }

  /** GET /hadiths/refs?refs=bukhari:1,bukhari:2 */
  getHadithsByRefs(refs: Array<HadithRef | string>): Promise<BulkHadiths<string>> {
    const normalised = refs.map((ref) =>
      typeof ref === "string" ? ref.trim() : `${ref.collection.trim()}:${ref.hadithNumber.trim()}`,
    );
    if (!normalised.length || normalised.some((ref) => !/^[^:,]+:[^,]+$/.test(ref))) {
      throw new SunnahValidationError("refs must be a non-empty list of collection:hadithNumber references.");
    }
    const query = new URLSearchParams({ refs: normalised.join(",") });
    return this.request<BulkHadiths<string>>(
      `/hadiths/refs?${query.toString()}`,
      (value): value is BulkHadiths<string> => isRecord(value) && Array.isArray(value.data),
    );
  }

  /**
   * GET /hadiths/random
   * The provider selects from Shamail, Riyad as-Salihin, Al-Adab al-Mufrad and Nawawi's Forty.
   * Those collections are browse-only on QITL; they are not QITL evidence citations.
   */
  getRandomHadith(): Promise<SunnahHadithRecord> {
    return this.single("/hadiths/random");
  }
}

export function sunnahConfigured(env: Record<string, string | undefined> = process.env): boolean {
  return Boolean(env.SUNNAH_API_KEY?.trim());
}

/** Throws SunnahNotConfiguredError when no key is present. */
export function createSunnahClient(
  env: Record<string, string | undefined> = process.env,
  options: Omit<SunnahClientOptions, "apiKey" | "baseUrl"> = {},
): SunnahClient {
  const apiKey = env.SUNNAH_API_KEY?.trim();
  if (!apiKey) throw new SunnahNotConfiguredError();
  return new SunnahClient({ ...options, apiKey, baseUrl: env.SUNNAH_API_BASE });
}

/** Null when no key is present, so pages can render the honest not-configured state. */
export function getSunnahClient(env: Record<string, string | undefined> = process.env): SunnahClient | null {
  return sunnahConfigured(env) ? createSunnahClient(env) : null;
}
