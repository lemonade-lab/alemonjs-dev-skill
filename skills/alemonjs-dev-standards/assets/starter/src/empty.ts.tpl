import { defineChildren, Router } from 'alemonjs'
@@PANEL_IMPORT@@
const router = Router.create()
// Register the project's handlers here. Keep unclaimed events available to other plugins.
export function register() {
  return { responseRouter: router.define@@PANEL_REGISTER@@ }
}
export default defineChildren({ register })
