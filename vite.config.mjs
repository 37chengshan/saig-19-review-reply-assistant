import path from 'node:path'
export default {esbuild:{jsx:'automatic'},resolve:{alias:{'@orb':path.resolve('src/clean-orb.jsx')}},build:{sourcemap:false}}
