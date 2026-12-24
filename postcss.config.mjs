import { resolve } from 'node:path'

const config = {
  plugins: {
    '@tailwindcss/postcss': {},
    [resolve('postcss-focus-visible.cjs')]: {}
  }
}

export default config
