#include <metal_stdlib>
using namespace metal;

struct Vertex {float4 p,n,c,uv;};
struct Floor {float4 hip[4],shoe[8],chair[2],object[6];};
struct Params {
    float4 eye,right,up,back,center,sx,sy,key,rim,keyRGB,skyRGB,rimRGB,film,jitter,cup,axis,screen,spout,jet,drift;
    Floor floor;
    float4 motion;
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
vertex float4 sunVS(uint i [[vertex_id]],device const Vertex* vs [[buffer(0)]],constant Params& u [[buffer(1)]],
                    device const float3* velocity [[buffer(2)]]){
    float4 p=vs[i].p;
    float k=p.w;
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
    return project(v,u,float2(0));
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
constexpr sampler pageFilter(coord::normalized,address::clamp_to_edge,filter::linear,mip_filter::linear,max_anisotropy(8));
fragment Surface surfaceFS(Fragment f [[stage_in]],constant Params& u [[buffer(1)]],depth2d<float> map [[texture(0)]],texture2d_array<float> pages [[texture(1)]],
                           texture2d<float> lampMap [[texture(2)]],texture2d<float> windowMap [[texture(3)]],depth2d<float> overhead [[texture(4)]]){
    float3 V=normalize(u.eye.xyz-f.pos),N=normalize(f.normal),L=u.key.xyz,B=u.rim.xyz;
    float z=dot(u.eye.xyz-f.pos,u.back.xyz);
    float4 uv=f.uv;
    uint m=f.kind%32;
    bool skin=m==1||m==2||m==17;
    float3 albedo=powr(max(f.color,.0f),float3(2.2));
    float r=f.rough;
    float3 f0=.027;
    float3 emission=0;
    float scatter=m==1?f.tz:m==2?.27:m==17?.12:0;
    float vis=f.kind>=32?1:visibility(map,f.pos,N,u);
    if(m==18||m==19){
        float3 ink=pages.sample(pageFilter,float2(uv.z==7?fract(uv.x):uv.x,1-uv.y),uint(uv.z+.5)).rgb;
        if(uv.z>.5&&uv.z<1.5){
            float reveal=uv.w*ss(5.57,5.64,u.jitter.z)*ss(7.5,6.9,u.jitter.z);
            float3 stock=float3(1,.98,.92);
            if(uv.y>.29&&uv.y<.386)ink=mix(stock,ink,reveal);
            if(uv.y>=.386&&uv.y<.526)ink=mix(stock,ink,ss(2.34,2.79,u.jitter.z));
            float3 cover=pages.sample(pageFilter,float2(uv.x,1-uv.y),13).rgb;
            ink=mix(cover,ink,ss(9.33,8.21,u.jitter.z));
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
            N=normalize(N+.087*detail*(ridge.x*u.right.xyz+ridge.y*u.up.xyz));
            float mask=fall((y+24)/10.5)*fall((x-31)/31);
            float2 grid=st/3.4,cell=floor(grid);
            float spot=hash(cell+52);
            float2 offset=float2(hash(cell+11),hash(cell+61))*.64+.18;
            float fl=fall(length(fract(grid)-offset)/(.051+.121*spot))*ss(.45,.91,spot);
            albedo*=1-float3(.34,.48,.49)*mask*fl;
            float blush=fall((x-43)/16)*fall((y+23)/11);
            albedo*=1+float3(.038,-.05,-.044)*blush;
            r-=.101*fall(x/14)*fall((y+34)/21);
            r-=.066*fall((x-37)/18)*fall((y+17)/13);
            if(uv.z<1.5){
                float lip=fall((y+62.5)/6)*fall(x/22);
                r-=.088*lip;
                albedo*=1+lip*(noise(float2(1.8*st.x,.27*y))-.5)*float3(.108,.096,.081);
            }
            if(uv.z>1.5&&uv.z<2.5){
                float stubble=max(ss(-57,-78,y-.39*x)*ss(-27,-61,y),ss(50,72,x)*ss(-18,-38,y));
                stubble=max(stubble,ss(30,13,x)*fall((y+58-3*sq(x/20))/5));
                stubble*=1-.9*fall(x/20)*fall((y+69)/7);
                float grain=noise(st*1.4)*.6+noise(st*.46)*.4;
                albedo=mix(albedo,float3(.037,.022,.017),
                    saturate(stubble*(.12+1.08*grain)*.60));
            }
        }
    }
    float lamp=u.key.w,dawn=u.rim.w,sun=u.keyRGB.w;
    float3 area=float3(1,.692,.434);
    float3 cool=mix(float3(.145,.311,.84),float3(.95,1.15,1.37),dawn);
    float3 beam=float3(4.84,2.16,.772)*sun;
    float3 p=f.pos*.001;
    bool room=f.chart.x>0;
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
            float l=floor((floor(t.x)+floor(t.y))*.25);
            float f=floor(t.x)-floor(t.y);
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
        r+=.075*(grain-.5);
        N=normalize(N+float3(1,.17,.62)*(.022*(pore-.5)+.012*veins));
    }
    if(m==20||m==21||m==14||m==18||m==23||m==29){
        float2 pos=f.pos.xy+float2(.735,.303)*f.pos.z;
        float fleck=noise(pos*.72)-.5,clump=noise(pos*.12)-.5,cloud=noise(pos*.02)-.5;
        float strength=m==23?.58:m==29?.27:m==21?.04:.081;
        albedo*=1+strength*(fleck+clump*.55+cloud*.5);
        N=normalize(N+float3(fleck,clump,cloud)*strength*.47);
        if(m==23)albedo*=1-.3*ss(.25,.48,clump);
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
            float2 q=st/float2(6.38,5.21);
            q+=float2(.046,.041)*float2(noise(q*.232),noise(q*.364+3));
            float x=fract(q.x)-.5;
            float z=q.y+.082*cos(6.283*q.x);
            float y=fract(z-.97*abs(x));
            float direction=sign(x);
            float d=abs(x)-.224-.086*sin(6.283*(z-.153));
            float stitch=fall(d/.138);
            float crown=ss(.25,.12,abs(x))*fall((y-.186)/.171);
            float trench=fall((abs(x)-.484)/.102)*fall((y-.72)/.29);
            float yarn=mix(.59+.69*stitch+.47*crown-.21*trench+.073*cos(y*6.28),
                           .885+.182*cos(6.283*st.y/4.85)+.079*cos(st.x*2.5),uv.z);
            float twist=sin(6.283*(.68*st.x+st.y*(.97+direction*.25)));
            float wool=.063*twist+.22*nap+.061*fleck;
            albedo*=1+(yarn-1)*knit+wool*detail+.062*fleck;
            float tu=mix(d*stitch*5.17*direction,.048*sin(st.x*2.52),uv.z);
            float tv=mix(-.174*stitch*cos(6.28*z)+.082*sin(y*6.28),
                         .21*sin(6.283*st.y/4.85),uv.z);
            N=normalize(N+knit*(tu*tangent+tv*along)+detail*nap*.27*along);
            r+=.049*nap;
        }else{
            float twill=sin(6.28*(st.x*.72-st.y*.49));
            float warp=sin(6.28*(st.x*1.8+st.y*.55));
            float age=noise(st*.021)-.5;
            float wash=noise(st*float2(.046,.0093))-.5;
            float stripe=noise(st*float2(.63,.119))-.5;
            float slub=noise(st*float2(.034,.42))-.5;
            albedo*=1+.115*fleck+detail*(.125*twill+.061*warp+.31*nap)+age*(m==7?.151:.053);
            if(m==7){
                albedo*=1+.226*wash+.19*stripe+.129*slub;
                albedo+=float3(.24,.257,.268)*detail*(.01+.062*ss(.21,.47,stripe+.32*slub));
                N=normalize(N+detail*(tangent*.137*stripe+along*.129*slub));
            }
            if(m==16){
                float2 q=cos(st*.083);
                float2 crossbar=ss(-.04,.1,q.x)*float2(.38,.13)+ss(-.04,.1,q.y)*float2(.36,.11);
                float fine=ss(.941,.982,q.x)+ss(.941,.982,q.y);
                float stripe=ss(.73,.85,-q.x)*.54+ss(.73,.85,-q.y)*.6;
                albedo*=.42+crossbar.x+crossbar.y+fine*.19;
                albedo+=float3(.035,.021,.019)*stripe;
            }
            if(m==7)albedo=mix(albedo,float3(.49,.51,.524),.003+.021*ss(.1,.52,age+fleck*.37));
            N=normalize(N+detail*.038*(twill*tangent+warp*along));
        }
    }
    float nv=saturate(dot(N,V)),nd=dot(N,L);
    float3 key=u.keyRGB.xyz;
    float3 rim=u.rimRGB.xyz;
    float3 wrap=skin?float3(.39,.245,.18):float3(.065);
    float3 direct=saturate((nd+wrap)/(1+wrap));
    float3 shadow=skin?mix(float3(.24,.147,.09),float3(1),vis):float3(.055+.945*vis);
    float3 sky=u.skyRGB.xyz*(.72+.28*N.y);
    float edge=powr(1-nv,2.7f);
    float moon=(1-lamp)*(1-sun);
    float3 relative=(u.screen.xyz-f.pos)*.001;
    float3 screen=relative*rsqrt(.0001+dot(relative,relative));
    float3 laptop=u.screen.w*(.078+.922*moon)*float3(.258,.437,.827);
    laptop*=.626/(.167+length_squared(relative));
    float3 fromScreen=laptop*(.17+.83*saturate(dot(screen,N)));
    // Small cool fill from the emissive display ceases at the edges of
    // the table. The panel and the countertop both cast reflected light.
    fromScreen*=.31+.69*ss(.42,.98,p.y);
    float3 diffuse=sky+direct*shadow*key+rim*(saturate(dot(N,B))*(.48+edge));
    diffuse+=float3(.24,.135,.073)*saturate(-N.y)*u.key.w;
    float3 spec=key*gloss(N,V,L,max(.25f,r),f0)*vis+rim*gloss(N,V,B,max(.29f,r),f0);
    float3 c=diffuse*albedo+spec+sky*edge*.21+emission;
    if(skin){
        float3 warm=float3(1,.59,.39);
        float side=saturate(dot(N,B));
        float edgeScatter=powr(1-nv,1.8f);
        float glow=fall((nd+.08)/.51);
        float3 down=float3(.14,.066,.034)*lamp*(.45+.55*saturate(-N.y));
        c=albedo*(sky+down+key*direct*shadow+rim*(.42+.89*edge)*side);
        c+=spec*(m==2?.8:.57)+edgeScatter*(rim*(.106*side)+.041*sky);
        c+=warm*albedo*key*.064*glow*(.37+.63*vis);
        if(m==2)c+=float3(.014,.002,.001)*lamp;
    }
    if(!room&&f.kind<32){
        if(m!=3&&m!=5){
            float shading=skin?(.61+.39*ss(.45,.94,nv)):.57;
            c+=shading*(fromScreen*albedo+gloss(N,V,screen,max(r,.34f),f0)*laptop*.62);
        }
        if(skin){
            c+=sun*albedo*float3(.227,.133,.125)*(.83+.17*N.y);
            // A skin-toned return from the tabletop, strongest at the chin.
            c+=moon*albedo*float3(.099,.066,.061)*(.42+.58*saturate(-N.y));
        }else if(fabric){
            c*=1-moon*float3(.195,.267,.349);
            c*=1-.183*sun;
        }
    }
    if(room){
        float4 light=lampMap.sample(linearEdge,f.chart);
        float4 day=windowMap.sample(linearEdge,f.chart);
        float ao=saturate(light.w);
        float3 P=normalize(float3(0,1.769,0)-p);
        float3 W=normalize(float3(-.75,1.56,-2.46)-p);
        float3 S=normalize(float3(-.58,.256,-1));
        float table=float(p.y>.591&&p.y<.634&&abs(p.x)<.56&&abs(p.z)<.40);
        float pass=table>.5?.18+.82*topSoft(overhead,f.pos,N):1;
        float3 pool=area*lamp*light.rgb*pass;
        float3 bounce=day.rgb*cool+day.w*beam;
        float3 indirect=mix(float3(.027,.041,.092),float3(.083,.153,.28),dawn)*(.75+.25*N.y);
        indirect+=area*lamp*(.044+.15*fall(length(p-float3(0,1,0))*.79));
        indirect+=float3(.081,.168,.335)*(1-lamp)*(1-sun)*fall(length(p-float3(-.27,.78,.04))*1.14);
        // Amber practical strips under wall cabinets and a dim hallway lamp.
        float shelf=fall((p.x-.85)/.72)*fall((p.z+2.14)/.37)*fall((p.y-1.24)/.48);
        float side=fall((p.x+1.98)/.41)*fall((p.z-.79)/.55)*fall((p.y-1.19)/.44);
        float landing=ss(2.1,2.75,p.x)*(.44+.5*fall((p.z+.44)/.8))*fall((p.y-1.43)/.97);
        indirect+=area*((shelf+side)*.85*lamp+landing*.79);
        float3 morning=float3(.64,.358,.158)*sun*(.36+.59*saturate(-N.z+.2*N.y));
        float3 lights=(indirect+morning+.45*fromScreen)*ao+pool+bounce;
        float3 specular=gloss(N,V,P,max(r,.32f),f0)*area*lamp*min(1.f,light.x)*pass;
        specular+=gloss(N,V,W,max(r,.39f),f0)*cool*min(.66f,day.x);
        specular+=gloss(N,V,S,max(r,.28f),f0)*beam*day.w;
        c=albedo*lights+specular+lights*.042*edge;
        if(table){
            c*=.88;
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
            float d=length(f.pos.xz-u.cup.xz);
            if(u.cup.w>0&&abs(u.cup.y-630)<30){
                c*=1-.4*fall(d/43);
                c+=area*.38*fall((d-30)/5)*lamp;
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
        if(p.z< -1.67&&p.x>.25)bulb+=area*lamp*.63*fall((p.y-1.23)/.48);
        c=albedo*(bulb+patio+bounce)+gloss(N,V,light,r,f0)*area*lamp*.25;
        if(hard)c+=.21*f0*(bulb+bounce);
    }
    if(m==10||m==11||m==21||m==22||m==28){
        float3 R=reflect(-V,N);
        float3 toLamp=normalize(float3(0,1.78,0)-p);
        float3 toSky=normalize(float3(-.68,1.42,-2.36)-p);
        float spot=fall(length(R-toLamp)/(.102+.46*r));
        float panel=fall(length(R-toSky)/(.32+.32*r));
        float strip=fall((R.x*.78+R.z*.62-.15)/(.036+.16*r))*ss(-.7,.36,R.y);
        float3 fake=area*lamp*(spot*6.4+strip*1.4)+panel*cool*2.48;
        c+=fresnel(f0,nv)*fake*(1.-r);
    }
    if(p.z< -1.52&&p.x>.66&&p.x<1.82&&p.y>.85&&p.y<1.44){
        // Pool around the grate and the cool return of the chrome ring.
        float3 toward=float3(1.27,.943,-1.85)-p;
        float2 local=toward.xz;
        float ring=length(local);
        float bounce=fall((ring-.075)/.078)*fall(toward.y/.086)*u.jet.w;
        c+=float3(.027,.161,.538)*bounce*(.32+.68*saturate(-N.y));
        if(!room&&f.kind>=32&&(m==11||hard)){
            float3 R=reflect(-V,N);
            // The long fixture below the range hood, the tiled wall,
            // and the two circular lamps reflected in enamel.
            float3 center=float3(1.29,1.579,-1.918);
            float width=ss(.46,.21,r);
            float blur=.03+r*.33;
            float3 delta=p+R*(center.y-p.y)/max(.01f,R.y)-center;
            float rib=fall((delta.z+.065)/blur)*ss(.32,.27,abs(delta.x))*ss(.1,.29,R.y);
            float twin=ss(.077+blur,.026,length(float2(abs(delta.x)-.198,delta.z)));
            float3 glint=float3(1,.743,.472)*(5.61*twin+2.89*rib);
            float curtain=fall((R.x+.64)/(.026+blur))*ss(-.18,.01,R.y);
            glint+=curtain*float3(.45,.61,.89);
            glint+=float3(.14,.25,.32)*ss(.26,.63,R.z);
            c+=glint*width*fresnel(f0,nv)*(.62+.37*lamp);
            c+=albedo*(.118+.72*saturate(N.y))*float3(.94,.88,.736)*(.67+.33*lamp);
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
            roomLight+=float3(2.4,1.37,.71)*ss(.126,.384,R.x)*ss(.49,.26,abs(R.y-.053));
            float door=ss(.024+soft,.011,abs(R.x-.496));
            float handle=fall((R.x-.417)/(.006+soft));
            roomLight+=float3(.78,.602,.31)*(handle*2.38-.55*door)*ss(.172,.122,abs(R.y-.08))*ss(.08,.29,R.z);
            float hot=ss(-.47,.36,R.x)*ss(.91,.72,R.x);
            roomLight+=float3(4.1,3.61,2.22)*hot*fall((R.y-.736+.39*R.x)/(.018+soft*1.26));
            roomLight+=float3(.025,.088,.32)*ss(-.57,-.71,R.y);
            c+=roomLight*fresnel(f0,nv)*width*(.64+.36*lamp);
            if(m==11){
                float3 strip=normalize(float3(.22,.93,.567));
                c+=albedo*float3(.49,.42,.29)*saturate(dot(strip,N));
                c+=gloss(N,V,strip,r,f0)*float3(.68,.54,.39);
            }
        }
        if(room&&p.y<.969&&p.y>.91&&m!=20&&m!=21){
            float2 base=u.spout.xz*.001-u.jet.xz*.13488;
            float dist=length(p.xz-base);
            float h=u.spout.y*.001-.14812-.956;
            c*=1-.81*fall(dist/.122)*fall(h/.111);
        }
    }
    if(m==28){
        float2 grain=f.pos.xy+float2(.39,.7)*f.pos.z;
        float vein=fall((noise(grain*.17)-.34)/.023);
        c=.48*c+.40*sky+.26*albedo+edge*.88;
        c+=(.46*vein+.19*noise(grain*1.63))*float3(.61,.75,.89);
    }
    if(m==25)c=mix(albedo*.39+float3(.011,.021,.062),float3(.472,.471,.579),dawn);
    if(m==26)c=albedo*r*(1-.953*dawn)+float3(.748,.663,.647)*dawn;
    if(m==15){
        float horizon=ss(.21,-.06,-V.y);
        float3 night=mix(float3(.008,.025,.11),float3(.075,.15,.39),horizon);
        c=mix(night,mix(float3(.754,1.119,1.67),float3(2.96,1.43,.683),horizon),dawn);
    }
    if(fabric){
        float fuzz=powr(1-nv,3.5f)*.31f;
        c+=fuzz*(sky*.65+rim*max(0.f,dot(N,B))+.28*key*vis)*(m==6?1:.61);
    }
    if(m==4){
        // Fibre direction from the longitudinal parameter, with shifted
        // primary and secondary lobes and fine breakup across each lock.
        float3 T=normalize(float3(uv.zw,f.tz));
        float azimuth=uv.x*97.f;
        float2 st=float2(azimuth+.53*sin(uv.y*5.78+.093*azimuth),uv.y*2.08);
        float broad=noise(st*float2(.156,.41));
        float streak=noise(st*float2(.49,.864));
        float fine=noise(st*float2(1.7,1.37));
        float coverage=ss(2.14,.331,fwidth(st.x));
        float strand=mix(.52,fine,coverage);
        float dye=.41+.362*broad+.286*streak+.504*strand;
        T=normalize(T+.079*N*(broad-.34)+.055*N*(streak-.5));
        float3 A=normalize(L+V),C=normalize(B+V);
        float tilt=.092*(.21+broad)+.072*(strand-.53);
        float hot=fall((dot(T,A)+tilt)/.153)*(.173+.827*saturate(dot(N,A)));
        float back=fall((dot(T,C)-.072)/.223)*(.27+.73*saturate(dot(N,C)));
        float secondary=fall((dot(T,A)-.28)/.23);
        float3 brown=float3(.99,.793,.624);
        float strength=.51+.77*streak+.51*strand;
        c=albedo*(.48*sky+direct*shadow*key+.32*rim*edge);
        c+=key*(.049*hot*brown+.015*secondary*float3(.91,.51,.38))*(.128+.872*vis)*strength;
        c+=rim*(.137*back+.106*edge)*(.165+.835*saturate(dot(N,B)))*strength;
        c*=dye*(.52+.54*strand+.38*streak);
        c+=edge*sky*.038;
    }
    if(m==3){
        // A recessed iris under a smooth wet cornea. Vary hue and radial
        // detail independently, with a soft limbal ring. The second small
        // reflection is the cool kitchen window.
        float2 st=uv.xy;
        float d=length(st),angle=atan2(st.y,st.x);
        float grain=.58*noise(float2(51*angle,9*d))+.42*noise(float2(19*angle,4*d));
        float rays=.5+.5*sin(103*angle+13*grain+d*5);
        float3 iris=mix(float3(.036,.011,.007),float3(.213,.069,.023),grain+.145*rays);
        iris*=.55+.56*saturate(-st.y+.13);
        iris*=1+.41*fall((d-.6)/.094);
        iris=mix(iris,float3(.022,.007,.004),ss(.77,1,d));
        iris=mix(float3(.0019,.00091,.0019),iris,ss(.46+.051*moon,.536+.051*moon,d));
        float canthus=ss(.63,1,abs(uv.w));
        float caustic=ss(.21,.83,abs(uv.w));
        float trailing=noise(float2(uv.w*13,st.y*7));
        float vein=fall((sin(st.y*24+trailing*4.3)+.11)/.184)*caustic;
        float3 white=mix(float3(.834,.761,.685),float3(.493,.285,.241),canthus);
        white*=1-.074*vein*float3(.267,.87,1);
        white*=.902+.098*ss(.89,.18,abs(st.y));
        white*=.726+.274*ss(1,.34,abs(uv.w));
        float3 base=mix(iris,white,ss(.952,1.039,d));
        base*=1-.114*fall((d-1.026)/.057);
        c=base*(sky+key*.388+rim*.067+laptop*.425)*(.223+.777*uv.z)*(.71+.29*vis);
        float2 q=float2(dot(N,u.right.xyz),dot(N,u.up.xyz));
        float2 aim=float2(dot(V,u.right.xyz),dot(V,u.up.xyz));
        float2 glint=st+.329*(q-aim);
        float light=.46+.54*max(lamp,dawn);
        float2 rectangle=abs(st-float2(-.096,-.36));
        c+=laptop*ss(.252,.156,max(rectangle.x,1.76*rectangle.y))*uv.z;
        float2 spot=glint-float2(.405+.067*dot(L,u.right.xyz),.347+.12*dot(L,u.up.xyz));
        float2 door=(glint-float2(-.59,.122))*float2(1,.43);
        float strip=ss(.123,.058,max(abs(door.x),abs(door.y)))*ss(.002,.013,abs(door.x));
        c+=light*(float3(3.24,2.81,2.29)*fall(length(spot)/.109)+
           float3(.82,.73,.65)*fall(length(spot-float2(.095,-.132))/.041)+
           float3(.058,.091,.157)*strip+float3(.019,.032,.045)*fall(length(spot)/.382));
        c+=sky*fall((d-.77)/.39)*saturate(st.y)*.075;
        c+=float3(.024,.014,.011)*saturate(-st.y)*fall((d-.89)/.079)*lamp;
        c+=float3(.012,.017,.026)*fall((st.y-.365)/.242)*fall((st.x-.06)/.77)*uv.z;
        c+=key*.091*ss(-.03,-.74,st.y)*fall((uv.z-.78)/.072)*ss(.937,.36,abs(uv.w));
    }
    if(m==5)c=albedo*(.5+.32*direct+.197*vis)*mix(float3(1,.946,.889),float3(.237,.316,.49),moon)+albedo*.17*fromScreen;
    if(m==12){
        float on=p.x>2.4||(p.x< -2.53&&p.z<0)?1:lamp;
        c=albedo*(.07+on*r+.32*dawn);
    }
    if(m==19)c=albedo*(uv.w*(1.54-.47*moon))+.04*spec;
    float3 n=float3(dot(N,u.right.xyz),dot(N,u.up.xyz),dot(N,u.back.xyz));
    switch (int(u.motion.y)){
        case 1: c=n*.5+.5;break;
        case 2: c=float3(vis);break;
        case 3: c=powr(saturate(albedo),float3(1/2.2));break;
        case 4: c=float3(nd*.5+.5);break;
        case 5: c=float3(ss(210,4200,z),.76*ss(80,2160,z),ss(70,1470,z));break;
        case 6: c=mix(float3(.084,.693,.769),float3(.812,.38,.068),float(z>u.back.w))*
                     ss(.3,8,abs(1-u.back.w/z)*u.film.x*9/u.right.w);break;
    }
    return {half4(half3(c),half(z)),half4(half3(n),half(scatter))};
}

// Intersect the actual tapered tumbler in camera space. Keep a separate
// meniscus and thick, polished foot. The pre-composited opaque colour is
// behind the glass, so a hand in front stays in front and a finger behind
// the water refracts with the rest of the table.
void crystal(texture2d<float> src,constant Params& u,float2 st,thread float4& base){
    if(u.cup.w==0)return;
    float3 A=u.axis.xyz,origin=u.eye.xyz-u.cup.xyz;
    float2 xy=(st-.5)*float2(u.right.w,-u.up.w)-u.jitter.xy*float2(u.right.w,u.up.w)/u.film.xy;
    float3 D=normalize(u.right.xyz*xy.x+u.up.xyz*xy.y-u.back.xyz*u.eye.w);
    float dp=-dot(D,u.back.xyz);
    float a=dot(D,A),b=dot(origin,A);
    float3 dv=D-A*a,p=origin-A*b;
    float rise=5.f/115.f,r=33.5+rise*b;
    float x=dot(dv,dv)-sq(a*rise);
    float y=dot(dv,p)-a*rise*r;
    float z=dot(p,p)-r*r;
    float disc=y*y-x*z;
    if(disc<0||x<=.001)return;
    float near=(-y-sqrt(disc))/x,far=(-y+sqrt(disc))/x;
    float y0=(0-b)/(a+.0000001),y1=(115-b)/(a+.0000001);
    float lo=max(near,min(y0,y1)),hi=min(far,max(y0,y1));
    if(hi<lo||lo*dp>=base.w+1.8||lo<12)return;
    float h=clamp(b+near*a,0.f,115.f);
    float waterT=(81-b)/(a+.0000001);
    bool water=waterT>=lo&&waterT<hi&&waterT*dp<base.w+.3;
    bool open=near<lo-.05;
    float3 N=normalize(p+dv*near-.0435*A*(33.5+h*rise));
    float3 reflectDir=reflect(D,N);
    float2 n=float2(dot(N,u.right.xyz),-dot(N,u.up.xyz));
    float c=saturate(dot(-D,N)),fres=.048+.952*powr(1-c,3.f);
    float band=saturate((hi-lo)*.7);
    float t=dp*lo;
    float2 px=u.eye.w/(float2(u.right.w,u.up.w)*t);
    float filled=ss(81.6,80,h);
    float foot=ss(14,9,h);
    float2 uv=st-n*px*mix(4.8,46.,filled)*(1-.9*foot);
    float4 refracted=src.sample(linearEdge,uv);
    float3 through=mix(base.xyz,refracted.xyz,(refracted.w>t-.8?.67:0.)*(open?.08:1));
    if(filled>.01)through=mix(through,through*float3(.72,.85,.95)+float3(.023,.042,.062),filled*.82);
    float3 w=normalize(float3(-750,1580,-2460)-u.cup.xyz);
    float3 k=normalize(float3(0,1760,0)-u.cup.xyz);
    float3 reflection=float3(.18,.29,.47)*(.33+.61*u.key.w);
    reflection+=float3(1,.74,.44)*u.key.w*(fall(length(reflectDir-k)/.47)*2.45);
    reflection+=float3(.51,.76,1.24)*fall(length(reflectDir-w)/.63)*1.35;
    float3 tint=float3(1,.91,.74)*(.31+.69*u.key.w);
    float3 shine=tint*(1.72*fall((n.x+.516)/.041)+.61*fall((n.x+.421)/.022)+.73*fall((n.x-.754)/.076));
    shine*=.54+.42*ss(18,113,h);
    float lip=fall((h-113.65)/1.96)+.38*fall((h-110)/1.2);
    float heel=fall((h-5)/3.1)+.25*fall((h-10)/1.8);
    float meniscus=fall((h-81)/1.21);
    float3 col=mix(through,reflection,min(.96f,fres+.1f))+shine*.66;
    col+=tint*(lip*(.24+.55*(1-c))+.28*heel+.17*meniscus);
    col+=float3(.06,.08,.12)*(1-fres);
    if(foot>.5)col*=.62+.52*heel;
    if(open)col=mix(through,col,.25);
    if(water){
        float ring=fall((length(p+dv*waterT)-34.51)/1.15);
        col=mix(col,float3(.37,.44,.52)*(1+.26*u.key.w),.33)+tint*.36*ring;
    }
    float fade=ss(-1.7,.4,base.w-t)*band;
    base.xyz=mix(base.xyz,col,fade);
    base.w=mix(base.w,t,fade);
}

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
    float3 from=u.eye.xyz-u.spout.xyz;
    float2 seg=sphereRay(from-float3(0,177,0),ray,336);
    float2 ht=slab(from.y,ray.y,-4,432);
    float low=max(max(seg.x,ht.x),1.f),high=min(min(seg.y,ht.y),stop);
    if(high<=low)return;
    float stride=(high-low)/40;
    float density=0;
    float2 across=float2(-u.jet.z,u.jet.x);
    for(int i=0;i<40;i++){
        float3 p=from+ray*(low+(i+rnd)*stride);
        float y=max(p.y,0.f),f=y/432.f;
        float kick=(1-exp(-y/66))*(63+66*strength);
        float2 center=u.jet.xz*(kick+.053*y)+u.drift.xz*ss(0,136,y);
        float radius=4.7+.186*y;
        float2 q=p.xz-center;
        if(dot(q,q)>sq(3.2*radius))continue;
        float tt=seconds*(1.2+.39*strength);
        float wobble=(y*.044-tt*6.62);
        center+=radius*(across*(.53*sin(.68*wobble)+.19*cos(wobble*1.58))
                       +u.jet.xz*(.39*cos(.71*wobble-tt)+.22*sin(1.76*wobble)))*ss(0,47,y);
        float2 r=p.xz-center;
        float travel=y-seconds*212;
        float2 g=float2(dot(r,across)+travel*.335,travel-dot(r,u.jet.xz)*.63)*.023;
        float billow=noise(g);
        float2 warp=float2(billow,noise(g.yx*.83+float2(6.8,4)))-.5;
        float2 shape=r/radius+warp*1.69;
        float a=noise(g*1.91+warp*1.36+tt);
        float b=noise(g*3.71+2.06*warp+2.75*a);
        float flow=exp(-dot(shape,shape)*1.21)*ss(.175,.81,.27*billow+.49*a+.24*b);
        float edge=exp(-dot(shape,shape)*.56)*.081;
        density+=(flow+edge)*ss(1,11,y)*sq(1-f)/(radius+2);
    }
    float opacity=1-exp(-density*stride*(.116+.56*strength)*ss(0,.25,strength));
    float3 mist=mix(float3(.417,.524,.681),float3(.958,.894,.789),u.key.w);
    image.xyz=mix(image.xyz,mist+image.xyz*.21,opacity);
}

kernel void scatter(texture2d<float,access::sample> src [[texture(0)]],
                    texture2d<float,access::sample> geom [[texture(1)]],
                    texture2d<half,access::write> out [[texture(2)]],
                    constant Params& u [[buffer(0)]],uint2 gid [[thread_position_in_grid]]){
    float2 st=(float2(gid)+.5)/u.film.xy;
    float4 a=src.read(gid);
    if(u.motion.y>0){
        out.write(half4(half3(a.rgb),max(1.h,half(a.w))),gid);return;
    }
    if(a.w<=0){
        float3 backdrop=mix(float3(.063,.091,.161),float3(.019,.028,.052),st.y);
        out.write(half4(half3(backdrop),6500),gid);return;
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
            float3 w=exp(-sq(dist)*float3(.036,.099,.198))*geom.sample(nearEdge,pos).w;
            ws+=w;sum+=s.xyz*w;
        }
    }
    col=mix(col,sum/ws,geo.w*.59);
    col*=exp(-occ*(.071*float3(.93,1,1.08)));
    a.xyz=col;
    crystal(src,u,st,a);
    vapor(u,st,a);
    out.write(half4(a),gid);
}
// Thin-lens disc gather. Reject nearer occluders in the far pass and
// expand objects in front of the focus plane by their own circle of
// confusion. Rotate the sample pattern per subpixel, not with movie time.
kernel void finish(texture2d<float,access::sample> src [[texture(0)]],
                   texture2d<float,access::sample> geom [[texture(1)]],
                   texture2d<half,access::read_write> history [[texture(2)]],
                   constant Params& u [[buffer(0)]],uint2 gid [[thread_position_in_grid]]){
    float2 st=(float2(gid)+.5)/u.film.xy;
    float4 a=src.read(gid);
    float amount=u.film.z*u.film.x/u.right.w;
    float focus=u.back.w;
    float limit=clamp(u.film.x*.033f,10.f,48.f);
    float coc=amount*(1-focus/a.w);
    float blur=min(abs(coc),limit);
    float phase=3.531*u.jitter.w;
    float2 first=float2(cos(phase),sin(phase));
    float3 col=a.xyz;
    if(blur>.49){
        float2 d=first;
        float k=.66;col*=k;
        for(int i=0;i<52;i++){
            d=turn(d);
            float2 delta=d*sqrt((i+.441f)/52)*blur;
            float4 s=src.sample(linearEdge,st+delta/u.film.xy);
            float tap=amount*(1-focus/s.w);
            float weight=coc>0?ss(coc*.16,coc*.86,tap):ss(coc*.13,coc*.87,tap);
            float edge=delta.x*delta.x+delta.y*delta.y;
            weight*=.94+.147*edge/(blur*blur);
            col+=s.xyz*weight;k+=weight;
        }
        col/=k;
    }
    if(coc>-.84*limit&&amount>1.1){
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
        float cover=ss(.02,.86,count/29.);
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
    float3 f=(c*(2.51*c+.039))/(c*(2.45*c+.61)+.153);
    float y=dot(f,float3(.224,.706,.07));
    f=mix(f,float3(y),.061+.19*ss(.62,1.05,y));
    f+=float3(.003,.0033,.0044)*(1-ss(.006,.21,y));
    return powr(saturate(f),float3(1.f/2.2));
}
kernel void grade(texture2d<float,access::sample> frame [[texture(0)]],
                  texture2d<float,access::sample> near [[texture(1)]],
                  texture2d<float,access::sample> far [[texture(2)]],
                  constant Params& u [[buffer(0)]],device uchar4* dst [[buffer(1)]],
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
    col=col*.935+local*.055+haze*(.041+.021*sun)+halation;
    float v=dot(st-.5,st-.5);
    float3 rgb=tone(col*u.film.w*(1-.49*v-.33*v*v));
    float grain=hash(float2(gid)+fract(u.jitter.z*17.13)*664)-.5;
    rgb+=grain*.0118;
    rgb*=ss(.0,.052,u.film.w);
    dst[gid.y*uint(u.film.x)+gid.x]=uchar4(uchar3(saturate(rgb)*255+.5),255);
}
