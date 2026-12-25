const fs=require('node:fs');
const outdir='manage';
require('postcss')([require('tailwindcss')({
 content:['./components/ui/corbel-sales-dashboard.tsx'],corePlugins:{preflight:false}
})]).process('@tailwind base;@tailwind utilities;',{from:undefined}).then(result=>require('esbuild-wasm').build({
 plugins:[{name:'corbel',setup(build){build.onLoad({filter:/corbel\.css$/},args=>({loader:'css',contents:result.css+fs.readFileSync(args.path,'utf8')}))}}],
 entryPoints:['management/Panel.tsx'],bundle:true,jsx:'automatic',outdir,
 loader:{'.woff2':'dataurl','.woff':'dataurl'},minify:true,define:{'process.env.NODE_ENV':'"production"'}
})).catch(error=>{console.error(error);process.exitCode=1});
