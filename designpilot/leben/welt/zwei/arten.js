// What grows on the second planet.  ART: range in metres, reach of the full model, lift, radius for walking
export const ARTEN2={
  ART:{riese:[600,26,-.3,2.2],halle:[640,60,-.1,1.2],wendebaum:[520,28,-.2,.55],spindel:[560,40,-.2,.5],schirm:[620,55,-.2,.8],stelze:[480,45,-.3,1.4],nachtkerze:[420,40,-.1,.45],busch:[190,24,-.08,.5],jungbaum:[240,26,-.08,.15],glockenbusch:[190,24,-.08,.4],findling:[420,60,-1.15,2.6],fels_findling:[420,60,-.5,2.6],fels_bank:[420,22,0,0],fels_bank2:[420,22,0,0],fels_pfeiler:[420,22,0,0],fels_schutt:[150,14,-.24,0],fels_kuppe:[420,18,0,0],rohr:[110,110,-.1,0],farn:[75,75,-.05,0],sternblume:[60,60,-.03,0],laterne:[90,90,-.03,0],tang:[50,50,-.1,0],
    gras_halm:[42,18,0,0],gras_kurz:[13,9,0,0],gras_licht:[42,18,0,0],gras_bluete:[42,18,0,0],gras_steppe:[42,18,0,0],gras_heide:[42,18,0,0],gras_schilf:[42,18,0,0],gras_laub:[42,18,0,0]},
  EIGEN:/^(riese|halle|wendebaum|spindel|schirm|stelze|nachtkerze|busch|jungbaum|glockenbusch)$/,
  SCHATTEN:/^(riese|halle|wendebaum|spindel|schirm|stelze|nachtkerze|busch|jungbaum|glockenbusch|findling|fels)/,
  BIEGE:{riese:.010,halle:.004,wendebaum:.030,spindel:.045,schirm:.018,stelze:.014,nachtkerze:.02,busch:.05,jungbaum:.07,glockenbusch:.05,rohr:.11,farn:.10,sternblume:.12,laterne:.10,tang:.3,gras_halm:.22,gras_kurz:.05,gras_licht:.26,gras_bluete:.20,gras_steppe:.18,gras_heide:.06,gras_schilf:.12,gras_laub:.10},
  NEIGUNG:{},
  // tuft: [number, how many to eight metres square, on which ground, smallest, largest, how much in clumps]
  GRAS:{gras_kurz:[7,430,{wiese:1,lichtgras:.75,moos:.85,marsch:.5,waldboden:.12},.7,1.4,0],gras_halm:[0,430,{wiese:1,lichtgras:.30,moos:.30,marsch:.35,waldboden:.06},.75,1.45,.45],gras_licht:[1,260,{lichtgras:1,wiese:.10,steppe:.10},.7,1.25,.5],gras_bluete:[2,110,{wiese:.75,lichtgras:.6,moos:.15},.7,1.25,.95],gras_steppe:[3,170,{steppe:.75,lichtgras:.05,strand:.05,geroell:.22},.6,1.5,.75],gras_heide:[4,420,{heide:.95,moos:.12,erde:.08,geroell:.10},.7,1.6,.55],gras_schilf:[5,190,{marsch:.75,schlick:.3},.7,1.35,.8],gras_laub:[6,170,{waldboden:.6,moos:.5},.7,1.5,.7]}
}
