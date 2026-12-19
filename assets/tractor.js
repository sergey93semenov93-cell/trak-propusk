/* Tractor in local coordinates: +X is the hood, +Y is the right door and +Z is up.
   One small solid mesh, rendered orthographically at the city's camera angle. */
const roadTractor = (() => {
  'use strict';
  const span = 240;
  const anchor = 150;
  const tilt = .68;
  const lift = Math.sqrt(1 - tilt * tilt);

  function mesh() {
    const faces = [];
    const rubber = 0x101725, steel = 0xafc5de, silver = 0xe7f4ff, shadow = 0x324963;
    const red = 0xf52816, fire = 0xff8526, wine = 0x9d151d;
    const navy = 0x0b216e, blue = 0x1542ca, sky = 0x366aff, glass = 0x082339;
    const tri = (color,a,b,c) => faces.push([color,a,b,c]);
    function poly(color, points) {
      for (let i=1; i+1<points.length; i++) tri(color,points[0],points[i],points[i+1]);
    }
    function join(color, low, high, closed = true) {
      for (let i=0; i<low.length-(closed ? 0 : 1);i++) {
        const j=(i+1)%low.length;
        poly(color,[low[i],low[j],high[j],high[i]]);
      }
    }
    function box(color,x1,x2,y1,y2,z1,z2) {
      const corners = z => [[x1,y1,z],[x2,y1,z],[x2,y2,z],[x1,y2,z]];
      const base = corners(z1), top = corners(z2);
      join(color,base,top);
      poly(color,top);
      poly(color,base);
    }
    function body(color,profiles) {
      let lower;
      for(const [a,b,w,z,c] of profiles) {
        const rim = [[a,-w+c,z],[a+c,-w,z],[b-c,-w,z],[b,-w+c,z],
          [b,w-c,z],[b-c,w,z],[a+c,w,z],[a,w-c,z]];
        if (lower) join(color,lower,rim);
        else poly(color,rim);
        lower = rim;
      }
      poly(color,lower);
    }
    function cylinder(color,axis,x,y,z,r,length,segments=12) {
      const rim = d => Array.from({length:segments},(_,i) => {
        const a = i * 2 * Math.PI / segments, p = r*Math.cos(a), q = r*Math.sin(a);
        if (axis === 'x') return [x+d,y+p,z+q];
        if (axis === 'y') return [x+p,y+d,z+q];
        return [x+p,y+q,z+d];
      });
      const lo = rim(-length/2), hi = rim(length/2);
      join(color,lo,hi);
      poly(color,lo);
      poly(color,hi);
    }
    const axle = (color,x,y,r,w) => cylinder(color,'y',x,y,12,r,w,16);

    // Frame rails, cross members, rear lights, fifth wheel and mud flaps.
    box(shadow,-85,84,-16,16,10,19);
    box(rubber,-84,-33,-18,18,18,21);
    cylinder(rubber,'z',-56,0,22.5,13,4);
    cylinder(steel,'z',-56,0,24.7,5,1);
    box(steel,-87,-84,-24,24,7,17);
    for(const side of [-1,1]) {
      const part = (color,from,to,inner,outer,z1,z2) =>
        box(color,from,to,side*inner,side*outer,z1,z2);
      part(rubber,-84,-82,14,25,2,18);
      part(red,-87.5,-87,9,22,10,15);
      for(const x of [-69,-43,54]) {
        axle(rubber,x,side*19,12,12);
        axle(steel,x,side*25.4,8.35,1.8);
        axle(shadow,x,side*26.5,5.75,1.5);
        axle(silver,x,side*27.5,3.8,1.25);
        // Rolled fenders curve around the tires instead of intersecting them.
        const arch = (y,r) => Array.from({length:11},(_,i)=>{
          const a = Math.PI*(.032+i*.0936);
          return [x+r*Math.cos(a),side*y,12+r*Math.sin(a)];
        });
        join(x>0 ? blue : wine,arch(12,14),arch(26.4,14),false);
        join(red,arch(26.4,14),arch(26.4,12.25),false);
      }
      // Brushed tanks, straps and steps.
      cylinder(steel,'x',-11,side*19,14.4,7.8,34);
      for(const x of [-23,1]) cylinder(shadow,'x',x,side*19,14.4,8,2);
      part(steel,8,33,16,25,7,19);
      part(navy,9,32,25,25.5,10,16);
      part(silver,8,33,24,27,17,19);
    }

    // High-roof sleeper with a chamfered fairing, a rear window and a split windshield.
    body(navy,[[-34,1,22,21,3],[-34,1,22,61,3]]);
    body(blue,[[-34,1,22,60,3],[-33,0,21,69,4],[-29,-4,18,73,4]]);
    box(steel,-34.6,-34,-15,15,43,56);
    box(glass,-35,-34.6,-13,13,45,54);
    box(sky,-35.2,-35,-13,-10,45,54);
    body(blue,[[-3,28,21,22,2],[-3,28,21,43,2]]);
    body(glass,[[-2,28,20.8,43,2],[-2,23,20.8,62,2]]);
    body(blue,[[-5,27,23,62,3],[-5,25,22,66,2],[-6,21,20,68,4]]);
    poly(silver,[[28.5,-1,43],[28.5,1,43],[23.5,1,62],[23.5,-1,62]]);
    poly(0x578ab2,[[27.9,-17,46],[27.9,-12,46],[23.96,-6,61],[23.96,-10,61]]);
    for (let i=-2; i<=2; i++) box(0xffbb33,20,25,7*i-1.6,7*i+1.6,66,68.6);
    // Sloping red bonnet. The painted flames are part of the 3D model.
    body(red,[[26,82,16,20,2],[26,82,16,39,2],[26,82,13.8,43,2]]);
    for(const side of [-1,1]) {
      const stripe = (color,y,pts) => poly(color,pts.map(([x,z])=>[x,side*y,z]));
      const paint = (color,pts) => poly(color,pts.map(([x,y])=>[x,side*y,43.2]));
      stripe(silver,20.96,[[7,45],[10,45],[10,62],[7,62]]);
      stripe(sky,20.99,[[12,46],[14,46],[18,60],[15,60]]);
      stripe(red,22.12,[[-31,27],[-7,30],[-7,46],[-18,38]]);
      stripe(red,22.15,[[-28,49],[-4,39],[-5,53],[-13,48]]);
      stripe(fire,22.18,[[-28,49],[-7,42],[-12,46]]);
      stripe(red,21.2,[[2,31],[26,26],[28,42],[10,38]]);
      stripe(blue,16.15,[[27,35],[27,25],[65,31],[49,34]]);
      stripe(blue,16.16,[[27,38],[42,34],[58,39],[39,37]]);
      paint(blue,[[26.3,.15],[26.3,12],[44,10],[66,4],[45,6]]);
      paint(blue,[[33,11],[57,8],[66,13],[53,11]]);
      paint(fire,[[40,6.1],[67,3.9],[44,8.4]]);
      // Door mirrors, stainless heat shields and the two hollow stacks.
      const y = side*24;
      box(steel,20,22,side*19,side*28,49,51);
      box(shadow,19,23,side*26,side*29,48,59);
      cylinder(steel,'z',-1,y,55,2.4,72);
      cylinder(silver,'z',-1,y,45,3.5,42);
      for(const h of [26,62,91]) cylinder(shadow,'z',-1,y,h,3,2);
      cylinder(silver,'z',-1,y,93,2.8,2);
      cylinder(rubber,'z',-1,y,94.1,1.8,.4);
      cylinder(steel,'z',25,side*20,36,4,24);
      cylinder(shadow,'z',25,side*20,43,4.1,3);
      // Front wings, side steps, paired headlights.
      box(blue,66,82,side*12,side*24,14,23);
      box(silver,77,83,side*15,side*25,22,29);
      for(const y of [17.5,22]) cylinder(0xffffd6,'x',83.7,side*y,25.5,2.2,1.9,8);
      box(wine,-32,-28,side*17,side*20,26,63);
      box(silver,-34.7,-34.2,side*15.3,side*17.6,25,61);
    }
    box(silver,80,84,-15,15,14,45);
    box(0x071429,84,84.6,-12,12,16,42);
    for(let i=-3;i<=3;i++) box(steel,84.6,85.4,i*3.4-.7,i*3.4+.7,16,42);
    box(steel,82,88,-26,26,4,15);
    box(silver,87,88.4,-25,25,12,14.6);
    box(shadow,88,88.5,-22,22,6,8);
    return faces;
  }

  // A tiny software Z-buffer keeps the model self-contained, including file://
  // and browsers without WebGL. Shading uses face normals in camera space.
  function createRenderer(size) {
    const k = size / span;
    const projected = new Map();
    function point(vertex) {
      if (!projected.has(vertex)) projected.set(vertex,{p:vertex, u:0, v:0, d:0});
      return projected.get(vertex);
    }
    const tris = mesh().map(([color,a,b,c])=>({
      r:color>>16, g:(color>>8)&255, b:color&255, a:point(a), e:point(b), f:point(c)
    }));
    const points = Array.from(projected.values());
    const depth = new Float32Array(size * size);
    return function render(yaw,pixels) {
      depth.fill(-Infinity);
      pixels.fill(0);
      const dx=Math.cos(yaw),dy=Math.sin(yaw);
      for(const p of points) {
        const x=p.p[0], y=p.p[1], z=p.p[2];
        const away=x*dy + y*dx;
        p.u=k*(span*.5 + x*dx - y*dy);
        p.v=k*(anchor + away*tilt - z*lift);
        p.d=k*(away*lift + z*tilt);
      }
      for(const face of tris) {
        const {a,e,f} = face;
        const ex=e.u-a.u, ey=e.v-a.v, ez=e.d-a.d;
        const fx=f.u-a.u, fy=f.v-a.v, fz=f.d-a.d;
        const area=ex*fy-ey*fx;
        if(Math.abs(area)<.02) continue;
        const nx=ey*fz-ez*fy, ny=ez*fx-ex*fz;
        const inv=(area>0 ? 1 : -1)/Math.sqrt(nx*nx+ny*ny+area*area);
        const light=.68 + Math.max(-.25,(-nx*.4-ny*.73+area*.55)*inv)*.51;
        const reflection=ny*inv;
        const glint=(face.r>150 && face.b>145 ? 100 : 27) *
          Math.max(0,1-Math.abs(reflection+.415)*5);
        const r=Math.min(255,face.r*light+glint), g=Math.min(255,face.g*light+glint), b=Math.min(255,face.b*light+glint);
        const left=Math.max(0,Math.floor(Math.min(a.u,e.u,f.u)));
        const right=Math.min(size-1,Math.ceil(Math.max(a.u,e.u,f.u)));
        const top=Math.max(0,Math.floor(Math.min(a.v,e.v,f.v)));
        const bottom=Math.min(size-1,Math.ceil(Math.max(a.v,e.v,f.v)));
        const du=fy/area, dv=-ey/area;
        for(let y=top; y<=bottom; y++) {
          const line=y+.5-a.v;
          let u=(left+.5-a.u)*du-line*fx/area;
          let v=(left+.5-a.u)*dv+line*ex/area;
          for(let x=left, i=y*size+left;x<=right;x++,i++,u+=du,v+=dv) {
            if (u<-.00001 || v<-.00001 || u+v>1.00001) continue;
            const z=a.d+u*ez+v*fz;
            if(z<depth[i]) continue;
            depth[i]=z;
            const offset=i*4;
            pixels[offset]=r; pixels[offset+1]=g; pixels[offset+2]=b; pixels[offset+3]=255;
          }
        }
      }
    };
  }

  function mount(canvas,shadow) {
    const size = canvas.width;
    const ctx = canvas.getContext('2d');
    if (!ctx) return () => {};
    const image = ctx.createImageData(size,size);
    const render = createRenderer(size);
    let lastYaw = -Infinity;
    canvas.style.width = 100 * span / 1254 + '%';
    return (x,y,yaw) => {
      // Only position changes on straights. Reuse the last frame until a turn.
      if (Math.abs(yaw-lastYaw) > .005) {
        render(yaw,image.data);
        ctx.putImageData(image,0,0);
        lastYaw=yaw;
      }
      canvas.style.transform = 'translate3d(' + (100*x/span-50) + '%,' + (100*(y-anchor)/span) + '%,0)';
      const dx=Math.cos(yaw),dy=Math.sin(yaw);
      shadow.setAttribute('transform','matrix('+[dx,dy*tilt,-dy,dx*tilt,x+3,y+3].join(' ')+')');
    };
  }
  return { mount, createRenderer, mesh, tilt };
})();
