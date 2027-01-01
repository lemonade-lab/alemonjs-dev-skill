import React from 'react'
import { defineConfig } from 'jsxp'
import Preview from './src/preview'
export default defineConfig({routes: { '/preview': {component: <Preview text="Ready" />} }})
