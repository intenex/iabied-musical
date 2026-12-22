// The theatre's light. Read by film.metal when the renderer is built for the songs (JF_STAGE).
//
// Up to nine lamps, four float4s each (numbers::Rig in lights.hpp fills them):
//   0  position in mm, cosine of the full-bright half angle
//   1  aim (unit), cosine of the half angle where the beam ends
//   2  colour, distance in mm where the light has fallen to half (0: a lamp too far away to fall off)
//   3  haze in its beam, share that wraps round a form, strength of its highlights, edge softness of a shutter cut
// Lamp 0 is the follow spot: it only shapes the film's shadowed key light, so its colour is the key's.
// air: haze density, how far the haze drifts, height of the floor, unused.

float beam(float3 p,int i,constant Params& u,thread float3& L){
    float4 at=u.lamp[4*i],aim=u.lamp[4*i+1];
    float3 v=at.xyz-p;
    float d=length(v);
    L=v/max(d,1.f);
    float c=dot(-L,aim.xyz);
    float edge=ss(aim.w,at.w,c);
    float reach=u.lamp[4*i+2].w;
    return edge/(reach>0?1+sq(d/reach):1.f);
}
float3 followSpot(float3 p,constant Params& u){
    if(u.lamp[0].w==0)return 1;
    float3 L;
    float inside=beam(p,0,u,L);
    // A carbon arc is a little whiter in the middle and gold at the rim of the iris.
    float rim=inside*(1-inside)*4;
    return mix(u.lamp[3].y,1.f,inside)*(1+rim*float3(.10,-.02,-.16));
}
float3 stageLamps(float3 p,float3 N,float3 V,float r,float wrap,constant Params& u,thread float3& shine){
    float3 sum=0;
    for(int i=1;i<9;i++){
        float3 rgb=u.lamp[4*i+2].xyz;
        if(rgb.x+rgb.y+rgb.z<=0)continue;
        float3 L;
        float w=beam(p,i,u,L);
        if(w<=0)continue;
        float4 way=u.lamp[4*i+3];
        float nd=dot(N,L);
        float lit=saturate((nd+wrap)/(1+wrap));
        sum+=rgb*w*mix(lit,.5f+.5f*nd,way.y);
        shine+=rgb*w*way.z*gloss(N,V,L,max(.3f,r),float3(.04));
    }
    return sum;
}

