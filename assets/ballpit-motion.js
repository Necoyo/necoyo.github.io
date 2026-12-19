// Positions stay in an inertial frame. Only contact with the rotating
// shell transfers angular momentum. All dimensions use the model's units.
const step = 1/90;
const clamp = (x,lo,hi) => Math.min(hi,Math.max(lo,x));

export function makeBalls(radius, r, count, halfHeight = 0) {
  const diameter = 2*r, wall = radius-r, floor = halfHeight-r;
  const size = Math.ceil(2*Math.max(radius,halfHeight)/diameter)+4;
  const grid = new Int16Array(size**3);
  const links = new Int16Array(count);
  const cells = new Int16Array(count);
  const offsets = [];
  for(let x=-1;x<=1;x++) for(let y=-1;y<=1;y++) for(let z=-1;z<=1;z++)
    offsets.push(x+size*(y+size*z));

  const balls = [];
  // A staggered stack avoids starting the solver with intersecting balls.
  for(let layer=0;balls.length<count;layer++) {
    const y = -(halfHeight ? floor : wall) + layer*diameter*.84;
    if(y > (halfHeight ? floor : wall)+.001) throw Error("Ball chamber overfilled");
    row: for(let i=-size;i<=size;i++) for(let k=-size;k<=size;k++) {
      const x=(i+.5*(k&1))*diameter, z=(k*.87+.57*(layer&1))*diameter;
      if(x*x+z*z+(halfHeight?0:y*y)>wall*wall+.00001) continue;
      balls.push({x,y,z,u:Math.sin(balls.length*4)*.26,v:0,w:Math.cos(k*11)*.19});
      if(balls.length===count) break row;
    }
  }

  function tick(spin,angle) {
    grid.fill(-1);
    const origin=size*.5;
    for(let i=0;i<count;i++) {
      const a=balls[i];
      a.px=a.x; a.py=a.y; a.pz=a.z;
      a.v-=12*step;
      a.x+=a.u*step;
      a.y+=a.v*step;
      a.z+=a.w*step;
      const cell=Math.floor(origin+a.x/diameter)+size*(Math.floor(origin+a.y/diameter)+size*Math.floor(origin+a.z/diameter));
      cells[i]=cell;
      links[i]=grid[cell];
      grid[cell]=i;
    }

    // Friction, short bounces, and position corrections. Each pair is
    // visited once per pass even at the bottom of the pile.
    for(let pass=0;pass<3;pass++) {
      for(let i=0;i<count;i++) {
        const a=balls[i];
        for(let n=0;n<27;n++) {
          for(let j=grid[cells[i]+offsets[n]];j>i;j=links[j]) {
            const b=balls[j];
            let x=a.x-b.x,y=a.y-b.y,z=a.z-b.z;
            const d2=x*x+y*y+z*z;
            if(d2>=diameter*diameter || d2<1e-10) continue;
            const d=Math.sqrt(d2);
            x/=d; y/=d; z/=d;
            const correction=.48*(diameter-d);
            a.x+=x*correction; a.y+=y*correction; a.z+=z*correction;
            b.x-=x*correction; b.y-=y*correction; b.z-=z*correction;
            const du=a.u-b.u,dv=a.v-b.v,dw=a.w-b.w;
            const approach=du*x+dv*y+dw*z;
            if(approach>=0) continue;
            const kick=-approach*(approach<-.42 ? .67 : .48);
            const u=kick*x-.027*du,v=kick*y-.027*dv,w=kick*z-.027*dw;
            a.u+=u;a.v+=v;a.w+=w;
            b.u-=u;b.v-=v;b.w-=w;
          }
        }
        if(halfHeight && Math.abs(a.y)>floor) {
          a.y=clamp(a.y,-floor,floor);
          a.v*=-.23;
          a.u*=.94;a.w*=.94;
        }
        const d2=a.x*a.x+a.z*a.z+(halfHeight?0:a.y*a.y);
        // The narrow fins on the upper part of the drum can toss a
        // ball clear of the surface during a brisk flick of the viewer.
        if(!halfHeight && pass===0 && Math.abs(spin)>1.3 && d2>(wall-r*.6)**2 && a.y>0 && a.y<radius*.42) {
          const phase=Math.atan2(a.x,a.z)-angle;
          if(-Math.cos(4*phase)>.93 && a.u*a.x+a.w*a.z>-.7) {
            const speed=Math.min(3.35,Math.abs(spin)*.49);
            a.v=Math.max(a.v,speed);
            a.u-=speed*.36*a.x; a.w-=speed*.36*a.z;
          }
        }
        if(d2>wall*wall) {
          const d=Math.sqrt(d2), x=a.x/d, y=halfHeight?0:a.y/d, z=a.z/d;
          a.x=x*wall; a.z=z*wall;
          if(!halfHeight) a.y=y*wall;
          const normal=Math.max(0,a.u*x+a.v*y+a.w*z);
          const bounce=normal*(normal>.4 ? 1.38 : 1);
          a.u-=bounce*x; a.v-=bounce*y; a.w-=bounce*z;
          if(pass===2) {
            a.u+=(spin*a.z-a.u)*.14; a.w+=(-spin*a.x-a.w)*.14;
            // The ridges under the four steel straps scoop up the outer
            // layer as they pass. Gravity pours it back into the center.
            if(Math.abs(spin)>.25 && y<.62) {
              const phase=Math.atan2(a.x,a.z)-angle;
              const ridge=Math.max(0,-Math.cos(4*phase));
              const lift=Math.abs(spin)*radius*(.07+.45*ridge*ridge);
              a.v+=Math.min(.48,lift*.17)*(1-y*y);
              a.u-=lift*.058*x;
              a.w-=lift*.058*z;
            }
          }
        }
      }
    }
    // Feed the position corrections back into velocity so the weight
    // of the stack is supported by its neighbours, including at rest.
    for(const a of balls) {
      a.u=.45*a.u+.54*(a.x-a.px)/step;
      a.v=.45*a.v+.54*(a.y-a.py)/step;
      a.w=.45*a.w+.54*(a.z-a.pz)/step;
    }
  }

  let pending=0, previous, debt=0, remaining=0;
  function reset(angle) {
    previous=angle;
    pending=debt=0;
    remaining=1.15;
  }
  function advance(angle,dt,motion) {
    if(previous===undefined) reset(angle);
    const delta=angle-previous;
    previous=angle;
    if(!motion) {
      remaining=debt=pending=0;
      return false;
    }
    if(Math.abs(delta)>.00001) {
      remaining=1.65;
      pending=clamp(pending+delta,-.9,.9);
    }
    if(remaining<=0) return false;
    debt+=clamp(dt,0,.0667);
    let steps=Math.floor(debt/step);
    debt-=steps*step;
    while(steps>0) {
      const impulse=clamp(pending/steps,-.095,.095);
      pending-=impulse;
      tick(impulse/step,angle-pending);
      remaining-=step;
      steps--;
    }
    return remaining>0;
  }
  return {balls,advance,reset};
}