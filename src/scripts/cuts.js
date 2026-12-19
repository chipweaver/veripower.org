// Engraving centerlines in the actual Manrope letterforms. Coordinates are 100 units per em.
export function dies(compact){
 const cuts={V:[],e:[],r:[],i:[],P:[],o:[],w:[]};
 const lanes=compact?[-1.65,1.65]:[-2.44,0,2.44];
 for(const z of lanes){
  const a=12.15+z;
  function add(ch,d){
   const ref=document.createElementNS('http://www.w3.org/2000/svg','path');ref.setAttribute('d',d);
   cuts[ch].push({line:new Path2D(d),length:ref.getTotalLength()});
  }
  const left=6.2+z, right=56.9-z;
  add('V',`M${left} -73L${27.1+z*.71} ${-4.8-z}H${35.5-z*.71}L${right} -73`);
  add('i',`M${13.2+z} -55V1`);
  add('r',`M${a} 1V-26Q${a} ${-49.55+z} 33 ${-49.55+z}H37`);
  add('r',`M${a} -55V-29`);
  const yl=-50.7+z,yr=-3.36-z,xl=9.5+z,xr=51.48-z;
  add('o',`M30.5 ${yl}C${45-z*.35} ${yl} ${xr} ${-41+z*.45} ${xr} -27C${xr} ${-12-z*.45} ${45-z*.35} ${yr} 30.5 ${yr}C${16+z*.35} ${yr} ${xl} ${-12-z*.45} ${xl} -27C${xl} ${-42+z*.45} ${16+z*.35} ${yl} 30.5 ${yl}Z`);
  const xe=50.5-z,ly=-28.7-z;
  add('e',`M${50.1-z} ${-15.3-z*.4}C${47-z} ${-7-z} ${39-z*.5} ${yr} 30 ${yr}C${16+z*.25} ${yr} ${xl} ${-13-z*.25} ${xl} -27C${xl} ${-41+z*.25} ${16+z*.33} ${yl} 30 ${yl}Q${xe} ${yl} ${xe} ${ly}H${12+z}`);
  const y=-67.14+z,b=-30.54-z;
  add('P',`M${a} 1V${y}H35C${48-z*.3} ${y} ${54.6-z} ${-60+z*.42} ${54.6-z} -49Q${54.6-z} ${b} 35 ${b}H${a}`);
  add('w',`M${7.3+z} -55L${21.6+.74*z} ${-5-z}H${24.6-.74*z}L${38-.73*z} ${-49-z}H${41+.73*z}L${54.4+.74*z} ${-5-z}H${57-.74*z}L${71.7-z} -55`);
 }
 const points={V:[[7.5,-67],[55.5,-67]],e:[[48,-12.5],[16,-28.5]],r:[[31,-49.5],[12.1,-5]],i:[[13.2,-49],[13.2,-5]],P:[[12.1,-5],[21,-30.5]],o:[[30.5,-50.4],[30.5,-3.45]],w:[[8.7,-49],[70,-49]]};
 return {cuts,points};
}
