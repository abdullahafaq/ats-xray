import { HANDOVER_MAX_AGE_MS, readHandover } from './handover'

const now = 1_800_000_000_000
const good = () => ({ name: 'Jane Doe CV.pdf', bytes: new Uint8Array([37, 80, 68, 70]).buffer, job: 'SQL needed', at: now - 1000 })

describe('readHandover', () => {
  it('opens a fresh file with its name, bytes and job ad', async () => {
    const h = readHandover(good(), now)
    expect(h?.file.name).toBe('Jane Doe CV.pdf')
    expect(new Uint8Array(await h!.file.arrayBuffer())).toEqual(new Uint8Array([37, 80, 68, 70]))
    expect(h?.job).toBe('SQL needed')
  })

  it('works without a job ad', () => {
    expect(readHandover({ ...good(), job: undefined }, now)?.job).toBe('')
  })

  it('refuses an old file', () => {
    expect(readHandover({ ...good(), at: now - HANDOVER_MAX_AGE_MS - 1 }, now)).toBeNull()
    expect(readHandover({ ...good(), at: Number.NaN }, now)).toBeNull()
  })

  it('refuses anything that is not a handed-over file', () => {
    for (const v of [undefined, null, 'x', {}, { ...good(), name: 3 }, { ...good(), bytes: 'x' }, { ...good(), bytes: new ArrayBuffer(0) }, { ...good(), bytes: new ArrayBuffer(15 * 1024 * 1024 + 1) }]) {
      expect(readHandover(v, now)).toBeNull()
    }
  })
})
