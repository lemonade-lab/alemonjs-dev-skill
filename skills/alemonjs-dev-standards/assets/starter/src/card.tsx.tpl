import { Format, useMessage } from 'alemonjs'
import { renderComponentIsHtmlToBuffer } from 'jsxp'
import Preview from './preview'

export default async () => {
  const [message] = useMessage()
  const image = await renderComponentIsHtmlToBuffer(Preview, { text: 'Ready' }).catch(() => null)
  const format = Format.create()
  if (Buffer.isBuffer(image) && image.length) {
    format.addImage(image).addButtonGroup(Format.createButtonGroup().addButton('Ping', '/ping'))
  } else {
    format.addText('Ready · /ping')
  }
  await message.send({format})
}
