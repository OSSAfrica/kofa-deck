import { deviceFrameSpec, type DeviceFrameId } from '@kofa/engine'

export type DeviceFrameArtworkPart = 'back' | 'screen' | 'front' | 'preview'

export function DeviceFrameArtwork({
  device,
  part,
  className,
  x,
  y,
  width,
  height,
  preserveAspectRatio = 'none',
}: {
  device: DeviceFrameId
  part: DeviceFrameArtworkPart
  className?: string
  x?: number | string
  y?: number | string
  width?: number | string
  height?: number | string
  preserveAspectRatio?: 'none' | 'xMidYMid meet'
}) {
  const spec = deviceFrameSpec(device)
  return (
    <svg
      aria-hidden="true"
      className={className}
      x={x}
      y={y}
      width={width}
      height={height}
      viewBox={`0 0 ${spec.width} ${spec.height}`}
      preserveAspectRatio={preserveAspectRatio}
    >
      {part !== 'front' ? <FrameBack device={device} /> : null}
      {part === 'screen' || part === 'preview' ? (
        <rect
          x={spec.screen.x}
          y={spec.screen.y}
          width={spec.screen.width}
          height={spec.screen.height}
          rx={spec.screen.radius}
          fill="#f4f5f6"
        />
      ) : null}
      {part !== 'back' ? <FrameFront device={device} /> : null}
    </svg>
  )
}

function FrameBack({ device }: { device: DeviceFrameId }) {
  const spec = deviceFrameSpec(device)
  if (device === 'macbook-pro') {
    return (
      <>
        <path
          d={`M106 0h960a30 30 0 0 1 30 30v657H76V30a30 30 0 0 1 30-30Z`}
          fill="#202124"
          stroke="#74777a"
          strokeWidth="2"
        />
        <path
          d="M0 687h1172l-35 35H35Z"
          fill="#9da1a5"
          stroke="#74777a"
          strokeWidth="1.5"
        />
        <path d="M545 688h82l-8 5h-66Z" fill="#74777a" />
      </>
    )
  }
  const color = device === 'ipad-pro' ? '#1b1c1e' : '#17191d'
  return (
    <>
      <rect
        width={spec.width}
        height={spec.height}
        rx={spec.bodyRadius}
        fill={color}
        stroke="#777c82"
        strokeWidth="1.5"
      />
      <rect
        x={spec.screen.x - 2.5}
        y={spec.screen.y - 2.5}
        width={spec.screen.width + 5}
        height={spec.screen.height + 5}
        rx={spec.screen.radius + 2.5}
        fill="none"
        stroke="#08090a"
        strokeWidth="1.5"
      />
    </>
  )
}

function FrameFront({ device }: { device: DeviceFrameId }) {
  const spec = deviceFrameSpec(device)
  if (device === 'iphone-17') {
    const islandWidth = 124.67
    return (
      <>
        <rect
          x="1"
          y="1"
          width={spec.width - 2}
          height={spec.height - 2}
          rx={spec.bodyRadius - 1}
          fill="none"
          stroke="#aeb0b2"
          strokeOpacity=".65"
          strokeWidth="1"
        />
        <rect
          x={(spec.width - islandWidth) / 2}
          y="28.67"
          width={islandWidth}
          height="36"
          rx="18"
          fill="#000"
        />
        <circle
          cx={spec.width / 2 + 42}
          cy="46.67"
          r="4"
          fill="#101419"
          stroke="#20262d"
          strokeWidth="1"
        />
        <rect x="-1" y="190" width="3" height="38" rx="1.5" fill="#595d60" />
        <rect x="-1" y="245" width="3" height="38" rx="1.5" fill="#595d60" />
        <rect
          x={spec.width - 2}
          y="222"
          width="3"
          height="70"
          rx="1.5"
          fill="#595d60"
        />
      </>
    )
  }
  if (device === 'galaxy-s25') {
    return (
      <>
        <circle cx={spec.width / 2} cy="23.5" r="8" fill="#060709" />
        <circle cx={spec.width / 2} cy="23.5" r="4" fill="#111522" />
        <rect
          x={spec.width - 1}
          y="160"
          width="3"
          height="108"
          rx="1.5"
          fill="#555b68"
        />
        <rect
          x={spec.width - 1}
          y="314"
          width="3"
          height="60"
          rx="1.5"
          fill="#555b68"
        />
      </>
    )
  }
  if (device === 'ipad-pro') {
    return (
      <>
        <circle cx={spec.width - 9.4} cy={spec.height * 0.47} r="2.5" fill="#101319" />
        <circle cx={spec.width - 9.4} cy={spec.height * 0.47} r="1" fill="#313b5d" />
        <rect x="250" y="-1" width="31" height="3" rx="1.5" fill="#5c6065" />
        <rect
          x={spec.width - 1}
          y="250"
          width="3"
          height="62"
          rx="1.5"
          fill="#5c6065"
        />
      </>
    )
  }
  return (
    <>
      <rect x="543" y="17.5" width="86" height="20.3" rx="6.3" fill="#050506" />
      <circle cx="602" cy="23" r="3.2" fill="#182234" />
      <path d="M77 687h1018" stroke="#777a7d" strokeWidth="1" />
    </>
  )
}
