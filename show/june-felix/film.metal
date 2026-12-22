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
            float trench=ss(61,41,x)*fall((y+(uv.z<1.5?55.2:uv.z<2.5?63.3:69))/6);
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
            float fl=fall(length(fract(grid)-offset)/(.051+.121*spot))*ss(.45,.91,spot);
            albedo*=1-float3(.34,.48,.49)*mask*fl;
            if(uv.z<2.5){
                float pixel=max(fwidth(st.x),fwidth(st.y));
                float spots=freckles(st,pixel,uv.z>1.5);
                albedo*=1-float3(.79,.94,.88)*spots;
                scatter*=1-.69*spots;
                surfaceOil*=1-.81*spots;
            }
            float blush=fall((x-42)/21)*fall((y+26)/13);
            albedo*=1+float3(.026,-.027,-.021)*blush;
            r-=.117*fall(x/16)*fall((y+33)/21);
            r-=.057*fall((x-37)/21)*fall((y+21)/14);
            if(uv.z<1.5){
                float lip=fall((y+55.2)/6)*fall(x/20.72);
                r-=.088*lip;
                albedo*=1+lip*(noise(float2(1.8*st.x,.27*y))-.5)*float3(.112,.094,.077);
            }
            if(uv.z>1.5&&uv.z<2.5){
                // The jaw catches light through a short, broken beard.
                // Bare skin separates the chin patch from the moustache.
                float speck=noise(st*.324)+.36*noise(st*.113);
                float angle=ss(144,105,abs(st.x));
                float chin=fall((x-6.74)/8.8)*ss(-75,-83,y);
                float patch=fall((uv.w-.39)/13.7)*fall((y+76.03)/1.89);
                float uneven=13.21*(speck-.73);
                float cheek=ss(-84,-99,y-.526*x-.414*(x-29)*ss(34,63,x)+uneven);
                float whiskers=ss(61.8,71,x)*ss(-19,-46,y+uneven);
                float jaw=max(cheek,whiskers);
                float top=y+53.317+7.416*powr(x/29.5,2.63);
                float moustache=ss(34.63,25.51,x)*fall((top-.39)/5.64)*(1-.346*fall(x/1.263));
                float growth=max(max(.912*jaw,.841*chin),max(patch,moustache));
                float slope=(.47+.24*ss(.81,.23,x/29.5))*sign(st.x);
                float whisker=noise(float2((st.x+y*slope)*.986+.26*speck,y*.264));
                float cluster=.53*noise(st*1.52)+.47*noise(st*.66);
                float flow=noise(float2(st.x*1.129-.27*y*sign(st.x),y*.319)+.67*speck);
                float grain=mix(.489*cluster+.511*flow,whisker,.846*moustache);
                float roots=noise(float2(.324*uv.w,.281*(y-.23*x))+.36*noise(st*.82));
                float tuft=ss(.29,.73,roots);
                // Rounded groups of follicles carry a cool shadow where
                // growth is short, with more space between the clusters
                // on the sides of the face and denser roots at the chin.
                float2 cells=float2(st.x*.238,(y-.133*x)*.193)+.41*speck;
                float2 at=floor(cells);
                float2 pos=float2(hash(at+41),hash(at+13))*.63+.186;
                float clump=fall(length((fract(cells)-pos)*float2(1.16,.832))/.338);
                float grains=1.23+.118*moustache;
                float density=saturate(.041+grains*(grain-.43)+.337*speck+.215*tuft+.434*clump);
                float bed=angle*growth;
                albedo*=1+.096*bed*float3(.16,.58,.73);
                albedo=mix(albedo,float3(.031,.016,.013),bed*density*(.365+.141*moustache));
                float patchwork=noise(float2(st.x*.129,(y+.16*x)*.163)+.161*tuft);
                albedo*=1-bed*(.046+.153*tuft+.216*patch+.137*chin+.239*clump);
                float light=fall((x-19.47)/7.816)*fall((y+80.36)/6.473);
                float mark=fall((x-8.44)/6.17)*fall((y+80.371)/8.962);
                float plane=ss(-58,-67,y)*ss(-81,-72,y)*ss(62,37,x);
                float groove=fall((y+75.084)/1.529)*ss(15.44,9,x);
                float divide=fall(x/1.296)*fall((y+53.68)/4.193);
                float bush=fall((x-3.721)/4.76)*fall((y+54.619)/3.42);
                albedo*=1+float3(.216,.152,.087)*light-.168*mark-.101*plane;
                albedo*=1-.264*groove+.316*divide-.123*bush;
                float thick=fall((x-9.64)/11.6)*fall((y+51.73)/3.48);
                float corner=fall((x-33.25)/7.92)*fall((y+58.04)/6.22);
                float chinRoll=fall((x-9.36)/6.4)*fall((y+83.33)/3.91);
                albedo*=1.-float3(.261,.217,.308)*thick-.213*corner+.326*chinRoll;
                albedo*=1.-.233*fall(x/4.67)*fall((y+54.3)/2.84);
                albedo*=1.+float3(.161,.109,.052)*fall((x-18.1)/8.14)*fall((y+57.26)/2.26);
                albedo*=1+(.224-.317*clump)*ss(16,5,x)*ss(-83,-92,y);
                albedo*=1+float3(.136,.198,.105)*ss(6,17,x)*fall((y+51)/6.47)*ss(32,22,x);
                albedo*=1+bed*((.723-.412*moustache)*(patchwork-.51)-.058*cheek);
                albedo*=1+float3(.131,.129,.097)*moustache*ss(.22,.63,growth);
                scatter*=1-.464*bed;
                r=min(.87f,r+.14*growth);
                surfaceOil*=1-.86*growth;
            }
        }
        if(m==1&&uv.z>.5&&uv.z<2.5){
            // Warmer, thin skin over the bridge and lower orbits. A
            // broad patch over the brow gives way to the cooler moving
            // eyelid and the reflected colour of the cheek.
            float x=abs(uv.w),y=uv.y;
            float male=step(1.5f,uv.z);
            float forehead=fall(x/46)*fall((y-39)/19);
            float brow=fall((x-32)/21)*fall((y-15)/10);
            float lid=fall((x-31)/20)*fall((y-4)/7);
            float trough=fall((x-32)/23)*fall((y+12)/10);
            float cheek=fall((x-44)/22)*fall((y+33)/15);
            float chin=fall(x/56)*ss(-62,-96,y);
            float noseY=y+(30.f+4.77*male);
            float under=fall((x-7)/12)*fall((noseY+7)/5.13);
            float top=fall(x/8.26)*fall((noseY-.41)/5.84);
            float nose=fall((x-(12.1+4.6*male))/5.71)*fall((noseY-1)/8.78);
            albedo*=1+(.191+.241*male)*forehead+(.214-.354*male)*brow
                     +(.256-.193*male)*lid+float3(.255,.316,.236)*trough
                     -(.098+.069*male)*cheek-.192*chin;
            albedo*=1+(.253-.061*male)*nose+(.32-.116*male)*under
                     -float3(.149,.169,.151)*top;
            float edge=fall((x-11.4-4.6*male)/8)*fall((noseY+1.5)/9.44);
            float column=fall(x/(5.84+male))*fall((noseY-12.61)/14);
            float bulb=fall(x/(13+male))*fall((noseY+3.11)/10.34);
            albedo*=1+float3(.091,.026,.014)*column
                      +male*float3(-.001,.129,.098)*bulb
                      -float3(.081,.096,.081)*edge*(1-male);
            surfaceOil*=1-.364*cheek-.108*bulb;
            r+=.019*bulb;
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
    float3 cool=mix(float3(.119,.312,.873),float3(.95,1.15,1.37),dawn);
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
            // Interlocking loops, with shoulders that pass under the next
            // row. The ribbed trim is cut cross-grain. Keep the soft nap
            // separate so the stitch frequency can fade at grazing angles.
            float knit=ss(8.5,1.9,length(footprint));
            float2 q=st/float2(5.28,4.86);
            float stripe=noise(st*float2(.183,.013))-.5;
            float pair=noise(st*float2(.159,.086))-.5;
            float purl=noise(st*float2(.052,.266))-.5;
            q+=float2(.046,.041)*float2(noise(q*.232),noise(q*.364+3));
            float x=fract(q.x)-.5;
            float z=q.y+.082*cos(6.283*q.x);
            float y=fract(z-.97*abs(x));
            float direction=sign(x);
            float d=abs(x)-.224-.086*sin(6.283*(z-.153));
            float stitch=fall(d/.138);
            float crown=ss(.25,.12,abs(x))*fall((y-.186)/.171);
            float trench=fall((abs(x)-.484)/.102)*fall((y-.72)/.29);
            float lane=cos(6.283*st.y/5.81);
            float line=ss(.56,.951,cos(2.81*st.x+.617*purl))*ss(.67,.164,lane);
            float yarn=mix(.73+.478*stitch+.346*crown-.182*trench+.071*cos(y*6.28),
                           .972+.163*lane+.048*cos(6.283*st.x/5.09)
                            +.112*line+.071*purl,uv.z);
            float twist=sin(6.283*(.68*st.x+st.y*(.97+direction*.25)));
            float wool=.089*twist+.239*nap+.078*fleck;
            // The raised knit carries slightly different lengths of
            // pale and oat yarn through each column of stitches.
            float flock=noise(st*.026);
            float tufts=ss(.81,.957,noise(st*.78+.39*nap));
            float filament=cos(6.283*(st.x+.137*stripe)/5.09);
            albedo*=1+(.13*stripe+.184*pair+.131*(flock-.51))*(1-.42*uv.z);
            albedo*=mix(float3(1.046,.986,.969),float3(1.058,1.04,1.023),uv.z);
            albedo+=detail*tufts*float3(.056,.046,.037);
            albedo*=1+(yarn-1)*knit+wool*detail+.062*fleck;
            float tu=mix(d*stitch*4.28*direction,.039*sin(st.x*2.52)+.078*filament,uv.z);
            float tv=mix(-.174*stitch*cos(6.28*z)+.082*sin(y*6.28),
                         .161*sin(6.283*st.y/5.81),uv.z);
            N=normalize(N+knit*(tu*tangent+tv*along)+detail*nap*.27*along);
            r+=.049*nap;
        }else{
            // Fade each thread before it is finer than the pixels, or it turns into rings.
            float diagonal=st.x*.72-st.y*.49,upright=st.x*1.8+st.y*.55;
            float twill=sin(6.28*diagonal)*ss(.46,.17,fwidth(diagonal));
            float warp=sin(6.28*upright)*ss(.46,.17,fwidth(upright));
            float age=noise(st*.021)-.5;
            float wash=noise(st*float2(.046,.0093))-.5;
            float stripe=noise(st*float2(.63,.119))-.5;
            float slub=noise(st*float2(.034,.42))-.5;
            albedo*=1+.115*fleck+detail*(.125*twill+.061*warp+.31*nap)+age*(m==7?.151:.053);
            if(m==7){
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
                float visible=ss(1.22,.24,fwidth(ridges));
                float weft=ss(.29,.68,yarn+.12*wave)*detail;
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
            N=normalize(N+detail*.038*(twill*tangent+warp*along));
        }
    }
    float nv=saturate(dot(N,V)),nd=dot(N,L);
    float3 key=u.keyRGB.xyz;
    float3 rim=u.rimRGB.xyz;
    float3 wrap=skin?float3(.399,.276,.197):float3(.065);
    float3 direct=saturate((nd+wrap)/(1+wrap));
    float3 shadow=skin?mix(float3(.257,.166,.114),float3(1),vis):float3(.055+.945*vis);
    float3 sky=u.skyRGB.xyz*(.72+.28*N.y);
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
        float coat=m==1&&uv.z<-.5?.58:1;
        float oral=m==1&&uv.z>.5&&uv.z<2.5?
            fall((uv.y+(uv.z<1.5?54.85:62.79))/8.33)*ss(41,23,abs(uv.w)):0;
        // Moist lips reflect the warm key, but the rolled-in edge and
        // corners are in shadow. A bare rim here reads as a bright speck.
        float corner=oral*ss(9,18,abs(uv.w));
        spec=spec/(1+spec*(.96*oral+2.72*corner));
        coat*=1-.624*corner;
        c+=coat*(spec*(m==2?.799:.57)+wrapSpec*key*vis*.261);
        c+=edgeScatter*(rim*(.111*side)+.051*sky);
        if(m==1&&uv.z>.5){
            float3 film=gloss(N,V,L,.413-.102*surfaceOil,float3(.033));
            float3 window=gloss(N,V,B,.39,float3(.024));
            float amount=surfaceOil*(.371+.578*surfaceOil);
            float3 highlights=film*key*vis+.375*window*rim;
            if(uv.z<2.5){
                // The two flanks of the nose catch a broad warm bounce.
                // Leave the narrow specular lobe on the bridge.
                float male=step(1.5f,uv.z);
                float y=uv.y+30+4.77*male;
                float x=abs(uv.w);
                float slope=fall((x-7)/12)*fall((y-4.2)/9.1);
                float soft=fall((dot(N,normalize(L+V))-.961)/.107);
                c+=slope*soft*key*(.014+.027*male)*(.43+.57*vis);
                float turn=fall((x-13.-3.3*male)/7.7)*fall((y+.31)/7.47);
                float returnLight=ss(.084,.61,1.-nv)*ss(-.21,.41,nd);
                c+=turn*key*(.014+.089*returnLight)*float3(1,.697,.47)*(.35+.65*vis);
                float cap=fall(x/14.6)*fall((y+3.)/6.3);
                c*=1+cap*mix(float3(.118,.051,.112),float3(.052,.104,.073),male);
                // The small alar lobule is a round surface: return a thin
                // luminous edge as it turns away from the camera and keep
                // the notch beneath it free of that reflection.
                float lightBand=fall((x-12.-4.3*male)/5.2)*fall((y-.51)/5.61);
                float ledge=fall((x-5.1-1.6*male)/6.6)*fall((y+5.2+male-.18*x)/2.74);
                float high=fall((dot(N,normalize(L+V))-.998)/.024)*ss(-.1,.81,nd);
                c+=lightBand*(.036*rim*side+.082*key*high)*(.49+.51*vis);
                c*=1-ledge*(.06+.08*male)*float3(.84,1,.77);
                amount*=1-.742*ledge;
                float broad=fall((x-8.3-1.84*male)/9.3)*fall((y+.36)/7.41);
                c*=1+broad*mix(float3(.163,.062,.084),float3(.028,-.131,-.162),male);
                float reflected=fall((x-3.7)/8.1)*fall((y-1.1)/7.8);
                c+=reflected*(.019+.027*soft)*key*float3(1,.62,.46)*ss(-.15,.89,nd)*(.35+.65*vis);
                float mottling=fall((y+4.1)/3.61)*fall((x-8.2)/6.34);
                c+=mottling*float3(.029,.021,.016)*lamp*edgeScatter;
                float arc=fall((x-13.-4.61*male)/5.91)*fall((y-.6)/6.48);
                c+=float3(.037,.021,.023)*arc*(.42*sky+.516*rim)*ss(.01,.69,side);
                // Reflection widens along the cartilaginous tip. The
                // reflected edge returns much less light in the fold,
                // especially when only the near nostril is visible.
                float facing=ss(-.32,.49,nd);
                float root=fall(x/5.7)*fall((y-9.)/12.1);
                float lobe=fall((x-10.6-2.19*male)/5.1)*fall((y-.5)/6.1);
                float ball=fall(x/7.6)*fall((y-1.39)/4.66);
                float groove=fall((x-14.7-3.3*male)/6.61)*fall((y+4.03)/2.74);
                c*=1 - lobe*mix(float3(.249,.379,.437),float3(-.116,-.222,-.166),male)*(1-facing)
                     - groove*mix(float3(.014,.039,.046),float3(.256,.277,.241),male)*facing;
                c+=key*(float3(.097,.061,.046)*ball*(1-.917*male)*(.26+.74*soft)
                        +float3(.034,.024,.016)*root)*(.15+.85*vis)*(.19+.81*facing);
                c+=sky*float3(.062,.048,.039)*ball*(1-.976*male)*(1-.72*facing);
                c*=1+root*float3(.101,.078,.103)*(.53+.47*facing)*(1-.6*male);
                float subnasal=fall(x/9.31)*fall((y+8.77)/5.23);
                c*=1-subnasal*float3(.016,.019,.042);
                float returnBase=fall((x-12.1)/11.3)*fall((y+11.8)/3.8);
                c+=returnBase*float3(.076,.064,.048)*key*(.31+.69*vis);
                float apex=fall(x/7.7)*fall((y-.437)/4);
                float lateral=fall((x-10.9-1.7*male)/7.)*fall((y+1.9)/4.8);
                c+=apex*float3(.014,.012,.012)*lamp*(1-.785*male);
                c*=1+groove*(1-facing)*float3(.03,.046,.017)
                     -apex*float3(.051,.071,.114);
                float tipLine=fall((y-1.81)/3.09)*fall((x-5.1)/6.2);
                float glowBand=fall((dot(N,normalize(L+V))-.986)/.021);
                c+=key*float3(.064,.051,.037)*tipLine*glowBand*vis;
                c*=1-lateral*float3(.147,.131,.116)*ss(.041,.83,nd);
                // A short highlight wraps across the rounded tip and
                // tapers toward the less reflective outside of the wing.
                float round=fall((dot(N,normalize(L+V))-1.)/.037);
                c+=float3(.073,.065,.061)*(ball+.269*root)*(1-.612*male)*round*key*vis;
                float spot=fall(x/9)*fall((y-3)/6.7);
                c+=key*float3(.06,.055,.046)*spot*soft*(.35+.65*vis);
                // The cool side of a cheek carries a little more of the
                // warmth of its neighbour than does the convex tip of
                // the nose. Fade the effect with the ambient light.
                float keySide=ss(-.18,.93,nd)*vis;
                float nose=fall(x/21)*fall((y+2)/12);
                float socket=fall((x-32)/26)*fall((uv.y-12)/19);
                float malar=fall((x-41)/27)*fall((uv.y+30)/16);
                float jaw=fall((x-30)/47)*fall((uv.y+66)/26);
                float grazing=powr(1-nv,1.38);
                float3 lit,fill;
                if(male>.5){
                    lit=float3(.132,.087,.089)+float3(.052,-.061,-.067)*nose
                        +float3(.009,.073,.058)*socket+float3(.097,.041,-.114)*malar;
                    fill=float3(-.082,-.046,.004)-float3(.024,.031,.114)*nose
                        +float3(.107,.046,-.047)*socket+float3(.236,.151,.028)*malar
                        +float3(.218,.158,.077)*jaw+float3(.072,.014,.006)*grazing;
                }else{
                    lit=float3(-.016,-.027,.014)+float3(.149,.177,.163)*nose
                        +float3(-.027,.013,.051)*socket-float3(.086,.108,.098)*malar;
                    fill=-float3(.061,.079,.102)+float3(.013,.064,.03)*nose
                        +float3(-.013,-.035,.0)*socket+float3(-.09,-.02,.041)*malar
                        +float3(.296,.237,.181)*grazing;
                }
                // A broad soft box reaches the orbital roof and the cheek
                // sooner than it reaches the receding plane of the jaw.
                float hairline=fall((uv.y-53)/18.6)*fall(x/51.9);
                float line=fall((uv.y+15)/11)*fall((x-39)/19);
                float plane=fall((uv.y+73)/16.6)*fall((x-37)/19);
                float chin=fall((uv.y+77)/22)*fall((x-14)/13);
                if(male>.5){
                    lit+=hairline*float3(.191,.132,.105)+line*float3(.153,.113,.123)
                         -plane*float3(.331,.303,.269)-chin*float3(.042,.083,.092);
                    fill+=hairline*float3(.073,.068,.086)-line*float3(.081,.092,.106)
                          +plane*float3(.029,.049,.047);
                }else{
                    lit+=hairline*float3(.189,.146,.115)+line*float3(.199,.177,.213)
                         +chin*float3(.187,.182,.173)+plane*float3(.046,.084,.074);
                    fill+=hairline*float3(.071,.046,.028)+line*float3(.044,.003,.022)
                          +float3(.043,.034,.022)*jaw;
                }
                float amountLit=ss(.02,.54,dot(key+sky,float3(.235,.637,.128)));
                c*=1+mix(fill,lit,keySide)*amountLit*ss(76,48,x);
                // The shadow of the returning wing narrows at the
                // edge of the nostril. Keep sky and glints out of the
                // recess, but let a little red light pass through skin.
                float cavity=saturate((1+male-uv.z)*4);
                float portal=fall((x-7.01-3.36*male)/6.08)*fall((y+6.3)/3.74);
                c*=1-cavity*mix(float3(.496,.684,.756),float3(.541,.642,.737),portal);
                amount*=1-.87*cavity;
                scatter*=1-.68*cavity;
                float cartilage=fall((x-11.7-4.32*male)/3.97)*fall((y+.96)/6.4);
                c+=cartilage*(.017*sky+.036*key*(.39+.61*vis))*float3(1,.787,.617);
                float septum=fall((y+8.3)/4)*fall(x/13.7);
                c*=1-septum*mix(float3(.117,.093,.089),float3(.43,.394,.387),male);
                float ala=fall((x-15.44-3.88*male)/4.11)*fall((y+.37)/6.1);
                c*=1-ala*(.083+.167*male)*ss(.37,-.12,nd);
                float returnLip=fall((y+12.69)/4.19)*fall((x-9.)/12);
                c*=1-returnLip*float3(.361,.473,.424)*male;
                float underCut=fall((x-9.12)/5.71)*fall((y+7.3)/2.91);
                c*=1-(1-cavity)*underCut*float3(.102,.079,.086);
                // The tip is matte on the plane facing the floor.
                float lowerTip=fall(x/9.26)*fall((y+3.41)/4.68);
                float floorTurn=ss(.234,-.364,N.y);
                float point=fall((y-1.41)/5.16)*fall(x/7.63);
                c*=1-float3(.089,.153,.192)*point
                    -(float3(.131,.101,.138)+male*float3(.143,.084,.056))*lowerTip*floorTurn;
                float rimLight=ss(.61,.06,nv)*ss(-.31,.37,nd);
                c+=key*float3(.071,.06,.053)*(.371+.629*vis)*(point+.53*cartilage)*rimLight;
                float ridgeBand=fall((y+1.1)/8.13)*fall((x-9.4-2.76*male)/6.14);
                c+=key*float3(.018,.011,.007)*ridgeBand*ss(-.36,.894,nv);
                // A short, bright reflection traces the exposed plane of
                // the dorsum. It breaks at the two return folds, where
                // the narrow margin of cartilage shades the opening.
                float strip=fall((x-3.7-.12*y)/4.7)*fall((y-7.8)/12.4);
                float shoulder=fall((x-8.6-3.31*male)/3.68)*fall((y-.47)/4.38);
                float glint=fall((dot(N,normalize(V+L))-.993)/.017);
                float light=ss(-.24,.43,nd)*(.46+.54*vis);
                float specular=(.074*strip+.162*shoulder+.067*ball)*glint*(1-.49*male);
                c+=key*float3(1,.937,.862)*light*specular;
                float wingCatch=ss(.086,.59,1-nv)*(.36+.64*facing)*(.64+.36*vis);
                c+=shoulder*wingCatch*(.141*key+.057*sky)*float3(1,.944,.834);
                float slopeLine=fall((x-10.61-2.86*male)/6.7)*fall((y+4.46-.23*(x-8.))/2.26);
                c+=slopeLine*(1.-cavity)*light*key*float3(.026,.017,.009);
                float dark=fall((x-8.33-1.86*male)/5.11)*fall((y+6.59)/4.33);
                c*=1.-cavity*float3(.109,.383,.423)*dark;
                // Light scatters through the narrow rim, but only the
                // deeper wall sees the floor of the aperture. Compress
                // the return on the lit side to avoid a vermilion edge.
                float recess=cavity*max(dark,.91*portal);
                float red=ss(.058,.245,c.r);
                c*=1+recess*mix(float3(-.102,-.953,-.981),float3(.317,-.947,-1.089),male);
                c*=1.-recess*red*float3(.746,.471,.37);
                c+=(.047*key+.041*sky)*float3(1,.004,.002)*recess*(1.-red);
                float edgePlane=fall((y+4.49-.28*(x-9.3))/1.84)*fall((x-9.82)/8.13);
                c+=edgePlane*(1-cavity)*(.009*sky+.027*key*light)*float3(1,.824,.609);
                float rootEdge=fall((x-2.47)/2.03)*fall((y+10.5)/5.38);
                c*=1.-male*float3(.16,.221,.23)*rootEdge;
                c*=1.+float3(.163,.13,.113)*ss(.33,.773,facing)*ledge*(1.-cavity);
                amount*=1-(.63+.21*male)*point;
                float philtrum=fall(uv.w/7)*fall((uv.y+50.3+7.8*male)/6.8);
                amount*=1-.637*philtrum;
                float seal=fall((uv.y+55+7.87*male)/2.41)*ss(27.,15.,x);
                float lower=fall((uv.y+58.09+8.1*male)/1.086)*ss(19.,5.,x);
                float bow=fall((uv.y+50.14+7.74*male)/1.482)*ss(25.,11.,x);
                c*=1+float3(.017,.052,.061)*seal;
                c+=float3(.032,.019,.013)*(bow+.79*lower)*(sky+.61*key*(.39+.61*vis));
                c+=lower*float3(.041,.027,.021)*fall((x-4)/7.3)*lamp;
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
        float fuzz=powr(1-nv,3.5f)*.31f;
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
    }else if((materialGroup==0||materialGroup==4)&&m==4){
        // Fibre direction from the longitudinal parameter, with shifted
        // primary and secondary lobes and fine breakup across each lock.
        float3 T=normalize(float3(uv.zw,f.tz));
        // Dark hair returns the window as a cool grey sheen. Taking its full
        // saturation makes the back of a head look dyed blue.
        float3 luma=float3(.2126,.7152,.0722);
        rim=mix(float3(dot(rim,luma)),rim,.3)*.86;
        sky=mix(float3(dot(sky,luma)),sky,.5);
        // The guide index occupies whole repeats of the longitudinal
        // chart. Each section keeps a separate specular response.
        int comb=max(0,int(floor((uv.x+4.f)/64.f)));
        float azimuth=(uv.x-64.f*comb)*97.f;
        float3 absorption=0;
        if(f.chart.y>.0001&&!room){
            bool him=(comb>=5&&comb<=10)||comb==17||comb==18||comb==20;
            float3 untreated=f.chart.y*(him?float3(1,34./47.,28./47.):float3(1,29./39.,27./39.));
            absorption=(f.color/untreated-1.)*(1./.207);
            albedo=powr(untreated,float3(2.2));
        }
        int cut=comb;
        if(comb>=13)comb=comb==21?2:comb==20?6:comb==19?6:comb==13?2:comb==14?3:comb==17?5:comb==18?8:0;
        bool nape=comb==9,hook=comb==10,outerLoop=comb==11||comb==12,lowLoop=comb==12;
        if(outerLoop)comb=1;
        if(nape)comb=0;
        if(hook)comb=7;
        float2 st=float2(azimuth+.53*sin(uv.y*5.78+.093*azimuth),uv.y*2.08);
        float broad=noise(st*float2(.156,.41));
        float streak=noise(st*float2(.49,.864));
        float fine=noise(st*float2(1.7,1.37));
        float coverage=ss(2.14,.331,fwidth(st.x));
        float strand=mix(.52,fine,coverage);
        float dye=.486+.322*broad+.237*streak+.469*strand;
        T=normalize(T+.079*N*(broad-.34)+.055*N*(streak-.5));
        float3 A=normalize(L+V),C=normalize(B+V);
        float tilt=.092*(.21+broad)+.072*(strand-.53);
        float hot=fall((dot(T,A)+tilt)/.169)*(.173+.827*saturate(dot(N,A)));
        float back=fall((dot(T,C)-.072)/.223)*(.27+.73*saturate(dot(N,C)));
        float secondary=fall((dot(T,A)-.28)/.25);
        float3 brown=float3(.99,.793,.624);
        float strength=.528+.68*streak+.49*strand;
        if(f.chart.y>.0001&&!room){
            strand=.5+.689*(strand-.5);
            streak=.5+.922*(streak-.5);
            strength=.837+.41*streak+.217*strand;
        }
        c=albedo*(.48*sky+direct*shadow*key+.32*rim*edge);
        c+=key*(.062*hot*brown+.019*secondary*float3(.91,.51,.38))*(.128+.872*vis)*strength;
        c+=rim*(.157*back+.093*edge)*(.165+.835*saturate(dot(N,B)))*strength;
        c*=dye*(.52+.54*strand+.38*streak);
        c+=edge*sky*.038;
        if(f.rough<=.47){
            // Narrow bright ribbons over a dark diffuse ground. Keep the
            // colour in the scattering lobe and the reflection nearly
            // neutral. Fine hairs cross the bands on the wider bundles.
            float seam=ss(.257,.427,f.rough);
            float grouped=noise(float2(st.x*.083f,st.y*.591f));
            float wrap=.37+.63*saturate(dot(N,A));
            float coarse=.567*grouped+.433*noise(float2(st.x*.041,st.y*.418));
            float offset=.078*(coarse-.51)+.045*(strand-.52);
            float slope=dot(T,A)+.077+offset;
            float shimmer=fall(slope/.141)*wrap;
            float keySpec=comb==2?.436:comb==3?.797:comb==5?.638:comb==7?.571:.861;
            float highSpec=comb==0?.361:comb==2?.591:comb==7?.41:comb==8?.493:.919;
            // Diffuse pigment varies along a bundle much less than the
            // two narrow reflections that follow individual fibres.
            float grouping=.723+.511*ss(.27,.72,coarse)+.078*(streak-.5);
            float line=fall((dot(T,C)-.047)/.141)*saturate(.39+.61*dot(N,C));
            float base=ss(.001,.181,uv.y);
            float weight=(.071+.929*seam)*(.494+.468*grouped+.337*strand)
                       *(.48+.52*ss(1,.736,uv.y))*(.53+.47*base);
            float haze=.027*fall((slope-.219)/.228);
            c*=.078+.32*seam+.071*grouped;
            c+=weight*key*keySpec*(.167*shimmer*float3(1,.985,.937)+haze*float3(.982,.766,.577))*(.063+.937*vis);
            // A smaller light image crosses the broader amber band.
            float stripe=fall((slope+.023)/.044)*ss(.472,.711,coarse);
            c+=weight*key*.051*stripe*vis*wrap*keySpec;
            c+=weight*rim*line*.283*(.328+.672*saturate(dot(N,B)));
            // A broad ceiling reflection bends with the locks even on
            // the side away from the key. Offset the light scattered
            // inside the fibres from the sharper cuticle reflection.
            float3 up=normalize(V+float3(.03,1.24,-.34));
            float lift=ss(-.56,.63,N.y);
            float ribbon=dot(T,up)+.079+.064*(grouped-.5);
            float peak=fall(ribbon/.127)*(.41+.59*lift);
            float through=fall((ribbon-.314)/.268)*lift;
            float3 ceiling=.58*sky+.343*key*float3(1.,.965,.908)+.117*rim;
            float glancing=(.34+.66*powr(1-nv,1.73f));
            float glimmer=.106+.253*glancing;
            c+=weight*ceiling*(peak*glimmer*highSpec+through*float3(.031,.018,.012));
            float ribbon2=fall((ribbon-.29-.078*(coarse-.5))/.171)*lift;
            float3 transmission=key*float3(.941,.619,.446)*(.57+.43*vis)+sky*.46;
            float gain=comb==1?.083:comb==5?.094:comb==8?.058:.012;
            c+=gain*weight*ribbon2*grouping*transmission;
            // Accumulate a cool band at a grazing angle over the turns
            // nearest the window. Preserve the dark groove at each part.
            float edgeWidth=fall((dot(T,C)-.092)/.279);
            float facing=.139+.861*saturate(dot(N,B)*.963+.184);
            c+=weight*facing*glancing*(.069+.248*edgeWidth)*(.75*sky+.643*rim);
            // Light bending through a curved bundle leaves a finer,
            // offset band on the side opposite its main reflection.
            float tip=ss(.49,.948,uv.y);
            float gather=dot(N,L);
            float az=ss(-.18,.73,gather);
            float across=dot(T,A)-.142+.14*(grouped-.51)+.061*(broad-.42);
            float gold=fall(across/.089)*(.27+.73*az);
            float blade=fall((dot(T,C)+.13)/.124);
            float open=ss(-.02,.59,N.y+.44*gather+.12*tip);
            float grazed=ss(.581,.896,glancing+.41*open);
            c+=weight*(.23+.77*vis)*gold*key*float3(.076,.066,.052);
            c+=weight*grazed*(.037+.116*blade)*(rim*.53+ceiling*.481)*(.42+.58*open);
            c*=grouping;
            if(comb==0){
                // Cooler long, nearly tangential streaks run over the
                // gathered sections behind the ear nearest the window.
                float width=fall((dot(T,C)-.119)/.223);
                float diffuse=ss(-.21,.76,dot(N,B));
                float haze=glancing*(.251+.749*diffuse)*weight;
                c+=haze*(.07+.25*width)*(rim*.74+sky*.36)*float3(.723,.919,.961);
            }
            if(comb==1){
                c*=float3(1.214,1.157,1.132);
                c+=weight*float3(.077,.052,.041)*ceiling*(.24+.76*lift)*ss(.32,.87,uv.y);
            }else if(comb==2){
                c*=mix(float3(.891,.822,.897),float3(1.093,.932,.945),base);
                c+=weight*key*float3(.012,.006,.002)*ss(.124,.72,gather)*(.67+.33*vis);
                c*=float3(.768,.81,.878);
                float arch=fall((uv.y-.259)/.217)*(.43+.57*lift);
                c+=weight*ceiling*arch*float3(.049,.052,.046)*grouping;
            }else if(comb==3||comb==4){
                // Light through the separated fringe, warm along the
                // edge closest to the cheek. The ends are finer still.
                float turn=ss(-.51,.53,dot(N,A)+.22*open);
                float shine=ss(.286,.691,uv.y);
                c*=comb==3?float3(1.056,1.113,1.082):float3(1.096,1.094,1.104);
                if(comb==3){
                    float bend=fall((uv.y-.287)/.144)*ss(-.18,.85,N.y+.26*gather);
                    float sheen=fall((dot(T,A)-.07)/.108)*(.35+.65*vis);
                    c+=weight*bend*ceiling*(.092+.26*peak+.144*sheen)*float3(.941,.903,.811);
                }
                float3 bounce=.76*key+.88*sky;
                c+=bounce*turn*(.28+.72*shine)*grouping*(.26+.74*seam)*(.53+.47*vis)
                    *float3(.048,.016,.011);
            }else if(comb==5){
                c*=float3(1.043,1.026,1.049);
            }else if(comb==6||comb==7){
                c*=float3(.841,.741,.702)*(.876+.124*open);
                float forward=ss(-.6,.718,dot(N,A))*weight;
                float ring=ss(.134,.354,uv.y)*ss(.83,.61,uv.y);
                c+=forward*ceiling*ring*(.039*shimmer+.077*peak+.034*through);
            }else if(comb==8){
                c*=float3(.844,.827,.84);
                c+=weight*peak*ceiling*float3(.092,.086,.071);
                c+=weight*glancing*line*rim*.13;
            }
            // The brightest line crosses the lock, while the dark
            // band at its base runs along it. Use the azimuth on the
            // transported frame so the highlight rolls with the hair.
            float strandEdge=ss(.51,.78,coarse+.137*(strand-.5));
            float throughBand=ss(.28,.61,uv.y)*ss(.92,.75,uv.y);
            float rake=fall((dot(T,up)-.096)/.27);
            if(comb>=2&&comb<=3){
                float dark=.267*throughBand*(1-.384*lift);
                c*=1-dark;
                float crossing=fall((uv.y-.24+.038*coarse)/.151)*lift;
                float gold=fall((dot(T,A)-.087+.091*(coarse-.51))/.121);
                c+=(.041+.263*strandEdge)*crossing*weight*ceiling*(.421+.68*rake);
                c+=weight*key*float3(.075,.033,.021)*gold*throughBand*strandEdge*vis;
            }else if(comb==5||comb==6||comb==7||comb==8){
                float arch=ss(.36,.75,uv.y)*(.37+.63*lift);
                float gold=fall((dot(T,A)-.028-.084*(coarse-.46))/.186);
                float left=ss(-.29,.52,dot(N,A))*ss(-.33,.51,dot(N,L));
                c+=weight*key*float3(.046,.039,.031)*gold*(.231+.769*vis)*left*(.49+strandEdge);
                c+=weight*ceiling*arch*(.016+.096*strandEdge)*rake*float3(1,.85,.624);
                c*=1.-.162*throughBand*(1.-lift);
            }else if(comb==0){
                float head=ss(.1,.51,N.y+.43*dot(N,B));
                float breeze=fall((dot(T,C)+.16+.139*coarse)/.184);
                c+=weight*(.042+.076*strandEdge)*breeze*head*rim*float3(.669,.867,.982);
            }
            // The broad colour beneath the glints changes with the
            // direction of the comb. Calibrate sun, window and overhead
            // responses separately so the reflections travel with a turn.
            float upLight=ss(-.16,.86,N.y);
            float acrossKey=ss(.06,.82,dot(N,L));
            float atWindow=ss(.153,.873,dot(N,B));
            float front=ss(.51,.893,nv);
            float lower=ss(.247,.861,uv.y);
            float above=fall((dot(T,up)+.079)/.281)*upLight;
            float band=fall((dot(T,A)+.087)/.272)*acrossKey;
            float3 factor=1;
            if(comb==0&&!nape){
                factor=float3(.80,.785,.79)*(1.16-.32*upLight+.116*lower-.18*above);
                // A cool edge reappears beyond the ear, broken up by
                // the individual flyaways that climb to the tie.
                float curve=fall((dot(T,C)-.396)/.183);
                float spill=(.36+.64*atWindow)*(.11+.89*glancing);
                c+=weight*(.038+.187*curve)*spill*(.49*sky+.71*rim)*float3(.84,.92,1.0);
            }else if(nape){
                factor=float3(.936,.891,.931)*(1.17-.26*front+.19*throughBand-.21*band-.146*acrossKey);
                float open=ss(-.01,.62,dot(N,B)+.09);
                c+=weight*glancing*(.169+.24*blade)*rim*open;
            }else if(comb==1){
                factor=float3(.841,.823,.778)*(1.192+.31*atWindow-.26*upLight-.182*front-.22*lower-.191*band);
                float side=glancing*fall((dot(T,C)+.057)/.256);
                c+=weight*(.034*line+.21*side)*rim;
            }else if(comb==2){
                factor=float3(.831,.817,.816)*(1.023-.227*upLight+.304*throughBand-.143*above-.097*band);
                factor+=float3(.12,-.041,-.13)*(acrossKey-.5);
                float ice=ss(-.01,.42,dot(N,B))*glancing*ss(.52,.97,abs(T.y));
                c+=ice*weight*(rim+.49*sky)*float3(.023,.071,.126);
            }else if(comb==3){
                factor=float3(1.064,.881,.779)*(1.16-.217*upLight-.273*above+.12*front-.163*throughBand);
            }else if(comb==4){
                factor=float3(.763,.719,.769)*(1.13-.14*acrossKey-.23*throughBand-.211*band-.113*lower);
            }else if(comb==5){
                factor=float3(1.037,.755,.678)*(.571+.662*upLight+.367*lower-.166*front-.255*band);
                float flash=fall((dot(T,up)-.38)/.214)*upLight;
                c+=weight*ceiling*flash*float3(.132,.111,.079);
            }else if(comb==6){
                factor=float3(.781,.683,.712)*(1.141+.121*atWindow-.238*front-.16*lower-.364*band-.161*throughBand);
            }else if(comb==7){
                factor=float3(.666,.621,.63)*(1.016-.391*acrossKey+.264*atWindow+.211*lower-.29*band-.187*above);
                // A separate lobe rolls down the two narrow forward
                // hooks. Let it travel past the root before separating.
                float hookBand=fall((uv.y-.292-.084*dot(T,A))/.139);
                float line=fall((dot(T,C)-.071)/.218);
                c+=weight*(.164*line+.061)*rim*ss(-.25,.96,dot(N,B));
                if(hook){
                    float arch=ss(-.21,.71,dot(N,up));
                    float ridge=fall((uv.y-.249-.067*dot(T,A))/.111)*arch;
                    c+=weight*(.221*hookBand+.061*line+.28*ridge)*ceiling*float3(1,.971,.877);
                    c+=weight*(.046+.068*arch)*ss(.53,.91,uv.y)*sky;
                }
            }else if(comb==8){
                factor=float3(.946,.756,.721)*(1.17+.18*acrossKey+.13*atWindow-.216*upLight-.17*front-.39*above-.204*throughBand);
                float glint=fall((dot(T,up)-.387)/.251)*upLight;
                c+=weight*ceiling*glint*float3(.125,.098,.063);
            }
            c*=max(factor,float3(.23));
            // The tangential light on the lifted parting is broader
            // than on the tips. Carry it around the outside of the curl.
            float strip=ss(.29,.77,seam)*(.36+.64*weight);
            float arc=fall((dot(T,up)+.211)/.295);
            float turn=ss(-.169,.634,dot(N,up));
            if(comb==0&&!nape){
                float upstroke=fall((uv.y-.47)/.279);
                float combed=fall((dot(T,C)+.172-.138*(coarse-.42))/.171);
                float streak=fall((dot(T,A)+.311-.14*(coarse-.473))/.23);
                float turn=ss(.03,.72,dot(N,B));
                c*=float3(.94,.94,.945);
                c+=strip*turn*upstroke*(.081+.16*combed+.06*streak)*(.76*rim+.47*sky)*float3(.85,.91,.98);
            }
            if(comb==2||comb==3){
                float head=ss(.23,.69,N.y+.42*dot(N,A));
                float wave=fall((uv.y-.287-.101*dot(T,up))/.183);
                float lift=ss(-.14,.61,dot(N,L));
                c+=strip*wave*head*(.038+.099*arc)*(.461*ceiling+.21*key*lift)*float3(1,.869,.759);
                float skySlip=fall((dot(T,C)+.08)/.427);
                c+=strip*skySlip*glancing*.146*ss(.18,.81,dot(N,B))*rim*float3(.67,.862,1.04);
            }else if(comb==6){
                c*=mix(float3(.93,.92,.94),float3(.70,.72,.76),ss(.091,.244,uv.y)*ss(.94,.53,uv.y));
                c+=.051*strip*turn*arc*ceiling;
            }else if(comb==5||comb==8){
                float arch=fall((uv.y-.472)/.168)*fall((dot(T,up)+.026)/.388);
                c+=strip*arch*(.007+.026*turn)*ceiling*float3(.917,.852,.711);
            }
            if(cut==13||cut==14){
                // Bright parting, followed by the soft shadow cast by
                // the heavy bank as the individual ends reach her brow.
                float root=fall((uv.y-.277+.051*dot(T,A))/.158);
                float round=fall((uv.y-.316+.038*dot(T,up))/.142);
                float sparkle=fall((dot(T,A)+.14)/.23);
                float amber=ss(-.13,.437,dot(N,L));
                c*=mix(float3(.88,.971,1),float3(1.14,1.08,.954),amber);
                c*=cut==13?.768:.659;
                c+=strip*(.033+.134*strandEdge)*(.416*root+.68*round)*ceiling*float3(.974,.847,.742);
                c+=weight*root*(.033+.069*sparkle+.023*line)*key*(.47+.53*vis);
                float sheen=fall((dot(T,up)+.21)/.17);
                c+=root*strip*(.041+.104*sheen)*ss(-.08,.641,dot(N,up))*ceiling;
                float toe=ss(.47,.81,uv.y)*ss(1,.933,uv.y);
                float shine=fall((dot(T,A)-.086)/.297)*ss(-.18,.59,dot(N,L));
                c+=strip*toe*(.014+.033*sheen+.091*shine)
                   *(.56*key+.19*ceiling)*(.35+.65*vis)*float3(1,.61,.449);
            }else if(cut==15){
                float combed=fall((uv.y-.471+.057*dot(T,C))/.242);
                float arc=fall((dot(T,up)+.21-.19*(coarse-.53))/.204);
                c*=.81;
                c+=strip*combed*(.058+.113*arc+.056*strandEdge)*(.51*rim+.37*sky)*float3(.378,.691,1.041);
            }else if(cut==16){
                float part=fall((uv.y-.36+.066*dot(T,A))/.269);
                float light=ss(-.13,.76,dot(N,L));
                float turn=ss(-.51,.64,dot(N,A));
                float fresnel=ss(.067,.42,1.-nv);
                float angle=fall((dot(T,A)+.081)/.346);
                float power=.016+.047*light+.032*turn+.056*strandEdge+.041*angle;
                float shade=.34+.66*ss(.023,.89,vis);
                c+=strip*part*power*(.682*key+.41*ceiling)*(.59+.42*fresnel)*shade*float3(1,.617,.491);
            }
            if(cut==17||cut==18){
                float crown=ss(-.17,.67,N.y);
                float band=fall((uv.y+.061*dot(T,A)-.462)/.148);
                float ridges=fall((dot(T,up)-.226+.136*coarse)/.321);
                float flash=ss(-.139,.68,dot(N,L))*(.61+.39*vis);
                float spill=fall((dot(T,C)+.041)/.19);
                c*=cut==17?float3(.754,.724,.687):float3(.562,.537,.53);
                c+=weight*band*(.044+.081*ridges+.097*strandEdge)*(.36+.64*flash)*ceiling*float3(.979,.917,.811);
                c+=strip*spill*(.033+.095*crown)*(.14*sky+.47*rim);
                if(cut==17)c*=1-.312*fall((uv.y-.469)/.122)*ss(.033,.12,dot(c,float3(.23,.61,.16)));
                if(cut==18){
                    c*=1-.281*fall((uv.y-.421)/.191);
                    float sweep=fall((uv.y-.344-.098*dot(T,A))/.204);
                    float edge=ss(.41,.863,seam)*(.31+.69*ss(-.354,.427,dot(N,A)));
                    c+=weight*edge*sweep*(.011+.056*strandEdge+.041*ridges)
                        *(.41*key+.46*ceiling)*(.19+.81*vis)*float3(.984,.863,.739);
                    float polish=fall((dot(T,up)-.271)/.31)*ss(.192,.83,dot(N,A));
                    c+=strip*polish*sweep*.049*(.62*ceiling+.29*key);
                }
            }
            if(outerLoop){
                // The stepped arcs of the roll see the skylight at
                // different inclinations. The tips fall below the elastic.
                float skySide=ss(-.34,.49,dot(N,B)-.24*dot(N,L));
                float facing=ss(-.31,.47,dot(N,L));
                float band=fall((uv.y-.257-.059*dot(T,up))/.143);
                float glint=fall((dot(T,C)+.212)/.273);
                float depths=ss(.52,.109,uv.y);
                float cover=ss(.041,.21,uv.y)*ss(.68,.35,uv.y);
                c*=.51+.58*cover;
                c+=strip*(.043+.138*glint+.069*line)*(.29+.817*depths)*skySide
                        *(.78*rim+.31*sky)*float3(.41,.71,1.041);
                c+=strip*band*(.108+.217*strandEdge)*(.33+.67*facing)*(.57*key+.37*ceiling);
                float trough=ss(.04,.31,uv.y)*ss(.737,.451,uv.y);
                float exposure=ss(-.42,.59,dot(N,B)+.14*dot(N,up));
                float edge=ss(.648,.087,nv);
                float raised=ss(-.33,.59,dot(N,up));
                float tilt=fall((dot(T,C)-.24)/.37);
                if(!lowLoop){
                    c*=.236+.376*trough+.23*seam;
                    c+=strip*(.37+.789*exposure)*raised*(.23+.27*tilt)*(.53*sky+.57*rim)*float3(.41,.664,1.12);
                    c+=strip*band*(.14+.25*strandEdge)*(.67*key+.33*ceiling)*(.31+.69*facing);
                    c+=strip*edge*trough*(.143*key+.063*sky)*float3(1,.897,.818);
                }else{
                    c*=float3(.126,.213,.351)*(.317+.88*seam);
                    c+=strip*(.34+.711*exposure)*(.46+.54*trough)*(.268+.286*tilt+.441*edge)*(.652*rim+.529*sky)*float3(.432,.72,1.156);
                }
            }
            // The amber practical and the window meet on the
            // outer curves. Very broad highlights pick up both.
            float green=saturate(c.g-mix(c.b,c.r,.49)*1.014);
            c+=green*float3(.19,-.863,.15);
            float cold=ss(.044,.273,c.b)*ss(.03,.141,c.b-c.r);
            c*=1-cold*float3(.292,.328,.371);
            if(comb==0&&!nape){
                float side=ss(-.29,.54,dot(N,B));
                float swept=fall((dot(T,C)+.15-.079*coarse)/.21);
                float tilt=ss(-.35,.56,dot(N,up));
                float fine=(.17+.68*tilt)*(.317+.68*side);
                c+=strip*fine*(.038+.079*swept+.067*strandEdge)
                    *(.58*sky+.41*rim)*float3(.267,.62,1.093);
            }
            if(comb==6){
                float across=fall((uv.y-.418-.067*dot(T,A))/.202);
                float crest=ss(-.48,.63,dot(N,up));
                float sun=fall((dot(T,A)+.117+.08*(coarse-.49))/.164);
                c+=strip*crest*across*(.29+.71*vis)*(.026+.098*strandEdge+.093*sun)
                    *(.36*ceiling+.52*key)*float3(1,.951,.841);
            }
        }else if(f.rough<.6){
            // At the front of a rolled lock, the turn away from the
            // window traps more light. A few exposed fibres are left
            // outside this volume to catch a thin ribbon of sky.
            if(f.rough>.52){
                float seam=ss(.54,.58,f.rough);
                float edgeLight=ss(.18,.64,1-nv);
                c*=.096+.257*seam+.173*edgeLight;
                c+=(.006+.009*seam)*key*float3(.99,.591,.403)*fall((dot(T,A)+.071)/.218);
                c+=(.416*sky+.302*key)*albedo*(.57+.25*strand+.327*broad);
                if(comb==6||comb==7)c*=float3(.839,.608,.559);
            }else{
                float aperture=.223+.777*fall((uv.y-.544)/.312);
                float open=.37+.63*saturate(.21+.815*N.y+.21*dot(N,L));
                float peak=fall((dot(T,A)+.081)/.286);
                float3 soft=.34*sky+.29*key*float3(1,.97,.93)+.117*rim;
                float gloss=fall((dot(T,C)-.037)/.211)*ss(.17,.79,dot(N,C));
                c*=.461+.19*broad;
                c+=soft*aperture*(.083+.18*peak+.138*gloss)*open*(.41+.71*streak);
            }
        }else if(f.rough>.722&&f.rough<.816&&uv.x< -1.9){
            // Both the dense undercoat and individual hairs share a
            // two-dimensional chart. Light rolls over the whole arch,
            // including the change of direction near the bridge.
            bool man=uv.x< -6.;
            float t=uv.y;
            float h=uv.x+(man?8.:4.);
            float head=ss(.32,.041,t);
            float tail=ss(.557,.947,t);
            float arch=fall((t-.512)/.233);
            float3 high=.442*sky+.174*key+.146*rim;
            float phase=16.78*t+3.77*h;
            float stroke=noise(float2(9.1*t,11.6*h+.427*sin(phase)));
            float rake=fall((h-.21-.119*sin(11*t))/.609);
            float rise=ss(-.63,.518,h);
            float band=fall((dot(T,A)+.13)/.497);
            float reflected=fall((dot(T,A)+.049)/.242);
            float warm=ss(-.36,.51,dot(T,L));
            float lit=ss(-.59,.73,nd)*(.46+.54*vis);
            float light=ss(.19,.99,lit+.28*band);
            float3 body=man?float3(.063,.021,.011):float3(.135,.041,.022);
            float3 base=body*(.684*sky+.27*rim+key*(.106+.41*lit));
            c=mix(.629*c,base,.464);
            c+=high*float3(1,.713,.518)*(.39+.63*stroke)*
               (.007+.053*band+.041*reflected)*(.23+.77*rise);
            c*=1+float3(.119,.129,.059)*arch-.181*(1-rake);
            c+=high*float3(.071,.042,.033)*rake*(.57+.496*streak)*(.114+.63*light);
            if(man){
                // A broad warm strip reflected across the high point
                // of the arch, tapering into a darker medial root.
                c*=1.-float3(.053,.217,.304)*head;
                c*=1.-float3(.051,.138,.204)*warm;
                c*=1.-float3(.201,.354,.41)*(1-warm)*(1-head);
                c+=high*float3(.023,.014,.009)*head*(.21+.79*rise);
                float bar=fall((h-.058-.116*sin(phase))/.358);
                float stripe=fall((t-.461)/.183);
                c+=(.829*key+.366*sky)*float3(.172,.153,.148)*stripe*(.083+.917*bar)*
                    (.367+.633*light)*(.274+.726*warm)*(.327+.792*stroke);
                c+=high*float3(.039,.026,.017)*tail*(.131+.869*rake);
            }else{
                c*=float3(1.093,1.067,1.064);
                c+=high*float3(.064,.028,.008)*head*(.321+.679*rise);
                c+=high*float3(.062,.039,.027)*rake*rise*(.146+.854*tail);
                c+=key*float3(.043,.027,.017)*(.263+.737*tail)*light*(.43+.57*stroke);
            }
            float split=ss(.231,.027,t)*fall((h+.47)/.496);
            float ribs=fall(sin(61*t-2.1*h+.089*phase)/.39);
            c+=key*float3(.196,.14,.079)*split*ribs*(.38+.62*lit);
            // Keep the coarse arc continuous while resolving shorter
            // root fibres as the underlying forehead catches the key.
            float ends=ss(.158,.012,t)+.57*ss(.861,.983,t);
            float silhouette=ss(.53,1.,abs(h));
            float veil=saturate(.105*ends+.078*silhouette);
            float3 trans=high*float3(.431,.157,.081);
            c=mix(c,trans,veil);
            float sweep=noise(float2(5.71*t,7.3*(h-.39*sin(t*8.19))));
            c*=1+.221*(stroke-.5)+.181*(sweep-.5);
            c*=man?float3(.979,1.052,1.021):float3(1.019,.992,.916);
            float medial=ss(.249,.019,t);
            float taper=ss(.51,.867,t);
            float roll=fall((h+.14)/.827);
            c*=1.-.163*medial*float(man);
            c*=1.-float3(.224,.196,.151)*taper;
            float strip=fall((h-.29-.128*sin(11.63*t))/.281);
            c+=high*float3(.037,.031,.027)*strip*(.617+.383*sweep)*arch;
            c+=high*float3(.023,.016,.013)*medial*(1.-roll);
            // Short, upright tufts near the bridge. The hairs flatten
            // and comb outwards along the ridge of the arch.
            float parting=.5+.5*sin(168*t-3.51*h+1.7*stroke);
            float broken=ss(.901,.976,parting)*ss(.263,.023,t);
            float3 flush=high*(.71+.29*rise)*(.56+.44*light);
            c+=float3(.182,.121,.086)*flush*broken;
            c*=1.+.281*(sweep-.5)+.217*(stroke-.5);
        }else if(f.rough>.722&&f.rough<.816){
            // A satin band runs along the eyebrow. Most of the light
            // comes from the ceiling, even on the unlit side of a face.
            float head=ss(0,.18,uv.y)*ss(1,.66,uv.y);
            float3 ceiling=.52*sky+.28*key+.123*rim;
            float peak=fall((dot(T,A)+.14-.12*broad)/.284);
            float lift=.32+.68*saturate(.24+N.y*.66+.49*nv);
            float band=fall((dot(T,V)+.21)/.258);
            c+=ceiling*lift*(.021+.047*peak+.048*band)*(.46+.78*head)*(.47+.62*strand)*float3(1,.74,.532);
            float bend=fall((uv.y-.4)/.342)*fall((dot(T,A)+.098)/.481);
            c*=float3(1.056,.834,.734);
            c+=ceiling*float3(.046,.037,.031)*bend*(.32+.68*strand)*ss(.36,.74,nv);
            float p=fall((N.y-.52-.27*broad)/.33)*ss(.31,.67,nv);
            c+=ceiling*float3(.094,.069,.048)*p*(.39+.61*strand)*(.27+.73*head);
        }
        if(f.rough<.6){
            // Response to the amount of pigment over the lock.
            // It scales the broad and the narrow light lobes together.
            float optical=length(float3(uv.zw,f.tz))-1;
            c*=exp2(5.74*clamp(optical,-.359,.359));
            // Several layers of fibres absorb the soft, low-angle
            // bounce. The cuticle on the exposed side returns an
            // almost neutral highlight.
            float lum=dot(c,float3(.26,.611,.129));
            float arm=ss(.014,.077,lum);
            float flash=ss(.043,.158,lum);
            float falloff=.752+.482*arm+.079*flash;
            if(nape)falloff=.671+.744*arm+.159*flash;
            else if(comb==0)falloff=.669+.614*arm+.077*flash;
            if(comb==3)falloff=.64+.49*arm+.051*flash;
            if(comb==4||comb==7)falloff=.741+.58*arm+.102*flash;
            if(comb==5||comb==8)falloff=.734+.529*arm+.088*flash;
            if(outerLoop)falloff=.458+.584*arm+.131*flash;
            if(lowLoop)falloff=.85+.518*arm;
            c*=falloff;
            float white=ss(.013,.079,lum);
            if(nape||comb==5||comb==6||comb==7||comb==8)
                c*=mix(float3(1.103,.991,.962),float3(.968,1.088,1.036),white);
            else if(comb==2||comb==3)
                c*=float3(1.039,1.021,1.04);
            if(outerLoop)c*=lowLoop?float3(1.46,1.117,.698):float3(1.264,.993,.725);
            if(comb==0&&!nape)c*=float3(.958,1.013,.945);
            if(nape||comb>=5){
                float broad=ss(.057,.27,lum);
                float sky=ss(.079,.246,c.b)*ss(.01,.093,c.b-c.r);
                c*=1-broad*(comb==8?.326:.166)-sky*.284;
                c*=mix(float3(1.13,.978,.99),float3(1,.957,.961),white);
            }
        }
        // The long bands across locks are wider and brighter than
        // the streaks on individual hairs. Separate the exposed bends
        // from the darker root and calibrate their ranges independently.
        if(f.rough<=.47 && cut>=0){
            float y=dot(c,float3(.241,.642,.117));
            float hi=ss(.061,.227,y);
            float low=1-ss(.002,.038,y);
            float cover=ss(.33,.427,f.rough);
            float crest=ss(-.19,.68,dot(N,normalize(V+float3(0,1,0))));
            float silver=fall((dot(T,C)-.207-.132*(broad-.52))/.227);
            float streak=fall((dot(T,A)+.13)/.267);
            float grazing=ss(.73,.143,nv);
            float side=ss(-.39,.57,dot(N,B));
            if(comb<=4&&!nape){
                float sun=comb==3?.118:comb==2?.138:.173;
                if(cut==14){
                    c*=float3(.623,.769,.819)*(.821+.51*hi);
                }else if(cut==13){
                    c*=.908+.186*hi;
                }else{
                    c*=1+sun*hi-(outerLoop?.449:.188)*low;
                }
                if(comb==1){
                    float wrap=fall((uv.y-.32+.057*dot(T,A))/.156);
                    float top=ss(-.081,.79,N.y+.33*dot(N,L));
                    c+=wrap*top*cover*(.011+.069*streak)*(lowLoop?.11:1.)*
                        (.751*key+.334*sky)*float3(1,.876,.641);
                }
                if(comb==0||comb==2){
                    float back=cover*side*(.227+.773*grazing)*(.517+.483*crest);
                    c+=back*(.003+.019*silver)*(.51*sky+.371*rim)*float3(.71,.835,.96);
                }
            }else{
                if(cut==18)c*=.657+.264*hi;
                else c*=1+(hook?.49:cut==17?.371:nape?.154:.134)*hi-(hook?.24:.156)*low;
                if(nape||hook||comb==8){
                    float turn=(.071+.929*grazing)*(.23+.77*side)*(.443+.56*crest);
                    float w=cover*turn*(.004+.031*silver+.023*streak);
                    c+=w*(.74*rim+.737*sky+.138*key)*float3(.94,.936,1.07);
                }
            }
        }
        if(f.rough<.6){
            // A grazing ray sees more fibres than a ray through the
            // exposed top of a curl. Absorb overlapping broad lobes
            // before tone mapping. A few thin reflections stay neutral.
            float energy=dot(c,float3(.23,.64,.13));
            float broad=ss(.14,.644,nv);
            float side=nape?.92:(comb==0?.77:comb>=5?.69:.41);
            float cold=ss(.01,.27,c.b-c.r);
            float sheen=ss(.23,.041,abs(dot(T,C)+.03));
            float streak=ss(.64,.86,fine)*sheen;
            float weight=side*(.694+.306*broad)*(1-.416*streak);
            float3 tint=mix(float3(.836,1.049,1.198),float3(.823,1.014,1.058),cold);
            float shoulder=energy/(1.+1.09*energy);
            c/=1.+weight*shoulder*tint*3.42;
            c*=1.-weight*.217*cold;
        }
        if(f.rough<.6){
            // The sides of a gathered lock share a broad reflection
            // from the top of the room. Its narrow, directional core
            // travels down the tangent as the head turns.
            float along=uv.y;
            float3 high=normalize(.83*V+.83*float3(0,1,0)+.57*L);
            float ca=dot(T,high);
            float df=dot(N,high);
            float up=ss(-.13,.57,N.y+.21*dot(N,L));
            float facing=ss(.06,.791,df);
            float sheen=fall((ca+.104+.132*(broad-.5))/.382);
            float strip=fall((ca+.087)/.148);
            float twist=.718+.413*streak+.188*fine;
            float ridge=ss(.268,.824,fine)*fall((ca+.066)/.57);
            float3 loft=.336*key+.391*sky+.161*rim;
            float3 opening=.527*sky+.543*rim;
            float pick=ss(.023,.276,along)*ss(.995,.778,along);
            float blend=ss(.53,.28,f.rough);
            float support=(.19+.81*facing)*twist*pick*(.52+.48*blend);
            float cool=ss(-.316,.791,dot(N,B));
            float3 gloss=loft*float3(1,.897,.749)*(.23+.77*up);
            float response=(.24+.76*vis);
            if(comb==5||comb==8||comb==6||comb==7){
                float ring=ss(.134,.536,df);
                float crest=fall((along-.45)/.39)*(.34+.66*up);
                float peak=fall((along-.53-.17*ca)/.163);
                float trickle=fall((dot(T,V)-.06)/.352);
                float open=.641+.359*response;
                float weight=comb==7?.496:comb==6?.759:.464;
                float3 halo=opening*float3(.729,.81,.974)*cool;
                float3 silk=loft*float3(1.097,1.026,.829);
                c*=float3(1.028,1.032,.971)*(.866+.106*up);
                c+=support*weight*open*ring*silk*crest*
                  (.011+.061*ridge+.035*peak+.099*trickle+.017*sheen+.063*strip);
                c+=support*.511*halo*(.018+.067*ridge+.044*sheen)*(.466+.534*up);
            }else if(comb==1||comb==2||comb==3){
                float bright=comb==2?.374:comb==3?.807:.933;
                float crown=fall((along-.364-.128*ca)/.234);
                float3 soft=gloss*float3(.982,1.053,1.08);
                c+=support*bright*soft*(.53+.47*response)*(.11+.89*crown)*
                    (.018+.053*ridge+.094*sheen+.024*strip);
            }
            if(comb==0||comb==4){
                float across=fall((dot(T,C)+.058)/.425);
                float peak=ss(.034,.72,dot(N,B)+.13*N.y);
                float3 silver=opening*float3(.619,.804,1.);
                float spill=pick*(.336+.664*blend)*twist*(.22+.78*peak);
                c+=spill*.67*silver*(.003+.042*across+.028*ridge+.024*strip)*cool;
            }
        }
        if(f.chart.y>.0001&&!room){
            float3 logLight=log(max(c,float3(.000029)))+3.69;
            float luma=dot(logLight,float3(.287,.59,.123));
            float3 shoulder=.161*logLight-.031*luma;
            c*=exp(1.753*tanh(absorption/1.753)-shoulder);
            // Reflected bands extend over a group of neighbouring
            // fibres. Break the band where the lock turns over, and
            // soften its narrow component when seen edge-on.
            float twist=uv.y*4.33;
            float bend=azimuth+.79*sin(.31*azimuth+uv.y*4.87)+.51*cos(twist);
            float broadWave=noise(float2(bend*.053,uv.y*1.736));
            float combed=noise(float2(bend*.142,uv.y*1.773));
            float pencil=noise(float2(bend*.28,uv.y*1.159));
            float bundle=.617*broadWave+.263*combed+.12*pencil;
            float tilt=dot(T,normalize(V*.846+L*.587+.73*float3(0,1,0)));
            float folded=fall((tilt+.12+.182*(bundle-.5))/.388);
            float clear=.61+.39*ss(-.41,.656,N.y+.29*dot(N,L));
            float clump=(1.171*(bundle-.501)+.26*(combed-.499)+.073*(pencil-.57));
            float shade=ss(3.46,.379,fwidth(azimuth));
            float facing=ss(-.012,.714,nv);
            float weight=(.43+.57*folded)*(.62+.38*facing)*(.662+.338*clear);
            float groove=ss(.55,.182,combed)*ss(.636,.261,broadWave);
            float glint=ss(.489,.743,bundle)*(.481+.519*ss(.38,.834,pencil));
            float streakGain=.861+.513*weight;
            c*=exp((clump*streakGain-.246*groove)*(.669+.331*shade));
            float3 strip=(.428*key+.401*sky+.093*rim)*float3(1.03,.982,.913);
            c+=strip*(.038*glint*weight)*(.58+.42*vis)*(.37+.63*facing);
            // On an upturned parting, a whole section sees the large
            // ceiling source together. Keep this response wider than
            // the individual specular streaks near the crown.
            float peak=ss(.271,.821,nv)*ss(.008,.553,dot(N,normalize(V+.66*L+.89*float3(0,1,0))));
            float mids=ss(.00061,.0153,dot(c,float3(.26,.603,.137)));
            float bright=(cut==11||cut==12)?1.093:cut==14?.966:cut==13?.764:
                         cut==18?.97:cut==6?.558:cut==17?.754:.31;
            float onFold=ss(.184,.794,broadWave);
            float veil=fall((tilt+.069)/.612);
            float crown=ss(.047,.287,uv.y)*ss(.978,.713,uv.y);
            float gold=ss(-.33,.74,N.y+.33*dot(N,L));
            float3 soft=strip*float3(1.087,.986,.939);
            c+=soft*gold*(.062*onFold+.019)*bright*crown*peak*veil*(.357+.643*mids);
            c*=1.+((cut==13||cut==14)?.242:cut==18?.189:.043)*mids;
            float stripe=fall((uv.y-.362)/.116);
            if(cut==13||cut==14){
                float warm=ss(-.161,.381,dot(N,L)+.153*N.y);
                float3 glint=soft*(.39+.61*warm);
                c+=glint*(.071*stripe+.021*onFold*crown)*peak;
            }
        }
        if(cut==20||cut==21){
            float axis=uv.x-64*cut;
            float wave=step(7.81,axis);
            axis-=8*wave;
            float arc=floor(axis*.5);
            float q=axis-2*arc;
            float peak=fall((q-.464)/.369);
            float band=ss(.082,.301,uv.y)*ss(.897,.638,uv.y);
            float3 H=normalize(.763*V+.882*float3(0,1,0)+.36*L);
            float curl=fall((dot(T,H)+.073)/.457);
            float weight=arc<.5?1.:arc<1.5?.461:.251;
            float3 loft=.397*sky+.387*key+.211*rim;
            float open=ss(-.13,.663,nv)*(.81+.19*vis);
            float gleam=(.021+.086*curl+.166*wave)*band*(.092+.908*peak)*open*weight;
            c+=loft*float3(1.099,.985,.856)*gleam*(cut==21?.429:1.);
        }
        if(cut==19){
            float band=fall((uv.y-.524)/.208);
            float arc=fall((dot(T,A)+.071)/.361);
            float open=ss(-.37,.83,dot(N,V));
            float3 high=(.48*sky+.56*key*(.37+.63*vis)+.128*rim);
            c+=high*float3(1,.88,.734)*band*(.061+.113*arc)*
               (.181+.819*open)*(.61+.361*strand+.18*streak);
        }
        {
            // Every lobe above was matched one at a time against a blue window.
            // Together they tint the hair. Keep their light, take back the colour.
            float tone=dot(c,luma);
            float chill=ss(.0,.34,(max(c.b,c.g)-c.r)/max(tone,.004));
            c=mix(c,tone*float3(1.2,.955,.8),.93*chill);
            // What is left of the grey is brown hair in a cool room.
            float ash=1-ss(.12,.52,(c.r-c.b)/max(tone,.004));
            c=mix(c,tone*float3(1.27,.94,.72),.72*ash);
            float olive=1-ss(1.08,1.36,c.r/max(c.g,.0004f));
            c=mix(c,tone*float3(1.42,.905,.6),.9*olive);
            c*=float3(1.07,.985,.93);
            // Roll off the brightest ribbons. White streaks read as grey hair,
            // and turn into hard blocks when the head is out of focus.
            c*=1/(1+2.6*max(0.f,tone-.075));
            // A head in front of the focus, over somebody's shoulder, is a dark
            // soft shape. Its separate locks only make blotches there.
            float near=ss(1.2,1.75,u.back.w/max(z,1.f));
            c=mix(c,float3(1.2,.955,.8)*(.009+.4*min(dot(c,luma),.06)),.85*near);
        }
    }
    if((materialGroup==0||materialGroup==3)&&m==3){
        // A recessed iris under a smooth wet cornea. Vary hue and radial
        // detail independently, with a soft limbal ring. The second small
        // reflection is the cool kitchen window.
        float2 st=uv.xy;
        // View-dependent displacement of a recessed iris. Reconstruct a
        // tangent frame on the spherical cap from its current deformation,
        // so neither the effect nor the light is baked into the pupils.
        float3 du=dfdx(f.pos),dv=dfdy(f.pos);
        float2 a=dfdx(st),b=dfdy(st);
        float sg=sign(a.x*b.y-a.y*b.x);
        float3 tx=sg*(du*b.y-dv*a.y),ty=sg*(dv*a.x-du*b.x);
        tx*=rsqrt(1.e-9+dot(tx,tx));ty*=rsqrt(1.e-9+dot(ty,ty));
        float2 tilt=float2(dot(V,tx),dot(V,ty));
        // The pupil is behind the refracting dome. Seen almost edge
        // on it shortens towards the canthus while the sclera stays
        // rounded. Use the cap's moving tangent basis in either eye.
        float sideView=ss(.533,.949,abs(tilt.x));
        st-=.092*tilt*(.82+.18*saturate(nv));
        st.x*=1.+.139*sideView;
        // Magnification through a convex anterior chamber. A grazing
        // iris foreshortens less than a flat disc under the same dome.
        if(f.rough<.226 || f.rough>.246){
            bool him=f.rough>.246;
            float side=saturate(abs(tilt.x));
            float radius=(him?.346:.235)*side*side-(him?.051:.035)*sideView;
            st.x*=1.-radius;
            st.x-=(him?-.142:.027)*tilt.x;
            if(him)st.y+=.051*tilt.y+.008*sideView*st.y;
            float mirror=f.rough>(him?.252:.218)?1.:-1.;
            st.x+=(him?.008:.018)*mirror*st.y;
            st.y+=(him?.005:.009)*mirror*st.x;
        }
#ifdef JF_TAKE
        int lobe=(f.rough>(f.rough>.246?.252:.218))?4:0;
        float4 polar=glass[lobe],center=glass[lobe+1],bulb=glass[lobe+2],tint=glass[lobe+3];
        float2 corneal=st;
        // The iris and entrance pupil can be slightly eccentric. Keep the
        // dark pupil's centre fixed. The ellipse describes the limbus.
        st+=float2(polar.x*st.x+polar.z*st.y,polar.z*st.x+polar.y*st.y);
        float pupilRadius=length(st);
        st+=center.xy;
#endif
        float d=length(st),angle=atan2(st.y,st.x);
        float grain=.58*noise(float2(51*angle,9*d))+.42*noise(float2(19*angle,4*d));
        float resolved=ss(.122,.018,fwidth(d));
        grain=mix(.498,grain,.266+.404*resolved);
        float rays=.5+(.086+.22*resolved)*sin(103*angle+13*grain+d*5);
        float3 iris=mix(float3(.026,.008,.005),float3(.172,.054,.019),grain+.162*rays);
        float fibers=noise(float2(angle*94+.66*grain,d*4));
        float lacuna=ss(.48,.59,d)*ss(.84,.62,d);
        iris*=.53+.251*fibers;
        iris+=float3(.056,.024,.006)*lacuna*ss(.44,.74,grain);
        iris*=.468+.916*saturate(-st.y+.17);
        iris*=1+.32*fall((d-.612)/.086);
        iris=mix(iris,float3(.0112,.004,.003),ss(.763,.991,d));
        bool june=f.rough<.226;
        bool felix=f.rough>.246;
        // Left and right corneas have subtly different roughness. The
        // nose and the orbit block direct light from the opposite side.
        float temple=f.rough>(felix?.252:.218)?1.:-1.;
        float incident=dot(L,tx)*temple;
        if(june||felix){
            float low=ss(.196,-.731,st.y);
            iris*=june?mix(float3(1.61,.861,.74),float3(.795,1.239,1.097),low):
                       mix(float3(1.431,1.016,.613),float3(.738,1.09,.647),low);
        }
#ifdef JF_TAKE
        float pupil=clamp(f.tz+polar.w,.399f,.752f);
        iris=mix(float3(.00061,.00021,.00027),iris,ss(pupil-.052,pupil+.043,pupilRadius));
#else
        float pupil=clamp(f.tz,.422f,.746f);
        iris=mix(float3(.00061,.00021,.00027),iris,ss(pupil-.052,pupil+.043,d));
#endif
        float canthus=ss(.63,1,abs(uv.w));
        float caustic=ss(.21,.83,abs(uv.w));
        float trailing=noise(float2(uv.w*13,st.y*7));
        float vein=fall((sin(st.y*24+trailing*4.3)+.11)/.184)*caustic;
        float3 white=mix(float3(.93,.801,.743),float3(.552,.39,.346),canthus);
        white*=1-.074*vein*float3(.267,.87,1);
        white*=.858+.119*ss(.89,.18,abs(st.y));
        if(june||felix){
            float side=ss(-.65,.58,incident);
            white*=june?mix(float3(.864,.693,.756),float3(1.811,1.401,1.222),side):
                        mix(float3(1.147,.885,.799),float3(1.697,1.293,1.064),side);
        }
        white*=.719+.281*ss(1,.216,abs(uv.w));
        white*=.777+.223*saturate(nv*.77+.4*nd);
        white*=1.-float3(.067,.111,.131)*fall((1.-uv.z)/.64)*ss(.39,.94,abs(uv.w));
        if(june||felix){
            // The inner margin sees diffuse light reflected by the
            // bridge and cheek. Keep a cooler return opposite the key
            // and a fine caustic just outside the dark limbal ring.
            float lit=ss(-.62,.56,incident);
            float band=fall((d-1.13)/.28);
            float middle=fall((d-1.42)/.283);
            float outer=ss(1.27,1.882,d);
            float3 shadow=june?float3(.319,.46,.454):float3(.117,.339,.381);
            float3 light=june?float3(-.081,-.196,-.131):float3(.089,-.201,-.239);
            white*=1+band*mix(shadow,light,lit);
            white*=1+middle*(june?float3(.161,.156,.145):float3(.073,.064,.063));
            white*=1+outer*mix(felix?float3(-.093,.095,.168):float3(-.038,.041,.037),
                               felix?float3(.041,-.113,-.146):float3(.117,.087,.141),lit);
        }
        if(june||felix){
            white*=mix(float3(1.032,.975,.917),float3(.951,.904,.868),ss(.137,.861,uv.z));
            white*=1-.147*ss(.73,.958,abs(uv.w));
            iris*=float3(1.067,.987,.946);
        }
        float3 base=mix(iris,white,ss(.952,1.039,d));
        base*=1-.114*fall((d-1.026)/.057);
        float3 sclera=sky+key*(.241+.291*saturate(.53+nd))+.061*rim+laptop*.425+glow*.529;
        // Under the brow the shaded eye sees less of the key. Keep the
        // room reflection in the pupil while the exposed white turns.
        float bounce=.633+.397*ss(-.396,.768,nd);
        float wrap=.61+.39*ss(.24,.92,vis);
        sclera*=mix(1.,bounce*wrap,ss(.803,1.069,d));
        c=base*sclera*(.234+.766*uv.z)*(.702+.298*vis);
        if(june||felix){
            float lid=ss(1.,.14,uv.z);
            float soft=ss(.39,-.417,incident);
            float3 edge=june?float3(.242,.376,.396):float3(.299,.317,.372);
            c*=1+ss(.939,1.076,d)*edge*lid*(.787+.576*soft);
            float3 bounce=(.31*key+.61*sky+.062*rim)*float3(1,.917,.961);
            c+=ss(.974,1.077,d)*lid*(.057+.031*soft)*bounce;
            float crescent=fall((d-1.068)/.071)*ss(.79,.206,st.y);
            c+=crescent*bounce*(june?.086:.139)*(.431+.569*uv.z);
            // Broad blue skylight in the moist sclera narrows to a
            // warm line just under the iris as the eye turns inwards.
            float skyward=ss(-.167,.881,nd);
            float edgeWhite=ss(1.028,1.164,d);
            float3 wetSky=(.48*sky+.196*key+.09*rim)*float3(1.078,1.071,1.006);
            c+=edgeWhite*(june?.046:.061)*wetSky*(.56+.44*uv.z)*(.73+.27*skyward);
            float rimBand=fall((d-.842)/.134)*ss(.31,-.641,st.y);
            float roll=ss(.23,.611,abs(tilt.x));
            float3 flare=float3(1.13,.741,.549)*(.416*key+.513*sky);
            c+=flare*rimBand*(.011+.028*roll)*(.573+.427*uv.z);
            float side=(june?ss(-.48,-.932,tilt.x):ss(.028,.61,tilt.x));
            c*=1.-ss(.981,1.048,d)*side*(june?float3(.081,.094,.061):float3(.138,.214,.206))*soft;
            c*=1+ss(.98,1.053,d)*ss(.033,.693,st.y)*float3(.065,.098,.084);
        }
        c+=iris*sky*.163*ss(.995,.83,d);
        if(june||felix){
            float grazing=ss(.145,.758,abs(tilt.x));
            float forward=ss(.129,.418,tilt.x)*ss(.864,.556,tilt.x);
            float3 colour=june?float3(-.137,-.241,-.269):float3(.049,.134,-.084);
            float ring=ss(.439,.611,d)*ss(.99,.848,d);
            c*=1.+ring*(colour+.053*grazing);
            c*=1.-ss(.98,1.084,d)*(june?.143*grazing*ss(.123,-.63,incident):.079*forward*ss(.15,.691,uv.z));
        }
        // The far inner rim of the iris catches a narrow crescent of
        // warm light below the shadow of the upper lid.
        float bloom=fall((d-.804)/.131)*ss(.16,-.806,st.y);
        c+=float3(.036,.019,.012)*bloom*(.647+.53*fibers)*(.32+.68*uv.z)*lamp;
        float2 q=float2(dot(N,u.right.xyz),dot(N,u.up.xyz));
        float2 aim=float2(dot(V,u.right.xyz),dot(V,u.up.xyz));
        // Convex tear film. The key reflection slides relative to the
        // pupil when the camera or an eye turns. Keep the window cooler
        // and much broader than the two bare bulbs.
#ifdef JF_TAKE
        float2 glint=.892*corneal+.411*(q-aim);
#else
        float2 glint=.892*st+.411*(q-aim);
#endif
        float wet=.096+.904*ss(.12,.76,uv.z);
        float light=.46+.54*max(lamp,dawn);
        float2 rectangle=abs(st-float2(-.096,-.36));
        c+=laptop*ss(.252,.156,max(rectangle.x,1.76*rectangle.y))*uv.z;
        float2 mobile=abs(st-float2(-.21,-.292));
        c+=glow*ss(.146,.075,max(mobile.x,mobile.y*.53))*uv.z;
        float keyX=dot(L,u.right.xyz),keyY=dot(L,u.up.xyz);
        // Allow the highlight to travel further from the pupil as
        // the source moves sideways. Only the part of the source
        // visible beneath the lid remains on a downward glance.
        float2 spot=glint-float2(.051+.586*keyX,.235+.241*keyY);
#ifdef JF_TAKE
        if(bulb.w<.5){
#endif
        // Approximate the optical axis at the centre of the
        // cornea from the two principal directions of the dome.
        // Subtract its local curvature so the glints move as a pair.
        float bearing=tilt.x+.32*st.x+.201*temple;
        float elevation=tilt.y+.309*st.y;
        float glance=uv.w*temple-.535*st.x;
        float turn=ss(.164,.497,bearing);
        if(felix){
            float reflect=ss(-.13,.58,incident);
            spot-=float2(-.044,.093)*reflect;
            float raised=ss(.084,-.121,elevation);
            float crossing=ss(.124,.342,-glance);
            spot-=float2(.19*crossing,.09*raised);
            spot*=1.09;
        }
        if(june){
            spot.y+=.021;
            spot.y-=.058*ss(.241,.68,-bearing);
            spot*=.871;
        }
        float2 door=(glint-float2(-.574,.213))*float2(1,.594);
        float strip=ss(.167,.111,max(abs(door.x),abs(door.y)))*ss(.004,.017,abs(door.x))*ss(.003,.011,abs(door.y-.035));
        // The reflected kitchen window is opposite the practical.
        // The bridge of the nose hides part of the latter as he turns
        // away, leaving the window pin visible on the far side.
        float2 pin=glint-float2(-.493*keyX+.121,.298+.317*keyY);
        float occlusion=ss(-.19,.16,(q.x-aim.x)*(-keyX));
        float sideLight=felix?ss(.26,.642,abs(keyX))*(.724+.233*occlusion):0.;
        float keyPin=felix?.171+.719*ss(-.45,.56,incident):.984;
        sideLight*=mix(1.,.044,ss(-.17,.46,incident));
        if(felix){
            float reflected=ss(.19,-.064,elevation);
            float drift=ss(.038,.42,bearing);
            pin+=float2(-.084+.203*drift,.06)*ss(-.42,.36,tilt.x);
            // The jamb, reflected from the opposite side, takes over
            // as the bulb disappears under the upper lid on a turn.
            float under=ss(.156,.298,abs(elevation));
            float ahead=ss(.041,.19,elevation)*turn;
            float secondary=turn*reflected*ss(-.14,-.66,incident);
            keyPin=mix(keyPin,1.,secondary);
            keyPin*=1-.56*turn*(1-.771*secondary);
            sideLight*=1-.48*turn;
            light*=1-.29*under;
            // Even when only the lower portion of the window can
            // reflect, it leaves a soft pin on the moist central dome.
            float shade=ss(.37,-.28,incident)*(.31+.69*under);
            float2 frame=glint-float2(.287-.116*keyX,.249+.116*keyY);
            c+=light*wet*shade*float3(.131,.127,.114)
                *(ss(.089,.046,length(frame))+.134*fall(length(frame)/.128));
            float2 window=glint-float2(.161,.031);
            c+=light*wet*(.476*key+.672*sky)*(ahead*1.443)*fall(length(window)/.069);
            keyPin*=1-.652*turn;
            sideLight*=.191*(1-.894*turn);
        }else if(june){
            float cross=ss(.386,.551,glance)*ss(-.591,-.799,bearing);
            float2 panel=glint-float2(-.174,.506);
            c+=cross*wet*float3(4.171,4.093,3.81)*ss(.141,.072,length(panel));
            keyPin*=1-.914*cross;
            light*=1+.389*ss(-.24,-.56,bearing);
        }
        c+=light*wet*sideLight*float3(1.489,1.399,1.381)*
            (ss(.099,.061,length(pin))+.128*fall(length(pin)/.114));
        c+=keyPin*light*wet*(float3(3.93,3.738,3.721)*ss(.124,.063,length(spot*float2(1.04,.96)))+float3(.174,.161,.148)*fall(length(spot)/.134)+
           float3(.391,.344,.289)*fall(length(spot-float2(.113,-.134))/.035)+
           float3(.023,.029,.046)*strip+float3(.004,.005,.007)*fall(length(spot)/.366));
#ifdef JF_TAKE
        }
        // A fitted soft source, moving across the curved tear film.
        if(bulb.w>.5){
            float2 hit=glint-center.zw;
            float3 softness=float3(1,.968,.925);
            float spread=max(.031,bulb.y);
            float highlight=length(hit*float2(1+bulb.z,1-bulb.z))/spread;
            float bounce=fall(highlight/.873);
            float radiance=ss(1.211,.526,highlight)+.126*bounce+.023*fall(highlight/1.91);
            c+=bulb.x*wet*softness*radiance;
        }
#endif
        c+=sky*fall((d-.77)/.39)*saturate(st.y)*.028;
        if(june||felix){
            // The rim of the iris and the opposing window are visible
            // through the tear film, even when the iris is in shadow.
            float dark=ss(.932,.227,d);
            float arc=fall((d-.743)/.152)*ss(.114,-.74,st.y);
            c*=1-dark*float3(.042,.378,.397);
            c+=dark*(felix?float3(.01871,.00011,.00009):float3(.00213,.00012,.00014))*(.213+.728*lamp);
            float hole=ss(.58,.293,d);
            float back=ss(.004,.077,dot(c,float3(.281,.512,.207)));
            c*=1-hole*(felix?float3(.063,.673,.714):float3(.31,.693,.758))*(1-.64*back);
            c*=1+ss(-.07,.61,st.y)*dark*float3(.12,-.064,-.163);
            c*=1-(felix?.109:.019)*arc;
            c+=(june?.021:.009)*arc*(.49+.51*uv.z)*float3(1,.426,.239)*(.42*key+.486*sky);
        }
        c+=float3(.017,.012,.009)*saturate(-st.y)*fall((d-.89)/.079)*lamp;
        c+=float3(.001,.001,.0017)*fall((st.y-.368)/.203)*fall((st.x-.06)/.81)*uv.z;
        if(june||felix){
            // A dim return just below the pupil follows the opposite
            // wall of the room, visible inside the limbal ring.
            float crescent=fall((d-.759)/.124)*ss(.14,-.48,st.y)*ss(.22,.89,st.x*keyX+.64);
            c+=crescent*float3(.031,.019,.015)*(.31+.69*uv.z)*(.58*sky+.31*key);
            c+=sky*fall((d-.469)/.054)*ss(-.19,-.39,st.y)*fall(st.x/.214)*(june?.136:.035);
            float under=ss(.33,-.44,st.y);
            float collar=fall((d-pupil-.088)/.161);
            c+=collar*(june?float3(.054,.042,.055):float3(.017,.008,.001))*
                (.28+.72*under)*(.69*sky+.35*key)*uv.z;
            float rimWidth=fall((d-.92)/.085);
            c+=rimWidth*(june?float3(.016,.0017,.0012):float3(.032,.01,.002))*
                (.33+.67*light);
            c*=1.-rimWidth*(june?float3(.07,.397,.507):float3(0,.06,.224));
            float secondary=fall((length(spot)-.117)/.126);
            c+=secondary*wet*float3(.013,.011,.007)*light;
            // Darken the central opening without attenuating a lamp
            // reflected in front of it. The iris shows its pigment in
            // the lower crescent, between the two rings of shadow.
            float clear=1-ss(.061,.184,dot(c,float3(.23,.58,.19)));
            float inner=fall((d-.477)/.142);
            float lightSide=ss(-.51,.573,incident);
            float band=fall((d-.574)/.121);
            float outer=fall((d-.874)/.133);
            float3 red=june?float3(.21,.214,.116):float3(.133,.198,.176);
            c*=1+clear*(outer*red-band*float3(.321,.016,.007)*(1-.636*lightSide));
            c*=1-clear*inner*mix(float3(.088,.661,.698),float3(-.081,.371,.422),lightSide);
            c*=1-clear*ss(.648,.36,d)*float3(.196,.319,.419)*(.29+.71*ss(-.27,.57,st.y));
            if(felix)c*=1-clear*ss(.933,.621,d)*float3(.125,.062,.063);
            float source=ss(.59,-.361,st.y)*fall((d-.736)/.136);
            c+=source*float3(.008,.006,.006)*(.34+.66*uv.z)*(.433*sky+.237*key);
            float shine=fall((d-.474)/.039)*ss(-.376,-.442,st.y)*fall((st.x+.04)/.157);
            c+=shine*float3(.092,.058,.037)*(.743*sky+.267*key)*uv.z;
            float sliver=fall((d-.831)/.078)*ss(-.094,-.83,st.y);
            c+=sliver*float3(.011,.009,.008)*(.48*key+.56*sky)*(.36+.64*uv.z);
            // The shadow of the superior lid cuts across the pupil.
            // The inferior limbus reads as a narrow dark arc between
            // the two refracting layers even under a bright key.
            float low=ss(.17,-.32,st.y);
            float top=ss(.11,.47,st.y);
            float edge=fall((d-(felix?.847:.872))/(felix?.056:.096));
            float shell=ss(1.024,1.158,d)*ss(1.827,1.496,d);
            float rim=ss(.952,1.023,d)*ss(1.416,1.063,d);
            float dark=ss(.66,.437,d);
            float zone=fall((d-.544)/.081);
            float3 shadow=felix?float3(.27,.548,.65):float3(.328,.411,.45);
            c*=1-clear*(1-.69*low)*shadow*dark;
            c*=1-clear*edge*(felix?float3(.414,.58,.678):float3(.336,.568,.644))*(low*.64+(felix?.656:.314));
            c*=1-clear*top*zone*(june?float3(.358,.483,.614):float3(.041,.411,.547));
            c*=1-clear*low*fall((d-.769)/.082)*float3(.116,.187,.163);
            c+=low*zone*(june?float3(.001,.0041,.0051):float3(.013,.003,.0001))*(.62*sky+.317*key);
            float3 screen=felix?float3(.108,.171,.169):float3(.056,.158,.166);
            c*=1-shell*(screen+(june?float3(.217,.183,.139)*top:float3(-.092,-.113,-.117)*top));
            if(felix)c*=1-low*rim*float3(.139,.188,.246);
            if(june)c*=1-rim*top*float3(.113,.139,.144);
            float facing=ss(.22,.73,nv);
            float bloomEdge=fall((d-1.063)/.072);
            float limbus=fall((d-(june?.924:.911))/(june?.054:.063));
            float cap=fall((d-.555)/.102);
            float3 caustic=sky*.68+key*.33;
            c*=1.-limbus*(june?.452:.516)*clear;
            c*=1.-ss(.951,.602,d)*clear*float3(.089,.039,.023);
            c+=bloomEdge*(.375+.625*facing)*caustic*float3(.067,.061,.045)*(.406+.594*uv.z);
            c+=cap*caustic*low*(june?float3(.011,.013,.016):float3(.006,.004,.003));
            c*=1.-ss(.611,.371,d)*clear*(felix?.303:.449);
            c+=caustic*(june?.143:.051)*fall((d-.468)/.031)*ss(-.17,-.32,st.y)*fall(st.x/.213)*uv.z;
            if(felix){
                float glow=fall((d-.766)/.089);
                c+=glow*float3(.019,.016,.009)*caustic*(.29+.71*low);
            }
        }
        if(june||felix){
            float irisEdge=ss(1.014,.912,d);
            float open=ss(.242,.082,dot(c,float3(.27,.599,.131)));
            float under=ss(.156,-.428,st.y);
            float spread=fall((d-.729)/.217);
            float upper=ss(.013,.38,st.y);
            float peak=fall((d-.442)/.196);
            float darken=ss(.574,.32,d);
            // Account for absorption in the pupil separately from the
            // wet surface above it. Leave the reflected room visible.
            if(june){
                c*=1+open*irisEdge*(upper*spread*float3(.234,.473,.449)
                        +peak*under*float3(.319,-.073,-.151)
                        -peak*upper*float3(.307,.361,.369));
                c+=open*upper*spread*irisEdge*float3(.013,.009,.008);
            }else{
                float band=fall((d-.57)/.19);
                c*=1-open*irisEdge*(band*under*float3(.396,.618,.683)
                       +peak*float3(.153,.362,.47)+darken*float3(.123,.084,.147));
                c+=irisEdge*open*fall((d-.817)/.095)*float3(.011,.0074,.0045);
            }
            float white=ss(1.014,1.28,d);
            c*=1+white*(june?float3(.018,.084,.103):float3(-.041,.052,.087));
        }
#ifdef JF_TAKE
        float edgeColor=ss(.966,1.044,d);
        c*=exp(mix(tint.xyz,float3(tint.w),edgeColor)*(1.-ss(.068,.258,dot(c,float3(.29,.586,.124)))*(1.-edgeColor)));
#endif
        float water=ss(.941,.474,abs(uv.w))*ss(.14,-.451,st.y)*fall((uv.z-.548)/.058);
        c+=float3(.09,.086,.087)*light*water*(.41+.59*fall((uv.w-.24)/.37));
        c+=key*.077*ss(-.03,-.74,st.y)*fall((uv.z-.78)/.072)*ss(.937,.36,abs(uv.w));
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
    }
    if(m==2&&uv.z< -5.5f&&uv.z> -6.5f){
        c=.421*c*uv.w+albedo*(.113*key+.12*sky+float3(.061,.036,.023))+.113*spec*uv.w;
    }
    if((materialGroup==0||materialGroup==2)&&m==5){
        float cap=ss(.018,.123,min(uv.x,1-uv.x));
        float translucence=fall((uv.y-.079)/.145);
        float3 enamel=albedo*(.486+.282*direct+.235*vis)*mix(float3(1,.944,.902),float3(.234,.33,.514),moon);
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

kernel void scatter(texture2d<float,access::sample> src [[texture(0)]],
                    texture2d<float,access::sample> geom [[texture(1)]],
                    texture2d<half,access::write> out [[texture(2)]],
                    texture2d<float,access::sample> lightMap [[texture(3)]],
                    depth2d<float> solar [[texture(4)]],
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
        float3 D=float3(delta*float2(1,-1),a.w-s.w);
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
