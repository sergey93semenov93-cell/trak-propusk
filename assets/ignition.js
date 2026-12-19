/* Small, local effect for the primary action. No video, downloads or idle frames. */
function createIgnition(canvas, vehicle) {
  'use strict';
  const ctx=canvas.getContext('2d');
  if (!ctx) return {start(){},stop(){}};
  const clamp=x=>Math.max(0,Math.min(1,x));
  const ease=x=>{x=clamp(x);return x*x*(3-2*x);};
  const surface=(width,height)=>{
    const el=document.createElement('canvas');
    el.width=width;
    el.height=height;
    return el;
  };
  // A seamless four-octave turbulence field. Advect it through the hot gas and
  // use the same field for cool, backlit eddies behind the two exhaust stacks.
  const field=new Float32Array(256*128);
  let seed=217;
  const random=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296;};
  for(let size=32,weight=.56;size>=2;size/=2,weight*=.6) {
    const cols=256/size,rows=128/size;
    const values=Float32Array.from({length:cols*rows},()=>random()*2-1);
    for(let y=0;y<128;y++) {
      const row=Math.floor(y/size),r0=cols*row,r1=cols*((row+1)%rows);
      const v=ease(y%size/size);
      for(let x=0;x<256;x++) {
        const a=Math.floor(x/size),b=(a+1)%cols,u=ease(x%size/size);
        field[y*256+x]+=weight*((values[r0+a]*(1-u)+values[r0+b]*u)*(1-v)
          +(values[r1+a]*(1-u)+values[r1+b]*u)*v);
      }
    }
  }
  const noise=(x,y)=>field[((y&127)<<8)+(x&255)];
  const smoke=surface(112,112);
  const smokeCtx=smoke.getContext('2d');
  const billow=smokeCtx.createImageData(112,112);
  for(let y=0;y<112;y++) for(let x=0;x<112;x++) {
    const offset=(y*112+x)*4;
    const radius=Math.hypot(x-56,y-56)/56;
    const curl=noise(x,y)*13, n=noise(x+curl,y-curl);
    const c=56+105*(n+.42)+.57*(56-y);
    billow.data.set([c*.88,c*.97,c+12,255*ease(1.13-radius*1.35+.44*n)*ease((1-radius)*4)],offset);
  }
  smokeCtx.putImageData(billow,0,0);
  const flame=surface(192,64);
  const fc=flame.getContext('2d'), pixels=fc.createImageData(192,64);
  const sparks=Array.from({length:38},()=>[random(),random()-.5,random(),random()]);
  let frame=0;
  function plasma(time) {
    const data=pixels.data;
    const speed=time*840;
    for(let x=0;x<192;x++) {
      const u=x/192;
      const column=x-speed;
      const sway=u*noise(column*.7,time*118)*15;
      const width=5+14*Math.sin(Math.PI*(u**.74));
      const diamond=1+.1*Math.sin(x*.31-time*32)*(1-u);
      for(let y=0;y<64;y++) {
        const index=(y*192+191-x)*4;
        const curl=noise(column*.51,y+time*76);
        const turbulence=noise(column+y*.38,y*1.61+curl*12-time*42);
        const axis=y-32-sway+curl*(3+u*12);
        const ramp=1-Math.abs(axis)/width;
        const heat=(ramp*diamond-u*.54 + (.18+u*.72)*turbulence+.17*curl);
        const visible=clamp((heat+.12)*3.1)*clamp((1-u)*7)*clamp((32-Math.abs(y-32))*.18);
        const core=clamp((heat-.43)*2.65);
        const blue=clamp(1.22-u*3.4+heat*.39);
        data[index]=255*(1-blue*(1-core)*.91);
        data[index+1]=44+202*clamp(heat*1.57)+blue*84;
        data[index+2]=20+234*Math.max(blue,core);
        data[index+3]=255*visible;
      }
    }
    fc.putImageData(pixels,0,0);
  }
  function halo(x,y,rx,ry,rgb,alpha) {
    if (rx<.1 || ry<.1 || alpha<=0) return;
    ctx.save();ctx.translate(x,y);ctx.scale(rx,ry);
    const grad=ctx.createRadialGradient(0,0,0,0,0,1);
    grad.addColorStop(0,'rgba('+rgb+','+clamp(alpha)+')');
    grad.addColorStop(.42,'rgba('+rgb+','+(clamp(alpha)*.37)+')');
    grad.addColorStop(1,'rgba('+rgb+',0)');
    ctx.fillStyle=grad;ctx.fillRect(-1,-1,2,2);
    ctx.restore();
  }
  function puff(x,y,r,spin,alpha) {
    ctx.save();ctx.globalAlpha=clamp(alpha);
    ctx.translate(x,y);ctx.rotate(spin);
    ctx.drawImage(smoke,-r,-r,r*2,r*2);
    ctx.restore();
  }
  function stop() {
    cancelAnimationFrame(frame);
    ctx.clearRect(0,0,canvas.width,canvas.height);
  }
  function start(fast=false) {
    stop();
    const bounds=canvas.getBoundingClientRect();
    const w=bounds.width,h=bounds.height;
    if(w<1 || h<1) return;
    const ratio=Math.min(2,window.devicePixelRatio || 1);
    canvas.width=Math.round(w*ratio);
    canvas.height=Math.round(h*ratio);
    ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    const duration=fast ? 1030 : 930;
    const startTime=performance.now();
    function paint(now) {
      const t=clamp((now-startTime)/duration);
      if(t>=1) {stop();return;}
      const rect=vehicle.getBoundingClientRect();
      const base=canvas.getBoundingClientRect();
      const left=rect.left-base.left, top=rect.top-base.top;
      const power=ease(t*7)*ease((1-t)*3.6);
      const x=left+rect.width*.056,y=top+rect.height*.62;
      const jet=fast ? ease((t-.085)*5.5)*ease((1-t)*5.6) : 0;
      const reach=jet*w*(.5+.37*t+.036*Math.sin(t*56));
      ctx.clearRect(0,0,w,h);
      for(const pipe of [.409,.665]) for(let i=0;i<11;i++) {
        const age=(t*2.7+i*.092+pipe)%1;
        const radius=(.04+age*.26)*h;
        puff(left+pipe*rect.width-age*age*h*(fast?1.54:.85),
          top+1-age*h*.21+1.6*Math.sin(i+age*7),radius,age*3+pipe*17+i,power*(1-age)*.68);
      }
      if(fast) {
        for(let i=0;i<19;i++) {
          const age=(i/19+t*1.36)%1;
          puff(x-(age*.9+.05)*w*ease(t*3.5),y+Math.sin(i*53+age*5)*h*.24,
            h*(.13+.47*age),i*1.74+age*2,jet*ease(1-age)*.72);
        }
      }
      ctx.globalCompositeOperation='lighter';
      if(jet>0) {
        halo(x-reach*.45,y,reach*.72,h*.79,'255,62,7',.76*jet);
        halo(x-.08*reach,y,.46*reach,h*.45,'9,127,255',.76*jet);
        plasma(t);
        const size=h*(.51+.32*jet);
        ctx.drawImage(flame,x-reach,y-size*.5,reach,size);
        halo(x-2,y,h*.44,h*.26,'118,212,255',jet);
        halo(x-5,y,w*.55,1.7,'110,180,255',jet);
        for (const [phase,dir,speed,energy] of sparks) {
          const age=(phase+t*(1.6+speed))%1;
          const sx=x-reach*age*(1.05+speed*.28),sy=y+dir*h*1.36*age+age*age*4;
          ctx.beginPath();ctx.moveTo(sx,sy);ctx.lineTo(sx-3-7*energy,sy+dir*4);
          ctx.lineWidth=.42+energy*.9;
          ctx.strokeStyle='rgba(255,'+Math.round(101+energy*117)+',48,'+jet*(1-age)*.94+')';
          ctx.stroke();
        }
      } else halo(x,y,h*.14,h*.12,'255,112,22',power*.93);
      ctx.globalCompositeOperation='source-over';
      frame=requestAnimationFrame(paint);
    }
    frame=requestAnimationFrame(paint);
  }
  return {start,stop};
}
