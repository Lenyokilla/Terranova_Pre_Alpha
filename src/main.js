/* TERRA · main.js */
// ---- Start ----
window.addEventListener('resize',resize);
{ const sub=document.querySelector('#title span'); if(sub) sub.textContent='Version '+GAME_VERSION; }
// Hinter dem Hauptmenü liegt die eigene Stadt, beim ersten Start eine Landschaft
let _loaded=false;
if(hasSave()) _loaded=loadGame(true);
if(!_loaded){ applyRegion('mittelmeer'); generateTerrain(); }
resize();
if(!_loaded) centerCam();
// Zeichenfläche immer an die echte Größe des Spielfelds anpassen: ändert sich die Höhe von
// Kopfzeile/Bauleiste (Webfont lädt nach, Jahresanzeige bricht um, Drehen), wäre das Bild
// sonst verzerrt und Antippen träfe das falsche Feld.
if('ResizeObserver' in window){ new ResizeObserver(()=>resize()).observe(cv.parentElement); }
if(document.fonts&&document.fonts.ready){ document.fonts.ready.then(()=>resize()).catch(()=>{}); }
window.addEventListener('orientationchange',()=>setTimeout(resize,250));
updateHUD(); updateChips(); initClouds(); initAllWildlife();
initSystemUI(); startTicks(); requestAnimationFrame(loop);
openMenu();

// ---- PWA: Service Worker registrieren (relativer Pfad für GitHub Pages) ----
if('serviceWorker' in navigator){
  window.addEventListener('load',()=>{navigator.serviceWorker.register('./sw.js').catch(()=>{});});
}