// Theatre cloth and paint. uv.xy in mm; uv.z picks the finish on a VELVET, WOOD or MATTE surface:
//   VELVET 1  house curtain: deep pile that lights at the edges of its folds
//   VELVET 2  silk or satin: a tight broad highlight
//   VELVET 3  feathers: soft barbs along uv.x
//   VELVET 7  one feather, with its quill and barbs; 8 the same of down (bird.hpp)
//   MATTE  1  gilded plaster    2  painted canvas backdrop (uv.w: how much brushwork)
//   MATTE -3  a stone with embers in it (uv.w: how hot)   -4  lit from inside in its own colour (uv.w: how bright)
float4 stageCloth(Fragment f,uint m,thread float3& albedo,thread float& r,thread float3& N){
    float2 st=f.uv.xy;
    if(m==16){
        float pile=noise(st*float2(.9,.31))-.5,shade=noise(st*.021)-.5;
        if(f.uv.z>7.95f){ // down: soft strands that come apart towards the tip
            float q=f.uv.x,s=fract(f.uv.z)/.9f,far=ss(2.2f,.6f,fwidth(f.uv.y));
            float strand=noise(float2(q*(9.-2.5*s)+f.uv.w*91.,s*1.3+f.uv.w*37.)),fine=noise(float2(q*23.,s*2.1+5.));
            float open=ss(.30f,1.04f,s)*.78f+.34f*ss(.55f,1.f,abs(q));
            if(.62f*strand+.38f*fine<open*mix(.62f,1.f,far))discard_fragment();
            albedo*=1+.20*(strand-.5)*far+.10*(fine-.5)*far;r=.94;
            return float4(albedo,r);
        }
        if(f.uv.z>6.5){ // one feather: uv.x across it (-1..1), uv.y millimetres along it, uv.w its gloss, the fraction how far along
            float q=abs(f.uv.x),along=f.uv.y-11.*q-4.*q*q,fine=fwidth(along),near=ss(1.9f,.45f,fine);
            float barb=sin(along*2.9f),lock=noise(float2(along*.21,3.+sign(f.uv.x)*7.));
            float quill=ss(.10f,.03f,q)*ss(6.f,2.f,fwidth(f.uv.x)*30.f);
            // the vane parts here and there, and its edge is loose barbs
            if(q>.80f-.34f*ss(.80f,.92f,lock)&&barb*near>.25f)discard_fragment();
            albedo*=1+.13*barb*near+.18*(lock-.5)-.16*ss(.55f,1.f,q);
            albedo=mix(albedo,albedo*1.5f+.03f,quill*.7f);r=clamp(.92f-.46f*f.uv.w+.06f*barb*near,.3f,.95f);
            return float4(albedo,r);
        }
        if(f.uv.z<1.5){albedo*=1+.16*pile+.12*shade;r=.94;}
        else if(f.uv.z<2.5){float weave=noise(st*float2(.23,2.4))-.5;albedo*=1+.05*weave+.05*shade;r=clamp(r+.05*weave,.2f,.7f);}
        else if(f.uv.z>3.5&&f.uv.z<4.5){ // herringbone: two yarns whose twill turns back every 11 mm
            float side=st.x/11,way=fract(side*.5)<.5?1.f:-1.f,line=fract((st.y+way*st.x)/3.1),fine=fwidth(st.x)+fwidth(st.y);
            float far=ss(.30f,.12f,fine/3.1f); // gone before the ribs get finer than the picture
            float yarn=ss(.30,.50,line)*ss(1.,.80,line)-.42,fleck=noise(st*.83)-.5;
            albedo*=1+.30*yarn*far+.20*fleck*far+.10*pile*ss(1.6f,.6f,fine)+.06*shade;r=.93;
            if(f.uv.z>4.1){ // a windowpane check over it, and the odd bright fleck
                float2 pane=abs(fract(st/float2(46,58))-.5)*float2(46,58);float w=max(.9f,.75f*fine);
                float bar=max(ss(w+.7f,w-.5f,pane.x),ss(w+.7f,w-.5f,pane.y))*min(1.f,1.3f/w);
                albedo=mix(albedo,float3(.34,.085,.045),.62f*bar);
                float nep=noise(st*.21)+.5f*noise(st*.55+7.f);albedo*=1+.17*(ss(1.02f,1.14f,nep)-ss(.46f,.36f,nep))*ss(5.f,2.f,fine);
            }
        }
        else if(f.uv.z>4.5){ // figured silk: a woven lozenge with a flower in it
            float2 cell=float2(st.x/19,st.y/27);cell.x+=.5*floor(fmod(abs(floor(cell.y)),2.f));
            float2 q=fract(cell)-.5;float a=atan2(q.y,q.x),d=length(q*float2(1,1.15));
            float flower=ss(.02f,-.02f,d-.21-.07*cos(5*a)),lattice=ss(.035,.0,abs(abs(q.x)+abs(q.y)-.47));
            float far=ss(.30f,.08f,max(fwidth(cell.x),fwidth(cell.y))),figure=max(flower,lattice)*far;
            float weave=noise(st*float2(.23,2.4))-.5;albedo*=1+.05*weave+.26*figure-.05;r=clamp(r+.05*weave-.12*figure,.2f,.7f);
        }
        else{float barb=noise(float2(st.x*1.9+st.y*.7,st.y*.05))-.5;albedo*=1+.34*barb+.1*shade;r=.86;}
    }else if(m==0&&f.uv.z>.5&&f.uv.z<1.5){
        float leaf=noise(st*.043)-.5,crack=noise(st*.31)-.5;
        albedo*=1+.13*leaf+.10*crack;r=clamp(r+.16*leaf,.2f,.6f);
    }else if(m==0&&f.uv.z<-2.5&&f.uv.z>-3.5){ // a river stone: fine grain, a few pale veins
        float grain=noise(st*.55)-.5,vein=noise(st*float2(.050,.021)+3.1);
        albedo*=1+.22*grain+.16*(noise(st*.07)-.5);albedo=mix(albedo,albedo*1.5f+.03f,ss(.05f,.0f,abs(vein-.52f))*.5f);r=clamp(r+.10*grain,.2f,.8f);
    }else if(m==0&&f.uv.z>1.5){
        float brush=noise(st*float2(.013,.0031)+3.7)-.5,dry=noise(st*float2(.33,.07))-.5;
        albedo*=1+f.uv.w*(.16*brush+.09*dry);r=.93;
    }
    return float4(albedo,r);
}
// MATTE -3 and -4 shine by themselves: hottest where we look straight into them, deeper in colour at the rim.
float3 selfLit(float4 uv,float3 N,float3 V,float3 albedo){
    float nv=saturate(dot(N,V)),deep=.30f+.70f*nv*nv;
    if(uv.z>-3.5f){
        float coal=.62f+.76f*noise(uv.xy*.045+1.7f)*noise(uv.xy*.12+5.f)*1.6f,down=.80f-.34f*N.y;
        return mix(float3(.95,.20,.030),float3(1.30,.50,.105),deep*coal)*(uv.w*deep*coal*down);
    }
    return albedo*(uv.w*(.42f+.58f*nv));
}
// Blown glass: most of it isn't there. What is left is the light it throws back, more of it towards the rim. The picture is
// the mean of many exposures, so the glass is drawn in just as many of them as it is solid.
Surface blownGlass(Fragment f,float3 V,float3 N,float z,constant Params& u){
    bool inside=dot(N,V)<0;if(inside)N=-N;
    float nv=saturate(dot(N,V)),edge=pow(1-nv,4.f),rim=ss(.40f,.04f,nv);
    float3 R=reflect(-V,N),shine=0;
    // two tall windows of the lamp-room and the warm hall itself, bent round the glass
    float left=ss(.055f,.012f,abs(R.x+.66f-.10f*R.y))*ss(-.30f,.05f,R.y)*ss(.90f,.55f,R.y)*step(0.f,R.z);
    float right=ss(.045f,.01f,abs(R.x-.70f+.06f*R.y))*ss(-.15f,.10f,R.y)*ss(.80f,.50f,R.y)*step(0.f,R.z);
    float3 room=u.skyRGB.xyz*(1.5f+1.2f*saturate(R.y))+u.keyRGB.xyz*.05f;
    stageLamps(f.pos,N,V,.30f,0,u,shine);
    float3 glow=(u.keyRGB.xyz*(.42f*left+.22f*right))*(inside?.25f:1.f)+min(shine,3.f)*(inside?.03f:.10f);
    float solid=saturate(.018f+.62f*edge+.10f*rim);
    float cover=saturate(solid+dot(glow,float3(.3,.5,.2))*.8f);
    float turn=fract(hash(floor(f.position.xy)*.73f+fract(u.jitter.z*7.13f)*97.f)+u.jitter.w*.61803399f);
    if(turn>=cover)discard_fragment();
    float3 c=(room*solid*1.4f+glow)/max(cover,.01f);
    float3 n=float3(dot(N,u.right.xyz),dot(N,u.up.xyz),dot(N,u.back.xyz));
    return {half4(half3(c),half(min(z,64000.f))),half4(half3(n),half(0))};
}
// Light caught by the haze between the lens and what it sees.
void stageAir(constant Params& u,float2 st,thread float4& image){
    float density=u.air.x;
    if(density<=0)return;
    float3 ray=-u.back.xyz+(st.x-.5f)*u.right.w/u.eye.w*u.right.xyz+(.5f-st.y)*u.up.w/u.eye.w*u.up.xyz;
    float far=min(image.w,9000.f);
    constexpr int n=14;
    float jump=fract(hash(st*1931.7)+u.jitter.w*.61803399f);
    float3 glow=0;
    for(int k=0;k<n;k++){
        float d=far*(k+jump)/n;
        float3 p=u.eye.xyz+ray*d;
        if(p.y<u.air.z)continue;
        float smoke=.55+.9*noise(p.xy*.0011+float2(u.air.y*.7,u.air.y*.19)+p.z*.0007)*noise(p.zy*.0023-u.air.y*.31+7.1);
        for(int i=0;i<9;i++){
            float haze=u.lamp[4*i+3].x;
            if(haze<=0)continue;
            float3 L;
            float w=beam(p,i,u,L);
            if(w<=0)continue;
            float forward=.42+1.5*powr(saturate(dot(normalize(ray),-L)*-.5f+.5f),3.f);
            glow+=(i==0?u.keyRGB.xyz:u.lamp[4*i+2].xyz)*(w*haze*smoke*forward);
        }
    }
    image.xyz+=glow*(density*far/n);
}

