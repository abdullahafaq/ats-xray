/**
 * File-type detection from magic bytes. The extension is only used to make
 * error messages friendlier; it never decides how a file is parsed.
 */
import type { FileKind } from '../types'
import { ExtractError } from './errors'

/** Largest file we will open. Real CVs are a few hundred KB. */
export const MAX_FILE_BYTES = 15 * 1024 * 1024

/** pdf.js accepts a header anywhere in the first 1 KB, so we do too. */
const PDF_HEADER_WINDOW = 1024

function startsWith(bytes: Uint8Array, signature: readonly number[], offset = 0): boolean {
  if (bytes.length < offset + signature.length) return false
  return signature.every((byte, i) => bytes[offset + i] === byte)
}

function findAscii(bytes: Uint8Array, needle: string, limit: number): number {
  const end = Math.min(bytes.length, limit) - needle.length
  outer: for (let i = 0; i <= end; i++) {
    for (let j = 0; j < needle.length; j++) {
      if (bytes[i + j] !== needle.charCodeAt(j)) continue outer
    }
    return i
  }
  return -1
}

const ZIP_LOCAL_HEADER = [0x50, 0x4b, 0x03, 0x04] as const
const OLE_COMPOUND = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1] as const
const PNG = [0x89, 0x50, 0x4e, 0x47] as const
const JPEG = [0xff, 0xd8, 0xff] as const
const RTF = [0x7b, 0x5c, 0x72, 0x74, 0x66] as const // "{\rtf"

/** Throw a friendly error unless the file is within size limits. */
export function assertFileSize(byteLength: number): void {
  if (byteLength === 0) {
    throw new ExtractError('This file is empty. Try exporting your CV again and re-uploading it.')
  }
  if (byteLength > MAX_FILE_BYTES) {
    const mb = (byteLength / (1024 * 1024)).toFixed(1)
    throw new ExtractError(
      `This file is ${mb} MB, which is too big for a CV (the limit here is 15 MB, and most job portals cap uploads at 2-5 MB). ` +
        'Large CVs usually contain high-resolution photos or scans. Export it again as a text-based PDF.',
    )
  }
}

/**
 * Decide whether bytes are a PDF or a DOCX. Anything else gets an error that
 * says what the file actually is and how to fix it.
 */
export function detectFileKind(bytes: Uint8Array, fileName: string): FileKind {
  if (findAscii(bytes, '%PDF-', PDF_HEADER_WINDOW) !== -1) return 'pdf'
  if (startsWith(bytes, ZIP_LOCAL_HEADER)) return 'docx'

  if (startsWith(bytes, OLE_COMPOUND)) {
    throw new ExtractError(
      'This is an old-style Word file (.doc). Open it in Word or Google Docs and save it as .docx or PDF, then upload that instead.',
    )
  }
  if (startsWith(bytes, PNG) || startsWith(bytes, JPEG)) {
    throw new ExtractError(
      'This is an image, not a document. An ATS cannot read text in a picture, so upload your CV as a PDF or .docx exported from your editor.',
    )
  }
  if (startsWith(bytes, RTF)) {
    throw new ExtractError('This is a Rich Text (.rtf) file. Save it as .docx or PDF and upload that instead.')
  }
  const extension = /\.([a-z0-9]+)$/i.exec(fileName)?.[1]?.toLowerCase()
  if (extension === 'pdf' || extension === 'docx') {
    throw new ExtractError(
      `This file is named .${extension} but its contents are not a valid ${extension.toUpperCase()}. It may be damaged or only partly downloaded. Export it again and retry.`,
    )
  }
  throw new ExtractError('Please upload a PDF or a Word (.docx) file.')
}
