/**
 * Opening a CV that another page of the same site has just made (Shortlist, the CV builder on
 * tools.iabd.dev, does this). The other page leaves the file in this browser's IndexedDB and opens
 * `#/handed-over`; we pick it up once and delete it in the same step. Nothing goes over the network,
 * and nothing about the CV is ever in the address. Without that address this code never runs.
 *
 * The record, in database `tools-handover`, store `files`, key `ats-xray`:
 *   { name: string, bytes: ArrayBuffer, job: string, at: number (Date.now()) }
 */
const DB = 'tools-handover'
const STORE = 'files'
const KEY = 'ats-xray'
export const HANDOVER_HASH = '#/handed-over'

/** After this long a file nobody picked up is thrown away unread. */
export const HANDOVER_MAX_AGE_MS = 2 * 60 * 1000
const MAX_BYTES = 15 * 1024 * 1024
const MAX_JOB = 50_000

export interface Handover {
  file: File
  job: string
}

/** Treat the record like any other input: it may be old, damaged or not ours. */
export function readHandover(v: unknown, now: number): Handover | null {
  if (typeof v !== 'object' || v === null) return null
  const { name, bytes, job, at } = v as Record<string, unknown>
  if (typeof name !== 'string' || !(bytes instanceof ArrayBuffer) || typeof at !== 'number') return null
  if (!(Math.abs(now - at) <= HANDOVER_MAX_AGE_MS)) return null
  if (bytes.byteLength === 0 || bytes.byteLength > MAX_BYTES) return null
  return { file: new File([bytes], name.slice(0, 200)), job: typeof job === 'string' ? job.slice(0, MAX_JOB) : '' }
}

/** Reads the file and deletes it in one transaction, so it can only ever be opened once. */
export function takeHandover(): Promise<Handover | null> {
  return new Promise((resolve) => {
    try {
      const open = indexedDB.open(DB, 1)
      open.onupgradeneeded = () => open.result.createObjectStore(STORE)
      open.onerror = () => resolve(null)
      open.onsuccess = () => {
        const db = open.result
        try {
          const tx = db.transaction(STORE, 'readwrite')
          const get = tx.objectStore(STORE).get(KEY)
          tx.objectStore(STORE).delete(KEY)
          tx.oncomplete = () => {
            db.close()
            resolve(readHandover(get.result, Date.now()))
          }
          tx.onabort = () => {
            db.close()
            resolve(null)
          }
        } catch {
          db.close()
          resolve(null)
        }
      }
    } catch {
      resolve(null) // Storage is blocked: the page works as if nothing was handed over.
    }
  })
}
