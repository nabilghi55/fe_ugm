import{m as i,r as o,j as t}from"./index-IZcmqkHA.js";/**
 * @license lucide-react v0.359.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const x=i("ChevronLeft",[["path",{d:"m15 18-6-6 6-6",key:"1wnfg3"}]]);/**
 * @license lucide-react v0.359.0 - ISC
 *
 * This source code is licensed under the ISC license.
 * See the LICENSE file in the root directory of this source tree.
 */const m=i("ChevronRight",[["path",{d:"m9 18 6-6-6-6",key:"mthhwq"}]]),b=(e,n=50)=>{const[s,a]=o.useState(1),r=Math.max(1,Math.ceil(e.length/n));o.useEffect(()=>{s>r&&a(1)},[e.length,r,s]);const l=(s-1)*n;return{page:s,setPage:a,totalPages:r,pageItems:e.slice(l,l+n),total:e.length,start:l}},p=({page:e,totalPages:n,total:s,pageSize:a,onPage:r,label:l="data"})=>{if(s===0)return null;const d=(e-1)*a+1,h=Math.min(e*a,s),c="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[13px] font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer";return t.jsxs("div",{className:"flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-[13px] text-slate-600",children:[t.jsxs("span",{children:["Menampilkan ",t.jsxs("strong",{children:[d,"–",h]})," dari ",t.jsx("strong",{children:s})," ",l]}),n>1&&t.jsxs("div",{className:"flex items-center gap-1.5",children:[t.jsxs("button",{type:"button",className:c,disabled:e<=1,onClick:()=>r(e-1),children:[t.jsx(x,{className:"h-3.5 w-3.5"})," Sebelumnya"]}),t.jsxs("span",{className:"px-1",children:["Hal. ",e," / ",n]}),t.jsxs("button",{type:"button",className:c,disabled:e>=n,onClick:()=>r(e+1),children:["Berikutnya ",t.jsx(m,{className:"h-3.5 w-3.5"})]})]})]})};export{x as C,p as P,m as a,b as u};
