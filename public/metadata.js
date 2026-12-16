// exifr handles JPEG and PNG directly. WebP wraps TIFF data in a RIFF chunk.
function source(buffer) {
  const view = new DataView(buffer)
  if (view.byteLength < 12) throw new Error('format')
  if (view.getUint16(0) === 0xffd8 || view.getUint32(0) === 0x89504e47) return buffer
  if (view.getUint32(0) !== 0x52494646 || view.getUint32(8) !== 0x57454250) {
    throw new Error('format')
  }
  for (let pos = 12; pos + 8 <= view.byteLength;) {
    const size = view.getUint32(pos + 4, true)
    let start = pos + 8
    const end = start + size
    if (end > view.byteLength) throw new Error('chunk')
    if (view.getUint32(pos) === 0x45584946) {
      if (size >= 6 && view.getUint32(start) === 0x45786966) start += 6
      return buffer.slice(start, end)
    }
    pos = end + size % 2
  }
}

export async function readTags(buffer) {
  const data = source(buffer)
  if (!data) return {}
  // Keep the camera's local time and the original numeric tag values.
  return await globalThis.exifr.parse(data, {
    reviveValues: false, translateValues: false, silentErrors: false,
    ihdr: false, userComment: true, makerNote: true, interop: true
  }) ?? {}
}

export function coordinates(tags) {
  const {latitude, longitude} = tags
  if (!Number.isFinite(latitude) || Math.abs(latitude) > 90 ||
      !Number.isFinite(longitude) || Math.abs(longitude) > 180) return null
  return [latitude.toFixed(6), longitude.toFixed(6)]
}

export function display(value) {
  if (ArrayBuffer.isView(value)) return '바이너리 (' + value.byteLength + '바이트)'
  if (Array.isArray(value)) return value.join(', ')
  return String(value ?? '').trim() || '—'
}

function exposure(seconds) {
  if (!(seconds > 0)) return null
  const reciprocal = 1 / seconds
  if (seconds < 1 && Math.abs(reciprocal - Math.round(reciprocal)) < 0.0001) {
    return '1/' + Math.round(reciprocal) + '초'
  }
  return Number(seconds.toPrecision(5)) + '초'
}

export function summary(t, image, bytes) {
  const camera = [t.Make, t.Model].filter(Boolean).join(' ')
  const date = t.DateTimeOriginal ?? t.CreateDate
  return [
    ['카메라', camera], ['렌즈', t.LensModel ?? t.LensInfo ?? t.LensMake],
    ['노출 시간', exposure(t.ExposureTime)], ['조리개', t.FNumber && 'ƒ/' + t.FNumber],
    ['ISO', t.ISO], ['초점 거리', t.FocalLength && t.FocalLength + ' mm'],
    ['촬영 시각', date && String(date).replace(/^(\d{4}):(\d\d):(\d\d)/, '$1-$2-$3') +
      (t.DateTimeOriginal && t.OffsetTimeOriginal ? ' ' + t.OffsetTimeOriginal : '') || null],
    ['소프트웨어', t.Software],
    ['사진 크기', image.naturalWidth + ' × ' + image.naturalHeight + ' px'],
    ['파일 크기', bytes.toLocaleString('ko-KR') + ' 바이트']
  ]
}
