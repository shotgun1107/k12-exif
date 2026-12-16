import {encodeJPEG} from './encode.js'
import {readTags, coordinates, display, summary} from './metadata.js'

const byId = id => document.getElementById(id)
const file = byId('file')
const drop = byId('drop')
const message = byId('message')
const save = byId('save')
let selection = 0

function row(table, key, value) {
  const tr = table.insertRow()
  const th = document.createElement('th')
  th.scope = 'row'
  th.textContent = key
  tr.append(th)
  const cell = tr.insertCell()
  cell.textContent = display(value)
  return cell
}

function render(photo, image, tags) {
  image.id = 'preview'
  image.alt = '선택한 사진 미리보기'
  byId('preview').replaceWith(image)
  byId('name').textContent = photo.name
  const table = byId('summary')
  table.replaceChildren()
  for (const [key, value] of summary(tags, image, photo.size)) row(table, key, value)

  const point = coordinates(tags)
  const hasGps = !!point || Object.keys(tags).some(key => key.startsWith('GPS'))
  byId('warning').hidden = !hasGps
  const cell = row(table, 'GPS', point || (hasGps ? '좌표 확인 불가' : null))
  if (point) {
    const [lat, lon] = point
    const link = document.createElement('a')
    link.href = `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=16/${lat}/${lon}`
    link.target = '_blank'
    link.rel = 'noopener noreferrer'
    link.textContent = '지도 열기 ↗'
    cell.append(' ', link)
    const note = document.createElement('small')
    note.textContent = '링크를 열면 OpenStreetMap에 좌표가 전달됩니다.'
    cell.append(note)
  }
  const full = byId('tags')
  full.replaceChildren()
  document.querySelector('details').open = false
  const entries = Object.entries(tags)
  byId('count').textContent = '(' + entries.length + ')'
  for (const [key, value] of entries) row(full, key, value)
  if (!entries.length) row(full, 'EXIF', '읽은 태그가 없습니다.')
  byId('intro').hidden = drop.hidden = true
  byId('result').hidden = false
  save.disabled = false
}

async function select(photo) {
  if (!photo) return
  const current = ++selection
  byId('result').hidden = true
  byId('intro').hidden = drop.hidden = false
  message.textContent = '사진을 읽고 있습니다…'
  const url = URL.createObjectURL(photo)
  try {
    const buffer = await photo.arrayBuffer()
    if (current !== selection) return
    const image = new Image()
    image.src = url
    await image.decode()
    if (current !== selection) return
    let tags
    try {
      tags = await readTags(buffer)
    } catch (error) {
      if (error.message === 'format') throw error
    }
    if (current !== selection) return
    render(photo, image, tags ?? {})
    message.textContent = !tags ? 'EXIF를 읽지 못했습니다. 위치 정보가 남아 있을 수 있습니다.'
      : Object.keys(tags).length ? '' : '이 사진에서 EXIF 정보를 찾지 못했습니다.'
  } catch {
    if (current === selection) message.textContent = '사진을 열 수 없습니다. JPG, PNG 또는 WebP 파일을 선택하세요.'
  } finally {
    URL.revokeObjectURL(url)
  }
}

drop.onclick = byId('change').onclick = () => file.click()
file.onchange = () => {
  select(file.files[0])
  file.value = ''
}
document.ondragover = event => {
  event.preventDefault()
  document.body.classList.add('drag')
}
document.ondragleave = event => {
  if (!event.relatedTarget) document.body.classList.remove('drag')
}
document.ondrop = event => {
  event.preventDefault()
  document.body.classList.remove('drag')
  select(event.dataTransfer.files[0])
}

save.onclick = async () => {
  const current = selection
  save.disabled = true
  try {
    const blob = await encodeJPEG(byId('preview'))
    if (current !== selection) return
    if (blob?.type !== 'image/jpeg') throw new Error()
    const link = document.createElement('a')
    link.download = byId('name').textContent.replace(/\.[^.]+$/, '') + '-clean.jpg'
    link.href = URL.createObjectURL(blob)
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 60000)
  } catch {
    if (current === selection) message.textContent = '복사본을 만들 수 없습니다. 더 작은 사진으로 시도하세요.'
  } finally {
    if (current === selection) save.disabled = false
  }
}
