#include <metal_stdlib>
using namespace metal;

struct Vertex {float4 p,n,c,uv;};
struct Floor {float4 hip[4],shoe[8],chair[2],object[6],openings;};
struct Params {
    float4 eye,right,up,back,center,sx,sy,key,rim,keyRGB,skyRGB,rimRGB,film,jitter,cup,liquid,screen,spout,jet,drift,phone,normal;
    Floor floor;
    float4 motion;
#ifdef JF_STAGE
    float4 lamp[36],air; // show/numbers/stage.metal
#endif
};
struct Fragment {
    float4 position [[position]];
    float3 pos,normal,color;
    float rough,tz;
    float4 uv;
    uint kind [[flat]];
    float2 chart;
};
struct Surface {
    half4 radiance [[color(0)]];
    half4 normal [[color(1)]];
};
constant float pi=M_PI_F;
inline float sq(float x){return x*x;}
inline float fall(float x){return exp(-x*x);}
inline float ramp(float a,float b,float x){return saturate((x-a)/(b-a));}
inline float ss(float a,float b,float x){float t=ramp(a,b,x);return t*t*(3-2*t);}
inline float2 turn(float2 p){return float2(-.73736888*p.x-.67549029*p.y,.67549029*p.x-.73736888*p.y);}
float hash(float2 p){
    float3 p3=fract(p.xyx*.1031f);
    p3+=dot(p3,p3.yzx+33.33);
    return fract((p3.x+p3.y)*p3.z);
}
float noise(float2 p){
    float2 i=floor(p), f=fract(p);
    f=f*f*(3-2*f);
    return mix(mix(hash(i),hash(i+float2(1,0)),f.x),mix(hash(i+float2(0,1)),hash(i+1),f.x),f.y);
}
inline float3 projectLight(float3 p,constant Params &u){
    float3 v=(p-u.center.xyz)/u.center.w;
    return float3(dot(v,u.sx.xyz),dot(v,u.sy.xyz),-dot(v,u.key.xyz)*.25+.5);
}
// Project a point along the solar ray onto the plane of the outer sash.
// X and Y are millimetres at the glass. A parallel projection keeps the
// shaft continuous from the small leaves on the sill to the floor.
inline float3 throughWindow(float3 p){
    float d=p.z+2304;
    float2 glass=p.xy-float2(.47,-.256)*d;
    return float3((glass-float2(-750,1570))*float2(1,-1)/2304+.5,(d+200)/8192);
}
vertex float4 sunVS(uint i [[vertex_id]],device const Vertex* vs [[buffer(0)]],constant Params& u [[buffer(1)]],
                    device const float3* velocity [[buffer(2)]]){
    float4 p=vs[i].p;
    float k=p.w;
    if(u.motion.y==-10){
        uint m=uint(k+.5)%32;
        float3 q=throughWindow(p.xyz);
        if(m==13||m==15||m==25||m==26||m==27)return float4(0,0,-1,1);
        return float4((q.xy-.5)*float2(2,-2),q.z,1);
    }
    if(u.motion.x!=0)p.xyz+=velocity[i]*u.motion.x;
    return k>=32||k==13||k==27?float4(0,0,-1,1):float4(projectLight(p.xyz,u),1);
}
inline Fragment project(Vertex a,constant Params& u,float2 chart){
    float3 v=a.p.xyz-u.eye.xyz;
    float d=-dot(v,u.back.xyz);
    float2 xy=float2(dot(v,u.right.xyz)/u.right.w,dot(v,u.up.xyz)/u.up.w);
    float4 clip=float4(2*u.eye.w*xy+u.jitter.xy*2*d/u.film.xy,d-12.f,d);
    return {clip,a.p.xyz,a.n.xyz,a.c.xyz,a.n.w,a.c.w,a.uv,uint(a.p.w+.5),chart};
}

vertex Fragment lensVS(uint i [[vertex_id]],device const Vertex* vs [[buffer(0)]],constant Params& u [[buffer(1)]],
                       device const float3* velocity [[buffer(2)]]){
    Vertex v=vs[i];
    if(u.motion.x!=0)v.p.xyz+=velocity[i]*u.motion.x;
    float2 chart=0;
#ifdef JF_TAKE
    chart.x=(floor(v.p.w+.5f)-v.p.w)*1024.f;
#endif
    if(v.n.w<0.f&&uint(v.p.w+.5)==4u){
        float intensity=floor(-v.n.w);
        v.n.w=-v.n.w-intensity;
        chart.y=(intensity-1.f)/2048.f;
    }
    return project(v,u,chart);
}
vertex Fragment roomVS(uint i [[vertex_id]],device const Vertex* vs [[buffer(0)]],constant Params& u [[buffer(1)]],
                       device const float2* coords [[buffer(2)]]){
    return project(vs[i],u,coords[i]);
}

