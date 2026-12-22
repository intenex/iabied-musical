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
//   MATTE  1  gilded plaster    2  painted canvas backdrop (uv.w: how much brushwork)
float4 stageCloth(Fragment f,uint m,thread float3& albedo,thread float& r,thread float3& N){
    float2 st=f.uv.xy;
    if(m==16){
        float pile=noise(st*float2(.9,.31))-.5,shade=noise(st*.021)-.5;
        if(f.uv.z<1.5){albedo*=1+.16*pile+.12*shade;r=.94;}
        else if(f.uv.z<2.5){float weave=noise(st*float2(.23,2.4))-.5;albedo*=1+.05*weave+.05*shade;r=clamp(r+.05*weave,.2f,.7f);}
        else if(f.uv.z>3.5&&f.uv.z<4.5){ // herringbone: two yarns whose twill turns back every 11 mm
            float side=st.x/11,way=fract(side*.5)<.5?1.f:-1.f,line=fract((st.y+way*st.x)/3.1);
            float far=ss(.24f,.08f,max(fwidth(st.x),fwidth(st.y))/3.1f); // gone before the ribs get finer than the picture
            float yarn=ss(.30,.50,line)*ss(1.,.80,line)-.42,fleck=noise(st*.83)-.5;
            albedo*=1+.30*yarn*far+.20*fleck*far+.10*pile+.06*shade;r=.93;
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
    }else if(m==0&&f.uv.z>1.5){
        float brush=noise(st*float2(.013,.0031)+3.7)-.5,dry=noise(st*float2(.33,.07))-.5;
        albedo*=1+f.uv.w*(.16*brush+.09*dry);r=.93;
    }
    return float4(albedo,r);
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
