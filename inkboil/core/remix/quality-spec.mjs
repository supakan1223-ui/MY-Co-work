// Browser-safe Render Quality Specs matching pipeline/platform.mjs
export const BROWSER_QUALITY_SPECS = {
  mobile: {
    name: 'mobile',
    texSize: 512,
    cardScale: 0.8,
    shadowSize: 512,
    dofTaps: 12,
    bloomTaps: 8,
    inkSteps: 4,
    inkAA: 'cross5',
    antialias: false,
    halfFloat: false,
    wetEdge: false,
    paperSize: 512,
  },
  pc: {
    name: 'pc',
    texSize: 1024,
    cardScale: 1.15,
    shadowSize: 2048,
    dofTaps: 24,
    bloomTaps: 16,
    inkSteps: 6,
    inkAA: 'tent9',
    antialias: true,
    halfFloat: true,
    wetEdge: true,
    paperSize: 1024,
  },
  'pc-ultra': {
    name: 'pc-ultra',
    texSize: 2048,
    cardScale: 1.5,
    shadowSize: 2048,
    dofTaps: 36,
    bloomTaps: 24,
    inkSteps: 8,
    inkAA: 'tent9',
    antialias: true,
    halfFloat: true,
    wetEdge: true,
    paperSize: 1024,
  },
}

export function getBrowserQuality(profile = 'mobile') {
  const key = String(profile || 'mobile').toLowerCase()
  if (key === 'pc') return BROWSER_QUALITY_SPECS.pc
  if (key === 'pc-ultra' || key === 'ultra') return BROWSER_QUALITY_SPECS['pc-ultra']
  return BROWSER_QUALITY_SPECS.mobile
}
