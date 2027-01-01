import { ImageResponse } from 'next/og'
import type { NextRequest } from 'next/server'

export function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ size: string }> }
) {
  return params.then(({ size }) => {
    const dim = size === '512' ? 512 : 192

    return new ImageResponse(
      <div
        style={{
          background: '#4F46E5',
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'white',
          fontFamily: 'sans-serif',
          fontWeight: 800,
          fontSize: Math.round(dim * 0.33),
          letterSpacing: `-${Math.round(dim * 0.012)}px`,
        }}
      >
        CR
      </div>,
      { width: dim, height: dim }
    )
  })
}
