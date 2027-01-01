import { Format, useMessage, useRoute } from 'alemonjs'
export default async () => {
  const [route] = useRoute()
  const value = route.param('value')
  if (!route.matched || typeof value !== 'string') return
  await useMessage()[0].send({ format: Format.create().addText(value) })
}
