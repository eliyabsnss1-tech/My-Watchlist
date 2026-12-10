import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Schema from "effect/Schema";
import { HttpBody, HttpClient, HttpClientError, HttpClientResponse } from "effect/http";

import { SyncFile } from "./sync";

export class SyncKeyRejectedError extends Schema.TaggedError<SyncKeyRejectedError>()(
  "SyncKeyRejectedError",
  {},
) {
  override get message(): string {
    return "GitHub didn't accept this key. Make sure it has the gist permission.";
  }
}

export class SyncRequestError extends Schema.TaggedError<SyncRequestError>()("SyncRequestError", {
  cause: Schema.Defect(),
}) {
  override get message(): string {
    return "Couldn't reach GitHub.";
  }
}

const DESCRIPTION = "My Apps · Watchlist sync";
const FILE = "watchlist.json";

const GistFiles = Schema.Record(
  Schema.String,
  Schema.Struct({
    content: Schema.optional(Schema.String),
    truncated: Schema.optional(Schema.Boolean),
    raw_url: Schema.optional(Schema.String),
  }),
);
const GistSummary = Schema.Struct({
  id: Schema.String,
  description: Schema.optional(Schema.NullOr(Schema.String)),
});
const Gist = Schema.Struct({ id: Schema.String, files: GistFiles });
const decodeFile = Schema.decodeUnknownEffect(Schema.fromJsonString(SyncFile));

/** Keeps the watchlist in one private GitHub gist, so the phone and the PC share it. */
export class GistSync extends Context.Service<
  GistSync,
  {
    /** Finds this app's gist, or makes an empty one. */
    readonly connect: (
      token: string,
    ) => Effect.Effect<string, SyncKeyRejectedError | SyncRequestError>;
    readonly read: (
      token: string,
      id: string,
    ) => Effect.Effect<SyncFile | undefined, SyncKeyRejectedError | SyncRequestError>;
    readonly write: (
      token: string,
      id: string,
      file: SyncFile,
    ) => Effect.Effect<void, SyncKeyRejectedError | SyncRequestError>;
  }
>()("mobile/features/watchlist/GistSync") {}

const make = Effect.gen(function* () {
  const client = (yield* HttpClient.HttpClient).pipe(HttpClient.filterStatusOk);
  const headers = (token: string) => ({
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
  });
  const failed = <A, R>(
    self: Effect.Effect<A, HttpClientError.HttpClientError | Schema.SchemaError, R>,
  ) =>
    self.pipe(
      Effect.provideService(HttpClient.TracerPropagationEnabled, false),
      Effect.catchTags({
        HttpClientError: (cause) =>
          cause.response?.status === 401 || cause.response?.status === 403
            ? Effect.fail(new SyncKeyRejectedError())
            : Effect.fail(new SyncRequestError({ cause })),
        SchemaError: (cause) => Effect.fail(new SyncRequestError({ cause })),
      }),
    );
  const body = (file: SyncFile) => ({
    description: DESCRIPTION,
    files: { [FILE]: { content: JSON.stringify(file) } },
  });

  const connect = Effect.fn("GistSync.connect")(function* (token: string) {
    const gists = yield* client
      .get("https://api.github.com/gists", {
        headers: headers(token),
        urlParams: { per_page: "100" },
      })
      .pipe(Effect.flatMap(HttpClientResponse.schemaBodyJson(Schema.Array(GistSummary))), failed);
    const found = gists.find((g) => g.description === DESCRIPTION);
    if (found) return found.id;
    const made = yield* client
      .post("https://api.github.com/gists", {
        headers: headers(token),
        body: HttpBody.jsonUnsafe({ ...body({ list: [], gone: {} }), public: false }),
      })
      .pipe(Effect.flatMap(HttpClientResponse.schemaBodyJson(Gist)), failed);
    return made.id;
  });

  const read = Effect.fn("GistSync.read")(function* (token: string, id: string) {
    const gist = yield* client
      .get(`https://api.github.com/gists/${id}`, { headers: headers(token) })
      .pipe(Effect.flatMap(HttpClientResponse.schemaBodyJson(Gist)), failed);
    const f = gist.files[FILE];
    if (!f) return undefined;
    // GitHub cuts file contents off past 1 MB; the full file is at raw_url.
    const text =
      f.truncated && f.raw_url
        ? yield* client.get(f.raw_url, { headers: headers(token) }).pipe(
            Effect.flatMap((r) => r.text),
            failed,
          )
        : (f.content ?? "");
    return yield* decodeFile(text).pipe(
      Effect.mapError((cause) => new SyncRequestError({ cause })),
    );
  });

  const write = Effect.fn("GistSync.write")(function* (token: string, id: string, file: SyncFile) {
    yield* client
      .patch(`https://api.github.com/gists/${id}`, {
        headers: headers(token),
        body: HttpBody.jsonUnsafe(body(file)),
      })
      .pipe(failed);
  });

  return GistSync.of({ connect, read, write });
});

export const layer = Layer.effect(GistSync, make);
