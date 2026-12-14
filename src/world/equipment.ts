// These indices follow the loading order. Keep model identities independent
// of the rooms that use them so the three chapters share the same resources.
export const equipment = [
  'wheelchair_01',
  'medical_box',
  'industrial_wall_lamp',
  'tool_cart',
  'adjustable-hospital-bed',
  'hospital-privacy-screen',
  'hospital-patient-monitor',
  'iv-fluid-bag',
  'iv-infusion-pump',
  'oxygen-mask-with-tube',
  'metal-medicine-cabinet',
  'surgical-operating-light',
  'hospital-waiting-room-chairs',
  'hospital-gurney-stretcher',
  'hospital-bedside-cabinet',
] as const
export const clinic = {
  bag: equipment.indexOf('iv-fluid-bag'),
  pump: equipment.indexOf('iv-infusion-pump'),
  mask: equipment.indexOf('oxygen-mask-with-tube'),
  locker: equipment.indexOf('metal-medicine-cabinet'),
  light: equipment.indexOf('surgical-operating-light'),
  seats: equipment.indexOf('hospital-waiting-room-chairs'),
  gurney: equipment.indexOf('hospital-gurney-stretcher'),
  stand: equipment.indexOf('hospital-bedside-cabinet'),
} as const
