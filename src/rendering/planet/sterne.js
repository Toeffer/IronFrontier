// The stars both worlds share: two knots, and between them threads of gas along the lines of a field.  s = direction in the space of the stars
export const STERNRAUM=`
vec3 sternraum(vec3 s,float klar){
  vec3 K1=normalize(vec3(.60,-.25,-.80)),K2=normalize(vec3(-.97,.45,-.22)),pol=normalize(cross(K1,K2));float b=dot(s,pol);
  vec3 X1=normalize(K2-K1*dot(K1,K2)),X2=normalize(K1-K2*dot(K1,K2));
  float w1=acos(clamp(dot(s,K1),-1.,1.)),w2=acos(clamp(dot(s,K2),-1.,1.)),psi=atan(b,dot(s,X1))+atan(b,dot(s,X2)),u=log(tan(min(w1*.5+.004,1.56))/tan(min(w2*.5+.004,1.56))),n=fbm3(s*3.);psi+=.22*(n-.5)*smoothstep(.1,.5,min(w1,w2));
  float strang=fbm2(vec2(psi*8.,u*.55+3.)),fad=vn(vec2(psi*46.,u*1.3)),grob=.5+.5*cos(psi*17.),band=(exp(-sq(psi/1.15))+.45*exp(-sq(psi/2.8)))*smoothstep(3.05,1.9,abs(psi)),riss=1.-.75*exp(-sq((u-.25-.5*(n-.5))/.28));
  vec3 c=band*riss*(.10+2.3*strang*strang*(.35+.9*fad)*(.35+.65*grob))*mix(vec3(.36,.50,1.05),vec3(1.10,.52,.34),smoothstep(-1.1,1.3,u+1.4*(n-.5)))*.21;
  c+=vec3(.55,.66,1.2)*(exp(-w1*11.)*.10+exp(-w1*48.)*.9)+vec3(1.25,.70,.42)*(exp(-w2*11.)*.10+exp(-w2*48.)*.9);
  c+=vec3(.55,.16,.42)*.05*smoothstep(.56,.86,fbm3(s*3.1+20.))+vec3(.05,.32,.40)*.05*smoothstep(.58,.86,fbm3(s*2.7+40.));
  float fein=pow(h31(floor(s*420.)),240.);return(c+fein*vec3(.5,.55,.65)*(.4+band*2.))*klar;}`