// CUTOUTS (numbers/cutout.hpp): the performers alone, to stand in a picture made elsewhere. The matte goes through the
// same lens as the picture: `silhouette` paints what is there white, and film.metal's `finish` gathers it like any frame.
kernel void silhouette(texture2d<float,access::read> src [[texture(0)]],texture2d<half,access::write> out [[texture(1)]],
                       uint2 gid [[thread_position_in_grid]]){
    float w=src.read(gid).w;
    out.write(half4(half3(w>0&&w<8999),w>0?half(w):9000.h),gid);
}
// Scene light over black, square-rooted to keep the shadows in eight bits (full scale = 4), with the matte beside it.
kernel void cutout(texture2d<float,access::read> picture [[texture(0)]],texture2d<float,access::read> matte [[texture(1)]],
                   device uchar4* dst [[buffer(1)]],uint2 gid [[thread_position_in_grid]]){
    float a=saturate(matte.read(gid).r);
    float3 c=a>.003f?sqrt(saturate(picture.read(gid).rgb*.25f)):0;
    float d=hash(float2(gid)+.37f)-.5f;
    dst[gid.y*matte.get_width()+gid.x]=uchar4(uchar3(clamp(c*255+.5f+(a>.003f?d:0),0.f,255.f)),uchar(a*255+.5f));
}
