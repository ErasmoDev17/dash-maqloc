// httpError() (worker/src/utils.js) attaches an HTTP status code to a plain
// Error so it can be thrown and later mapped to a response status. This
// ambient declaration lets checkJs understand that pattern across the worker.
interface Error {
  status?: number;
}
