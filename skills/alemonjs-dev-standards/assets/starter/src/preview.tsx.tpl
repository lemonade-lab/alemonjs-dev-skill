import React from 'react'
export default function Preview({ text }: { text: string }) {
  return <html><head><meta charSet="utf-8" /></head>
    <body style={{ margin: 0, width: 640, background: '#15213a', color: '#f6f8fc' }}>
      <main style={{ padding: 44, fontFamily: 'sans-serif', overflowWrap: 'anywhere' }}>
        <small style={{ color: '#78daca', letterSpacing: 3 }}>ALEMONJS</small>
        <h1 style={{ fontSize: 48, margin: '16px 0 0' }}>{text}</h1>
      </main>
    </body>
  </html>
}
