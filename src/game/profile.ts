// The entry point sets this before importing the campaign. Node simulations use desktop.
const mode = globalThis.document?.documentElement.dataset.experience
export const mobile = mode === 'mobile' || mode === 'tap'
export const compactAssets = mode === 'mobile' ? './mobile/' : './assets/'
