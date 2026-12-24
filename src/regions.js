/* TERRANOVA · regions.js — Regionen mit eigenem Klima
   Eine Region bestimmt Ernte, Holzwuchs, Zuzug, Schnee, Dürre, Brandgefahr, Boden- und Laubfarben und die Landschaft.
   Neue Region: eine Zeile in REGIONS. Fehlende Werte kommen aus „binnen“ (entspricht dem Spiel bis 0.48). */
const REGIONS={
  binnen:{ n:'Binnenland', d:'Vier klare Jahreszeiten, von allem etwas', pic:'grainfield', facts:['Ausgewogene Ernten','Schnee im Winter'],
    harvest:SEASON_HARVEST.slice(), fruit:SEASON_FRUIT.slice(), wood:SEASON_WOOD.slice(), immig:SEASON_IMMIG.slice(),
    grove:1, snow:[2.7,3,3.7,4], drought:0.25, wet:0.22, fire:[1,1,1,1],
    grass:['#8fb84a','#7aa63c','#b0862f','#93a84e'], grassStr:[0.28,0.22,0.46,0.30], leaf:['#4f9639','#3f7a30','#b5842f','#6e7d66'],
    terr:{ forest:1, trees:['fir','leaf','pine'], lakes:1.5, meadow:4, field:2, hill:2 } },
  mittelmeer:{ n:'Mittelmeer', d:'Milde Winter, heiße Sommer, Wein und Öl', pic:'vineyard', facts:['Wein und Öl gedeihen doppelt so gut','Kein Schnee, Ernte das ganze Jahr','Im Sommer oft Dürre und dreifache Brandgefahr'],
    harvest:[1.2,0.8,1.1,0.9], fruit:[1,1.2,1.4,0.5], wood:[0.7,0.3,0.5,0.6], immig:[1.2,1.1,1.1,0.9],
    grove:2, snow:null, drought:0.6, wet:0.12, fire:[1,3,1.5,0.6],
    grass:['#a3b850','#c9b45a','#c0a04a','#9fb255'], grassStr:[0.35,0.62,0.55,0.35], leaf:['#5f9440','#6b8238','#7f8a3a','#5f8a40'],
    terr:{ forest:0.7, trees:['pine','pine','leaf'], lakes:0.8, meadow:3, field:3, hill:3 } },
  norden:{ n:'Norden', d:'Lange Winter, dichte Wälder, kurze Ernte', pic:'woodcutter', facts:['Viel Holz, das schnell nachwächst','Im Winter wächst fast nichts, kaum Zuzug','Wein und Öl gedeihen schlecht'],
    harvest:[0.9,1.4,1.1,0.1], fruit:[0.6,1.2,1.3,0], wood:[1,1,0.8,0.1], immig:[1.3,1.3,0.9,0.2],
    grove:0.4, snow:[2.25,2.6,4.05,4.4], drought:0.06, wet:0.4, fire:[0.8,1,0.8,1.2],
    grass:['#7fae52','#5f9446','#a07c34','#7f9660'], grassStr:[0.4,0.42,0.5,0.4], leaf:['#47883a','#356e31','#b06f28','#66745e'],
    terr:{ forest:2.4, trees:['fir','fir','leaf'], lakes:2.2, meadow:3, field:1, hill:3 } },
};
let REGION=REGIONS.binnen, REGION_KEY='binnen';
function applyRegion(key){
  if(!REGIONS[key]) key='binnen'; REGION=REGIONS[key]; REGION_KEY=key;
  const put=(a,b)=>{ for(let i=0;i<4;i++) a[i]=b[i]; };
  put(SEASON_HARVEST,REGION.harvest); put(SEASON_FRUIT,REGION.fruit); put(SEASON_WOOD,REGION.wood); put(SEASON_IMMIG,REGION.immig);
  put(SEASON_GRASS_TGT,REGION.grass); put(SEASON_GRASS_STR,REGION.grassStr);
}
// Schneemenge 0..1: steigt zwischen a und b, liegt bis c, ist bei d geschmolzen (Angaben in Jahreszeiten; über 4 = nächster Frühling)
function winterAmount(t){ const S=REGION.snow; if(!S) return 0; const [a,b,c,d]=S; let ph=seasonPhase(t); if(ph+4<d) ph+=4;
  return ph<=a||ph>=d?0:ph<b?(ph-a)/(b-a):ph<c?1:(d-ph)/(d-c); }
// Zufall mit festem Startwert: dieselbe Mission hat immer dieselbe Karte
function withSeed(seed,fn){ if(seed==null) return fn(); const keep=Math.random; let a=seed>>>0;
  Math.random=()=>{ a=(a+0x6D2B79F5)>>>0; let t=a; t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; };
  try{ return fn(); } finally{ Math.random=keep; } }