constexpr sampler nearEdge(coord::normalized,address::clamp_to_edge,filter::nearest);
constexpr sampler linearEdge(coord::normalized,address::clamp_to_edge,filter::linear);
constexpr sampler compare(coord::normalized,address::clamp_to_edge,filter::linear,compare_func::less_equal);
float visibility(depth2d<float> map,float3 p,float3 N,constant Params& u){
    float texel=1.f/map.get_width();
    float3 proj=projectLight(p+N*(u.center.w*texel*2.6),u);
    float2 uv=proj.xy*float2(.5,-.5)+.5;
    if(any(uv<.001)||any(uv>.999)||proj.z<=0||proj.z>=1)return 1;
    // Percentage-closer soft shadows. A blocker at the edge of a broad
    // area light can miss a narrow search entirely. Search on nested discs
    // and account for the local tangent plane before estimating penumbra.
    float depth=proj.z-.46*texel;
    float cosine=dot(N,u.key.xyz);
    if(cosine<-.61)return .65;
    float2 slope=.5*float2(dot(N,u.sx.xyz),-dot(N,u.sy.xyz))/max(.38f,cosine);
    float block=.01,dist=0;
    float angle=1.012f+2.97824f*u.jitter.w;
    float2 disk=float2(cos(angle),sin(angle));
    float size=clamp(72/u.center.w,.022f,.076f)*u.motion.z;
    for(int i=0;i<22;i++){
        float t=(i+.38)/22;
        float2 v=disk*(size*t*t);
        float slopeZ=clamp(dot(slope,v),-.022,.022);
        float d=depth+slopeZ-map.sample(nearEdge,uv+v);
        float w=ss(.00032,.0009+length(v)*.2,d)*(1-.67*t*t);
        block+=w;dist+=w*d;disk=turn(disk);
    }
    float penumbra=.71*u.motion.z*dist/block;
    float radius=clamp(penumbra,1.64*texel,size*1.04);
    float sum=0;
    float phi=2.39996*u.jitter.w;
    disk=float2(cos(phi),sin(phi));
    for(int i=0;i<34;i++){
        float2 delta=disk*(radius*sqrt((i+.5)/34));
        float zShift=clamp(dot(slope,delta),-.034,.034);
        float d=map.sample(nearEdge,uv+delta);
        float barrier=depth+zShift-d;
        float weight=ss(-.00035,.00041+length(delta)*.3,barrier);
        sum+=weight;
        disk=turn(disk);
    }
    return mix(.65f,1-sum/34,ss(-.61,-.08,cosine));
}
// Shadow from every moving form, including the narrower fingers, at
// the fixed low angle of the sun. The blocker distance sets the blur in
// world units. A cup leaves a sharp foot and a softer rim on the wood.
float firstLight(depth2d<float> map,float3 p,float3 N,float sampleNo){
    float3 q=throughWindow(p+1.21*N);
    float2 v=abs((q.xy-.5)*2304);
    if(v.x>964||v.y>768||q.z<0||q.z>1)return 0;
    float cosine=dot(N,float3(-.47,.256,-1));
    if(cosine<=.003)return 0;
    float2 slope=float2(N.x,-N.y)/max(.139f,cosine);
    float depth=q.z*8192-1.23;
    float d=0,weight=.0001;
    float phi=2.399963*sampleNo;
    float2 disk=float2(cos(phi),sin(phi));
    for(int i=0;i<10;i++){
        float2 o=disk*(.42+.42*i*i);
        float h=depth-map.sample(nearEdge,q.xy+o/2304)*8192+dot(slope,o);
        float w=ss(.97,3.31+.53*length(o),h);
        weight+=w;d+=w*h;
        disk=turn(disk);
    }
    float r=clamp(d/weight*.0117,.72,62.);
    float shade=0;
    for(int i=0;i<21;i++){
        float2 o=disk*(r*sqrt((i+.48)/21));
        float z=depth+dot(slope,o);
        shade+=map.sample_compare(compare,q.xy+o/2304,z/8192);
        disk=turn(disk);
    }
    return shade/21*ss(.01,.123,cosine);
}
float topSoft(depth2d<float> map,float3 p,float3 n){
    float2 uv=p.xz/2420.f+.5;
    if(any(uv<.01f)||any(uv>.99f))return 1;
    float depth=(652-p.y-1.72)/4840+.5;
    float2 dir=float2(.923,.384);
    float shadow=0;
    for(int i=0;i<28;i++){
        float r=(i+.5f)/28;
        float2 offset=dir*(.00065+.047*r*r);
        float d=map.sample(nearEdge,uv+offset);
        float along=depth-d;
        float block=ss(.00034,.00093,along);
        shadow+=block*ss(.0,.009+length(offset)*.74,along);
        dir=turn(dir);
    }
    return saturate(1-shadow*.053);
}
float3 fresnel(float3 f0,float x){return mix(f0,float3(1),powr(1-saturate(x),5.f));}
constant float OLD_SHINE=.62;       // how much of the others' skin shine Mr Okafor's face has
float3 gloss(float3 N,float3 V,float3 L,float r,float3 f0){
    float3 H=normalize(V+L);
    float l=saturate(dot(N,L)),v=saturate(dot(N,V)),h=saturate(dot(N,H));
    float a=sq(r),d=sq(a)/max(.000001f,pi*sq(1-h*h*(1-sq(a))));
    float k=sq(1+r)*.125;
    return fresnel(f0,dot(V,H))*(l*d/(4*(v*(1-k)+k)*(l*(1-k)+k)));
}
float2 local2(float2 v,float a){
    float s=sin(a),c=cos(a);
    return float2(c*v.x-s*v.y,s*v.x+c*v.y);
}
float groundShadow(float3 p,constant Floor& floor){
    float shade=0;
    for(int i=0;i<4;i++)if(floor.hip[i].w>.5){
        float2 offset=p.xz-floor.hip[i].xz;
        shade+=.46*fall(length(offset)/374);
        for(int k=0;k<2;k++){
            float4 foot=floor.shoe[2*i+k];
            float2 d=local2(p.xz-foot.xz,foot.w);
            float h=max(0.f,foot.y-4);
            float stretch=i==3?.71:1.;
            float insole=length(d/(stretch*float2(51,114)+.38*h));
            shade+=(.36*fall(insole*.51)+1.24*fall(insole*insole))*fall(h/100);
        }
    }
    for(int i=0;i<2;i++){
        float4 seat=floor.chair[i];
        float2 d=local2(p.xz-seat.xy,seat.z);
        float legs=length(abs(d)-float2(199,188));
        shade+=seat.w*(.32*fall(length(d)/306)+1.17*fall(legs/30));
    }
    for(int i=0;i<6;i++)if(floor.object[i].w>0&&floor.object[i].y<74){
        float4 a=floor.object[i];
        shade+=.91*fall(length((p.xz-a.xz)*float2(.91,1.06))/(a.w*1.37));
    }
    return exp(-shade);
}
inline float shadeLight(float3 p,float3 n,float3 src,float decay){
    float3 v=src-p;
    float d2=length_squared(v);
    return (.22+.78*saturate(dot(v,n)*rsqrt(.0001+d2)))/(1+d2*decay);
}
// ---- Knitting. One stitch of stockinette is a V: two plump legs that climb outwards from its foot, each lying over the one below.
constant float waleW=8.2,courseH=6.2; // a stitch's width and height, millimetres
constant float ribW=10;               // one rib of a band; the tailor writes bands with uv.x counting ten to a rib
float stitchHeight(float2 q){ // columns across, courses up; 0 in the holes, about 1 on the crown of a leg
    float a=2*abs(fract(q.x)-.5),t=fract(q.y-.80f*a);
    float u=(a-.45f)/.55f,w=(2*t-1)*(.88f+.46f*u*u);
    float body=sqrt(saturate(1-u*u)),plump=sqrt(saturate(1-w*w));
    return body*((.18f+.82f*plump)*(.88f+.16f*t)*(1-.18f*a*a)+.045f*plump*sin(6.283f*(2.6f*t+1.1f*a)));
}
float ribHeight(float x){float a=abs(2*fract(x)-1);return sqrt(saturate(1-a*a*a));}
// Gone before it is finer than the picture can hold: `f` is how much of one repeat a pixel covers.
float resolved(float f){return ss(.72f,.30f,f);}
constexpr sampler pageFilter(coord::normalized,address::clamp_to_edge,filter::linear,mip_filter::linear,max_anisotropy(8));
// A few permanent freckles on the facial meridians, in millimetres on the
// rest surface. Use an area-preserving footprint at long camera distances.
float ephelis(float2 st,float4 site,float spread){
    float area=site.z*site.z;
    float2 q=st-site.xy;
    q.y+=.18*q.x;
    return site.w*(area/(area+spread))*exp(-dot(q,q)/(area+spread));
}
float freckles(float2 st,float pixel,bool felix){
    if(st.y> -10||st.y< -46||abs(st.x)>65)return 0;
    float spread=.21*pixel*pixel;
    if(felix)return ephelis(st,float4(-44.4,-19.27,0.96,0.375),spread)
         + ephelis(st,float4(44.32,-20.62,1.026,0.431),spread)
         + ephelis(st,float4(42.1,-19.82,0.46,0.24),spread);
    return ephelis(st,float4(-53.94,-22.16,0.77,0.71),spread)
         + ephelis(st,float4(-22.2,-20.33,0.663,0.879),spread)
         + ephelis(st,float4(-17.07,-20.96,0.64,0.413),spread)
         + ephelis(st,float4(-11.46,-19.57,0.61,0.539),spread)
         + ephelis(st,float4(15.25,-16.35,0.58,0.26),spread)
         + ephelis(st,float4(26.93,-39.94,0.813,0.821),spread);
}
#ifdef JF_TAKE
#include "likeness/coats.metal"
#endif
#ifdef JF_STAGE
#include "stage.metal"
#endif
// The room and most of the costume never use the expensive eye or
// groom kernels. All variants share the lighting and camera code.
constant uint materialPass [[function_constant(0)]];
constant uint materialGroup=is_function_constant_defined(materialPass)?materialPass:0;
fragment Surface surfaceFS(Fragment f [[stage_in]],
#ifdef JF_TAKE
    device const float4* paint [[buffer(4)]],constant float4* glass [[buffer(3)]],constant float4* meter [[buffer(2)]],
#endif
    constant Params& u [[buffer(1)]],depth2d<float> map [[texture(0)]],texture2d_array<float> pages [[texture(1)]],
                           texture2d<float> lampMap [[texture(2)]],texture2d<float> windowMap [[texture(3)]],depth2d<float> overhead [[texture(4)]],
                           depth2d<float> solar [[texture(5)]]){
    float3 V=normalize(u.eye.xyz-f.pos),N=normalize(f.normal),L=u.key.xyz,B=u.rim.xyz;
    float z=dot(u.eye.xyz-f.pos,u.back.xyz);
    float4 uv=f.uv;
    uint m=f.kind%32;
    if(materialGroup==3||materialGroup==4)m=materialGroup;
    else if(materialGroup==2)m=m==1||m==2||m==5||m==17||m==30?m:1;
    bool skin=(materialGroup==0||materialGroup==2)&&(m==1||m==2||m==17);
    float3 albedo=powr(max(f.color,.0f),float3(2.2));
    float r=f.rough;
    float3 f0=.027;
    float surfaceOil=0,napLight=0;
    float3 emission=0;
    float scatter=m==1?f.tz:m==2?.27:m==17?.12:0;
#ifdef JF_STAGE
    if(m==13)return blownGlass(f,V,N,z,u);
#endif
    float vis=f.kind>=32?1:visibility(map,f.pos,N,u);
#ifdef JF_STAGE
    float4 trade=float4(0,0,0,1);
    if(m==18||m==19){
        // Gouache on ply: it dries unevenly and the grain shows through a thin wash.
        float2 at=uv.xy*1536;
        float wash=noise(at*float2(.011,.019)+3.1*uv.z)-.5,dry=noise(at*float2(.047,.33))-.5,tooth=noise(at*.71)-.5;
        albedo*=powr(pages.sample(pageFilter,float2(uv.x,1-uv.y),uint(uv.z+.5)).rgb,float3(2.2))*(1+.24*wash+.13*dry+.09*tooth);
    }
    if(m==16||m==9||m==0)trade=stageCloth(f,m,albedo,r,N);
    if(false){
#else
    if(m==18||m==19){
#endif
        float3 ink=pages.sample(pageFilter,float2(uv.z==7?fract(uv.x):uv.x,1-uv.y),uint(uv.z+.5)).rgb;
        if(uv.z>.5&&uv.z<1.5){
            float reveal=uv.w*ss(5.57,5.64,u.jitter.z)*ss(7.5,6.9,u.jitter.z);
            float3 stock=float3(1,.98,.92);
            if(uv.y>.29&&uv.y<.386)ink=mix(stock,ink,reveal);
            if(uv.y>=.386&&uv.y<.526)ink=mix(stock,ink,ss(2.34,2.79,u.jitter.z));
            float3 cover=pages.sample(pageFilter,float2(uv.x,1-uv.y),13).rgb;
            // The title clears the reverse of the page during the pullback.
            ink=mix(cover,ink,ss(7.79,6.96,u.jitter.z));
        }
        albedo*=powr(ink,float3(2.2));
    }
    if(skin){
        float2 st=uv.xy;
        float micro=noise(st*2.f)-.5;
        float detail=ss(1.79,.52,max(fwidth(st.x),fwidth(st.y)));
        albedo*=1+.038*micro*detail+.029*(noise(st*.39)-.5);
        r+=micro*.066*detail;
        if(m==17&&uv.z<0){
            albedo*=.68+.64*noise(st*.72)+.16*(noise(st*1.75)-.5);
        }
        if(m==1&&uv.z>.5){
            float x=abs(uv.w),y=uv.y;
            float2 tissue=st*.072;
            float blood=(noise(tissue)-.5)*.72+(noise(tissue*2.9)-.5)*.38;
            albedo*=1+blood*float3(.079,-.041,-.045);
            // Fine pores stay in rest coordinates as the brows compress.
            float2 pt=st*1.72;
            float2 ridge=float2(noise(pt+float2(.19,0))-noise(pt-float2(.19,0)),
                                noise(pt+float2(0,.19))-noise(pt-float2(0,.19)));
            // Keep the roughness direction attached to the skin. A
            // camera-space normal would slide across a turning cheek.
            float3 px=dfdx(f.pos),py=dfdy(f.pos);
            float2 sx=dfdx(st),sy=dfdy(st);
            float fix=sign(sx.x*sy.y-sy.x*sx.y);
            float3 tx=fix*(px*sy.y-py*sx.y);
            float3 ty=fix*(py*sx.x-px*sy.x);
            float3 grain=ridge.x*tx*rsqrt(dot(tx,tx)+1.e-9)+ridge.y*ty*rsqrt(dot(ty,ty)+1.e-9);
            // Separate short oily glints over the nose, forehead and
            // cupid's bow from the broad highlight over the cheek. The
            // texture coordinates belong to the moving head throughout.
            float cheekbone=fall((x-38)/19)*fall((y+23)/12);
            float bridge=fall(x/14)*fall((y+29)/24);
            float forehead=fall(x/27)*fall((y-33)/19);
            float trench=ss(61,41,x)*fall((y+(uv.z<1.5||uv.z>3.5?55.2:uv.z<2.5?63.3:69))/6);
            float furrow=fall((y+15-.009*sq(x-31.))/2.5)*fall((x-32)/22);
            float relief=noise(st*float2(.34,.516)+blood*.68)-.5;
            float pore=ss(.667,.921,noise(st*1.293+.14*relief));
            surfaceOil=saturate(.121+.738*bridge+.292*cheekbone+.32*forehead+.357*trench
                        +.361*relief+.138*blood-.527*pore);
            napLight=ss(16,51,x)*ss(-62,-33,y)*ss(22,-15,y)*(1+.54*relief+.38*blood);
            albedo*=1+float3(.068,.082,.053)*relief-.077*pore*detail;
            albedo*=1-float3(.038,.063,.049)*furrow;
            r=clamp(r+.057*relief+.049*pore*detail-.038*surfaceOil,.286,.79);
            N=normalize(N+(.103+.039*bridge)*detail*grain);
            float mask=fall((y+24)/10.5)*fall((x-31)/31);
            float2 grid=st/3.4,cell=floor(grid);
            float spot=hash(cell+52);
            float2 offset=float2(hash(cell+11),hash(cell+61))*.64+.18;
            float fl=fall(length(fract(grid)-offset)/(.051+.121*spot))*ss(.45,.91,spot)*(uv.z<1.5?.85:uv.z<2.5?.12:uv.z<3.5?.45:.25);
            albedo*=1-float3(.34,.48,.49)*mask*fl;
            if(uv.z<2.5){
                float pixel=max(fwidth(st.x),fwidth(st.y));
                float spots=freckles(st,pixel,uv.z>1.5);
                albedo*=1-float3(.30,.46,.50)*spots;
                scatter*=1-.69*spots;
                surfaceOil*=1-.81*spots;
            }
            if(uv.z>2.5)albedo*=1+float3(.026,-.027,-.021)*fall((x-42)/21)*fall((y+26)/13);
            // Above the hairline her scalp takes the colour of the roots, so a parting between two locks never shows skin.
            if(uv.z>.5&&uv.z<1.5){
                float under=ss(69,73,y);
                albedo=mix(albedo,float3(.021,.012,.008),under);
                scatter*=1-under;surfaceOil*=1-under;
            }
            r-=.117*fall(x/16)*fall((y+33)/21);
            r-=.057*fall((x-37)/21)*fall((y+21)/14);
            if(uv.z<1.5||uv.z>3.5){
                float lip=fall((y+55.2)/6)*fall(x/20.72);
                r-=.088*lip;
                albedo*=1+lip*(noise(float2(1.8*st.x,.27*y))-.5)*float3(.112,.094,.077);
            }
            if(uv.z>1.5&&uv.z<2.5){
                // Two days of growth. The soft shade of it is in the vertex colour (Head::stubble, the same map);
                // here are only the roots, one by one when the camera is close, and an even tone when it is not.
                float edge=-92.2+.514*x+.488*(x-28)*ss(30,65,x);
                float growth=max(ss(9,-8,y-edge),ss(57,71,x)*ss(-10,-42,y));
                float h=y+53.38+7.24*powr(x/29.5,2.53);
                growth=max(growth,ss(35,24,x)*ss(-7,-1.5,h)*ss(9,1.5,h));
                growth=max(growth,.9*ss(-73,-85,y)*ss(27,8,x));
                float2 g=st*float2(.92,.78)+.35*(noise(st*.31)-.5),id=floor(g);
                float2 o=float2(hash(id+41),hash(id+13))*.56+.22;
                float root=fall(length(fract(g)-o)/(.13+.07*hash(id+7)));
                float close=ss(1.1,.35,max(fwidth(g.x),fwidth(g.y)));
                // It grows in patches, never as a coat of paint.
                float even=.16+.92*noise(st*.21+3.1)+.74*noise(st*float2(.62,.40)+11.7);
                albedo*=1-growth*even*float3(.52,.48,.42)*mix(.42,.20+.95*root,close);
                scatter*=1-.42*growth;
                r=min(.80f,r+.09*growth);
                surfaceOil*=1-.80*growth;
            }
        }
        // The fractional part of the skin region stores the moist
        // vermilion mask. It travels with the lip, even on rounded vowels.
        if(m==1&&uv.z>.5){
            float wet=saturate((uv.z-round(uv.z))*4);
            if(wet>.001){
                float2 q=float2(st.x*.97+.087*st.y,.21*st.y);
                float ripple=noise(q*float2(2.7,1.3)+.54*noise(q*.76))-.5;
                float fold=ss(.57,.941,noise(q*float2(1.6,1.2)))*detail;
                float veil=(ripple*.104-.061*fold)*detail;
                albedo*=1+wet*veil*float3(.91,.85,.66);
                r=clamp(r+wet*(.053*fold-.028+.071*ripple*detail),.288,.7);
                surfaceOil+=wet*(1-surfaceOil)*.487;
            }
        }
        // Rest-space grain on the hands. The palm, fingertip and nail
        // charts are distinct from the ear, where uv.z is below -.5.
        if(uv.z<-.04&&uv.z>-.49){
            float2 q=st;
            float color=noise(st*.123)-.5;
            float small=noise(st*.32+color)-.5;
            if(m==2){
                float streak=noise(float2(st.x*3.42,st.y*.114))-.5;
                albedo*=1+(.079*streak*detail+.057*small);
                r=clamp(r+.077*streak*detail+.053*small-.039,.223,.52);
            }else if(m==1){
                float2 g=float2(noise(st*.74),noise(st*.51+3.6))-.5;
                float skinCell=noise(st*2.3+g*.9)-.5;
                float relief=.117*color+.148*small+.134*skinCell*detail;
                albedo*=1+relief*float3(.49,.89,.98)+float3(.11,-.043,-.033)*small;
                float2 slope=g*.67;
                if(uv.z<-.19&&uv.z>-.34){
                    float a=st.x/8.6, v=st.y;
                    float s=sin(a),c=cos(a);
                    float y=v+1.16*s*s+.51*s+.43*small+.201*sin(uv.w*5.6+s*7);
                    float lines=0;
                    for(int i=0;i<2;++i){
                        float dy=y-32-16*i;
                        float center=dy+1.22*s+1.09*g.x;
                        lines+=fall(dy/1.06)+.49*fall((dy+2.1)/.58);
                        lines+=ss(-.16,.63,c)*.48*fall((center-1.66)/.401);
                        lines+=ss(.086,-.34,c)*.78*fall((center+1.59)/.503);
                    }
                    // A paler ridge and interrupted lines across the
                    // knuckle. Break the circular band around the finger
                    // on the two sides, where the skin is taut.
                    float back=ss(.025,.75,c);
                    float mask=.38+.69*abs(c)+.17*small;
                    float run=st.y+1.56*s*s-.71*s+.37*small+.31*sin(3.1*uv.w+5*s);
                    float2 joint=float2(run-32.,run-48.);
                    float2 ridge=joint+.193*sin(joint*2.1);
                    float wrinkle=fall(ridge.x/.386)+fall(ridge.y/.342);
                    float returnLight=fall((ridge.x-.70)/.44)+fall((ridge.y-.71)/.43);
                    lines*=mask;
                    albedo*=1-float3(.119,.21,.188)*lines;
                    albedo*=1+back*detail*(.072*returnLight-.17*wrinkle);
                    slope.y+=back*detail*(.78*wrinkle-.62*returnLight);
                    float pad=ss(51,68,v)*ss(85,74,v)*ss(.63,-.61,c);
                    float2 local=float2(s*8.76+.5*uv.w,(v-73)*.55+1.21*s);
                    float ring=length(local+.41*float2(color,small))+.19*local.y;
                    float phase=12.96*ring;
                    float arc=sin(phase)*pad*ss(5.15,.49,fwidth(phase));
                    slope+=.46*arc*local/max(.1,length(local));
                    albedo*=1-.069*arc;
                    r+=.049*lines+.052*arc;
                }
                float3 px=dfdx(f.pos),py=dfdy(f.pos);
                float2 sx=dfdx(q),sy=dfdy(q);
                float hand=sign(sx.x*sy.y-sy.x*sx.y);
                float3 tx=hand*(px*sy.y-py*sx.y);
                float3 ty=hand*(py*sx.x-px*sy.x);
                float3 bumps=tx*slope.x*rsqrt(dot(tx,tx)+1.e-9)
                            +ty*slope.y*rsqrt(dot(ty,ty)+1.e-9);
                N=normalize(N+bumps*.144*detail);
                r=clamp(r+.058*small+.079*skinCell*detail,.34,.72);
            }
        }
    }
    float lamp=u.key.w,dawn=u.rim.w,sun=u.keyRGB.w;
    float3 area=float3(1,.686,.461);
#ifdef JF_STAGE
    float3 cool=float3(.43,.38,.32); // no kitchen window on a stage: a soft warm fill instead
#else
    float3 cool=mix(float3(.119,.312,.873),float3(.95,1.15,1.37),dawn);
#endif
    float3 beam=float3(6.137,3.148,1.36)*sun;
    float3 p=f.pos*.001;
    bool room=materialGroup<2&&f.chart.x>0;
    bool hard=m==10||m==22;
    if(!skin&&m!=3&&m!=4&&dot(N,V)<-.01)N=-N;
    if(m==9){
        // Quarter-sawn figure in millimetres. The table is glued up from
        // separate lengths, each one with a distinct ring centre and colour.
        float3 st=uv.xyz;
        float planks=0,split=0;
        if(uv.w>.51){
            float x=(st.y+.33*st.x*.035)/86.f;
            planks=floor(x);
            split=1-ss(0,.018,min(fract(x),1-fract(x)));
        }else if(p.y<.0){
            float2 t=float2(p.x+p.z,p.x-p.z)*5.37;
            bool turn=fract((floor(t.x)+floor(t.y))*.125)<.5;
            float2 loc=turn?t.yx:t;
            float parity=floor(loc.y);
            float q=turn?-4:0;
            loc.x+=parity+q;
            planks=floor(loc.x*.25)+parity*7.84;
            st.xy=float2(loc.x,loc.y)*126;
            float2 inner=fract(loc/float2(4,1));
            split=1-ss(.003,.021,min(4*min(inner.x,1-inner.x),min(inner.y,1-inner.y)));
        }
        float id=hash(float2(planks,71.3));
        float a=st.x+.3*st.z;
        float b=st.y+.57*st.z+396*id;
        float wobble=noise(float2(.0033*a,b*.011));
        float knot=fall((a-360*(2*id-1))/54)*fall((fract(b/143)-.5)/.13);
        b+=7.1*wobble+.71*sin(a*.016+id*7)+knot*12.;
        float broad=noise(float2(.0054*a,b*.075));
        float grain=noise(float2(.016*a,b*.42));
        float pore=noise(float2(a*.11,b*1.56));
        float veins=powr(.5+.5*sin(.81*b+3*broad),5.f);
        albedo*=.89+.16*id+.122*(broad-.5)+.066*(grain-.5)+.088*(pore-.5)-.063*veins-.19*split-.12*knot;
        if(uv.w>.51||p.y<0){
            // Independent strips take the finish differently. The edge
            // of an end-grain pore is lighter than the oil in the pit.
            float top=step(.51f,uv.w);
            float board=hash(float2(planks,-61.58));
            float flute=noise(float2(a*.00261,b*.025));
            float curl=sin(.186*b+.68*sin(.0096*a)+1.63*flute);
            float fleck=ss(.716,.946,pore)*ss(.69,.78,grain);
            float fine=ss(2.45,.42,fwidth(b));
            float3 dye=mix(float3(.847,.705,.661),float3(1.052,1.063,1.13),board);
            albedo*=dye*(.98+.079*curl+.121*(flute-.5)+.089*(broad-.5));
            albedo*=1-.39*fleck*fine-.035*split;
            r+=.059*(board-.5)+.051*flute-.044*top;
            N=normalize(N+float3(.009*curl,.004*fleck,.006*grain)*top);
        }
        r+=.075*(grain-.5);
        N=normalize(N+float3(1,.17,.62)*(.022*(pore-.5)+.012*veins));
    }
    if(m==20||m==21||m==14||m==18||m==23||m==29){
        float2 pos=f.pos.xy+float2(.735,.303)*f.pos.z;
        if(m==29&&uv.z< -3170.f)pos=uv.xy;
        float fleck=noise(pos*.72)-.5,clump=noise(pos*.12)-.5,cloud=noise(pos*.02)-.5;
        float strength=m==23?.58:m==29?.27:m==21?.04:.081;
        albedo*=1+strength*(fleck+clump*.55+cloud*.5);
        N=normalize(N+float3(fleck,clump,cloud)*strength*.47);
        if(m==21){
            // Flow in the fired glaze, coarser than the flecks in the
            // body. Every wall tile carries coordinates in millimetres.
            float2 q=.024*uv.xy+19*uv.z;
            float3 ripple=float3(noise(q),noise(q.yx+2.4),noise(q*1.79))-.5;
            N=normalize(N+.063*ripple);
            r=clamp(r+.048*ripple.b+.027*uv.w,.18,.383);
        }
        if(m==23){
            // Toast freckles and torn crumb stay glued to the slice as
            // it rotates. The big air pockets are scarce at the crust.
            float2 q=uv.xy+float2(.26,.46)*uv.z;
            float crumb=noise(q*.612);
            float pits=ss(.645,.94,crumb+.066*fleck)*(1-.77*uv.w);
            float toast=noise(q*.083)*.68+noise(q*.269)*.32;
            albedo*=1-.17*ss(.29,.49,clump)-.326*pits;
            albedo*=mix(float3(1.091,1.08,.979),float3(.79,.619,.493),ss(.34,.823,toast));
            N=normalize(N+float3(clump,fleck,1)*.33*pits);
        }
    }
    if(f.kind>=32&&(m==11||m==20||hard)){
        // Orange peel on the painted steel and runs in the plaster,
        // anchored in the room. Use a quiet finish on moving hardware.
        float2 q=(f.pos.xy+f.pos.z*float2(.45,.82))*.017;
        float3 grit=float3(noise(q),noise(q*float2(4,.53)),noise(q.yx*2.7))-.5;
        float joint=noise(q*.217)-.5;
        float broken=noise(q*1.2+grit.rg*.43)-.5;
        albedo*=1+(m==20?.164:.063)*(.38*grit.b+joint+.41*broken);
        r=clamp(r+.048*grit.r+.02*broken,.151,.814);
        N=normalize(N+grit*(m==20?.058:hard?.016:.021));
    }
    if(hard){f0=albedo*.65;albedo*=.25;}
    if(m==11||m==21)f0=.047;
    bool fabric=m==6||m==7||m==8||m==16;
    if(fabric){
        float2 st=uv.xy;
        float2 footprint=fwidth(st);
        float2 dx=dfdx(st),dy=dfdy(st);
        float det=dx.x*dy.y-dx.y*dy.x;
        float3 tangent=(dfdx(f.pos)*dy.y-dfdy(f.pos)*dx.y)*sign(det);
        float3 along=(dfdy(f.pos)*dx.x-dfdx(f.pos)*dy.x)*sign(det);
        tangent*=rsqrt(max(dot(tangent,tangent),1.e-8f));
        along*=rsqrt(max(dot(along,along),1.e-8f));
        float detail=1-ss(.98,4.41,length(footprint));
        float nap=noise(st*1.52)-.5;
        float fleck=noise(st*.14)-.5;
        if(m==6){
            // Wool, knitted by hand: real relief in the light, holes in the gutters, a loose woolly surface over it.
            bool band=uv.z>.5,modelled=uv.z>1.15; // `modelled`: the ribs are in the surface itself, only their stitches are drawn
            float2 cell=band?float2(ribW*.5f,4.4f):float2(waleW,courseH),q=st/cell;
            float2 per=float2(length(float2(dx.x,dy.x)),length(float2(dx.y,dy.y)))/cell;
            // No two stitches are quite alike.
            q+=float2(.10f,.16f)*(float2(noise(q*float2(.31f,.83f)),noise(q*float2(.71f,.37f)+9.f))-.5f)*ss(1.2f,.4f,max(per.x,per.y));
            float columns=resolved(per.x),stitches=resolved(max(per.x*1.7f,per.y));
            const float e=.045f;
            float h=stitchHeight(q),hx=stitchHeight(q+float2(e,0)),hy=stitchHeight(q+float2(0,e));
            // Too far off for stitches, a column is still a round cord.
            float c0=.74f*ribHeight(q.x),cx=.74f*ribHeight(q.x+e);
            float3 rise=mix(float3(c0,cx,c0),float3(h,hx,hy),stitches);
            float deep=band?.70f:1.45f; // millimetres from the holes to the crown
            float2 slope=clamp((rise.yz-rise.x)/e*deep/cell,-1.05f,1.05f)*columns;
            float cavity=mix(.82f,.30f+.70f*ss(-.05f,.72f,rise.x),columns);
            if(band){
                float x=st.x/ribW,rib=ribHeight(x),wide=resolved(per.x*.5f);
                cavity=mix(.86f,mix(1.f,cavity,.55f)*(.30f+.70f*ss(.0f,.72f,rib)),wide);
                if(!modelled)slope.x+=clamp((ribHeight(x+.03f)-rib)/.03f*2.1f/ribW,-1.6f,1.6f)*wide;
            }
            float ply=noise(st*float2(1.9f,.8f))-.5f,heather=noise(st*float2(.31f,.12f))-.5f,cloud=noise(st*.021f)-.5f;
            albedo*=cavity*(1+.30f*ply*detail+.12f*heather+.08f*cloud+.14f*nap*detail)*1.10f;
            albedo=mix(albedo,albedo*float3(1.05f,.99f,.93f),ss(1.f,.3f,cavity)); // light that has been in the wool comes out warmer
            N=normalize(N-slope.x*tangent-slope.y*along+detail*(.24f*nap*along+.20f*ply*tangent));
            r=clamp(r+.05f*nap,.7f,.97f);
        }else{
            // Fade each thread before it is finer than the pixels, or it turns into rings.
            float diagonal=st.x*.72-st.y*.49,upright=st.x*1.8+st.y*.55;
            float twill=sin(6.28*diagonal)*ss(.46,.17,fwidth(diagonal));
            float warp=sin(6.28*upright)*ss(.46,.17,fwidth(upright));
            float age=noise(st*.021)-.5;
            float wash=noise(st*float2(.046,.0093))-.5;
            float stripe=noise(st*float2(.63,.119))-.5;
            float slub=noise(st*float2(.034,.42))-.5;
            if(m!=8)albedo*=1+.115*fleck+detail*(.125*twill+.061*warp+.31*nap)+age*(m==7?.151:.053);
            else{
                // Jersey: fine wales that run with the cloth, a soft brushed face; a neck band is knitted in ribs (uv.z above a half, ten units of uv.x to a rib).
                bool band=uv.z>.5f;float turns=band?st.x/10.f:st.x/1.25f,across=fwidth(turns),shown=resolved(across);
                float wale=cos(6.28318f*turns),loops=sin(6.28318f*(st.y/1.6f+.25f*wale))*ss(.6f,.3f,footprint.y/1.6f);
                float heather=noise(st*float2(.62f,.16f))-.5f;
                albedo*=1+.05f*fleck+.07f*heather+detail*(.16f*nap+.05f*loops)+.03f*age+(band?.17f:.06f)*shown*wale-(band?.05f:0.f);
                N=normalize(N+shown*(band?.42f:.10f)*sin(6.28318f*turns)*tangent+detail*(.10f*nap*along+.05f*loops*along));
                r=clamp(r+.05f*nap,.6f,.97f);
            }
            if(m==7&&albedo.b>.12f){
                // Chambray: pale weft over a blue warp, uneven yarns that run far both ways, washed soft. uv.w below zero is wear: the dye
                // goes first where the cloth is thick or rubbed.
                float2 px=footprint;
                float2 q=st+1.6f*float2(noise(st*.021f),noise(st*.021f+7.f));
                float slubX=noise(q*float2(.036f,.82f))+.6f*noise(q*float2(.071f,1.9f)+31.f)-.8f,slubY=noise(q*float2(.82f,.030f)+11.f)+.6f*noise(q*float2(1.9f,.062f)+53.f)-.8f;
                float cross=resolved(max(px.x,px.y)*.62f),knots=ss(.80f,.97f,noise(q*float2(.11f,.92f)+3.f))+ss(.82f,.97f,noise(q*float2(.92f,.10f)+17.f));
                float cloud=.62f*noise(st*.0125f+2.f)+.38f*noise(st*.041f)-.5f,mottle=noise(st*.17f)-.5f;
                float weave=sin(6.28318f*st.x/1.15f)*sin(6.28318f*st.y/1.15f)*ss(.62f,.28f,max(px.x,px.y)/1.15f);
                float yarns=cross*(.25f*slubX+.22f*slubY);
                float worn=saturate(-uv.w);worn*=.62f+.55f*noise(st*.21f+5.f)+.35f*mottle;
                albedo*=1+yarns+.30f*cloud+.10f*mottle+.085f*weave;
                albedo+=float3(.036f,.042f,.047f)*cross*knots;
                float3 bare=mix(albedo,float3(.36f,.445f,.52f),.55f);
                albedo=mix(albedo,bare,saturate(worn)*.52f);
                albedo=mix(albedo,float3(dot(albedo,float3(.3f,.59f,.11f))),.03f);
                N=normalize(N+cross*.16f*(slubX*along+slubY*tangent)+detail*.08f*nap*along+.05f*weave*(tangent-along));
                r=clamp(r+.04f*mottle+.05f*worn,.6f,.95f);
            }else if(m==7){
                // Indigo warp over a pale cotton weft. Undyed flecks
                // can overwhelm the dark jeans. Limit their return by dye
                // reflectance and band-limit the fine diagonal separately.
                float strength=ss(.034,.169,albedo.b);
                float fade=.21+.79*strength;
                float2 shifted=st+float2(1.13*age,.77*wash);
                float cotton=noise(shifted*float2(.217,.032))-.5;
                float worn=noise(shifted*float2(.031,.023)+.29*age)-.49;
                float yarn=.36*stripe+.33*slub+.19*nap+.12*cotton;
                float abrasion=ss(.144,.485,.79*worn+.31*fleck+.17*cotton);
                float ridges=st.x*.881-st.y*.628;
                float wave=sin(6.28318*(ridges+.046*cotton));
                float visible=ss(.46,.17,fwidth(ridges));
                float weft=ss(.29,.68,yarn+.12*visible*wave)*detail;
                float bleach=fade*(.0069*abrasion+.014*weft);
                albedo*=1+.097*wash+.109*worn+.075*cotton+.121*detail*yarn;
                albedo*=1+.115*visible*wave;
                albedo+=float3(.942,.961,1)*(bleach+.0021*fade);
                albedo+=.043*strength*float3(.046,.14,.23)*ss(-.14,.35,age+stripe*.24);
                float roll=(.071*visible*wave+.016*wash);
                N=normalize(N+tangent*(roll+detail*.102*stripe)+along*(detail*.119*slub-roll*.67));
                r+=.038*yarn-.049*abrasion;
                // Two rows of lockstitch set into the raised outseam.
                // Integrate the thread over a pixel on distant figures.
                float hem=ss(.22,3.97,uv.w);
                float seam=abs(uv.z-.44)-2.76;
                float filter=max(.25,fwidth(uv.z));
                float threadMask=ss(.51+filter*.51,.16-filter*.49,abs(seam));
                float interval=mix(.776,ss(.49,.28,abs(fract(st.y*.251)-.5)),ss(3.88,1.06,footprint.y));
                float stitch=hem*threadMask*interval*ss(5.62,1.63,filter);
                albedo*=1+hem*(.128*fall(uv.z/4.67)-.134*fall((abs(uv.z)-6)/1.77));
                albedo=mix(albedo,float3(.129,.082,.042),stitch*.65);
                r+=.047*stitch;
            }
            if(m==16
#ifdef JF_STAGE
               &&false
#endif
            ){
                float2 q=cos(st*.083);
                float2 crossbar=ss(-.04,.1,q.x)*float2(.38,.13)+ss(-.04,.1,q.y)*float2(.36,.11);
                float fine=ss(.941,.982,q.x)+ss(.941,.982,q.y);
                float stripe=ss(.73,.85,-q.x)*.54+ss(.73,.85,-q.y)*.6;
                albedo*=.42+crossbar.x+crossbar.y+fine*.19;
                albedo+=float3(.035,.021,.019)*stripe;
            }
            if(m!=8)N=normalize(N+detail*.038*(twill*tangent+warp*along));
        }
    }
    float nv=saturate(dot(N,V)),nd=dot(N,L);
    float3 key=u.keyRGB.xyz;
    float3 rim=u.rimRGB.xyz;
    if(!room&&!skin){
        // Behind somebody the window draws a blue outline. Seen from the window's own side it is only a pale fill under the lamp.
        float ahead=lamp*ss(.05,.75,dot(V,B));
        rim=mix(rim,.55*mix(float3(dot(rim,float3(.2126,.7152,.0722))),rim,.6),ahead);
        // Steel under the lamp mirrors the whole warm room along with the window: a spoon is silver, not blue.
        if(hard){
            float blue=1-.72*lamp;
            rim=mix(float3(dot(rim,float3(.2126,.7152,.0722)))*float3(1.12,1.,.9),rim,blue);
            cool=mix(float3(dot(cool,float3(.2126,.7152,.0722)))*float3(1.12,1.,.9),cool,blue);
        }
    }
    // Skin in shade stays a soft warm brown: the terminator is only a little redder than the light, and the blue
    // window keeps its brightness on a cheek but loses most of its colour (blue on brown skin reads as a bruise).
    const float3 window0=rim;
    if(skin)rim=mix(float3(dot(rim,float3(.2126,.7152,.0722))),rim,.26f);
    float3 wrap=skin?float3(.300,.232,.180):float3(.065);
    float3 direct=saturate((nd+wrap)/(1+wrap));
    float3 shadow=skin?mix(float3(.205,.150,.112),float3(1),vis):float3(.055+.945*vis);
    float3 sky=u.skyRGB.xyz*(.72+.28*N.y)*(skin?float3(1.13,1.,.85):float3(1));
    if(skin){
        // A room lit by a lamp is warmer and brighter on the lamp's side even where the lamp itself does not reach,
        // and a face with its back to the lamp still gets the lamp's side of the room. This keeps a clear warm side
        // and a soft shade side on a face in the hall as well as at the table.
        float facing=dot(L,V);
        float3 F=normalize(L+V*(1.15f*max(.30f-facing,0.f)));
        float turned=ss(-.70,.85,dot(N,F));
        // Under the jaw it is the throat and the collar that throw the light back, not the window.
        sky*=mix(mix(float3(.56,.64,.77),float3(.72,.58,.49),ss(-.05,-.65,N.y)),float3(1.45,1.24,1.02),turned);
        sky+=key*float3(1,.86,.72)*(.17*ss(.25,-.45,facing)*turned*turned);
    }
#ifdef JF_STAGE
    key*=followSpot(f.pos,u);
    float3 stageShine=0;
    sky+=stageLamps(f.pos,N,V,r,skin?.33f:.08f,u,stageShine);
#endif
    float edge=powr(1-nv,2.7f);
    float moon=(1-lamp)*(1-sun);
    float3 relative=(u.screen.xyz-f.pos)*.001;
    float3 screen=relative*rsqrt(.0001+dot(relative,relative));
    float3 laptop=u.screen.w*(.078+.922*moon)*float3(.258,.437,.827);
    laptop*=.626/(.167+length_squared(relative));
    float3 phone=(u.phone.xyz-f.pos)*.001;
    float3 source=phone*rsqrt(.0001+length_squared(phone));
    float angle=saturate(-dot(source,u.normal.xyz));
    float3 glow=u.phone.w*float3(.541,.685,1)*(.054+.946*moon)*angle*.168/(.063+length_squared(phone));
    float3 fromScreen=laptop*(.17+.83*saturate(dot(screen,N)));
    // Small cool fill from the emissive display ceases at the edges of
    // the table. The panel and the countertop both cast reflected light.
    fromScreen+=glow*(.118+.882*saturate(dot(N,source)));
    fromScreen*=.31+.69*ss(.42,.98,p.y);
    float3 diffuse=sky+direct*shadow*key+rim*(saturate(dot(N,B))*(.48+edge));
    diffuse+=float3(.24,.135,.073)*saturate(-N.y)*u.key.w;
    float3 spec=key*gloss(N,V,L,max(.25f,r),f0)*vis+rim*gloss(N,V,B,max(.29f,r),f0);
#ifdef JF_STAGE
    spec+=stageShine;
#endif
    float3 c=diffuse*albedo+spec+sky*edge*.21+emission;
    if(m==29&&uv.z< -3170.f)c*=1-.62*uv.w;
    if(m==24&&uv.w>.9f){
        float2 grain=float2(uv.x*17+uv.z*80,uv.y*74);
        float dust=noise(grain*.612f)-.5f;
        float edge=ss(.67,1,abs(uv.x))*.59+ss(.71,1,uv.y)*.29;
        float glow=ss(.13,-.63,nd)*ss(.28,.81,uv.y);
        c*=1+.067*dust;
        c+=edge*(.11*albedo+.034*sky)*(.86+.36*dust);
        c+=glow*albedo*key*float3(.21,.29,.087);
    }
    if(skin){
        float3 warm=float3(1,.59,.39);
        float side=saturate(dot(N,B));
        float edgeScatter=powr(1-nv,1.8f);
        float glow=fall((nd+.08)/.51);
        float3 down=float3(.165,.093,.061)*lamp*(.45+.55*saturate(-N.y));
        c=albedo*(sky+down+key*direct*shadow+rim*(.42+.89*edge)*side);
        // A wide soft reflection over the skin's oil film, then the
        // warmer transmission at the ear, lower lid and silhouette.
        float3 wrapSpec=gloss(N,V,L,min(.89f,r+.196f),float3(.05));
        float sheen=powr(1-nv,3.54f);
        // The same shine stands out more on a darker face: at the others' strength the old man looks wet.
        float dry=m==1&&uv.z>2.5&&uv.z<3.5?OLD_SHINE:1;
        float coat=m==1&&uv.z<-.5?.58:dry;
        float oral=m==1&&uv.z>.5?
            fall((uv.y+(uv.z<1.5||uv.z>3.5?54.85:uv.z<2.5?62.79:67.2))/8.33)*ss(41,23,abs(uv.w)):0;
        // Moist lips reflect the warm key, but the rolled-in edge and
        // corners are in shadow. A bare rim here reads as a bright speck.
        float corner=oral*ss(9,18,abs(uv.w));
        spec=spec/(1+spec*(.96*oral+2.72*corner));
        coat*=1-.624*corner;
        c+=coat*(spec*(m==2?.799:.57)+wrapSpec*key*vis*.261);
        c+=edgeScatter*(rim*(.111*side)+.051*sky);
        // The window draws one thin cool line down the side that faces it.
        c+=.090*window0*side*ss(.60,.08,nv)*(1-.6*saturate(nd));
        if(m==1&&uv.z>.5){
            float3 film=gloss(N,V,L,.413-.102*surfaceOil,float3(.033));
            float3 window=gloss(N,V,B,.39,float3(.024));
            float amount=dry*surfaceOil*(.371+.578*surfaceOil);
            float3 highlights=film*key*vis+.375*window*rim;
            {
                // A nostril is a hole: it returns a little warm light and no reflection. Under the nose and under
                // the lower lip the skin faces the floor and the light thins out.
                // The child has the first lead's measures, the old man the second's with a longer nose and a lower mouth.
                float male=step(1.5f,uv.z)*step(uv.z,3.5f),old=male*step(2.5f,uv.z),mouth=4.4*old;
                float x=abs(uv.w),y=uv.y+27.9+6.87*male+5.97*old;       // from the tip of the nose (Head::tipY)
                float cavity=saturate((round(uv.z)-uv.z)*4);
                c*=1-cavity*float3(.36,.47,.51);
                c+=cavity*float3(.010,.0022,.0014)*(key+sky);
                amount*=1-cavity;
                scatter*=1-.68*cavity;
                float below=fall(x/(13+2*male))*fall((y+10.5)/4.4);
                c*=1-below*float3(.05,.07,.08);
                // The lip and the cheeks throw warm light back up under the nose, so its underside glows instead of going brown.
                float bounce=fall(x/(16+3*male))*fall((y+7.5)/6.5)*(1-cavity);
                c+=bounce*albedo*(.17*key+.10*sky)*float3(1.,.76,.64);
                if(uv.z>3.5)c+=(.8*bounce+.7*below)*albedo*(.13*key+.09*sky)*float3(1.,.80,.68);     // twice that on the child: no shade over her lip
                // One soft light down the bridge and on the tip, and it stops there.
                float shine=fall((dot(N,normalize(L+V))-1.)/.030);
                c+=key*float3(1,.93,.84)*vis*shine*(.150*fall(x/6.2)*fall((y-2.2)/4.6)+.040*fall(x/10.)*fall((y-1.5)/7.)+.042*fall(x/6.)*fall((y-17.)/13.)
                    +.052*fall((x-40)/16)*fall((uv.y+17)/9)
                    +.075*fall(x/11.)*fall((uv.y+58.6+8.2*male+mouth)/2.6));        // and the lower lip
                amount*=1-.55*fall(uv.w/9)*fall((uv.y+50.3+7.8*male+mouth)/6.8);
            }
            highlights/=1+highlights*(1.47*oral+3.91*corner);
            c+=amount*highlights*(1-.67*corner);
            scatter*=1-.58*saturate(dot(highlights,float3(.631,.693,.56))*amount);
            float fibers=powr(1-nv,3.16)*napLight;
            c+=fibers*float3(1,.822,.665)*(.17*rim*sqrt(side)+.12*key*vis);
        }
        c+=sheen*(.039*key*vis+.068*rim*sqrt(side))*(m==17?.34:1);
        c+=albedo*warm*glow*.086*lamp*(.47+.53*edgeScatter);
        c+=warm*albedo*key*.064*glow*(.37+.63*vis);
        if(m==1&&uv.z<-.5){
            float3 plain=c; // the ear lit like the cheek next to it
            // Thin cartilage transmits the warm practical from the far
            // side. The lobe stays denser and the deep inner bowl occludes.
            float transmitted=saturate(-nd*.708+.315);
            float red=saturate(.73*dot(N,-B)+.28);
            c+=uv.w*float3(.123,.048,.029)*(transmitted*key+.68*red*rim);
            c+=uv.w*edgeScatter*(.103*rim+.019*key)*float3(1,.865,.738);
            if(abs(uv.z+.81)>.072){
                float man=step(uv.z,-.81);
                float2 q=uv.xy/float2(14,22);
                float radius=length(q);
                float ridge=ss(.963,1.,radius)*ss(-.761,-.493,q.y);
                float opening=fall((q.x+.224)/.357)*fall((q.y+.097)/.401);
                float bowl=fall((radius-.54)/.446);
                float inner=fall((q.x-.361)/.39)*fall((q.y+.093)/.67);
                float light=ss(.01,.732,nd)*(.231+.769*vis);
                // The outer lip of the helix catches a thin highlight.
                // A lower-frequency return fills the shadow in the bowl.
                float3 hairline=(.081*key+.19*rim)*(.421+.579*side)+.46*sky;
                float3 corona=(.247*rim+.157*key)*(.24+.76*edgeScatter);
                c*=1-(.181+.112*(1-man))*ss(.17,.74,q.y);
                c*=1-.233*ss(-.49,-.9,q.y);
                float skyLip=ss(.23,.037,nv)*ss(.87,1.,radius)*ss(-.93,-.49,q.y);
                c+=ridge*(.73*hairline+1.223*corona)*float3(1.113,.962,.969);
                c+=skyLip*uv.w*(.89*sky+.644*rim)*float3(.994,.91,1.023);
                c*=1-man*float3(.079,.163,.231)*ss(.039,.679,nd);
                float rimTurn=ss(.13,.773,q.x);
                float lift=ss(.12,.72,nd)*(.217+.783*vis);
                float3 fill=mix(float3(.041,.018,.021),float3(.093,.024,.009),man);
                c+=fill*sky*(.211+.376*inner+.483*opening+.318*bowl);
                c+=sky*rimTurn*float3(.069,.039,.031);
                float arc=.118*fall((q.y+.174)/.144);
                float notch=fall((q.x+.252+.248*q.y-arc)/.07)*fall((q.y+.153)/.212);
                float curl=fall((q.x+.394+.267*q.y-arc)/.061)*fall((q.y+.137)/.214);
                c*=1-.495*notch;
                c+=curl*(.49*sky+.13*key)*(.371+.629*light);
                c+=lift*man*key*(.03+.041*inner)*float3(1,.628,.41);
                c+=light*key*(.37*inner+.19*bowl+.173*opening+.12)*float3(.228,.117,.065);
                c+=ss(-.4,.73,nd)*vis*float3(.057,.031,.022)*albedo*key;
                // Occlusion from the temple and hair on the side away
                // from the key. The rear rim still receives the window.
                float shadowFold=(1-ss(.12,.73,nd)*vis)*(1-ridge)*man;
                // Diffuse transmission across the two sides of the
                // pinna when a key lights it nearly edge on.
                float crossLight=ss(.044,.51,nd)*(.68+.32*vis);
                c+=man*key*float3(.084,.049,.024)*inner*(.276+.724*crossLight);
                c*=1-float3(.184,.297,.26)*shadowFold;
                c*=1-float3(.051,.139,.112)*man*(1-light);
                c+=man*light*float3(.006,.02,.021)*key*(1+inner);
                c+=float3(.039,.023,.011)*key*inner*(1-man)*ss(-.07,.61,nd);
                c*=1+float3(.147,-.104,-.073)*(1-man)*bowl;
                float soft=ss(.141,-.761,q.y)*(.61+.39*inner);
                c+=soft*key*float3(.108,.053,.027)*(.37+.83*light)*(.56+.44*man);
                float arcLight=fall((q.x-.006)/.41)*fall((q.y+.119)/.562);
                c+=man*arcLight*(sky+.47*rim)*float3(.058,.059,.063);
                c+=man*key*float3(.091,.042,.017)*bowl*light;
                c*=1-.123*ss(.69,.939,radius)*ss(.171,-.51,q.y)*man;
                float lobe=ss(-.09,-.68,q.y);
                c+=lobe*man*key*float3(.169,.059,.011)*(.276+.894*light);
                c*=1-man*light*float3(.076,.15,.153);
            }
            // Only a little of that shows from a chair away: more, and the ears glow pink beside the face.
            c=mix(plain,c,float3(.46,.52,.44));
        }
        if(m==2)c+=float3(.014,.002,.001)*lamp;
    }
    if(!room&&f.kind<32){
        if(m!=3&&m!=5){
            float shading=skin?(.61+.39*ss(.45,.94,nv)):.57;
            c+=shading*(fromScreen*albedo+gloss(N,V,screen,max(r,.34f),f0)*laptop*.62+
                         gloss(N,V,source,max(r,.292f),f0)*glow*.74);
        }
        if(skin){
            c+=sun*albedo*float3(.227,.133,.125)*(.83+.17*N.y);
            // A skin-toned return from the tabletop, strongest at the chin.
            c+=moon*albedo*float3(.21,.106,.089)*(.37+.63*saturate(-N.y));
            float low=fall((p.y-1.046)/.57);
            float3 tungsten=float3(.107,.058,.034);
            c+=moon*low*tungsten*albedo*(.51+.49*saturate(-N.z));
        }else if(fabric){
            c*=1-moon*float3(.195,.267,.349);
            c*=1-.183*sun;
        }
    }
    float3 S=normalize(float3(-.47,.256,-1));
    float solarPass=0;
    if(sun>.02&&u.floor.chair[0].w>0&&p.z> -2.47)
        solarPass=firstLight(solar,f.pos,N,u.jitter.w);
    float sunlight=solarPass*saturate(dot(N,S));
    if(room){
        float4 light=lampMap.sample(linearEdge,f.chart);
        float4 day=windowMap.sample(linearEdge,f.chart);
        float ao=saturate(light.w);
        float3 P=normalize(float3(0,1.769,0)-p);
        float3 W=normalize(float3(-.75,1.56,-2.46)-p);
        float table=float(p.y>.591&&p.y<.634&&abs(p.x)<.56&&abs(p.z)<.40);
        float pass=table>.5?.18+.82*topSoft(overhead,f.pos,N):1;
        float3 pool=area*lamp*light.rgb*pass;
        float3 bounce=day.rgb*cool+beam*(day.w*.176+sunlight);
        float3 indirect=mix(float3(.035,.057,.113),float3(.083,.153,.28),dawn)*(.75+.25*N.y);
        indirect+=area*lamp*(.044+.15*fall(length(p-float3(0,1,0))*.79));
        indirect+=float3(.113,.204,.362)*moon*fall(length(p-float3(-.27,.78,.04))*1.14);
        // The under-cabinet lights are baked with the main practical.
        float kitchen=ss(-1.25,-2.11,p.z)*ss(.09,.245,p.x)*ss(1.84,1.28,p.y);
        float pantry=ss(-1.46,-2.07,p.x)*fall((p.z-.762)/.74)*ss(1.78,1.22,p.y);
        float landing=ss(2.1,2.75,p.x)*(.44+.5*fall((p.z+.44)/.8))*fall((p.y-1.43)/.97);
        indirect+=area*(landing*.79);
        // Secondary return from the creamy stone worktops. A small
        // proportion of unfiltered sky gives the porcelain its blue.
        indirect+=(kitchen+pantry)*lamp*float3(.062,.064,.079)*(.86-.46*N.y);
        indirect+=float3(.067,.112,.276)*(.23+.57*dawn)*fall((p.z-2.27)/1.13)*ss(1.17,2.28,abs(p.x));
        // Spill from three opal wall lights and the night-light down
        // the hall. Keep the blue window fill at the edge of the room.
        float entry=.47*shadeLight(p,N,float3(2.167,2.019,-.169),7.21);
        float hall=shadeLight(p,N,float3(-1.939,1.722,-.079),8.72);
        float shade=entry*ss(1.06,1.85,p.x)+hall*ss(-1.12,-1.84,p.x);
        float3 amber=float3(1,.609,.295);
        indirect+=amber*1.79*shade*lamp;
        if(p.x< -2.12&&p.z<0){
            float source=shadeLight(p,N,float3(-4.671,1.685,-.348),7.38);
            float bedside=fall((p.z+.47)/.86)*fall((p.y-1.083)/1.07);
            float spill=.92*shadeLight(p,N,float3(-2.82,1.37,-.27),4.32);
            indirect+=amber*(1.45*source+.27*bedside+spill)*(.65+.35*lamp);
            indirect+=float3(.086,.149,.245)*(.68+.32*dawn);
        }
        if(p.x>2.4){
            float spill=shadeLight(p,N,float3(3.62,1.623,-3.22),3.23);
            indirect+=amber*1.79*spill;
        }
        if(p.z>1.42){
            if(p.x<0)indirect+=amber*lamp*1.34*shadeLight(p,N,float3(-1.41,1.47,4.49),4.8);
            float3 nook=float3(1.687,1.44,4.415);
            float paper=shadeLight(p,N,nook,5.6);
            indirect+=amber*lamp*.329*paper;
            float3 pane=float3(2.34,1.56,3.325)-p;
            indirect+=cool*(.094+.141*saturate(dot(N,normalize(pane))))*
                       fall(length(pane*float3(.75,.85,.583)));
        }
        if(p.x< -1.47&&p.z< -1.44)
            indirect+=(cool+.44*area*lamp)*fall((p.z+1.913)/.379)*fall((p.y-1.39)/.962)*.81;
        float3 morning=float3(.503,.323,.194)*sun*(.36+.59*saturate(-N.z+.2*N.y));
        float3 lights=(indirect+morning+.45*fromScreen)*ao+pool+bounce;
        float3 specular=gloss(N,V,P,max(r,.32f),f0)*area*lamp*min(1.f,light.x)*pass;
        specular+=gloss(N,V,W,max(r,.39f),f0)*cool*min(.66f,day.x);
        specular+=gloss(N,V,S,max(r,.28f),f0)*beam*(day.w*.15+solarPass*.63);
        c=albedo*lights+specular+lights*.042*edge;
        // The satchel is dynamic (it leaves with Ada). Restore the
        // contact on the two fixed coats until she takes it off the peg.
        if(p.x>2.023&&p.x<2.38&&abs(p.z-.438)<.35&&abs(p.y-1.47)<.39&&
           (u.floor.openings.w>20||u.floor.openings.w<6.34)){
            float2 local=p.zy-float2(.438,1.475);
            local.x+=.086*local.y;
            float2 edge=max(abs(local)-float2(.086,.111),float2(0));
            float penumbra=.053+.47*max(0.f,p.x-2.046);
            float shade=fall(length(edge)/penumbra)*fall((p.x-2.054)/.256);
            c*=1-.721*shade;
        }
        if(m==21){
            // Large, soft streaks from a window and the lower edge of
            // the pendant travel across the little hand-glazed normals.
            float3 R=reflect(-V,N);
            float3 panel=normalize(float3(-.876,1.53,-1.935)-p);
            float blueGlass=fall(length(R-panel)/.484);
            float strip=fall((R.y-.154)/.114)*fall((R.x-.171)/.624);
            float pot=fall(length(R-P)/.389);
            float fog=fall(length(R-P)/.789);
            float3 sheen=lamp*float3(1,.653,.422)*(1.15*pot+.28*fog+.132*strip);
            sheen+=cool*(.59*blueGlass+.171*strip);
            c+=fresnel(f0,nv)*sheen*ao;
        }
        if(m==20){
            float ray=fall((p.x+1.923)/.64)*fall((p.z+1.88)/1.33)*fall((p.y-1.5)/.77);
            c+=ray*cool*float3(.032,.036,.049)*ao;
        }
        if(m==24){
            float vein=ss(.097,.018,abs(uv.x))*(.73+.27*uv.y);
            float trans=saturate(dot(-N,W))*(.31+.69*ss(.19,.92,uv.y));
            float rim=ss(.661,.964,abs(uv.x));
            c*=1+.149*vein;
            c+=albedo*(.186*area*lamp+.98*cool)*(.339*edge+.188*rim+.39*trans)*ao;
        }
        if(m==29&&p.z>2){
            float nap=powr(1-nv,2.f);
            c+=albedo*(.139+.31*nap)*(.37*area*lamp+.57*cool)*ao;
        }
        if(table){
            float3 R=reflect(-V,N);
            float edgeLight=fall((R.x+.218)/.49)*fall((R.y-.347)/.184)*ss(-.457,-.797,R.z);
            float sheen=fall(length(R-P)/.608);
            c*=float3(.914,.86,.839);
            float3 polish=area*lamp*(.017+.083*sheen)+cool*edgeLight*.16;
            c+=polish*pass*(.72+.28*ao)*saturate(N.y);
            for(int i=0;i<6;i++){
                float4 obj=u.floor.object[i];
                float h=obj.y-630;
                if(obj.w<=0||abs(h)>172)continue;
                float radius=obj.w+.34*abs(h);
                float2 v=abs(f.pos.xz-obj.xz)/radius;
                if(i==0)v=float2(max(v.x,v.y*1.21),.0);
                float shade=.71*fall(length(v)*.859)*fall(h/118);
                c*=1-shade;
            }
            if(u.cup.w>0&&f.pos.y>623){
                float2 delta=f.pos.xz-u.cup.xz;
                float d=length(delta),h=max(0.f,u.cup.y-630);
                float2 dir=normalize(u.cup.xz+float2(.001,.001));
                float along=dot(delta,dir),across=dot(delta,float2(-dir.y,dir.x));
                float cast=length(float2(along-.34*(h+51),across)*float2(.67,1));
                float contact=ss(43,30,d)*fall(h/9);
                c*=1-.42*fall(cast/(38+.083*h))*fall(h/185);
                c*=1-.744*contact-.278*fall((d-33)/3.2)*fall(h/6);
                float focus=fall((cast-29)/(4+.089*h))*ss(-16,32,along);
                float cusp=fall((abs(across)-9-.077*along)/4.2)*fall((along-52)/19);
                float shaft=fall(length(float2(along-43,across+19)*float2(.5,1))/7.9);
                c+=(area*lamp*(.579*focus+.39*cusp)+.35*cool*shaft)*fall(h/64)*ss(623,630,f.pos.y);
            }
        }
        if(f.pos.y<26&&N.y>.27)c*=groundShadow(f.pos,u.floor);
        if(hard)c+=lights*f0*(.28+.47*edge);
    }
    if(f.kind>=32&&!room&&m!=12&&m<25){
        float3 light=normalize(float3(0,1.74,0)-p);
        float3 w=normalize(float3(-.75,1.59,-2.46)-p);
        float3 bulb=area*lamp*(.074+.64*saturate(dot(N,light))/(.51+length_squared(p-float3(0,1.74,0))));
        float3 patio=area*.39*ss(2.05,2.58,p.x)*(1-.79*moon)+sun*area*.3;
        float3 bounce=cool*(.12+.22*saturate(dot(N,w)));
        bool freezer=f.kind>=96;
        bulb+=area*lamp*.63*fall((p.y-1.23)/.48)*ss(-1.379,-1.917,p.z)*ss(.25,.823,p.x);
        c=albedo*(bulb+patio+bounce)+gloss(N,V,light,r,f0)*area*lamp*.25;
        if(freezer){
            float3 R=reflect(-V,N);
            float wash=fall((p.y-1.384)/.624)*.33+.068;
            float strip=ss(.706,.967,R.y)*fall((R.x+.27)/.47);
            float reflection=fall((R.y+.142)/.412)*ss(.44,.12,abs(R.x+.569));
            c+=albedo*area*lamp*wash*saturate(.5+.5*N.z);
            c+=albedo*cool*(.098+.081*saturate(N.y));
            c+=fresnel(f0,nv)*(strip*area*lamp*2.44+reflection*cool*.847);
        }else if(p.x>1.17&&p.z> -1.49&&p.z<.071){
            // Light the articulated door in the same exposure as the
            // entry, even partway through its swing. The brass handle
            // picks up the globe and the back light from the landing.
            float3 delta=float3(2.167,2.019,-.169)-p;
            float d=length_squared(delta);
            float3 src=normalize(delta);
            float face=.127+.873*saturate(dot(src,N));
            float3 inside=float3(1,.608,.289)*lamp*(.081+.517*face)/(.201+d);
            float3 doorstep=float3(.105,.072,.056)*(.48+.52*N.x);
            float3 floor=area*lamp*fall((p.y-.48)/.72)*.059;
            float3 spill=inside+floor+doorstep;
            c+=albedo*spill+gloss(N,V,src,max(.2f,r),f0)*inside*.435;
            c+=albedo*lamp*float3(.187,.059,.013)*fall((p.y-1.673)/.517)*fall((p.z+.677)/.64);
            if(hard)c+=f0*spill*.37;
        }
        if(hard)c+=.21*f0*(bulb+bounce);
        if(m==29&&p.x>1.82&&abs(p.z-.438)<.224&&p.y>1.287&&p.y<1.865)
            c*=.675-.285*ss(1.97,2.13,p.x);
    }
    if(p.x>.847&&p.z<-.643&&u.floor.openings.z>.003){
        // The freezer lamp switches and spills a cool slash of light
        // onto Felix and the back of the door while it is open.
        float open=ss(.012,.57,u.floor.openings.z);
        float3 icy=float3(.52,.81,1.35)*open;
        float3 point=float3(1.95,1.735,-1.63);
        float3 v=point-p;
        float strength=shadeLight(p,N,point,7.36);
        float inside=ss(-1.638,-1.696,p.z)*ss(.319,.257,abs(p.x-1.949))*ss(.253,.193,abs(p.y-1.571));
        float spill=ss(-1.714,-1.39,p.z)*ss(.782,.29,abs(p.y-1.564));
        c+=icy*(albedo*strength*(inside*1.64+spill*1.77+.186)+albedo*inside*.454);
        c+=icy*gloss(N,V,normalize(v),max(.31f,r),f0)*strength*spill;
    }
    if(sunlight>0&&!room&&m!=4&&m!=3&&m!=19&&m!=27){
        float weight=skin?.124:m==18||m==14?.31:.53;
        c+=weight*beam*(albedo*sunlight+gloss(N,V,S,max(r,.38f),f0)*solarPass*.37);
    }
    if(m==22&&!room&&f.kind<32){
        // The two tiny clips reflect the bright side of the window.
        float strip=fall((dot(N,normalize(B+V))-.94)/.132);
        c+=albedo*(.246*key+.274*sky)+(.118+.467*strip)*rim;
    }
    if(m==10||m==11||m==21||m==22){
        float3 R=reflect(-V,N);
        float3 toLamp=normalize(float3(0,1.78,0)-p);
        float3 toSky=normalize(float3(-.68,1.42,-2.36)-p);
        float spot=fall(length(R-toLamp)/(.102+.46*r));
        float panel=fall(length(R-toSky)/(.32+.32*r));
        float strip=fall((R.x*.78+R.z*.62-.15)/(.036+.16*r))*ss(-.7,.36,R.y);
        float3 fake=area*lamp*(spot*6.4+strip*1.4)+panel*cool*2.48;
        c+=fresnel(f0,nv)*fake*(1.-r);
    }
#ifdef JF_STAGE
    if(false){
#else
    if(m==18){
#endif
        // Two grades of paper. Photographs retain a broad, moving image
        // of the window. A much softer pool falls on Ada’s notebook.
        if(uv.z==10||uv.z==11||uv.z==22||uv.z==23){
            float3 R=reflect(-V,N);
            float3 panel=normalize(float3(-.863,1.623,-2.241)-p);
            float gloss=.076*fall(length(panel-R)/.718)+.0067;
            c+=cool*gloss+albedo*(area*lamp*.083+.028);
        }
    }
    if(p.z< -1.04&&p.x>1.12&&p.y<1.98&&p.y>.225&&room){
        float spot=fall(length((p-float3(1.897,1.123,-1.61))*float3(3.68,2.71,3.59)));
        spot*=ss(1.326,1.176,p.y)*ss(-1.28,-1.54,p.z);
        float wash=(.294*lamp+.172*sun+.041*dawn)*spot*saturate(.27+.73*N.z);
        c+=wash*(albedo*float3(1,.834,.678)+.041*float3(.69,.76,1));
    }
    if(p.z< -1.52&&p.x>.66&&p.x<1.82&&p.y>.85&&p.y<1.44){
        // Pool around the grate and the cool return of the chrome ring.
        float3 toward=float3(1.27,.943,-1.85)-p;
        float2 local=toward.xz;
        float ring=length(local);
        float bounce=fall((ring-.075)/.078)*fall(toward.y/.086)*u.jet.w;
        c+=float3(.027,.161,.538)*bounce*(.32+.68*saturate(-N.y));
        if(!room&&f.kind>=32&&f.kind<96&&(m==11||hard)){
            float3 R=reflect(-V,N);
            // The long fixture below the range hood, the tiled wall,
            // and the two circular lamps reflected in enamel.
            float3 center=float3(1.29,1.579,-1.918);
            float width=ss(.46,.21,r);
            float blur=.03+r*.33;
            float3 delta=p+R*(center.y-p.y)/max(.01f,R.y)-center;
            float rib=fall((delta.z+.065)/blur)*ss(.32,.27,abs(delta.x))*ss(.1,.29,R.y);
            float twin=ss(.077+blur,.026,length(float2(abs(delta.x)-.198,delta.z)));
            float3 glint=float3(1,.743,.472)*(5.61*twin+2.89*rib)*(1-.956*moon);
            float curtain=fall((R.x+.64)/(.026+blur))*ss(-.18,.01,R.y);
            glint+=curtain*float3(.45,.61,.89);
            glint+=float3(.14,.25,.32)*ss(.26,.63,R.z);
            c+=glint*width*fresnel(f0,nv)*(.62+.37*lamp);
            c+=albedo*(.118+.72*saturate(N.y))*float3(.94,.88,.736)*(.67+.33*lamp)*(1-.87*moon);
            c+=albedo*float3(.02,.296,.531)*bounce;
            // The left sash, upper bank and brass pulls sweep around
            // the enamel with the viewing angle. Keep their radiance
            // linear until the camera's highlight roll-off.
            float soft=r*r*.77;
            float3 roomLight=ss(-.62,.12,R.y)*float3(.17,.23,.33);
            float y=R.y-.17*R.z;
            float sash=ss(.47+soft,.38-soft,abs(y-.161))*ss(-.39,-.61,R.x);
            float bar=ss(.018,.041+soft,abs(sin(8*R.z-.35)));
            float rail=ss(.021,.055+soft,abs(y-.345));
            roomLight+=float3(.84,1.68,2.94)*sash*bar*rail;
            roomLight+=float3(2.4,1.37,.71)*(1-.94*moon)*ss(.126,.384,R.x)*ss(.49,.26,abs(R.y-.053));
            float door=ss(.024+soft,.011,abs(R.x-.496));
            float handle=fall((R.x-.417)/(.006+soft));
            roomLight+=float3(.78,.602,.31)*(handle*2.38-.55*door)*ss(.172,.122,abs(R.y-.08))*ss(.08,.29,R.z);
            float hot=ss(-.47,.36,R.x)*ss(.91,.72,R.x);
            roomLight+=float3(4.1,3.61,2.22)*(1-.961*moon)*hot*fall((R.y-.736+.39*R.x)/(.018+soft*1.26));
            roomLight+=float3(.025,.088,.32)*ss(-.57,-.71,R.y);
            c+=roomLight*fresnel(f0,nv)*width*(.64+.36*lamp)*(1-.51*moon);
            if(m==11){
                float3 strip=normalize(float3(.22,.93,.567));
                c+=albedo*float3(.49,.42,.29)*(1-.854*moon)*saturate(dot(strip,N));
                c+=gloss(N,V,strip,r,f0)*float3(.68,.54,.39)*(1-.79*moon);
            }
        }
        if(room&&p.y<.969&&p.y>.91&&m!=20&&m!=21){
            float2 base=u.spout.xz*.001-u.jet.xz*.13488;
            float dist=length(p.xz-base);
            float h=u.spout.y*.001-.14812-.956;
            c*=1-.81*fall(dist/.122)*fall(h/.111);
        }
    }
    if(m==27){
        // Thin stream, with moving glints of the window, the dark
        // casing, and the warm pendant on the far side.
        float3 refl=reflect(-V,N);
        float3 axis=normalize(float3(-.48,.74,.59));
        float3 cold=normalize(float3(.528,.572,-.628));
        float wobble=.047*sin(uv.y*61-u.jitter.z*44)+.023*cos(uv.y*97-u.jitter.z*69);
        float a=dot(N,u.right.xyz)+wobble;
        float liquid=ss(.025,.91,nv);
        float3 tea=mix(float3(.136,.081,.04),float3(.894,.607,.378),liquid);
        float ripple=sin(uv.y*113-u.jitter.z*66+1.3*sin(uv.y*43-u.jitter.z*19));
        float glass=sin(uv.y*52-u.jitter.z*45);
        float lane=a+.042*glass+.046*ripple;
        tea*=.24+.92*ss(.064,.61,abs(lane+.12));
        tea+=float3(.179,.229,.358)*fall((lane+.24+.053*glass)/.24);
        float3 sparkle=fall((lane+.512)/.137)*float3(1.49,1.27,1.13)*(.82+.36*glass);
        sparkle+=fall((lane-.652)/.11)*float3(.529,.72,1.13)*(.74+.36*ripple);
        sparkle+=fall(length(refl-axis)/.299)*float3(4.2,3.5,2.7);
        sparkle+=fall(length(refl-cold)/.396)*float3(.651,1,1.67);
        float falloff=.18+.82*ss(.018,.134,uv.y);
        c=(tea*.49+sparkle+edge*float3(.39,.366,.29))*falloff;
    }
    if(m==31){
        float h=ss(-3.71,-12.3,p.z);
        float grazing=sq(1-saturate(abs(dot(N,V))));
        float3 skyLight=float3(.29,.326,.462)*(.68+.32*N.y);
        c=albedo*(.95+skyLight)+float3(.008,.012,.026)+h*float3(.037,.044,.072);
        c+=grazing*float3(.103,.074,.045)*ss(.157,.86,-N.z);
    }
    if(m==25||m==26||m==15){
        // Light pollution lifts the skyline. Nearby roofs stay silhouetted
        // against the more distant blocks. Split panes and roller shades
        // break up the lights before defocus turns them into bokeh.
        bool east=p.z>1.8&&p.x>3;
        float glassCos=east?-V.x:V.z;
        float2 look=-(east?V.zy:V.xy)/max(.2f,glassCos);
        float horizon=ss(.29,-.057,look.y);
        float haze=ss(6,44,east?p.x:-p.z);
        float3 ash=mix(float3(.031,.096,.233),float3(1.21,1.18,1.24),dawn);
        float3 fog=mix(ash,float3(2.41,1.19,.489),sun*.66);
        float3 early=mix(float3(.49,.589,.835),float3(.618,.476,.425),sun);
        // Sun coming from the same angle as the beam in the light bake.
        float2 distanceToSun=look-float2(east?-2.6:-.47,.256);
        float aureole=fall(length(distanceToSun)/.316);
        float sunrise=fall(length(distanceToSun)/.103);
        float heightFog=ss(.173,-.081,look.y);
        fog+=sun*float3(.961,.397,.113)*(aureole*.67+.51*heightFog);
        haze*=.772+.232*heightFog;
        if(m==25){
            float3 block=albedo*.33+float3(.003,.011,.024);
            float facing=saturate(dot(N,float3(-.72,.45,.56)));
            float brick=saturate(15*albedo.r);
            float3 stone=mix(float3(.53,.643,.955),float3(1.28,1.033,.882),brick);
            float grit=noise(float2(2.8,8.6)*(p.xy+.29*p.z));
            float bands=.22*ss(.069,.011,abs(fract(1.91*p.y+grit*.025)-.5));
            float3 day=early*stone*(.349+.463*facing)*(1.-bands+.144*grit);
            c=mix(block*(.55+.62*facing),day,dawn);
            float lightSide=ss(.082,.68,N.y-.66*N.x);
            c+=sun*float3(1.365,.613,.206)*lightSide*(.74+.26*brick);
            c+=float3(.059,.037,.015)*sun*ss(.03,.4,look.y);
            c=mix(c,fog,haze*.617);
        }else if(m==26){
            float3 glazing=mix(float3(.008,.017,.046),float3(.167,.249,.371),dawn);
            float split=1-.79*ss(.065,.018,abs(uv.x-uv.w));
            float tr=uv.z>0?.155+.845*ss(uv.z-.028,uv.z+.028,uv.y):1;
            float trim=ss(0,.077,min(uv.x,1-uv.x));
            float reflection=.068*fall((uv.y-.23)/.31);
            float transmission=uv.w==0?1:split*tr*(.773+.227*trim);
            // Each room has its own lamp position inside the pane.
            // Retain the transom, roller blind and occasional shadow
            // inside the window even in a long-focus view.
            float2 lampPos=float2(.5+.251*sin(r*31),.511-.186*cos(r*11));
            float2 v=uv.xy-lampPos;
            float light=.75+.147*ss(.076,.436,uv.y)+1.363*fall(length(v*float2(3.83,4.47)));
            float jamb=min(min(uv.x,uv.y),min(1-uv.x,1-uv.y));
            light*=.733+.267*ss(.0,.1,jamb);
            float antenna=float(uv.w==0&&albedo.r>.4&&albedo.b<.17);
            float pilot=.73+.27*cos(2.56*u.floor.openings.w+17*p.x);
            c=glazing+albedo*r*transmission*mix(light,pilot,antenna)*(1-.973*dawn)+early*(dawn*reflection);
            float3 glassSky=mix(float3(.22,.363,.536),float3(1.52,.773,.274),
                                 sun*ss(.04,.68,N.x+.46)*(.54+.46*heightFog));
            float sill=ss(.844,1.,uv.y);
            glassSky*=.28+.36*transmission+.19*sill+.41*reflection;
            c+=glassSky*dawn*(.28+albedo*.58);
            float glint=fall((N.x+.237-.54*look.x)/.063)*fall((p.y-.826)/2.35);
            c+=float3(1.43,.562,.127)*glint*sun*transmission;
            c=mix(c,fog,haze*.571);
        }else{
            float cloud=.64*noise(look*float2(3.14,14.75))+.285*noise(look*float2(8.4,47.37))
                        +.075*noise(look*float2(28,138));
            float cover=ss(.38,.74,cloud)*ss(.71,.14,look.y);
            float3 night=mix(float3(.001,.012,.057),float3(.022,.154,.514),horizon);
            // Distant cloud and sodium haze sit just above the rooftops.
            // Stars live in angular coordinates, fixed through a dolly.
            float2 sector=look*float2(23.34,23.34);
            float2 cell=floor(sector);
            float chance=hash(cell+70.73);
            float2 pin=fract(sector)-.196-.608*float2(hash(cell+7.871),hash(cell-61.617));
            float mag=ss(.68,.983,chance);
            float d=length(pin)/(.017+mag*.021);
            float oneStar=ss(.57,.15,abs(u.floor.openings.w-1.362));
            night+=float3(.36,.67,1.08)*(1-.976*oneStar)*mag*ss(.016,.206,look.y)*(fall(d)+.053*fall(.39*d));
            float rimGlow=fall((look.y+.047)/.112);
            night+=float3(.029,.038,.062)*rimGlow;
            night+=cover*float3(.018,.027,.047);
            float3 rise=mix(float3(.632,1.01,1.59),mix(float3(1.61,1.39,1.28),
                             float3(3.54,1.71,.74),sun),horizon);
            rise+=cover*mix(float3(.184,.158,.196),float3(1.21,.673,.36),sun)*horizon;
            // Warm lower edges on the thin clouds catch the sun before
            // the higher blue layer does. The source stays behind haze.
            float3 tone=mix(float3(.512,.893,1.51),float3(1.,1.11,1.38),heightFog);
            float layer=ss(.445,.694,cloud)*ss(.52,.13,look.y);
            rise=mix(tone,rise,.385+.55*horizon);
            rise=mix(rise,tone,.26*layer);
            rise+=sun*float3(1.,.531,.206)*(aureole*1.17+sunrise*1.41);
            rise+=sun*float3(1.,.642,.349)*fall((cloud-.427)/.096)*layer*horizon*.62;
            c=mix(night,rise,dawn);
            float2 star=look-float2(east?-4.6:-.093,.121);
            float disc=length(star),ray=fall(star.x/.00067)*fall(star.y/.014)+
                                           fall(star.y/.00067)*fall(star.x/.011);
            float luma=15*fall(disc/.00229)+1.14*ray+.38*fall(disc/.008)
                       +.07*fall(disc/.023)+.037*fall(disc/.055);
            c+=float3(1.126,1.29,1.63)*luma*(1-dawn);
        }
        // Trace the sightline through the glass. Reflect the pendant and
        // the strip over the counter at their actual mirrored distances.
        float3 e=u.eye.xyz*.001;
        float2 glass=east?e.zy+look*(2.358-e.x):e.xy+look*(e.z+2.304);
        float clear=east?1:1-u.floor.openings.x*ss(.273,.263,abs(glass.x+.75))*
                    ss(.437,.42,abs(glass.y-1.39));
        float2 marks=glass*float2(89,132);
        float dirt=noise(marks)*.52+noise(marks*float2(.187,.036))*.48;
        float streak=ss(.633,.939,dirt);
        float2 offset=.0039*float2(noise(marks*.142),noise(marks*.209));
        float2 bulb=glass+look*2.304+offset-float2(0,1.853);
        float2 bar=glass+look*.32+offset-float2(.583,1.574);
        float3 bounce=float3(1,.653,.386)*lamp*(.66*fall(length(bulb)/.075)+
                      .074*fall(length(bulb)/.266)+.048*fall((bulb.y-.015)/.021)*fall(bulb.x/.27)
                      +.235*fall(bar.x/.315)*fall(bar.y/.026));
        float gathered=ss(.107,.0,abs(glass.x+.751)-.207)*ss(.37,.51,abs(glass.y-1.395));
        float dust=ss(.722,.985,.41*noise(marks*3.17)+.59*noise(marks*.379));
        float3 veil=float3(.007,.011,.018)+(streak+.04*gathered+.74*dust)*
                    float3(.049,.075,.119)*(.29+dawn);
        float border=min(abs(glass.x+.45),abs(glass.x+1.05));
        float residue=ss(.082,.023,border)*ss(.39,.78,dirt);
        if(!east)veil+=float3(.082,.144,.21)*residue*(.24+.47*dawn+.15*lamp);
        // Glancing warm patches on the inside of the double glazing.
        float2 smear=glass+look*1.75-float2(.87,1.76);
        bounce+=float3(1,.528,.219)*.096*lamp*fall(length(smear)/.235);
        float angle=.051+.42*powr(1-saturate(glassCos),3.5);
        // At one twenty-one the open sash frames June's star. Keep the
        // much broader image of the shaded pendant below it in value.
        float shade=ss(.22,.046,abs(u.floor.openings.w-1.36));
        bounce*=1-.827*shade;
        c=mix(c,c*(1-angle)+bounce+veil,clear);
    }
    if(!room&&(fabric||m==9)&&f.pos.y<603&&f.pos.y>301&&u.floor.chair[0].w>0){
        // Local occlusion on the moving seat and facing underside of the
        // coat. The two legs cast separate soft contacts. The chair can
        // keep sliding after the actor has lifted clear of the wood.
        for(int i=0;i<2;i++){
            float4 seat=u.floor.chair[i],hip=u.floor.hip[i];
            float2 q=local2(f.pos.xz-seat.xy,seat.z);
            float close=ss(237,210,abs(q.x))*ss(232,203,abs(q.y));
            if(close*hip.w<=0)continue;
            float2 leg=local2(f.pos.xz-hip.xz,seat.z);
            float seated=ss(668,495,hip.y);
            float rise=f.pos.y-398;
            float under=fall(max(rise,0.f)/39)*ss(-25,0,rise);
            if(m==9){
                float lean=fall(length(leg/float2(154,132)));
                float thighs=fall((abs(leg.x)-78)/61)*ss(-102,25,leg.y);
                float legs=fall((abs(q.x)-178)/24)*fall((q.y+157)/23);
                c*=exp(-close*under*(.61*legs+seated*(1.69*lean+1.82*thighs+.19)));
            }else{
                c*=1-.511*close*seated*under*(.71-.29*N.y);
            }
        }
    }
    if(fabric){
        float fuzz=powr(1-(m==6?saturate(dot(normalize(f.normal),V)):nv),3.f)*(m==6?.42f:.31f);
        c+=fuzz*(sky*.65+rim*max(0.f,dot(N,B))+.28*key*vis)*(m==6?1:.61);
    }
    if(m==17&&uv.x>=3.99f){
        // A follicle and a clipped beard are narrower than a pixel at
        // film distance. Average over the half-cylinder facing the eye.
        // The long fibres of the moustache overlap dark roots and receive
        // more reflected skin colour, with much less exposed sky.
        float sweep=step(7.99,uv.x);
        float t=saturate(uv.y);
        float3 lampSide=sky+lamp*float3(.073,.037,.018)+key*(.18+.62*direct)*shadow;
        float3 body=albedo*lampSide*(.861+.139*t)+float3(.011,.0045,.0027)*key*vis;
        float3 hair=mix(body,c/(1.+4.46*c),.313-.146*sweep);
        c=hair*float3(1.315,1.36,1.283)*(.931+.126*t)+(.041-.024*sweep)*edge*rim*albedo;
        // Silver whiskers would take on the whole colour of a blue window or a night hall.
        float silver=ss(.35,.08,1-min(albedo.r,albedo.b)/max(max(albedo.r,albedo.b),1.e-3f));
        c=mix(c,dot(c,float3(.299,.587,.114))*float3(1.05,1,.93),.62*silver);
    }
    if((materialGroup==0||materialGroup==4)&&m==4&&uv.x>=64*24){
        // Ada's dark puffs and loose fringe share a single pigment.
        // Keep a narrow glint in the flyaways and a warmer return in
        // the bundles, so the morning window doesn't bleach the crown.
        float3 axis=normalize(float3(uv.zw,f.tz));
        float2 fibre=float2((uv.x-64*25)*81,uv.y*4.21);
        float group=noise(fibre*float2(.138,.34));
        float detail=noise(fibre*float2(.421,.85));
        float gloss=ss(2.6,.4,fwidth(fibre.x));
        float silk=mix(.51,noise(fibre*1.283),gloss);
        float offset=.045+.11*(group-.5)+.042*(silk-.5);
        float keyStreak=fall((dot(axis,normalize(V+L))+offset)/.144);
        float back=fall((dot(axis,normalize(V+B))-.071)/.173);
        float3 amber=float3(1.07,.754,.573);
        float variety=.56+.34*detail+.45*silk;
        c=albedo*(.54*sky+.63*key*direct*shadow+.29*rim*edge);
        c+=amber*key*keyStreak*(.015+.039*vis)*(.22+.78*nv);
        c+=rim*back*(.014+.054*edge)*saturate(.54+.46*dot(N,B));
        c+=edge*sky*.019+float3(.0037,.0016,.0011)*group;
        c*=variety*float3(.937,.893,.84);
        float lift=ss(.107,.865,N.y+.33*dot(N,B));
        float glisten=fall((dot(axis,normalize(V+.74*B+.61*float3(0,1,0)))-.138)/.306);
        c+=lift*(.39*rim+.347*sky+.113*key)*(.013+.044*glisten+.028*edge)*variety;
    }else if((materialGroup==0||materialGroup==4)&&m==4&&uv.x<-2.f){
        // A brow: hundreds of short dark hairs lying on lit skin. No ribbon of light, only a soft sheen along them,
        // and the light of the skin they lie on, so that they belong to the face and not on top of it.
        float3 T=normalize(float3(uv.zw,f.tz));
        float lit=.30+.70*saturate(.62*nd+.42);
        c=albedo*(.86*sky+key*lit*(.42+.58*vis)*.80+rim*(.10+.22*edge));
        c+=key*vis*(.010+.016*ss(.2,.9,uv.y))*fall((dot(T,normalize(L+V))-.03)/.26)*float3(1,.80,.62);
    }else if((materialGroup==0||materialGroup==4)&&m==4){
        // One fibre, three ways light leaves it: off the surface (nearly the colour of the lamp), once round
        // the inside (the colour of the hair), and straight through from behind. Each lock shifts and breaks them up.
        float3 T=normalize(float3(uv.zw,f.tz)),luma=float3(.2126,.7152,.0722);
        int comb=max(0,int(floor((uv.x+4.f)/64.f)));
        float azimuth=(uv.x-64.f*comb)*97.f;
        if(f.chart.y>.0001&&!room){
            bool him=(comb>=5&&comb<=10)||comb==17||comb==18||comb==20;
            albedo=powr(f.chart.y*(him?float3(1,34./47.,28./47.):float3(1,29./39.,27./39.)),float3(2.2));
        }
        // Brown hair, not black: the darker it is the warmer.
        float tone=dot(albedo,luma);
        float3 warm=tone*float3(1.66,.86,.42);
        float3 pigment=mix(albedo,warm,.82*ss(.17,.06,tone));
        // The window is a deep blue; hair gives it back a little paler.
        float3 back=mix(float3(dot(rim,luma)),rim,.72),air=mix(float3(dot(sky,luma)),sky,.55);
        float2 st=float2(azimuth+.53*sin(uv.y*5.78+.093*azimuth),uv.y*2.08);
        float fineness=ss(2.14,.331,fwidth(st.x)),broadness=ss(9.,1.6,fwidth(st.x));
        float lock=mix(.5,noise(st*float2(.156,.41)),broadness);
        float strand=mix(.5,noise(st*float2(1.7,1.37)),fineness),wisp=mix(.5,noise(st*float2(.49,.864)),broadness);
        float shift=.10*(lock-.5)+.13*(strand-.5)+.05*(wisp-.5);
        float grain=(.70+.36*lock+.30*strand+.20*wisp)*mix(.62,1.,ss(0,.17,uv.y));
        float3 A=normalize(L+V),C=normalize(B+V),D=normalize(V+float3(.03,1.24,-.34));
        float lit=saturate(.5*dot(N,L)+.5),turned=saturate(.5*dot(N,B)+.5),top=saturate(.5*N.y+.5);
        lit*=lit;turned*=turned;
        float open=.16+.84*vis;
        c=pigment*(.62*air*(.45+.55*top)+key*(.22+.78*direct)*shadow+.62*back*turned)*grain*1.32;
        float3 inner=normalize(pigment+1e-4)*1.1;
        float ta=dot(T,A)+shift,tc=dot(T,C)+shift,td=dot(T,D)+shift;
        c+=key*open*lit*(.062*fall((ta+.055)/.13)*float3(1,.93,.85)+.078*fall((ta-.12)/.25)*inner)*grain;
        // The side towards the window: a broad cool sheen that follows the locks and gathers at the outline.
        // From the window's own side that sheen would chalk the whole head over: there it is a gloss in the hair's own brown.
        float front=room?0.f:max(max(lamp,sun),.7f*dawn)*ss(.05,.75,dot(V,B));
        c+=back*(1-.68*sun)*mix(float3(1),.85*inner,max(front,.8f*sun))*turned*(.38*fall((tc+.055)/.19)+.14*fall((tc-.12)/.29)*inner+.15*turned*(1-front))*(.42+.10*edge)*grain;
        c+=(air*.9+.25*key)*top*(.030*fall((td+.05)/.20)+.034*fall((td-.14)/.30)*inner)*grain;
        // Light through the thin outer hair.
        c+=(back*.10*inner+.45*dot(back,luma)*float3(1.12,1,.92)*.20*turned*(1-.6*front)+air*.03*inner)*edge*edge*(.4+.6*strand);
        // Bright ribbons read as grey hair, and turn into hard blocks out of focus.
        c*=1/(1+1.5*max(0.f,dot(c,luma)-.135));
        // A head in front of the focus, over somebody's shoulder, is a dark soft shape.
        float near=ss(1.2,1.75,u.back.w/max(z,1.f));
        c=mix(c,float3(1.3,.93,.7)*(.009+.4*min(dot(c,luma),.06)),.85*near);
    }
    if((materialGroup==0||materialGroup==3)&&m==3){
        // An eye is a wet ball in a warm socket. Three things make it live: the white is never white (it is round,
        // it goes warm and dark into the corners, and the lid and the lashes lie across its top), the iris sits
        // deep behind a dome and is brightest opposite the lamp, and one clear reflection rides on all of it.
        // uv.xy is the iris (1 at its rim), uv.z the light the lids let in, uv.w runs from corner to corner.
        const float3 WHITE=float3(.74,.660,.595),CORNER=float3(.40,.225,.180);
        const float3 DEEP=float3(.0145,.0056,.0034),AMBER=float3(.150,.060,.026),LIMBUS=float3(.0085,.0036,.0026);
        const float3 LID=float3(.250,.180,.160);        // what is left of the light under the upper lid
        const float GLINT=.128;                         // radius of the catchlight, in irises
        float2 st=uv.xy;
        float3 du=dfdx(f.pos),dv=dfdy(f.pos);
        float2 a=dfdx(st),b=dfdy(st);
        float sg=sign(a.x*b.y-a.y*b.x);
        float3 tx=sg*(du*b.y-dv*a.y),ty=sg*(dv*a.x-du*b.x);
        tx*=rsqrt(1.e-9+dot(tx,tx));ty*=rsqrt(1.e-9+dot(ty,ty));
        float2 tilt=float2(dot(V,tx),dot(V,ty));
        // The iris lies behind the cornea: it slides against the lids as the head turns, and is magnified a little.
        st-=.092*tilt*(.82+.18*nv);
        st.x*=1.-.12*tilt.x*tilt.x;
        float d=length(st),soft=max(1.2f*fwidth(d),.012f);
        float2 around=st/max(d,1.e-3f);
        // The ball.
        float corner=ss(.28,1.02,abs(uv.w));
        float3 white=mix(WHITE,CORNER,.88*corner*sqrt(corner));
        float vein=fall((sin(st.y*17+4.1*noise(float2(uv.w*9,st.y*5)))+.2)/.16)*ss(.45,.95,abs(uv.w));
        white*=1-.055*vein*float3(.2,.9,1);
        white*=1-float3(.10,.13,.14)*fall((d-1.02)/.13);        // the soft edge of the cornea
        // The iris: fibres from the pupil outward, a paler ruff round the pupil, a dark ring at the rim.
        float pupil=clamp(.78f*f.tz,.36f,.62f);
        float fibre=.58*noise(around*13+d*1.1)+.42*noise(around*31-d*2.3);
        float opposite=ss(.62,-.72,st.y+.35*st.x*sign(dot(L,u.right.xyz)));
        float3 iris=mix(DEEP,AMBER,saturate((.13+.72*opposite)*(.50+1.02*fibre)));
        iris*=1+.34*fall((d-pupil-.10)/.075)*(.4+.6*opposite);
        iris=mix(iris,LIMBUS,.94*ss(.735,.985,d));
        iris=mix(float3(.0010,.0006,.0005),iris,ss(pupil-.045,pupil+.055,d));
        float3 base=mix(iris,white,ss(.985-soft,1.02+soft,d));
        // Light on the ball. It wraps, because the ball is wet and the socket is skin.
        float round=.70+.30*ss(.12,.86,nv);
        float lit=.40+.60*saturate(.66*nd+.46);
        float open=saturate(uv.z);
        float3 falls=.94*sky+key*.56*lit*(.50+.50*vis)+rim*.07;
        c=base*(falls*mix(LID,float3(1),open)*round+laptop*.40+glow*.50);
        // Light gathered by the cornea lands on the far side of the iris.
        float gathered=ss(pupil+.02,.74,d)*ss(.97,.80,d)*opposite*opposite;
        c+=AMBER*(.30*key*(.4+.6*vis)+.22*sky)*gathered*(.55+.75*fibre)*open;
        // The reflections. The lamp first: one clear light, high on the side it comes from, the same in both eyes.
        float2 q=float2(dot(N,u.right.xyz),dot(N,u.up.xyz)),aim=float2(dot(V,u.right.xyz),dot(V,u.up.xyz));
        float2 glint=.90*st+.36*(q-aim);
        float2 lampAt=float2(clamp(.55f*dot(L,u.right.xyz),-.37f,.37f),.29f+.09f*clamp(dot(L,u.up.xyz),0.f,1.f));
        float power=.42+.58*max(lamp,dawn);
        float wet=.10+.90*ss(.16,.60,open);
        float2 at=(glint-lampAt)*float2(1.06,.94);
        c+=wet*power*(float3(2.75,2.62,2.46)*ss(GLINT+.026,GLINT-.026,length(at))+float3(.10,.088,.075)*fall(length(at)/.24));
        // Then the window opposite, small and dim, and the screen when there is one.
        float2 pane=(glint+float2(lampAt.x*1.05f,.30f))*float2(1.,.8);
        c+=wet*power*dot(.30*sky+.06*rim,float3(.3,.6,.1))*float3(1,.94,.86)*.24*fall(length(pane)/.15);
        c+=.20*mix(float3(dot(laptop,float3(.3,.5,.2))),laptop,.55f)*ss(.30,.10,max(abs(st.x+.096),1.76*abs(st.y+.36)))*open;
        c+=glow*ss(.146,.075,max(abs(st.x+.21),.53*abs(st.y+.292)))*open;
        // The film of water over everything carries a little of the room.
        c+=open*(.009*sky+.007*key*vis)*float3(1,.94,.84)*(.35+.65*powr(1-nv,2.f));
    }
    if((materialGroup==0||materialGroup==2)&&m==30){
        float q=uv.x,t=uv.y,amount=uv.z;
        float band=fall((t-.38)/.196)*ss(.97,.68,abs(q));
        float peak=fall((q+.29*uv.w-.34*dot(L,u.right.xyz))/.122);
        float spill=fall((q-.48*uv.w)/.237);
        float wind=ss(.172,.82,amount)*(.27+.73*fall((t-.42)/.317));
        float3 environment=(.55+.45*vis)*key+.88*sky+.31*rim;
        c=albedo*(sky+.37*key*shadow+.09*rim);
        float broken=.62+.38*noise(float2(q*12,t*2.3));
        c+=band*(.014+.061*wind+.339*peak+.137*spill)*environment*broken;
        c+=wind*(.38*min(spec,1.4f)+.109*sky+.067*fromScreen);
        // A continuous moist edge, interrupted towards either corner.
        float rimLight=fall((t-.47)/.217)*ss(.99,.54,abs(q));
        c+=rimLight*environment*(.019+.033*broken+.049*peak)*float3(1,.926,.853);
    }
    // Interior surfaces see the lips and tongue first. Attenuate the
    // broad rim light quickly behind the edge of the vermilion.
    if(m==2&&uv.z< -7.5f){
        float3 lining=albedo*(.243*sky+.307*key+.16*fromScreen);
        c=mix(.83*c,lining,.42+.58*ss(.012,.37,uv.w));
        // The inside of a mouth is flesh in the dark, never a black hole: a little red light comes back from it.
        c+=float3(.038,.0088,.0072)*(key+sky);
    }
    if(m==2&&uv.z< -5.5f&&uv.z> -6.5f){
        c=.421*c*uv.w+albedo*(.113*key+.12*sky+float3(.061,.036,.023))+.113*spec*uv.w;
    }
    if((materialGroup==0||materialGroup==2)&&m==5){
        float cap=ss(.018,.123,min(uv.x,1-uv.x));
        float translucence=fall((uv.y-.079)/.145);
        float3 enamel=albedo*(.486+.282*direct+.235*vis)*mix(float3(1,.944,.902),float3(.234,.33,.514),
#ifdef JF_STAGE
            0.f);
#else
            moon);
#endif
        if(abs(uv.z)>.7){
            float bounced=dot(key+.49*sky,float3(.273,.571,.156));
            float spread=ss(.34,.91,uv.w);
            float shine=.206+.794*ss(.006,.351,uv.y);
            float gain=1.084+min(.797f,.365f*bounced);
            enamel*=mix(gain,1.04,spread)*(.92+.08*shine);
            enamel+=albedo*sky*.187*(1-.77*spread);
            // Warm bounce from the lips and a softer shadow where
            // adjacent crowns meet under the top lip.
            enamel*=float3(1.061,.992,.928)*(.96+.04*shine);
            float rim=ss(.225,.059,uv.y);
            float middle=fall((uv.x-.484)/.32);
            float roll=ss(.046,.31,uv.y);
            float wet=fall((dot(N,normalize(L+V))-.994)/.026);
            // A thin blue-gray layer at the bite and warmer dentin
            // underneath it. The dark gap is geometry between crowns.
            enamel*=1-float3(.11,.198,.214)*roll;
            enamel+=albedo*key*wet*rim*(.057+.072*middle)*(.397+.603*vis);
            enamel*=1+float3(.031,.068,.091)*middle*rim;
            enamel*=1-.089*ss(.191,.013,min(uv.x,1-uv.x));
            enamel+=.027*key*albedo*(1-shine)*float3(1.,.61,.49);
            // One soft row: the lip shades the top of it, the cheeks shade its ends, and the lower teeth sit
            // further back in the mouth than the upper ones.
            enamel*=mix(float3(1),float3(.52,.43,.39),.72*ss(.36,.95,uv.w));
            enamel*=uv.z<0?float3(.60,.54,.50):float3(.93,.90,.86);
        }
        c=enamel*(.926+.074*cap)+.178*albedo*fromScreen;
        c+=enamel*float3(.021,.045,.063)*translucence;
        c+=albedo*spec*.32;
        if(abs(uv.z)>.7)c*=1-.417*ss(.09,.32,sky.b-key.r*.57)*ss(.77,.31,vis);
    }
    if(m==12){
        float on=p.x>2.4||(p.x< -2.53&&p.z<0)?1:lamp;
        if(p.x>1.65&&p.z< -1.67)on=ss(.012,.11,u.floor.openings.z);
        c=albedo*(.07+on*r+.32*dawn);
    }
    if(m==19)c=albedo*(uv.w*(1.54-.47*moon))+.04*spec;
#ifdef JF_STAGE
    if(m==0&&uv.z<-2.5f)c+=selfLit(uv,N,V,albedo);
#endif
    if((materialGroup==0||materialGroup==4)&&m==4&&f.rough<.6){
        // Transmission through the outer cuticle lifts the darker
        // side of a lock without flattening its narrow specular line.
        float across=ss(.07,.78,nv);
        float dark=ss(.127,.004,dot(c,float3(.25,.655,.095)));
        float open=.381+.619*vis;
        float3 scattered=sky*.636+key*(.207*open)+rim*.197;
        c+=scattered*float3(.001183,.00113,.00102)*dark*(.717+.283*across);
        c*=1.+float3(.128,.094,.078)*dark;
    }
    float3 n=float3(dot(N,u.right.xyz),dot(N,u.up.xyz),dot(N,u.back.xyz));
#ifdef JF_TAKE
    if(f.chart.x> -400.f){
        c=fillResponse(c,f,f.pos-u.center.xyz,meter);
        c=studioCoat(c,f,paint);
        c=grazingLight(c,f,meter,paint);
    }
#endif
    switch (int(u.motion.y)){
        case 1: c=n*.5+.5;break;
        case 2: c=float3(vis);break;
        case 3: c=powr(saturate(albedo),float3(1/2.2));break;
        case 4: c=float3(nd*.5+.5);break;
        case 5: c=float3(ss(210,4200,z),.76*ss(80,2160,z),ss(70,1470,z));break;
        case 6: c=mix(float3(.084,.693,.769),float3(.812,.38,.068),float(z>u.back.w))*
                     ss(.3,8,abs(1-u.back.w/z)*u.film.x*9/u.right.w);break;
    }
    // Depth is stored in millimetres in an RGBA16F buffer. An oblique
    // view through the open window reaches the sky beyond 65.504 m.
    // Two adjacent infinite depths would poison the bilateral filter
    // and spread through both diffusion passes. Keep that plane finite.
    return {half4(half3(c),half(min(z,64000.f))),half4(half3(n),half(room?-1.f:scatter))};
}

#include "water.metal"

// Integrate the blue gas flame and a rising plume only up to the first
// visible surface. The nozzle axis, velocity, and boil are tracked through
// the shutter, including the cross-grate move during the whistle.
inline float2 sphereRay(float3 from,float3 d,float r){
    float p=dot(d,from),q=p*p-dot(from,from)+r*r;
    if(q<=0)return 0;
    float w=sqrt(q);
    return float2(-p-w,-p+w);
}
inline float2 slab(float o,float v,float low,float high){
    float2 t=(float2(low,high)-o)/(v+1.e-9f);
    return float2(min(t.x,t.y),max(t.x,t.y));
}
void vapor(constant Params& u,float2 st,thread float4& image){
    if(u.jet.w<=0&&u.spout.w<=1.001)return;
    float2 xy=(st-.5)*float2(u.right.w,-u.up.w)-u.jitter.xy*float2(u.right.w,u.up.w)/u.film.xy;
    float3 ray=normalize(u.right.xyz*xy.x+u.up.xyz*xy.y-u.back.xyz*u.eye.w);
    float seconds=u.jitter.z;
    float stop=image.w/max(.001f,-dot(ray,u.back.xyz));
    float rnd=fract(dot(st*u.film.xy,float2(.06711056,.00583715))*52.982+u.jitter.w*.618034f);
    if(u.jet.w>.001){
        float3 from=u.eye.xyz-float3(1270,935,-1850);
        float2 seg=sphereRay(from,ray,123);
        float2 ht=slab(from.y,ray.y,-2,34);
        float low=max(max(seg.x,ht.x),1.f),high=min(min(seg.y,ht.y),stop);
        if(high>low){
            float stride=(high-low)/26;
            float3 flame=0;
            for(int i=0;i<26;i++){
                float3 p=from+ray*(low+(i+rnd)*stride);
                float h=p.y/23;
                float a=atan2(p.x,p.z);
                float f=cos(46*a+.81*h);
                float w=sin(seconds*24+13*a)*.5+.5*cos(seconds*17-7*a);
                float r=length(p.xz)-mix(84.f,103.f,h)-w*2.2*h;
                float face=fall(r/(3.97-1.29*h));
                float cone=ss(.13,.91,f)*ss(1.02+w*.19,.13,h);
                float haze=ss(1.42+w*.24,-.32,h)*fall(r/8);
                flame+=float3(.067,.368,1.62)*(.066*haze+face*cone*.257);
                flame+=float3(.186,.66,1.21)*face*cone*cone*.39;
                flame+=float3(.57,.181,.021)*ss(.69,1,w)*face*fall((h-.86)/.13)*.094;
            }
            image.xyz+=flame*stride*u.jet.w;
        }
    }
    float strength=saturate((u.spout.w-1)*.5);
    if(strength<.001)return;
    bool fresh=u.drift.w>.5;
    float3 from=u.eye.xyz-(fresh?u.drift.xyz:u.spout.xyz);
    float2 seg=sphereRay(from-float3(0,177,0),ray,336);
    float2 ht=slab(from.y,ray.y,-4,432);
    float low=max(max(seg.x,ht.x),1.f),high=min(min(seg.y,ht.y),stop);
    if(high<=low)return;
    float stride=(high-low)/40;
    float density=0;
    float2 axis=fresh?float2(-.6,.8):u.jet.xz;
    float2 across=float2(-axis.y,axis.x);
    for(int i=0;i<40;i++){
        float3 p=from+ray*(low+(i+rnd)*stride);
        float y=max(p.y,0.f),f=y/432.f;
        float kick=(1-exp(-y/66))*(63+66*strength);
        float2 center=fresh?axis*y*.071:axis*(kick+.053*y)+u.drift.xz*ss(0,136,y);
        float radius=fresh?12+.149*y:4.7+.186*y;
        float2 q=p.xz-center;
        if(dot(q,q)>sq(3.2*radius))continue;
        float tt=seconds*(1.2+.39*strength);
        float wobble=(y*.044-tt*6.62);
        center+=radius*(across*(.53*sin(.68*wobble)+.19*cos(wobble*1.58))
                       +axis*(.39*cos(.71*wobble-tt)+.22*sin(1.76*wobble)))*ss(0,47,y);
        float2 r=p.xz-center;
        float travel=y-seconds*212;
        float2 g=float2(dot(r,across)+travel*.335,travel-dot(r,axis)*.63)*.023;
        float billow=noise(g);
        float2 warp=float2(billow,noise(g.yx*.83+float2(6.8,4)))-.5;
        float2 shape=r/radius+warp*1.69;
        float a=noise(g*1.91+warp*1.36+tt);
        float b=noise(g*3.71+2.06*warp+2.75*a);
        float flow=exp(-dot(shape,shape)*1.21)*ss(.175,.81,.27*billow+.49*a+.24*b);
        float edge=exp(-dot(shape,shape)*.56)*.081;
        if(fresh){
            float fold=sin(.067*y-tt*3.61)+.33*cos(.138*y-tt*7.14);
            float veil=fall((dot(shape,axis)-.43*fold)/.187);
            flow*=.32+2.62*veil;
            edge*=.29;
            f=ss(0,236,y);
        }
        density+=(flow+edge)*ss(1,11,y)*sq(1-f)/(radius+2);
    }
    float opacity=1-exp(-density*stride*(.116+.56*strength)*ss(0,.25,strength)*(fresh?.55:1));
    float3 mist=mix(float3(.417,.524,.681),float3(.958,.894,.789),u.key.w);
    image.xyz=mix(image.xyz,mist+image.xyz*.21,opacity);
}


// Integrate a soft light volume up to the first opaque surface. Distances
// along a viewing ray are evaluated in units of the ellipsoid axes. A
// coat, cheek or chair can therefore cut the beam before the diffuser.
float airLight(float3 centre,float3 invSize,float3 from,float3 to){
    float3 d=to*invSize;
    float3 o=(from-centre)*invSize;
    float travel=max(.0001f,length(d));
    d/=travel;
    float nearest=-dot(o,d);
    float radius2=length_squared(o+d*nearest);
    float visible=ss(-1.42,1.42,nearest)-ss(-1.42,1.42,nearest-travel);
    return exp(-radius2)*visible;
}
void atmosphere(constant Params& u,float2 st,thread float4& image,depth2d<float> map){
    float2 xy=st-.5-u.jitter.xy/u.film.xy;
    float3 aim=(u.right.xyz*u.right.w*xy.x-u.up.xyz*u.up.w*xy.y)/u.eye.w-u.back.xyz;
    float3 to=aim*min(8.f,image.w*.001f);
    float3 from=u.eye.xyz*.001;
    float lamp=u.key.w,sun=u.keyRGB.w,dawn=u.rim.w;
    float glow=airLight(float3(0,1.74,0),float3(2.82,3.47,2.82),from,to);
    float shaft=airLight(float3(0,1.473,0),float3(1.64,1.95,1.64),from,to);
    float entry=airLight(float3(2.08,1.981,-.163),float3(2.17,2.32,2.26),from,to);
    float kitchen=airLight(float3(.83,1.378,-2.052),float3(1.272,3.34,2.51),from,to);
    float side=airLight(float3(2.137,1.42,3.32),float3(1.082,1.3,1.22),from,to);
    float glass=airLight(float3(-.731,1.577,-2.149),float3(.905,1.399,2.051),from,to);
    float3 warmth=float3(1,.604,.292)*(.064*glow+.018*shaft+.051*entry+.024*kitchen)*lamp;
    float3 blue=mix(float3(.0011,.0081,.029),float3(.051,.081,.114),dawn);
    float3 gold=float3(.108,.046,.008)*sun;
    image.xyz+=warmth+blue*(glass+.77*side)+gold*(glass+.29*side);
    // Integrate to the actual surface, clipped to the inside of the
    // sash. The moving silhouettes in the same depth map cut the air
    // as well as the table. The solar disc is a very small light.
    if(sun>.02){
        float low=0,high=1;
        if(to.z<-.0001)high=min(high,(-2.304-from.z)/to.z);
        if(to.z>.0001)low=max(low,(-2.304-from.z)/to.z);
        float3 q=throughWindow(from*1000);
        float3 dq=throughWindow((from+to)*1000)-q;
        for(int i=0;i<2;i++){
            float dc=abs(dq[i])<.00001?.00001:dq[i];
            float m=(.5-q[i])/dc;
            float w=(i==0?.403:.32)/abs(dc);
            low=max(low,m-w);high=min(high,m+w);
        }
        if(high>low){
            float forward=saturate(dot(normalize(aim),normalize(float3(-.47,.256,-1))));
            float phase=.43+2.62*powr(forward,5.f);
            float stride=(high-low)/15;
            float jitter=fract(.7548777*u.jitter.w+52.982*fract(dot(floor(st*u.film.xy),float2(.06711056,.00583715))));
            float sum=0;
            for(int i=0;i<15;i++){
                float3 a=q+dq*(low+(i+jitter)*stride);
                float d=map.sample(nearEdge,a.xy);
                sum+=ss(-.001,.0004,d-a.z)*ss(.021,.059,a.z);
            }
            image.xyz+=float3(.044,.023,.008)*sun*phase*sum*stride*length(to);
        }
    }
}

// The colour image keeps distance in half precision, which is 2 to 4 mm at arm's length and beyond: enough to draw contour lines round a
// leg. The depth buffer knows better. (The curtain call's runs the other way.)
float distanceAt(depth2d<float> buffer,float2 st,float rough){
    float q=buffer.sample(nearEdge,st),a=12/max(1-q,1.e-7f),b=12/max(q,1.e-7f),near=.5f+rough*.0022f;
    return abs(a-rough)<near?a:abs(b-rough)<near?b:rough;
}
kernel void scatter(texture2d<float,access::sample> src [[texture(0)]],
                    texture2d<float,access::sample> geom [[texture(1)]],
                    texture2d<half,access::write> out [[texture(2)]],
                    texture2d<float,access::sample> lightMap [[texture(3)]],
                    depth2d<float> solar [[texture(4)]],depth2d<float> buffer [[texture(5)]],
                    constant Params& u [[buffer(0)]],uint2 gid [[thread_position_in_grid]]){
    float2 st=(float2(gid)+.5)/u.film.xy;
    float4 a=src.read(gid);
    if(u.motion.y>0&&u.motion.y!=7){
        out.write(half4(half3(a.rgb),max(1.h,half(a.w))),gid);return;
    }
    if(a.w<=0){
        float3 backdrop=mix(float3(.063,.091,.161),float3(.019,.028,.052),st.y);
        float4 stage=float4(backdrop,6500);
        crystal(src,u,st,stage);
        vapor(u,st,stage);
#ifdef JF_STAGE
        stage=float4(0,0,0,9000);
        stageAir(u,st,stage);
#endif
        out.write(half4(stage),gid);return;
    }
    float4 geo=geom.read(gid);
    a.w=distanceAt(buffer,st,a.w);
    float pixel=a.w*u.right.w/(u.eye.w*u.film.x);
    float3 col=a.rgb,N=geo.xyz;
    float2 d=float2(.51,.86);
    float occ=0;
    float3 sum=col,ws=1;
    for(int i=0;i<24;i++){
        d=turn(d);
        float r=(i+.7)/24;
        float2 delta=d*(.7+42*r*r);
        float2 pos=st+delta/(u.film.xy*pixel);
        float4 s=src.sample(nearEdge,pos);
        float3 D=float3(delta*float2(1,-1),a.w-distanceAt(buffer,pos,s.w));
        float dist=length(D);
        occ+=saturate((dot(N,D)-.16-pixel*.4)/max(dist,.1f)-.08)*ss(58,6,dist);
        if(geo.w>0){
            float3 w=exp(-sq(dist)*float3(.036,.099,.198))*saturate(geom.sample(nearEdge,pos).w);
            ws+=w;sum+=s.xyz*w;
        }
    }
    col=mix(col,sum/ws,saturate(geo.w)*.59);
    if(u.motion.w>0){
        float pitch=round(u.film.x/lightMap.get_width());
        float2 coord=(st*u.film.xy+(pitch<2.5f?.5f:0.f))/(pitch*float2(lightMap.get_width(),lightMap.get_height()));
        float4 transfer=lightMap.sample(linearEdge,coord);
        float close=ss(42+32*pixel,5+pixel,abs(a.w-transfer.w));
        col*=mix(float3(1),transfer.rgb,close);
        if(u.motion.y==7){
            out.write(half4(half3(transfer.rgb*.775),half(a.w)),gid);
            return;
        }
    }
    col*=exp(-occ*((u.motion.w>0?.043:.071)*float3(.93,1,1.08)));
    a.xyz=col;
    crystal(src,u,st,a);
    vapor(u,st,a);
    if(u.motion.y==0&&u.floor.chair[0].w>0)atmosphere(u,st,a,solar);
#ifdef JF_STAGE
    if(u.motion.y==0)stageAir(u,st,a);
#endif
    out.write(half4(a),gid);
}
// The street models are miniatures. Keep the focus stop on the
// foreground action and expand only the circle of confusion in the
// distant miniature. A physical aperture change here would also soften
// the listener across the table.
float defocus(float amount,float focus,float z,float gate){
    float ratio=1-focus/z;
    float distant=ss(5060,12800,z)*ss(.59,.89,ratio);
    float plate=min(amount*2.61,max(amount,gate*.00871));
    return mix(amount,plate,distant)*ratio;
}
// For every 16 px square compute a conservative lower bound on the
// distance to anything that can send light into that square. Preserve
// the input half depth exactly, including at the edges of odd frames.
kernel void nearestDepth(texture2d<half,access::read> src [[texture(0)]],
                         texture2d<half,access::write> dst [[texture(1)]],
                         uint2 gid [[thread_position_in_grid]],uint2 tile [[threadgroup_position_in_grid]],
                         uint lane [[thread_index_in_simdgroup]],uint group [[simdgroup_index_in_threadgroup]],
                         uint groups [[simdgroups_per_threadgroup]]){
    threadgroup float nearest[256];
    uint2 p=min(gid,uint2(src.get_width(),src.get_height())-1);
    float v=simd_min(float(src.read(p).w));
    if(lane==0)nearest[group]=v;
    threadgroup_barrier(mem_flags::mem_threadgroup);
    if(group==0&&lane==0){
        for(uint k=1;k<groups;k++)v=min(v,nearest[k]);
        dst.write(half4(half(v)),tile);
    }
}
kernel void coverDepth(texture2d<half,access::read> src [[texture(0)]],
                       texture2d<half,access::write> dst [[texture(1)]],
                       uint2 gid [[thread_position_in_grid]]){
    // finish() limits the radius to 48 px, i.e. at most three tiles.
    int2 edge=int2(src.get_width(),src.get_height())-1;
    half z=65504.h;
    for(int y=-3;y<=3;y++)for(int x=-3;x<=3;x++){
        int2 tile=clamp(int2(gid)+int2(x,y),int2(0),edge);
        z=min(z,src.read(uint2(tile)).x);
    }
    dst.write(half4(z),gid);
}
// Thin-lens disc gather. Reject nearer occluders in the far pass and
// expand objects in front of the focus plane by their own circle of
// confusion. Rotate the sample pattern per subpixel, not with movie time.
kernel void finish(texture2d<float,access::sample> src [[texture(0)]],
                   texture2d<float,access::sample> geom [[texture(1)]],
                   texture2d<half,access::read_write> history [[texture(2)]],
                   texture2d<half,access::read> depths [[texture(3)]],
                   constant int& samples [[buffer(1)]],
                   constant Params& u [[buffer(0)]],uint2 gid [[thread_position_in_grid]]){
    float2 st=(float2(gid)+.5)/u.film.xy;
    float4 a=src.read(gid);
    float amount=u.film.z*u.film.x/u.right.w;
    float focus=u.back.w;
    float limit=clamp(u.film.x*.033f,10.f,48.f);
    float coc=defocus(amount,focus,a.w,u.film.x);
    float blur=min(abs(coc),limit);
    float phase=3.531*u.jitter.w;
    float2 first=float2(cos(phase),sin(phase));
    float3 col=a.xyz;
    if(blur>.49){
        float2 d=first;
        // Distribute the aperture over the whole shutter. Interleave
        // the radial strata as well as the angles to avoid repeating
        // the very same rings around a practical on every sub-frame.
        int taps=samples<14||blur>=29?52:blur>9?34:18;
        float radial=taps<52?.119+.68*fract(.371f+u.jitter.w*.61803398875f):.441;
        float k=.66*(float(taps)/52.f);col*=k;
        // For a near silhouette a thin strand can be narrower than
        // the aperture image. Estimate both partial coverage and the
        // colour visible through the unoccluded portion of the lens.
        // Reuse the same disc samples for both layers.
        float3 through=0;
        float area=0,clear=0;
        for(int i=0;i<taps;i++){
            d=turn(d);
            float2 delta=d*sqrt((i+radial)/taps)*blur;
            float4 s=src.sample(linearEdge,st+delta/u.film.xy);
            float tap=defocus(amount,focus,s.w,u.film.x);
            float weight=coc>0?ss(coc*.16,coc*.86,tap):ss(coc*.13,coc*.87,tap);
            float edge=delta.x*delta.x+delta.y*delta.y;
            float rr=edge/(blur*blur);
            float falloff=.94+.147*rr;
            if(a.w>5100)falloff+=.321*ss(.74,.98,rr);
            if(coc<-.78){
                float fraction=ss(.47*coc,.089*coc,tap);
                float visible=fraction*falloff;
                area+=visible;
                float nearCentre=visible/(.093+edge/(blur*blur));
                through+=s.xyz*nearCentre;
                clear+=nearCentre;
            }
            weight*=falloff;
            col+=s.xyz*weight;k+=weight;
        }
        col/=k;
        if(clear>.001){
            float open=ss(3.71,51.,area*(52.f/taps));
            col=mix(col,through/clear,open*ss(-.82,-3.71,coc));
        }
    }
    // Both smoothsteps below are exactly zero if even the nearest
    // tap cannot open the disc. Leave a guard for float roundoff.
    float zMin=depths.read(gid/16).x;
    float bound=min(limit,amount*(focus/max(.01f,zMin)-1));
    if(coc>-.84*limit&&amount>1.1&&bound>1.4&&bound+coc>1.42){
        float2 dir=first;
        float3 front=0;
        float count=0;
        for(int i=0;i<29;i++){
            dir=turn(dir);
            float q=(i+.35)/29;
            float r=limit*q;
            float4 tap=src.sample(nearEdge,st+dir*r/u.film.xy);
            float disc=min(limit,amount*(focus/tap.a-1));
            float weight=ss(r-.22,r+.67,disc)*ss(1.42,6.,disc)*ss(1.45,4.1,disc+coc);
            weight*=2.f*r*limit/(disc*disc+.68);
            count+=weight;front+=weight*tap.xyz;
        }
        float cover=ss(.043,.978,count/29.);
        col=mix(col,front/max(.001,count),cover);
    }
    if(u.jitter.w>0)col=mix(float3(history.read(gid).rgb),col,1.f/(1+u.jitter.w));
    history.write(half4(half3(col),1),gid);
}

kernel void downsample(texture2d<float,access::sample> src [[texture(0)]],
                       texture2d<half,access::write> target [[texture(1)]],
                       uint2 gid [[thread_position_in_grid]]){
    float2 st=(float2(gid)+.5)/float2(target.get_width(),target.get_height());
    float2 size=1.f/float2(src.get_width(),src.get_height());
    float3 col=0;
    for(int i=0;i<4;i++){
        float2 offset=float2((i&1)*2-1,(i>>1)*2-1);
        col+=src.sample(linearEdge,st+size*offset).xyz;
    }
    target.write(half4(half3(col*.25),1),gid);
}

// A wider lens halo around hot practicals. Work in linear light on
// the reduced image before the display curve. The two passes see only
// energy that entered the lens, so occluding a bulb kills its halo.
kernel void flare(texture2d<float,access::read> src [[texture(0)]],
                  texture2d<half,access::write> dst [[texture(1)]],
                  constant int& axis [[buffer(0)]],uint2 gid [[thread_position_in_grid]]){
    int2 size=int2(src.get_width(),src.get_height());
    int2 step=axis?int2(0,1):int2(1,0);
    float sigma=max(1.33f,.054f*max(size.x,size.y));
    int count=int(ceil(2.91f*sigma));
    float3 rgb=0;
    float denom=0;
    for(int j=-count;j<=count;j++){
        int2 pos=int2(gid)+j*step;
        float weight=exp(-.5f*sq(j/sigma));
        denom+=weight;
        if(any(pos<0)||any(pos>=size))continue;
        float3 tap=src.read(uint2(pos)).rgb;
        if(!axis){
            float energy=dot(tap,float3(.278,.643,.079));
            tap*=ss(.399,1.47,energy)*energy/(energy+.476);
        }
        rgb+=tap*weight;
    }
    dst.write(half4(half3(rgb/denom),1),gid);
}
float3 diffusion(texture2d<float> img,float2 st,float2 radius){
    float2 d=float2(.441,.897);
    float3 luminance=img.sample(linearEdge,st).rgb*1.28;
    float count=1.28;
    for(int i=0;i<18;i++){
        float t=(i+.54)/18;
        d=turn(d);
        float weight=exp(-t*t*2.32);
        float2 pos=st+d*t*radius;
        luminance+=img.sample(linearEdge,pos).xyz*weight;
        count+=weight;
    }
    return luminance/count;
}
float3 tone(float3 c){
    // Film curve in a slightly wider gamut. Desaturate only the very
    // brightest lamps and keep a little dye density down in the toe.
    c=max(c,0.f);
    float3 f=(c*(2.51*c+.036))/(c*(2.45*c+.61)+.153);
    float y=dot(f,float3(.224,.706,.07));
    f=mix(f,float3(y),.061+.19*ss(.62,1.05,y));
    f*=.79+.21*ss(.001,.041,y);
    float blacks=ss(.0004,.018,y);
    f=max(float3(.0),f-.000137*(1-blacks));
    f+=float3(.00025,.00031,.00045)*blacks*(1-ss(.006,.21,y));
    return powr(saturate(f),float3(1.f/2.2));
}
// The last step of the picture. Raise PRINT_LIGHT for a brighter film.
constant float PRINT_LIGHT=1.16,PRINT_CONTRAST=.34,PRINT_PIVOT=.36,PRINT_COLOUR=1.05;
kernel void grade(texture2d<float,access::sample> frame [[texture(0)]],
                  texture2d<float,access::sample> near [[texture(1)]],
                  texture2d<float,access::sample> far [[texture(2)]],
                  texture2d<float,access::sample> flareImage [[texture(3)]],
                  constant Params& u [[buffer(0)]],device uchar4* dst [[buffer(1)]],
                  device atomic_uint* fault [[buffer(2)]],
                  uint2 gid [[thread_position_in_grid]]){
    float2 st=(float2(gid)+.5)/u.film.xy;
    float3 col=frame.read(gid).rgb;
    if(u.motion.y>0){
        dst[gid.y*uint(u.film.x)+gid.x]=uchar4(uchar3(saturate(col)*255+.5),255);
        return;
    }
    float scale=max(u.film.x,u.film.y);
    float3 haze=diffusion(far,st,scale*.053/u.film.xy);
    float3 local=diffusion(near,st,scale*.0116/u.film.xy);
    float sun=u.keyRGB.w;
    float3 halation=.048*max(float3(0),haze-.32)*float3(1.7,.88,.46);
    // Retain the dark core of the pupil, the parting of the hair
    // and the occluded gap between the teeth. A large hot source
    // still produces a red halation at a dark boundary.
    float energy=dot(col,float3(.25,.67,.08));
    float film=.107+.273*ss(.00021,.0096,energy)+.62*ss(.004,.081,energy);
    col=col*(1.004-.069*film)+film*(local*.05+haze*(.024+.021*sun))+halation;
    if(u.floor.chair[0].w>0){
        float3 wisps=flareImage.sample(linearEdge,st).rgb;
        col+=wisps*float3(.115,.096,.087)*(.89-.442*sun);
    }
    float v=dot(st-.5,st-.5);
    // Inspect the actual bits before tone mapping. Fast-math is allowed
    // to assume ordered comparisons and isfinite() succeed.
    if(any((as_type<uint3>(col)&0x7f800000u)==0x7f800000u)){
        atomic_store_explicit(fault,1+gid.y*uint(u.film.x)+gid.x,memory_order_relaxed);
        return;
    }
    float3 rgb=tone(col*PRINT_LIGHT*u.film.w*(1-.49*v-.33*v*v));
    // Print contrast: deeper shadows, brighter faces, the middle held in place.
    float level=dot(rgb,float3(.224,.706,.07));
    float print=level+PRINT_CONTRAST*(level-PRINT_PIVOT)*4*level*(1-level);
    rgb*=print/max(level,.004);
    rgb=print+(rgb-print)*PRINT_COLOUR;
    float grain=hash(float2(gid)+fract(u.jitter.z*17.13)*664)-.5;
    rgb+=grain*.0118;
    rgb*=ss(.0,.052,u.film.w);
    dst[gid.y*uint(u.film.x)+gid.x]=uchar4(uchar3(saturate(rgb)*255+.5),255);
}
