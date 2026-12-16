import {test} from 'node:test'
import assert from 'node:assert/strict'
import exifr from './public/vendor/exifr.js'
import {readTags, summary, coordinates} from './public/metadata.js'

globalThis.exifr = exifr

// Little-endian TIFF with IFD0, Exif IFD and GPS IFD.
const tiff = Buffer.alloc(222)
tiff.write('II')
tiff.writeUInt16LE(42, 2)
tiff.writeUInt32LE(8, 4)
function directory(offset, rows) {
  tiff.writeUInt16LE(rows.length, offset)
  let pos = offset + 2
  for (const [id, type, count, value] of rows) {
    tiff.writeUInt16LE(id, pos)
    tiff.writeUInt16LE(type, pos + 2)
    tiff.writeUInt32LE(count, pos + 4)
    tiff.writeUInt32LE(value, pos + 8)
    pos += 12
  }
}
directory(8, [[271, 2, 4, 0x434241], [34665, 4, 1, 50], [34853, 4, 1, 92]])
directory(50, [[33434, 5, 1, 146], [34855, 3, 1, 400], [36867, 2, 20, 154]])
directory(92, [[1, 2, 2, 83], [2, 5, 3, 174], [3, 2, 2, 87], [4, 5, 3, 198]])
tiff.write('2025:01:02 03:04:05', 154)
function rationals(offset, values) {
  values.forEach((v, i) => tiff.writeUInt32LE(v, offset + i * 4))
}
rationals(146, [1, 125])
rationals(174, [37, 1, 30, 1, 0, 1, 127, 1, 15, 1, 0, 1])
const app1 = Buffer.from('ffe10000457869660000', 'hex')
app1.writeUInt16BE(tiff.length + 8, 2)
const jpeg = Buffer.concat([Buffer.from([255,216]), app1, tiff, Buffer.from([255,217])])
function buffer(bytes) {
  return Uint8Array.from(bytes).buffer
}

test('JPEG EXIF, southern and western coordinates, local camera time', async () => {
  const tags = await readTags(buffer(jpeg))
  assert.equal(tags.Make, 'ABC')
  assert.equal(tags.ISO, 400)
  assert.deepEqual(coordinates(tags), ['-37.500000','-127.250000'])
  const info = Object.fromEntries(summary(tags, {naturalWidth: 100, naturalHeight: 200}, 512))
  assert.equal(info['촬영 시각'], '2025-01-02 03:04:05')
  assert.equal(info['노출 시간'], '1/125초')
  assert.equal(info['사진 크기'], '100 × 200 px')
})

test('WebP padded chunks and optional EXIF', async () => {
  const header = Buffer.from('RIFF0000WEBPVP8 \x01\0\0\0x\0')
  assert.deepEqual(await readTags(buffer(header)), {})
  const chunk = Buffer.from('EXIF0000')
  chunk.writeUInt32LE(tiff.length, 4)
  const tags = await readTags(buffer(Buffer.concat([header, chunk, tiff])))
  assert.equal(tags.ISO, 400)
})

test('invalid input, missing and zero coordinates', async () => {
  await assert.rejects(readTags(new ArrayBuffer(12)), /format/)
  assert.equal(coordinates({latitude: 100, longitude: 20}), null)
  assert.equal(coordinates({}), null)
  assert.deepEqual(coordinates({latitude: 0, longitude: 0}), ['0.000000','0.000000'])
})

test('PNG without EXIF', async () => {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=', 'base64')
  assert.deepEqual(await readTags(buffer(png)), {})
})

test('download uses only pixels on a white canvas at the original size', async () => {
  const {encodeJPEG} = await import('./public/encode.js')
  const image = {naturalWidth: 100, naturalHeight: 50}
  const calls = []
  const context = {
    fillRect(...args) { calls.push([this.fillStyle, ...args]) },
    drawImage(...args) { calls.push(args) }
  }
  const canvas = {
    getContext(type) { assert.equal(type, '2d'); return context },
    toBlob(done, type) {
      assert.deepEqual([this.width, this.height], [100, 50])
      done(new Blob([], {type}))
    }
  }
  globalThis.document = {createElement(tag) { assert.equal(tag, 'canvas'); return canvas }}
  try {
    const result = await encodeJPEG(image)
    assert.equal(result.type, 'image/jpeg')
    assert.deepEqual(calls, [['#fff', 0, 0, 100, 50], [image, 0, 0, 100, 50]])
    assert.equal(canvas.width, 0)
  } finally {
    delete globalThis.document
  }
})
