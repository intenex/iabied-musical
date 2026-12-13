#include <metal_stdlib>
using namespace metal;

struct Vertex {float4 p,n,c,uv;};
struct Params {
    float4 eye,right,up,back,center,sx,sy,key,rim,keyRGB,skyRGB,rimRGB,film,jitter,cup,axis,screen,spout;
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
vertex float4 sunVS(uint i [[vertex_id]],device const Vertex* vs [[buffer(0)]],constant Params& u [[buffer(1)]]){
    float k=vs[i].p.w;
    return k>=32||k==13||k==27?float4(0,0,-1,1):float4(projectLight(vs[i].p.xyz,u),1);
}
inline Fragment project(Vertex a,constant Params& u,float2 chart){
    float3 v=a.p.xyz-u.eye.xyz;
    float d=-dot(v,u.back.xyz);
    float2 xy=float2(dot(v,u.right.xyz)/u.right.w,dot(v,u.up.xyz)/u.up.w);
    float4 clip=float4(2*u.eye.w*xy+u.jitter.xy*2*d/u.film.xy,d-12.f,d);
    return {clip,a.p.xyz,a.n.xyz,a.c.xyz,a.n.w,a.c.w,a.uv,uint(a.p.w+.5),chart};
}

vertex Fragment lensVS(uint i [[vertex_id]],device const Vertex* vs [[buffer(0)]],constant Params& u [[buffer(1)]]){
    return project(vs[i],u,float2(0));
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
    float depth=proj.z-.37*texel;
    float block=0,dist=0;
    float2 disk=float2(.923,.384);
    for(int i=0;i<12;i++){
        float d=depth-map.sample(nearEdge,uv+disk*(.017*(i+.3)/12));
        float w=step(.0001,d);
        block+=w;dist+=w*d;disk=turn(disk);
    }
    float radius=clamp(.59*dist/(block+.01),1.3*texel,.026);
    float sum=0;
    for(int i=0;i<24;i++){
        sum+=map.sample_compare(compare,uv+disk*(radius*sqrt((i+.4)/24)),depth);
        disk=turn(disk);
    }
    return sum/24;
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
    float scatter=skin?1:0;
    float vis=f.kind>=32?1:visibility(map,f.pos,N,u);
    if(m==18||m==19){
        float3 ink=pages.sample(pageFilter,float2(uv.z==7?fract(uv.x):uv.x,1-uv.y),uint(uv.z+.5)).rgb;
        if(uv.z>.5&&uv.z<1.5){
            float reveal=uv.w*ss(5.57,5.64,u.jitter.z)*ss(7.5,6.9,u.jitter.z);
            float3 stock=float3(1,.98,.92);
            if(uv.y>.29&&uv.y<.386)ink=mix(stock,ink,reveal);
            if(uv.y>=.386&&uv.y<.526)ink=mix(stock,ink,ss(2.34,2.79,u.jitter.z));
            ink=mix(stock,ink,ss(9.3,8.21,u.jitter.z));
        }
        albedo*=powr(ink,float3(2.2));
    }
    if(skin){
        float2 st=uv.xy;
        float micro=noise(st*2.f)-.5;
        albedo*=1+.032*micro+.021*(noise(st*.39)-.5);
        r+=micro*.04;
        if(m==1&&uv.z>.5){
            float x=abs(uv.w),y=uv.y;
            float mask=fall((y+25)/10)*fall((x-30)/31);
            float2 grid=st/3.4,cell=floor(grid);
            float spot=hash(cell+52);
            float2 offset=float2(hash(cell+11),hash(cell+61))*.64+.18;
            float fl=fall(length(fract(grid)-offset)/(.052+.101*spot))*ss(.51,.94,spot);
            albedo*=1-float3(.34,.48,.49)*mask*fl;
            float blush=fall((x-43)/16)*fall((y+23)/11);
            albedo*=1+float3(.038,-.05,-.044)*blush;
            r-=.08*fall(x/14)*fall((y+34)/21);
            if(uv.z>1.5&&uv.z<3.5){
                float stubble=max(ss(-57,-78,y-.39*x)*ss(-27,-61,y),ss(50,72,x)*ss(-18,-38,y));
                stubble=max(stubble,ss(30,13,x)*fall((y+58-3*sq(x/20))/5));
                stubble*=1-.9*fall(x/20)*fall((y+69)/7);
                float grain=noise(st*1.4)*.6+noise(st*.46)*.4;
                albedo=mix(albedo,uv.z>2.5?float3(.19,.15,.124):float3(.037,.022,.017),
                    saturate(stubble*(.12+1.08*grain)*.60));
            }
        }
    }
    float lamp=u.key.w,dawn=u.rim.w,sun=ss(.67,1.,dawn);
    float3 area=float3(1,.692,.434);
    float3 cool=mix(float3(.115,.245,.68),float3(1.09,1.36,1.69),dawn);
    float3 beam=float3(3.8,1.82,.68)*sun;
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
        float3 tangent=dfdx(f.pos)*dfdy(st.y)-dfdy(f.pos)*dfdx(st.y);
        tangent*=rsqrt(max(dot(tangent,tangent),1.e-8f));
        float3 along=cross(N,tangent);
        float detail=1-ss(.66,2.95,length(footprint));
        float nap=noise(st*1.52)-.5;
        float fleck=noise(st*.14)-.5;
        if(m==6){
            // Each paired leg of a stockinette stitch curves back into the
            // next row. The neck band uses alternating knit and purl ribs.
            float2 q=st/float2(5.05,4.1);
            float x=fract(q.x)-.5;
            float y=fract(q.y-1.44*abs(x));
            float v=abs(x)-.214+.068*cos(6.283*y);
            float stitch=fall(v/.164);
            float crotch=fall((y-.07)/.15)*fall(x/.225);
            float rib=cos(6.283*st.y/4.53);
            float stripe=cos(6.283*(st.x*.8-st.y*1.8));
            float value=mix(.765+.432*stitch-.224*crotch+.074*cos(y*6.28),.9+.171*rib,uv.z);
            albedo*=1+(.021*stripe*detail+.18*nap+value-1)*detail+.058*fleck;
            float yarn=mix((v*stitch*3.8)*sign(x),.105*sin(6.283*st.y/4.53),uv.z);
            N=normalize(N+detail*(yarn*tangent+(.037*sin(y*6.28)+nap*.1)*along));
        }else{
            float twill=sin(6.28*(st.x*.72-st.y*.49));
            float warp=sin(6.28*(st.x*1.8+st.y*.55));
            float age=noise(st*.021)-.5;
            albedo*=1+.055*fleck+detail*(.05*twill+.031*warp+.240*nap)+age*(m==7?.136:.053);
            if(m==16){
                float2 q=cos(st*.114);
                albedo*=.84+.18*q.x+.13*q.y+.18*step(.85,q.x)+.11*step(.82,q.y);
            }
            if(m==7)albedo=mix(albedo,float3(.53,.545,.56),.005+.015*ss(.1,.52,age+fleck*.37));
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
        float3 lights=indirect*ao+pool+bounce;
        float3 specular=gloss(N,V,P,max(r,.32f),f0)*area*lamp*min(1.f,light.x)*pass;
        specular+=gloss(N,V,W,max(r,.39f),f0)*cool*min(.66f,day.x);
        specular+=gloss(N,V,S,max(r,.28f),f0)*beam*day.w;
        c=albedo*lights+specular+lights*.042*edge;
        if(table){
            c*=.88;
            float d=length(f.pos.xz-u.cup.xz);
            if(u.cup.w>0&&abs(u.cup.y-630)<30){
                c*=1-.4*fall(d/43);
                c+=area*.38*fall((d-30)/5)*lamp;
            }
        }
        if(hard)c+=lights*f0*(.28+.47*edge);
    }
    if(f.kind>=32&&!room&&m!=12&&m<25){
        float3 light=normalize(float3(0,1.74,0)-p);
        float3 w=normalize(float3(-.75,1.59,-2.46)-p);
        float3 bulb=area*lamp*(.074+.64*saturate(dot(N,light))/(.51+length_squared(p-float3(0,1.74,0))));
        float3 patio=area*.39*ss(2.05,2.58,p.x);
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
    if(m==28){
        float2 grain=f.pos.xy+float2(.39,.7)*f.pos.z;
        float vein=fall((noise(grain*.17)-.34)/.023);
        c=.48*c+.40*sky+.26*albedo+edge*.88;
        c+=(.46*vein+.19*noise(grain*1.63))*float3(.61,.75,.89);
    }
    if(m==25)c=mix(albedo*.39+float3(.011,.021,.062),float3(.256,.309,.413),dawn);
    if(m==26)c=albedo*r*(1-.953*dawn)+float3(.28,.35,.44)*dawn;
    if(m==15){
        float horizon=ss(.21,-.06,-V.y);
        float3 night=mix(float3(.008,.025,.11),float3(.075,.15,.39),horizon);
        c=mix(night,mix(float3(.65,.9,1.5),float3(1.74,1.15,.74),horizon),dawn);
    }
    if(fabric){
        float fuzz=powr(1-nv,3.5f)*.31f;
        c+=fuzz*(sky*.65+rim*max(0.f,dot(N,B))+.28*key*vis)*(m==6?1:.61);
    }
    if(m==4){
        // Fibre direction from the longitudinal parameter, with shifted
        // primary and secondary lobes and fine breakup across each lock.
        float3 T=normalize(float3(uv.zw,f.tz));
        float2 st=float2(uv.x*96+1.63*sin(uv.y*3.5+floor(uv.x)),uv.y*1.6);
        float broad=noise(st*float2(.16,.4));
        float strand=mix(noise(st),.5,ss(.52,2.,fwidth(st.x)));
        float s=.42+.63*broad+.52*strand;
        float3 A=normalize(L+V),C=normalize(B+V);
        float tilt=.148*(.34+broad);
        float hot=fall((dot(T,A)+tilt)/.205)*(.24+.76*saturate(dot(N,A)));
        float cool=fall((dot(T,C)-.08)/.285)*(.25+.75*saturate(dot(N,C)));
        c=albedo*(.54*sky+direct*shadow*key+.3*rim*edge);
        c+=key*(.047*hot+.013*fall((dot(T,A)-.3)/.22))*float3(1,.86,.73)*(.24+.76*vis);
        c+=rim*(.152*cool+.08*edge)*(.24+.76*saturate(dot(N,B)));
        c*=s*(.66+.58*strand);
    }
    if(m==3){
        // A recessed iris under a smooth wet cornea. Vary hue and radial
        // detail independently, with a soft limbal ring. The second small
        // reflection is the cool kitchen window.
        float2 st=uv.xy;
        float d=length(st),angle=atan2(st.y,st.x);
        float grain=.58*noise(float2(51*angle,9*d))+.42*noise(float2(19*angle,4*d));
        float rays=.5+.5*sin(103*angle+13*grain+d*5);
        float3 iris=mix(float3(.069,.025,.012),float3(.261,.104,.043),grain+.136*rays);
        iris*=.55+.56*saturate(-st.y+.13);
        iris*=1+.41*fall((d-.6)/.094);
        iris=mix(iris,float3(.022,.007,.004),ss(.77,1,d));
        iris=mix(float3(.0048,.0021,.0025),iris,ss(.462,.537,d));
        float canthus=ss(.63,1,abs(uv.w));
        float3 white=mix(float3(.835,.737,.648),float3(.49,.277,.236),canthus);
        white*=.66+.34*ss(1,.3,abs(uv.w));
        float3 base=mix(iris,white,ss(.966,1.028,d));
        c=base*(sky+key*.39+rim*.073)*(.45+.55*uv.z)*(.73+.27*vis);
        float2 q=float2(dot(N,u.right.xyz),dot(N,u.up.xyz));
        float2 aim=float2(dot(V,u.right.xyz),dot(V,u.up.xyz));
        float2 glint=st+.17*(q-aim);
        float light=.64+.36*max(lamp,dawn);
        float2 spot=glint-float2(.345,.318);
        float2 door=(glint-float2(-.56,.125))*float2(1,.43);
        float strip=ss(.123,.058,max(abs(door.x),abs(door.y)))*ss(.002,.013,abs(door.x));
        c+=light*(float3(2.28,1.88,1.51)*fall(length(spot)/.119)+
           float3(.92,.78,.65)*fall(length(spot-float2(.104,-.121))/.044)+
           float3(.122,.179,.328)*strip+float3(.058,.082,.112)*fall(length(spot)/.37));
        c+=sky*fall((d-.77)/.39)*saturate(st.y)*.106;
    }
    if(m==5)c=albedo*(.55+.34*direct+.22*vis)*float3(1,.96,.91);
    if(m==12){
        float on=p.x>2.4||(p.x< -2.53&&p.z<0)?1:lamp;
        c=albedo*(.07+on*r+.32*dawn);
    }
    if(m==19)c=albedo*(uv.w*1.72)+.04*spec;
    float3 n=float3(dot(N,u.right.xyz),dot(N,u.up.xyz),dot(N,u.back.xyz));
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

kernel void scatter(texture2d<float,access::sample> src [[texture(0)]],
                    texture2d<float,access::sample> geom [[texture(1)]],
                    texture2d<half,access::write> out [[texture(2)]],
                    constant Params& u [[buffer(0)]],uint2 gid [[thread_position_in_grid]]){
    float2 st=(float2(gid)+.5)/u.film.xy;
    float4 a=src.read(gid);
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
            float3 w=exp(-sq(dist)*float3(.018,.062,.134))*geom.sample(nearEdge,pos).w;
            ws+=w;sum+=s.xyz*w;
        }
    }
    col=mix(col,sum/ws,geo.w*.63);
    col*=exp(-occ*(.071*float3(.93,1,1.08)));
    a.xyz=col;
    crystal(src,u,st,a);
    out.write(half4(a),gid);
}
float3 tone(float3 c){
    c=max(c,0.f);
    float3 f=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);
    return powr(saturate(f),float3(1.f/2.2));
}
kernel void finish(texture2d<float,access::sample> src [[texture(0)]],
                   texture2d<float,access::sample> geom [[texture(1)]],
                   texture2d<half,access::read_write> history [[texture(2)]],
                   constant Params& u [[buffer(0)]],device uchar4* dst [[buffer(1)]],
                   uint2 gid [[thread_position_in_grid]]){
    float2 st=(float2(gid)+.5)/u.film.xy;
    float4 a=src.read(gid);
    float amount=u.film.z*u.film.x/u.right.w;
    float blur=clamp(amount*abs(1-u.back.w/a.w),0.f,42.f);
    float3 col=a.xyz;
    if(blur>.5){
        float2 d=float2(.82,.573);
        float k=1;
        for(int i=0;i<48;i++){
            d=turn(d);float2 delta=d*sqrt((i+.5f)/48)*blur;
            float4 s=src.sample(linearEdge,st+delta/u.film.xy);
            float weight=ss(-.11,-.015,(s.w-a.w)/a.w);
            col+=s.xyz*weight;k+=weight;
        }
        col/=k;
    }
    if(u.jitter.w>0)col=mix(float3(history.read(gid).rgb),col,1.f/(1+u.jitter.w));
    history.write(half4(half3(col),1),gid);
    float v=dot(st-.5,st-.5);
    float3 rgb=tone(col*u.film.w*(1-.48*v));
    rgb+=(hash(float2(gid)+fract(u.jitter.z*17.13)*664)-.5)*.009;
    dst[gid.y*uint(u.film.x)+gid.x]=uchar4(uchar3(saturate(rgb)*255+.5),255);
}
