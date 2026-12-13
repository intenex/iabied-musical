#include <metal_stdlib>
using namespace metal;

struct Vertex {float4 p,n,c,uv;};
struct Floor {float4 hip[4],shoe[8],chair[2],object[6],openings;};
struct Params {
    float4 eye,right,up,back,center,sx,sy,key,rim,keyRGB,skyRGB,rimRGB,film,jitter,cup,liquid,screen,spout,jet,drift,phone,normal;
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
inline float shadeLight(float3 p,float3 n,float3 src,float decay){
    float3 v=src-p;
    float d2=length_squared(v);
    return (.22+.78*saturate(dot(v,n)*rsqrt(.0001+d2)))/(1+d2*decay);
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
    float surfaceOil=0,napLight=0;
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
            float blush=fall((x-42)/21)*fall((y+26)/13);
            albedo*=1+float3(.026,-.027,-.021)*blush;
            r-=.117*fall(x/16)*fall((y+33)/21);
            r-=.057*fall((x-37)/21)*fall((y+21)/14);
            if(uv.z<1.5){
                float lip=fall((y+55.2)/6)*fall(x/20.72);
                r-=.088*lip;
                albedo*=1+lip*(noise(float2(1.8*st.x,.27*y))-.5)*float3(.108,.096,.081);
            }
            if(uv.z>1.5&&uv.z<2.5){
                // The jaw catches light through a short, broken beard.
                // Bare skin separates the chin patch from the moustache.
                float speck=noise(st*.324)+.36*noise(st*.113);
                float angle=ss(144,105,abs(st.x));
                float chin=fall(x/9.07)*ss(-75,-85,y);
                float patch=fall((uv.w-1.6)/11.74)*fall((y+76.43)/3.11);
                float uneven=13.21*(speck-.73);
                float cheek=ss(-89,-105,y-.746*x+uneven);
                float whiskers=ss(58,71,x)*ss(-19,-48,y+uneven);
                float jaw=max(cheek,whiskers);
                float top=y+53.14+11.53*powr(x/29.5,2.6);
                float moustache=ss(32,23,x)*fall(top/4.78)*(1-.33*fall(x/2.97));
                float growth=max(max(.91*jaw,.847*chin),max(patch,moustache));
                float whisker=noise(float2(2.14*st.x,1.02*(y+.69*x)));
                float cluster=.53*noise(st*1.52)+.47*noise(st*.66);
                float grain=mix(cluster,whisker,.78*moustache);
                float roots=noise(float2(.324*uv.w,.281*(y-.23*x))+.36*noise(st*.82));
                float tuft=ss(.29,.73,roots);
                // Rounded groups of follicles carry a cool shadow where
                // growth is short, with more space between the clusters
                // on the sides of the face and denser roots at the chin.
                float2 cells=float2(st.x*.297,(y-.133*x)*.243)+.337*speck;
                float2 at=floor(cells);
                float2 pos=float2(hash(at+41),hash(at+13))*.63+.186;
                float clump=fall(length((fract(cells)-pos)*float2(1.1,.87))/.25);
                float density=saturate(.027+1.56*(grain-.446)+.48*speck+.143*tuft+.337*clump);
                float bed=angle*growth;
                albedo=mix(albedo,float3(.024,.014,.012),bed*density*(.376+.283*moustache));
                albedo*=1-bed*(.062+.173*tuft+.125*patch+.085*chin+.265*clump);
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
            float under=fall((x-7)/12)*fall((noseY+7)/5.73);
            float top=fall(x/7)*fall((noseY-.41)/5.31);
            float nose=fall((x-12)/5)*fall((noseY-1)/7);
            albedo*=1+(.191+.241*male)*forehead+(.214-.354*male)*brow
                     +(.256-.193*male)*lid+float3(.255,.316,.236)*trough
                     -(.098+.069*male)*cheek-.192*chin;
            albedo*=1+(.296-.233*male)*nose+(.447-.277*male)*under
                     -float3(.113,.231,.17)*top;
            surfaceOil*=1-.364*cheek;
        }
        // The fractional part of the skin region stores the moist
        // vermilion mask. It travels with the lip, even on rounded vowels.
        if(m==1&&uv.z>.5){
            float wet=saturate((uv.z-round(uv.z))*4);
            if(wet>.001){
                float2 q=float2(st.x*.97+.087*st.y,.21*st.y);
                float ripple=noise(q*float2(2.7,1.3)+.54*noise(q*.76))-.5;
                float fold=ss(.57,.941,noise(q*float2(1.6,1.2)))*detail;
                float veil=(ripple*.14-.085*fold)*detail;
                albedo*=1+wet*veil*float3(.91,.85,.66);
                r=clamp(r+wet*(.053*fold-.051+.094*ripple*detail),.238,.7);
                surfaceOil+=wet*(1-surfaceOil)*.59;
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
                if(uv.z<-.19){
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
                    albedo*=1-float3(.164,.238,.221)*lines;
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
        if(m==29&&uv.z< -3170.f)pos=uv.xy;
        float fleck=noise(pos*.72)-.5,clump=noise(pos*.12)-.5,cloud=noise(pos*.02)-.5;
        float strength=m==23?.58:m==29?.27:m==21?.04:.081;
        albedo*=1+strength*(fleck+clump*.55+cloud*.5);
        N=normalize(N+float3(fleck,clump,cloud)*strength*.47);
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
            float2 q=st/float2(5.84,5.17);
            q+=float2(.046,.041)*float2(noise(q*.232),noise(q*.364+3));
            float x=fract(q.x)-.5;
            float z=q.y+.082*cos(6.283*q.x);
            float y=fract(z-.97*abs(x));
            float direction=sign(x);
            float d=abs(x)-.224-.086*sin(6.283*(z-.153));
            float stitch=fall(d/.138);
            float crown=ss(.25,.12,abs(x))*fall((y-.186)/.171);
            float trench=fall((abs(x)-.484)/.102)*fall((y-.72)/.29);
            float yarn=mix(.657+.571*stitch+.411*crown-.219*trench+.071*cos(y*6.28),
                           .882+.134*cos(6.283*st.y/4.79)+.102*cos(st.x*2.5),uv.z);
            float twist=sin(6.283*(.68*st.x+st.y*(.97+direction*.25)));
            float wool=.063*twist+.22*nap+.061*fleck;
            albedo*=1+(yarn-1)*knit+wool*detail+.062*fleck;
            float tu=mix(d*stitch*5.17*direction,.048*sin(st.x*2.52),uv.z);
            float tv=mix(-.174*stitch*cos(6.28*z)+.082*sin(y*6.28),
                         .171*sin(6.283*st.y/4.79),uv.z);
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
    float3 wrap=skin?float3(.399,.276,.197):float3(.065);
    float3 direct=saturate((nd+wrap)/(1+wrap));
    float3 shadow=skin?mix(float3(.257,.166,.114),float3(1),vis):float3(.055+.945*vis);
    float3 sky=u.skyRGB.xyz*(.72+.28*N.y);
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
        c+=coat*(spec*(m==2?.799:.57)+wrapSpec*key*vis*.261);
        c+=edgeScatter*(rim*(.111*side)+.051*sky);
        if(m==1&&uv.z>.5){
            float3 film=gloss(N,V,L,.415-.142*surfaceOil,float3(.029));
            float3 window=gloss(N,V,B,.39,float3(.024));
            float amount=surfaceOil*(.371+.578*surfaceOil);
            float3 highlights=film*key*vis+.375*window*rim;
            c+=amount*highlights;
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
            c+=uv.w*float3(.162,.035,.012)*(transmitted*key+.57*red*rim);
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
        float3 indirect=mix(float3(.035,.057,.113),float3(.083,.153,.28),dawn)*(.75+.25*N.y);
        indirect+=area*lamp*(.044+.15*fall(length(p-float3(0,1,0))*.79));
        indirect+=float3(.113,.204,.362)*moon*fall(length(p-float3(-.27,.78,.04))*1.14);
        // Amber practical strips under wall cabinets and a dim hallway lamp.
        float shelf=fall((p.x-.85)/.72)*fall((p.z+2.14)/.37)*fall((p.y-1.24)/.48);
        float side=fall((p.x+1.98)/.41)*fall((p.z-.79)/.55)*fall((p.y-1.19)/.44);
        float landing=ss(2.1,2.75,p.x)*(.44+.5*fall((p.z+.44)/.8))*fall((p.y-1.43)/.97);
        indirect+=area*((shelf+side)*.85*lamp+landing*.79);
        // Spill from three opal wall lights and the night-light down
        // the hall. Keep the blue window fill at the edge of the room.
        float entry=shadeLight(p,N,float3(2.139,1.771,-1.457),9.21);
        float hall=shadeLight(p,N,float3(-1.939,1.722,-.079),8.72);
        float shade=entry*ss(1.06,1.85,p.x)+hall*ss(-1.12,-1.84,p.x);
        float3 amber=float3(1,.609,.295);
        indirect+=amber*(1.94*shade+.184*side)*lamp;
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
        if(p.z>2.94)indirect+=amber*lamp*1.34*shadeLight(p,N,float3(1.41*sign(p.x),1.47,4.49),4.8);
        if(p.x< -1.47&&p.z< -1.44)
            indirect+=(cool+.44*area*lamp)*fall((p.z+1.913)/.379)*fall((p.y-1.39)/.962)*.81;
        float3 morning=float3(.64,.358,.158)*sun*(.36+.59*saturate(-N.z+.2*N.y));
        float3 lights=(indirect+morning+.45*fromScreen)*ao+pool+bounce;
        float3 specular=gloss(N,V,P,max(r,.32f),f0)*area*lamp*min(1.f,light.x)*pass;
        specular+=gloss(N,V,W,max(r,.39f),f0)*cool*min(.66f,day.x);
        specular+=gloss(N,V,S,max(r,.28f),f0)*beam*day.w;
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
        if(p.z< -1.67&&p.x>.25)bulb+=area*lamp*.63*fall((p.y-1.23)/.48);
        c=albedo*(bulb+patio+bounce)+gloss(N,V,light,r,f0)*area*lamp*.25;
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
        float3 tea=mix(float3(.223,.093,.033),float3(.919,.547,.244),liquid);
        float3 sparkle=fall((a+.437)/.148)*float3(1.49,1.27,1.13);
        sparkle+=fall((a-.72)/.146)*float3(.419,.67,1.17);
        sparkle+=fall(length(refl-axis)/.299)*float3(4.2,3.5,2.7);
        sparkle+=fall(length(refl-cold)/.396)*float3(.651,1,1.67);
        float falloff=.69+.31*ss(-.1,.86,uv.y);
        c=(tea*.39+sparkle+edge*float3(.61,.54,.42))*falloff;
    }
    if(m==25||m==26||m==15){
        // Light pollution lifts the skyline. Nearby roofs stay silhouetted
        // against the more distant blocks. Split panes and roller shades
        // break up the lights before defocus turns them into bokeh.
        float2 look=-V.xy/max(.2f,V.z);
        float horizon=ss(.29,-.057,look.y);
        float haze=ss(6,44,-p.z);
        float3 ash=mix(float3(.132,.191,.382),float3(1.21,1.18,1.24),dawn);
        float3 fog=mix(ash,float3(2.41,1.19,.489),sun*.66);
        float3 early=mix(float3(.49,.589,.835),float3(.618,.476,.425),sun);
        // Sun coming from the same angle as the beam in the light bake.
        float2 distanceToSun=look-float2(-.58,.256);
        float aureole=fall(length(distanceToSun)/.316);
        float sunrise=fall(length(distanceToSun)/.103);
        float heightFog=ss(.173,-.081,look.y);
        fog+=sun*float3(.961,.397,.113)*(aureole*.67+.51*heightFog);
        haze*=.772+.232*heightFog;
        if(m==25){
            float3 block=albedo*.369+float3(.007,.013,.036);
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
            float3 glazing=mix(float3(.012,.03,.075),float3(.167,.249,.371),dawn);
            float split=1-.79*ss(.065,.018,abs(uv.x-uv.w));
            float tr=uv.z>0?.155+.845*ss(uv.z-.028,uv.z+.028,uv.y):1;
            float trim=ss(0,.077,min(uv.x,1-uv.x));
            float reflection=.068*fall((uv.y-.23)/.31);
            float transmission=uv.w==0?1:split*tr*(.773+.227*trim);
            c=glazing+albedo*r*transmission*(1-.973*dawn)+early*(dawn*reflection);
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
            float3 night=mix(float3(.006,.018,.092),float3(.123,.19,.48),horizon);
            night+=cover*float3(.028,.022,.043);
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
            float2 star=look-float2(-.093,.121);
            float disc=length(star),ray=fall(star.x/.00067)*fall(star.y/.014)+
                                           fall(star.y/.00067)*fall(star.x/.011);
            float luma=14*fall(disc/.00208)+.661*ray+.319*fall(disc/.009)+.105*fall(disc/.033);
            c+=float3(1.126,1.29,1.63)*luma*(1-dawn);
        }
        // Trace the sightline through the glass. Reflect the pendant and
        // the strip over the counter at their actual mirrored distances.
        float3 e=u.eye.xyz*.001;
        float2 glass=e.xy+look*(e.z+2.304);
        float clear=1-u.floor.openings.x*ss(.273,.263,abs(glass.x+.75))*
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
        float3 veil=float3(.011,.01,.02)+streak*float3(.028,.043,.078)*(.32+dawn);
        float angle=.051+.42*powr(1-saturate(V.z),3.5);
        c=mix(c,c*(1-angle)+bounce+veil,clear);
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
        float dye=.486+.322*broad+.237*streak+.469*strand;
        T=normalize(T+.079*N*(broad-.34)+.055*N*(streak-.5));
        float3 A=normalize(L+V),C=normalize(B+V);
        float tilt=.092*(.21+broad)+.072*(strand-.53);
        float hot=fall((dot(T,A)+tilt)/.169)*(.173+.827*saturate(dot(N,A)));
        float back=fall((dot(T,C)-.072)/.223)*(.27+.73*saturate(dot(N,C)));
        float secondary=fall((dot(T,A)-.28)/.25);
        float3 brown=float3(.99,.793,.624);
        float strength=.528+.68*streak+.49*strand;
        c=albedo*(.48*sky+direct*shadow*key+.32*rim*edge);
        c+=key*(.062*hot*brown+.019*secondary*float3(.91,.51,.38))*(.128+.872*vis)*strength;
        c+=rim*(.157*back+.093*edge)*(.165+.835*saturate(dot(N,B)))*strength;
        c*=dye*(.52+.54*strand+.38*streak);
        c+=edge*sky*.038;
        if(f.rough<=.47){
            // Narrow bright ribbons over a dark diffuse ground. Keep the
            // colour in the scattering lobe and the reflection nearly
            // neutral. Fine hairs cross the bands on the wider bundles.
            float seam=ss(.248,.453,f.rough);
            float grouped=noise(float2(st.x*.083f,st.y*.591f));
            float wrap=.37+.63*saturate(dot(N,A));
            float slope=dot(T,A)+.081+.068*(grouped-.46)+.066*(strand-.52);
            float shimmer=fall(slope/.136)*wrap;
            float line=fall((dot(T,C)-.047)/.141)*saturate(.39+.61*dot(N,C));
            float base=ss(.001,.181,uv.y);
            float weight=(.113+.887*seam)*(.582+.379*grouped+.29*strand)
                       *(.48+.52*ss(1,.736,uv.y))*(.53+.47*base);
            float haze=.023*fall((slope-.278)/.234);
            c*=.114+.341*seam+.089*grouped;
            c+=weight*key*(.151*shimmer*float3(1,.952,.893)+haze*float3(.956,.749,.541))*(.063+.937*vis);
            c+=weight*rim*line*.247*(.271+.729*saturate(dot(N,B)));
            // A broad ceiling reflection bends with the locks even on
            // the side away from the key. Offset the light scattered
            // inside the fibres from the sharper cuticle reflection.
            float3 up=normalize(V+float3(.03,1.24,-.34));
            float lift=ss(-.56,.63,N.y);
            float ribbon=dot(T,up)+.079+.064*(grouped-.5);
            float peak=fall(ribbon/.127)*(.41+.59*lift);
            float through=fall((ribbon-.314)/.268)*lift;
            float3 ceiling=.53*sky+.26*key*float3(1.,.938,.881)+.11*rim;
            float glancing=(.34+.66*powr(1-nv,1.73f));
            float glimmer=.092+.223*glancing;
            c+=weight*ceiling*(peak*glimmer+through*float3(.031,.018,.012));
            // Accumulate a cool band at a grazing angle over the turns
            // nearest the window. Preserve the dark groove at each part.
            float edgeWidth=fall((dot(T,C)-.092)/.279);
            float facing=.139+.861*saturate(dot(N,B)*.963+.184);
            c+=weight*facing*glancing*(.064+.211*edgeWidth)*(.66*sky+.561*rim);
        }
    }
    if(m==3){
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
        st.x*=1.+.258*sideView;
        float d=length(st),angle=atan2(st.y,st.x);
        float grain=.58*noise(float2(51*angle,9*d))+.42*noise(float2(19*angle,4*d));
        float rays=.5+.5*sin(103*angle+13*grain+d*5);
        float3 iris=mix(float3(.026,.008,.005),float3(.172,.054,.019),grain+.162*rays);
        float fibers=noise(float2(angle*94+.66*grain,d*4));
        float lacuna=ss(.48,.59,d)*ss(.84,.62,d);
        iris*=.523+.232*fibers;
        iris+=float3(.056,.024,.006)*lacuna*ss(.44,.74,grain);
        iris*=.46+.87*saturate(-st.y+.19);
        iris*=1+.41*fall((d-.6)/.094);
        iris=mix(iris,float3(.022,.007,.004),ss(.77,1,d));
        float pupil=clamp(f.tz,.422f,.724f);
        iris=mix(float3(.00096,.00036,.00091),iris,ss(pupil-.022,pupil+.022,d));
        float canthus=ss(.63,1,abs(uv.w));
        float caustic=ss(.21,.83,abs(uv.w));
        float trailing=noise(float2(uv.w*13,st.y*7));
        float vein=fall((sin(st.y*24+trailing*4.3)+.11)/.184)*caustic;
        float3 white=mix(float3(.857,.749,.668),float3(.483,.281,.247),canthus);
        white*=1-.074*vein*float3(.267,.87,1);
        white*=.858+.119*ss(.89,.18,abs(st.y));
        white*=.671+.329*ss(1,.201,abs(uv.w));
        white*=.777+.223*saturate(nv*.77+.4*nd);
        white*=1.-float3(.067,.111,.131)*fall((1.-uv.z)/.64)*ss(.39,.94,abs(uv.w));
        float3 base=mix(iris,white,ss(.952,1.039,d));
        base*=1-.114*fall((d-1.026)/.057);
        float3 sclera=sky+key*(.318+.16*saturate(.37+nd))+.055*rim+laptop*.425+glow*.529;
        c=base*sclera*(.257+.743*uv.z)*(.714+.286*vis);
        c+=iris*sky*.163*ss(.995,.83,d);
        // The far inner rim of the iris catches a narrow crescent of
        // warm light below the shadow of the upper lid.
        float bloom=fall((d-.804)/.131)*ss(.16,-.806,st.y);
        c+=float3(.023,.009,.003)*bloom*(.647+.53*fibers)*(.43+.57*uv.z)*lamp;
        float2 q=float2(dot(N,u.right.xyz),dot(N,u.up.xyz));
        float2 aim=float2(dot(V,u.right.xyz),dot(V,u.up.xyz));
        // Convex tear film. The key reflection slides relative to the
        // pupil when the camera or an eye turns. Keep the window cooler
        // and much broader than the two bare bulbs.
        float2 glint=.882*st+.52*(q-aim);
        float wet=.11+.89*ss(.12,.76,uv.z);
        float light=.46+.54*max(lamp,dawn);
        float2 rectangle=abs(st-float2(-.096,-.36));
        c+=laptop*ss(.252,.156,max(rectangle.x,1.76*rectangle.y))*uv.z;
        float2 mobile=abs(st-float2(-.21,-.292));
        c+=glow*ss(.146,.075,max(mobile.x,mobile.y*.53))*uv.z;
        float2 spot=glint-float2(.319+.234*dot(L,u.right.xyz),.289+.246*dot(L,u.up.xyz));
        float2 door=(glint-float2(-.574,.213))*float2(1,.594);
        float strip=ss(.167,.111,max(abs(door.x),abs(door.y)))*ss(.004,.017,abs(door.x))*ss(.003,.011,abs(door.y-.035));
        c+=light*wet*(float3(4.14,3.89,3.67)*ss(.131,.081,length(spot*float2(1.05,.96)))+float3(.38,.32,.29)*fall(length(spot)/.158)+
           float3(.76,.636,.524)*fall(length(spot-float2(.116,-.139))/.043)+
           float3(.016,.023,.048)*strip+float3(.006,.007,.009)*fall(length(spot)/.372));
        c+=sky*fall((d-.77)/.39)*saturate(st.y)*.037;
        c+=float3(.014,.008,.006)*saturate(-st.y)*fall((d-.89)/.079)*lamp;
        c+=float3(.003,.004,.007)*fall((st.y-.368)/.203)*fall((st.x-.06)/.81)*uv.z;
        float water=ss(.941,.474,abs(uv.w))*ss(.14,-.451,st.y)*fall((uv.z-.548)/.058);
        c+=float3(.081,.084,.091)*light*water*(.41+.59*fall((uv.w-.24)/.37));
        c+=key*.091*ss(-.03,-.74,st.y)*fall((uv.z-.78)/.072)*ss(.937,.36,abs(uv.w));
    }
    if(m==30){
        float q=uv.x,t=uv.y,amount=uv.z;
        float band=fall((t-.38)/.196)*ss(.97,.68,abs(q));
        float peak=fall((q+.29*uv.w-.34*dot(L,u.right.xyz))/.122);
        float spill=fall((q-.48*uv.w)/.237);
        float wind=ss(.172,.82,amount)*(.27+.73*fall((t-.42)/.317));
        float3 environment=(.55+.45*vis)*key+.88*sky+.31*rim;
        c=albedo*(sky+.37*key*shadow+.09*rim);
        float broken=.62+.38*noise(float2(q*12,t*2.3));
        c+=band*(.032+.116*wind+1.26*peak+.241*spill)*environment*broken;
        c+=wind*(.38*min(spec,1.4f)+.109*sky+.067*fromScreen);
    }
    // Interior surfaces see the lips and tongue first. Attenuate the
    // broad rim light quickly behind the edge of the vermilion.
    if(m==2&&uv.z< -7.5f){
        float3 lining=albedo*(.243*sky+.307*key+.16*fromScreen);
        c=mix(.83*c,lining,.42+.58*ss(.012,.37,uv.w));
    }
    if(m==2&&uv.z< -5.5f&&uv.z> -6.5f){
        c=.64*c*uv.w+albedo*(.32*key+.14*sky)+.22*spec*uv.w;
    }
    if(m==5){
        float cap=ss(.018,.123,min(uv.x,1-uv.x));
        float translucence=fall((uv.y-.079)/.145);
        float3 enamel=albedo*(.486+.282*direct+.235*vis)*mix(float3(1,.944,.902),float3(.234,.33,.514),moon);
        c=enamel*(.926+.074*cap)+.178*albedo*fromScreen;
        c+=enamel*float3(.021,.045,.063)*translucence;
        c+=albedo*spec*.32;
    }
    if(m==12){
        float on=p.x>2.4||(p.x< -2.53&&p.z<0)?1:lamp;
        if(p.x>1.65&&p.z< -1.67)on=ss(.012,.11,u.floor.openings.z);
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
                    texture2d<float,access::sample> lightMap [[texture(3)]],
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
        float2 coord=(st*u.film.xy+.5)/(2*float2(lightMap.get_width(),lightMap.get_height()));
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
    float3 f=(c*(2.51*c+.036))/(c*(2.45*c+.61)+.153);
    float y=dot(f,float3(.224,.706,.07));
    f=mix(f,float3(y),.061+.19*ss(.62,1.05,y));
    f*=.79+.21*ss(.001,.041,y);
    f+=float3(.00028,.00031,.00048)*(1-ss(.006,.21,y));
    return powr(saturate(f),float3(1.f/2.2));
}
kernel void grade(texture2d<float,access::sample> frame [[texture(0)]],
                  texture2d<float,access::sample> near [[texture(1)]],
                  texture2d<float,access::sample> far [[texture(2)]],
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
    float film=.38+.62*ss(.004,.081,dot(col,float3(.25,.67,.08)));
    col=col*(1.004-.069*film)+film*(local*.055+haze*(.041+.021*sun))+halation;
    float v=dot(st-.5,st-.5);
    // Inspect the actual bits before tone mapping. Fast-math is allowed
    // to assume ordered comparisons and isfinite() succeed.
    if(any((as_type<uint3>(col)&0x7f800000u)==0x7f800000u)){
        atomic_store_explicit(fault,1+gid.y*uint(u.film.x)+gid.x,memory_order_relaxed);
        return;
    }
    float3 rgb=tone(col*u.film.w*(1-.49*v-.33*v*v));
    float grain=hash(float2(gid)+fract(u.jitter.z*17.13)*664)-.5;
    rgb+=grain*.0118;
    rgb*=ss(.0,.052,u.film.w);
    dst[gid.y*uint(u.film.x)+gid.x]=uchar4(uchar3(saturate(rgb)*255+.5),255);
}
