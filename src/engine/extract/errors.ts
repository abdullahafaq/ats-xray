/**
 * The one error type the extraction layer throws. Its `message` is always
 * plain English that the UI can show to the user as-is.
 */
export class ExtractError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options)
    this.name = 'ExtractError'
  }
}
