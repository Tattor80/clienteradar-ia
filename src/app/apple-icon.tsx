import { ImageResponse } from 'next/og'

export const size = { width: 180, height: 180 }
export const contentType = 'image/png'

export default function AppleIcon() {
  return new ImageResponse(
    <div
      style={{
        background: '#4F46E5',
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 40,
        color: 'white',
        fontFamily: 'sans-serif',
        fontWeight: 800,
        fontSize: 72,
        letterSpacing: '-3px',
      }}
    >
      CR
    </div>,
    { ...size }
  )
}
