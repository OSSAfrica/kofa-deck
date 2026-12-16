export const DEVICE_FRAME_IDS = [
  'iphone-17',
  'galaxy-s25',
  'ipad-pro',
  'macbook-pro',
] as const

export type DeviceFrameId = (typeof DEVICE_FRAME_IDS)[number]

export type DeviceFrameSpec = {
  name: string
  width: number
  height: number
  bodyRadius: number
  screen: { x: number; y: number; width: number; height: number; radius: number }
}

export const DEVICE_FRAME_SPECS: Record<DeviceFrameId, DeviceFrameSpec> = {
  'iphone-17': {
    name: 'iPhone 17',
    width: 431.34,
    height: 902.66,
    bodyRadius: 78.4,
    screen: { x: 14.67, y: 14.33, width: 402, height: 874, radius: 63.5 },
  },
  'galaxy-s25': {
    name: 'Galaxy S25',
    width: 385,
    height: 805,
    bodyRadius: 49,
    screen: { x: 12.5, y: 12.5, width: 360, height: 780, radius: 36 },
  },
  'ipad-pro': {
    name: 'iPad Pro',
    width: 556.66,
    height: 727.66,
    bodyRadius: 37.25,
    screen: { x: 22.33, y: 22.33, width: 512, height: 683, radius: 14.4 },
  },
  'macbook-pro': {
    name: 'MacBook Pro',
    width: 1172,
    height: 722.1,
    bodyRadius: 30.3,
    screen: { x: 123.6, y: 17.5, width: 960, height: 624, radius: 11.9 },
  },
}

export function deviceFrameSpec(id: DeviceFrameId) {
  return DEVICE_FRAME_SPECS[id]
}
