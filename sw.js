const CACHE_NAME="replog-v5.0.0";
const APP_SHELL=[
  "./index.html",
  "./icon-512.png",
  "./icon-192.png",
  "./manifest.webmanifest",
  "./icon.svg",
  "./app.js",
  "./styles.css",
  "./README.txt",
  "./assets/exercises/low-to-high-chest-cable.webp",
  "./assets/exercises/dead-bug.webp",
  "./assets/exercises/dumbbell-row.webp",
  "./assets/exercises/preacher-curl-machine.webp",
  "./assets/exercises/horizontal-calf-raise.webp",
  "./assets/exercises/dumbbell-biceps-curl-new.webp",
  "./assets/exercises/face-pull-rope-new.webp",
  "./assets/exercises/biceps-curl-machine.webp",
  "./assets/exercises/treadmill.webp",
  "./assets/exercises/single-arm-overhead-db-triceps-extension.webp",
  "./assets/exercises/dumbbell-bench-press.webp",
  "./assets/exercises/leg-press.webp",
  "./assets/exercises/dumbbell-lateral-raise.webp",
  "./assets/exercises/chest-press-machine.webp",
  "./assets/exercises/hip-adduction.webp",
  "./assets/exercises/high-to-low-chest-cable-fly.webp",
  "./assets/exercises/reverse-pec-deck.webp",
  "./assets/exercises/seated-leg-curl.webp",
  "./assets/exercises/wide-grip-row.webp",
  "./assets/exercises/side-lunges.webp",
  "./assets/exercises/lower-back-machine.webp",
  "./assets/exercises/close-grip-seated-row-new.webp",
  "./assets/exercises/triceps-rope-pushdown-new.webp",
  "./assets/exercises/leg-extension-new.webp",
  "./assets/exercises/side-plank.webp",
  "./assets/exercises/lat-pulldown.webp"
];
self.addEventListener("install",event=>{
 event.waitUntil((async()=>{
  const cache=await caches.open(CACHE_NAME);
  await Promise.all(APP_SHELL.map(async url=>{try{await cache.add(url)}catch(error){console.warn("RepLog cache skipped:",url,error)}}));
  await self.skipWaiting();
 })());
});
self.addEventListener("activate",event=>{
 event.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(key=>key.startsWith("replog-")&&key!==CACHE_NAME).map(key=>caches.delete(key)));
  await self.clients.claim();
 })());
});
self.addEventListener("fetch",event=>{
 const request=event.request;
 if(request.method!=="GET"||new URL(request.url).origin!==self.location.origin)return;
 event.respondWith((async()=>{
  const cached=await caches.match(request);
  if(cached)return cached;
  try{
   const response=await fetch(request);
   if(response&&response.ok){const cache=await caches.open(CACHE_NAME);cache.put(request,response.clone())}
   return response;
  }catch(error){
   if(request.mode==="navigate")return (await caches.match("./index.html"))||Response.error();
   return Response.error();
  }
 })());
});
