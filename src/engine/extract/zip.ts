/**
 * Defensive ZIP access for DOCX files.
 *
 * Two layers of zip-bomb protection:
 *   1. `inspectZip` reads the central directory ourselves before JSZip touches
 *      the archive and rejects too many entries, too much declared data, or
 *      absurd compression ratios.
 *   2. `BoundedZipReader` streams each entry we actually need and aborts as
 *      soon as the running total passes the budget, so an archive that lies
 *      about its sizes still cannot blow up memory.
 */
import JSZip from 'jszip'
import { ExtractError } from './errors'

export const MAX_ZIP_ENTRIES = 2000
export const MAX_UNCOMPRESSED_BYTES = 50 * 1024 * 1024
/** Ratio above which a large entry is considered a bomb. Real XML compresses ~10-20x. */
const MAX_RATIO = 200
const RATIO_MIN_BYTES = 1024 * 1024

const EOCD_SIGNATURE = 0x06054b50
const CENTRAL_SIGNATURE = 0x02014b50
const EOCD_MIN_SIZE = 22
const MAX_COMMENT = 0xffff

export interface ZipEntryInfo {
  name: string
  compressedSize: number
  uncompressedSize: number
}

const DAMAGED = 'This Word file looks damaged, so it could not be opened. Save it again from Word or Google Docs (File > Download > .docx) and retry.'
const TOO_BIG =
  'This Word file expands to far more data than any CV should, so it was not opened. Save a fresh copy from Word or Google Docs and retry.'

/** Read the central directory and enforce entry-count, total-size and ratio limits. */
export function inspectZip(bytes: Uint8Array): ZipEntryInfo[] {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  const searchStart = Math.max(0, bytes.length - EOCD_MIN_SIZE - MAX_COMMENT)
  let eocd = -1
  for (let i = bytes.length - EOCD_MIN_SIZE; i >= searchStart; i--) {
    if (view.getUint32(i, true) === EOCD_SIGNATURE) {
      eocd = i
      break
    }
  }
  if (eocd === -1) throw new ExtractError(DAMAGED)

  const totalEntries = view.getUint16(eocd + 10, true)
  const directorySize = view.getUint32(eocd + 12, true)
  const directoryOffset = view.getUint32(eocd + 16, true)
  if (totalEntries === 0xffff || directoryOffset === 0xffffffff) {
    // ZIP64 archives are never produced for documents of CV size.
    throw new ExtractError(TOO_BIG)
  }
  if (totalEntries > MAX_ZIP_ENTRIES) throw new ExtractError(TOO_BIG)
  if (directoryOffset + directorySize > bytes.length) throw new ExtractError(DAMAGED)

  const entries: ZipEntryInfo[] = []
  let total = 0
  let offset = directoryOffset
  const decoder = new TextDecoder()
  for (let n = 0; n < totalEntries; n++) {
    if (offset + 46 > bytes.length || view.getUint32(offset, true) !== CENTRAL_SIGNATURE) {
      throw new ExtractError(DAMAGED)
    }
    const compressedSize = view.getUint32(offset + 20, true)
    const uncompressedSize = view.getUint32(offset + 24, true)
    const nameLength = view.getUint16(offset + 28, true)
    const extraLength = view.getUint16(offset + 30, true)
    const commentLength = view.getUint16(offset + 32, true)
    const name = decoder.decode(bytes.subarray(offset + 46, offset + 46 + nameLength))

    total += uncompressedSize
    const ratioTooHigh =
      uncompressedSize > RATIO_MIN_BYTES && uncompressedSize / Math.max(1, compressedSize) > MAX_RATIO
    if (total > MAX_UNCOMPRESSED_BYTES || ratioTooHigh) throw new ExtractError(TOO_BIG)

    entries.push({ name, compressedSize, uncompressedSize })
    offset += 46 + nameLength + extraLength + commentLength
  }
  return entries
}

/** JSZip documents ZipObject#internalStream but its type definitions omit it. */
interface StreamHelper {
  on(event: 'data', listener: (chunk: Uint8Array) => void): StreamHelper
  on(event: 'error', listener: (error: unknown) => void): StreamHelper
  on(event: 'end', listener: () => void): StreamHelper
  pause(): StreamHelper
  resume(): StreamHelper
}
interface StreamableZipObject extends JSZip.JSZipObject {
  internalStream(type: 'uint8array'): StreamHelper
}

/** Reads entries from an archive while enforcing one shared decompression budget. */
export class BoundedZipReader {
  private readonly zip: JSZip
  private remaining: number
  private readonly decoder = new TextDecoder('utf-8')

  private constructor(zip: JSZip, budget: number) {
    this.zip = zip
    this.remaining = budget
  }

  /** Validate the archive and open it. Throws ExtractError for damaged or oversized archives. */
  static async open(bytes: Uint8Array, budget = MAX_UNCOMPRESSED_BYTES): Promise<BoundedZipReader> {
    inspectZip(bytes)
    try {
      const zip = await JSZip.loadAsync(bytes, { checkCRC32: false })
      return new BoundedZipReader(zip, budget)
    } catch (error) {
      throw new ExtractError(DAMAGED, { cause: error })
    }
  }

  /** Entry names (files only), in archive order. */
  names(): string[] {
    return Object.values(this.zip.files)
      .filter((file) => !file.dir)
      .map((file) => file.name)
  }

  has(name: string): boolean {
    const file = this.zip.file(name)
    return file !== null && !file.dir
  }

  /** Read an entry as UTF-8 text, or undefined when it does not exist. */
  async text(name: string): Promise<string | undefined> {
    const bytes = await this.bytes(name)
    return bytes === undefined ? undefined : this.decoder.decode(bytes)
  }

  /** Read an entry's bytes, or undefined when it does not exist. */
  async bytes(name: string): Promise<Uint8Array | undefined> {
    const file = this.zip.file(name)
    if (file === null || file.dir) return undefined
    const stream = (file as StreamableZipObject).internalStream('uint8array')
    const chunks: Uint8Array[] = []
    let size = 0
    await new Promise<void>((resolve, reject) => {
      stream
        .on('data', (chunk) => {
          size += chunk.length
          if (size > this.remaining) {
            stream.pause()
            reject(new ExtractError(TOO_BIG))
            return
          }
          chunks.push(chunk)
        })
        .on('error', (error) => reject(new ExtractError(DAMAGED, { cause: error })))
        .on('end', () => resolve())
        .resume()
    })
    this.remaining -= size
    const out = new Uint8Array(size)
    let offset = 0
    for (const chunk of chunks) {
      out.set(chunk, offset)
      offset += chunk.length
    }
    return out
  }
}
