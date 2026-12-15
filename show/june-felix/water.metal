// The drinking glass is a small ray-traced volume, composited before
// focus and exposure. Its coordinate system is millimetres above the
// bottom of the tumbler. All rays, including reflections off the inner
// side of the foot, share the current camera and shutter sample.
struct Interface {
    float t;
    float3 n;
    int shape; // 1 outer wall, 2 lining, 3 surface, 4 lip, 5 base, 6 floor
};
constant float taper=5.f/115.f;
constant float wall=2.35;
constant float bottom=9.25;
constant float waterLevel=78.4;
inline float radiusAt(float y){return 33.5+taper*y;}
inline float heightAt(float2 xz,constant Params &u){
    return waterLevel+dot(u.liquid.xz,xz)*(1.f/36.f);
}
// Quadratic in the distance along the ray. Solve in a neighbourhood of
// the cup to retain sub-millimetre precision even in the wide shots.
inline void coneHit(float3 p,float3 d,bool inner,thread Interface &hit){
    float r=radiusAt(p.y)-(inner?wall:0);
    float lo=inner?bottom:0.f;
    float a=dot(d.xz,d.xz)-sq(d.y*taper);
    float b=dot(d.xz,p.xz)-d.y*taper*r;
    float c=dot(p.xz,p.xz)-r*r;
    float q=b*b-a*c;
    if(q<0||abs(a)<1.e-7)return;
    float k=sqrt(q);
    float2 times=(float2(-k,k)-b)/a;
    for(int j=0;j<2;j++){
        float t=times[j];
        if(t<=.012||t>=hit.t)continue;
        float3 at=p+t*d;
        if(at.y<lo||at.y>115)continue;
        float3 n=normalize(float3(at.x,-taper*length(at.xz),at.z));
        // Ease from the nearly vertical cone into the rolled rim and
        // the heavy foot. The thick core rounds into the inner floor.
        float shoulder=ss(113.81,115,at.y);
        float heel=ss(lo+(inner?3.2:2.15),lo,at.y);
        if(inner)n=-n;
        n=normalize(n+float3(0,shoulder+(inner?1:-1)*heel,0));
        hit={t,n,inner?2:1};
    }
}
inline Interface boundary(float3 p,float3 d,constant Params &u){
    Interface h={4096,0,0};
    coneHit(p,d,false,h);
    coneHit(p,d,true,h);
    float3 planes=(float3(115,0,bottom)-p.y)/(d.y+1.e-12f);
    for(int k=0;k<3;k++){
        float t=planes[k];
        if(t<=.012||t>=h.t)continue;
        float2 at=p.xz+t*d.xz;
        float r=length(at);
        float3 n=float3(0,k==1?-1.f:1.f,0);
        if(k==0){
            if(r<38.5-wall||r>38.5)continue;
            n.xz=at*((r-(38.5-.5*wall))*.91/max(.001f,r));
        }else{
            float radius=k==1?33.5:radiusAt(bottom)-wall;
            if(r>radius)continue;
            n.xz=at/max(.001f,r)*(k==1?1.f:-1.f)*ss(radius-2.54,radius,r);
        }
        h={t,normalize(n),4+k};
    }
    float3 slope=float3(-u.liquid.x/36,1,-u.liquid.z/36);
    float t=(waterLevel-dot(slope,p))/(dot(slope,d)+1.e-11f);
    if(t>.012&&t<h.t){
        float3 at=p+d*t;
        float gap=radiusAt(at.y)-wall-length(at.xz);
        if(gap>=0){
            float2 meniscus=at.xz*(.031*exp(-gap*.836));
            slope.xz-=meniscus;
            h={t,normalize(slope),3};
        }
    }
    return h;
}
inline float3 chandelier(float3 d,constant Params &u){
    float lamp=u.key.w,day=u.rim.w;
    float3 warm=float3(1,.758,.479)*(.13+.87*lamp);
    float3 cool=mix(float3(.289,.49,1),float3(.91,1.07,1.36),day);
    float3 c=warm*(.032+.115*ss(-.16,.41,d.y));
    // Cabinet reveals, the bright edge of the frosted shade, and
    // four panes of the window are much sharper in a polished lip.
    float x=atan2(d.x,d.z);
    float bar=ss(.174,.046,abs(sin(5.5*x+.49)));
    float y=d.y+.025*abs(d.z);
    float hood=ss(.141,.039,abs(y-.241))*ss(-.46,-.78,d.z);
    c+=warm*(.51+.74*bar)*hood;
    float sash=ss(.635,.84,-d.x)*ss(.491,.376,abs(y-.168));
    c+=cool*sash*(1.31-.88*bar)*(.36+.64*ss(.014,.055,abs(y-.332)));
    float3 pendant=normalize(float3(0,1769,0)-u.cup.xyz);
    float k=length(d-pendant);
    c+=warm*(6.56*ss(.286,.174,k)+8.78*fall(k/.093)+4.6*fall((k-.256)/.024));
    float rim=ss(.752,.316,abs(y-.286));
    c+=warm*rim*(4.7*fall((x+1.29)/.118)+2.21*fall((x+1.07)/.047));
    c+=cool*rim*(2.66*fall((x-1.84)/.157)+1.04*fall((x-1.61)/.057));
    c+=float3(.514,.236,.077)*ss(.03,-.23,d.y)*(.15+.85*lamp);
    c+=cool*.13;
    return c;
}
inline float3 glassBackground(texture2d<float> src,constant Params& u,float3 p,float3 dir,
                              float4 bg,float t,float3 primary){
    float3 q=u.cup.xyz+p;
    float z=dot(u.back.xyz,u.eye.xyz-q);
    float dz=-dot(dir,u.back.xyz);
    float exit=max(0.f,(bg.w-z)/max(.066f,dz));
    float plane=(q.y-630.f)/max(.001f,-dir.y);
    float dist=min(min(exit,plane),171.f);
    float3 hit=q+dir*max(0.f,dist);
    float3 delta=hit-u.eye.xyz;
    float2 xy=float2(dot(delta,u.right.xyz),-dot(delta,u.up.xyz));
    float2 uv=.5+xy*u.eye.w/(float2(u.right.w,u.up.w)*max(1.f,-dot(delta,u.back.xyz)));
    float4 tap=src.sample(linearEdge,uv);
    float edge=max(abs(uv.x-.5),abs(uv.y-.5));
    float valid=ss(.51,.466,edge)*ss(-.3,1,tap.w-t)*ss(-.098,.22,dz);
    if(tap.w<1)valid=0;
    // A foreground digit can occlude this sample position. Fall back
    // toward the original pixel without painting a second, bright hand.
    float3 out=mix(mix(bg.rgb,chandelier(dir,u),ss(.924,.196,dz)),tap.rgb,valid);
    return mix(out,bg.rgb,.076+.27*ss(.937,1,dot(dir,primary)));
}
// A rounded, imperfect block with clear corners, a milky core and small
// pockets of air. Intersect in the ice frame after crossing the glass,
// so the block appears optically displaced where it breaks the surface.
inline float2 spin2(float2 v,float a){
    float s=sin(a),c=cos(a);
    return float2(c*v.x-s*v.y,s*v.x+c*v.y);
}
inline float iceBox(float3 p){
    float3 b=abs(p)-float3(12.35,11.88,12.22);
    return length(max(b,0.f))+min(max(b.x,max(b.y,b.z)),0.f)-4.43;
}
inline float3 iceFrame(float3 v,float twist,float roll){
    v.xz=spin2(v.xz,twist);
    v.xy=spin2(v.xy,-roll);
    v.yz=spin2(v.yz,.186);
    return v;
}
inline float3 iceWorld(float3 v,float twist,float roll){
    v.yz=spin2(v.yz,-.186);
    v.xy=spin2(v.xy,roll);
    v.xz=spin2(v.xz,-twist);
    return v;
}
inline float4 ice(float3 p,float3 d,float maxT,constant Params& u,int medium){
    float ice=u.liquid.w;
    float s=powr(max(.0001f,ice),.56f);
    float t=u.jitter.z;
    float3 o=float3(3.22,0,-2.68)+u.liquid.xyz*.81;
    o.y=heightAt(o.xz,u)-11.39*s+.127*u.liquid.y;
    float twist=.447+.027*sin(.57*t)+.063*(u.liquid.x+u.liquid.z);
    float roll=.271+.021*sin(.81*t)+.042*u.liquid.x;
    float3 a=iceFrame(p-o,twist,roll)/s,v=iceFrame(d,twist,roll);
    float near=-dot(a,v),b=near*near-dot(a,a)+sq(27.49);
    if(b<0)return 0;
    float cur=max(0.f,near-sqrt(b));
    float far=min(maxT/s,near+sqrt(b));
    if(cur>far)return 0;
    float3 pos=a+cur*v;
    for(int j=0;j<10;j++){
        float r=iceBox(pos);
        if(r<.027)break;
        cur+=r;
        if(cur>far)return 0;
        pos=a+cur*v;
    }
    if(iceBox(pos)>.058)return 0;
    float3 ext=abs(pos)-float3(12.35,11.88,12.22);
    float3 n=sign(pos)*max(float3(1.e-4),ext);
    float2 st=float2(pos.x+.37*pos.z,pos.y+.614*pos.z);
    float cloud=noise(st*.173);
    float ripple=noise(st*.531);
    float ridge=noise(st*.319+cloud*.627);
    float frost=.56*cloud+.28*ridge+.16*ripple;
    n=normalize(normalize(n)+float3(ridge-.5,frost-.5,cloud-.5)*.177);
    float3 normal=iceWorld(n,twist,roll);
    float edge=powr(1-saturate(-dot(v,n)),2.34f);
    float3 R=reflect(d,normal);
    float3 glint=chandelier(R,u);
    float fracture=fall((ridge-.517)/.019)*ss(.19,.519,ripple);
    fracture+=.78*fall((ripple-.584)/.032)*ss(.48,.84,cloud);
    // Suspended microbubbles with bright crescent highlights.
    float2 tile=st*.492;
    float2 rand=float2(hash(floor(tile)),hash(floor(tile)+11));
    float2 off=fract(tile)-(.24+.52*rand);
    float radius=.017+.118*rand.x*rand.x;
    float air=fall((length(off)-radius)/.042)*ss(.31,.68,rand.y);
    float3 reflected=glint*(.083+edge*.54)+(1-edge)*float3(.038,.067,.093);
    float3 c=mix(float3(.036,.139,.264),float3(.678,.902,1.111),ss(.161,.809,frost));
    c*=.41+.59*saturate(normal.y+.36);
    c+=float3(.366,.544,.916)*fall((normal.x+.675)/.11);
    c+=float3(.743,.872,.982)*(.382*fracture+.641*air+1.06*edge)+reflected;
    if(medium==0)c+=float3(.348,.273,.202)*u.key.w;
    return float4(c,saturate(.412+frost*.29+.59*edge+.41*air+.189*fracture));
}

// Trace a deterministic path through 1.51 IOR soda-lime glass and
// 1.333 IOR water. Sum the reflected environment at each crossing.
inline float ior(int medium){return medium==0?1:medium==1?1.51:1.333;}
void crystal(texture2d<float> src,constant Params& u,float2 st,thread float4& base){
    if(u.cup.w==0)return;
    float3 eye=u.eye.xyz-u.cup.xyz;
    float2 xy=(st-.5)*float2(u.right.w,-u.up.w)-u.jitter.xy*float2(u.right.w,u.up.w)/u.film.xy;
    float3 ray=normalize(u.right.xyz*xy.x+u.up.xyz*xy.y-u.back.xyz*u.eye.w);
    float3 bias=eye-float3(0,57.5,0);
    float begin=-dot(ray,bias);
    if(begin<0||dot(bias+begin*ray,bias+begin*ray)>sq(70.f))return;
    float view=-dot(ray,u.back.xyz);
    float t0=max(0.f,begin-74.f);
    float3 origin=eye+ray*t0;
    Interface first=boundary(origin,ray,u);
    float t=(t0+first.t)*view;
    if(first.shape==0||t>base.w+1.2||t<12)return;
    // Foreground fingers must remain in front even when the refracted
    // ray encounters something at the far side of the glass.
    float alpha=ss(-1.13,.23,base.w-t);
    float3 p=origin,d=ray;
    float3 radiance=0,weight=1;
    int medium=0;
    bool visited=false;
    float3 absorption=float3(.022,.0154,.0176);
    for(int step=0;step<10;step++){
        Interface h=step==0?first:boundary(p,d,u);
        if(h.shape==0)break;
        if(!visited&&u.liquid.w>.005&&step>0&&medium!=1){
            float4 cube=ice(p,d,h.t,u,medium);
            radiance+=weight*cube.rgb*cube.w;
            weight*=1-cube.w;
            visited=cube.w>0;
        }
        if(medium==1){
            weight*=exp(-h.t*absorption);
            radiance+=weight*float3(.044,.066,.092)*(1-exp(-h.t*.023));
        }else if(medium==2){
            weight*=exp(-h.t*float3(.00342,.00176,.00114));
            radiance+=weight*float3(.086,.178,.318)*(1-exp(-h.t*.0055));
        }
        p+=d*h.t;
        float3 n=h.n;
        int next=0;
        if(h.shape==3)next=medium==2?0:2;
        else if(medium!=1)next=1;
        else if(h.shape==6||(h.shape==2&&p.y<heightAt(p.xz,u)))next=2;
        if(dot(n,d)>0)n=-n;
        float c=saturate(-dot(d,n));
        float n0=ior(medium),n1=ior(next);
        float eta=n0/n1;
        float sinSq=eta*eta*(1-c*c);
        float3 R=reflect(d,n);
        if(sinSq>=1){
            d=R;
            weight*=.949;
            continue;
        }
        float cost=sqrt(max(0.f,1-sinSq));
        float f=.5*(sq((n0*c-n1*cost)/(n0*c+n1*cost))+sq((n0*cost-n1*c)/(n0*cost+n1*c)));
        float3 bounce=chandelier(R,u);
        float rim=ss(112.91,114.8,p.y);
        float foot=ss(12.4,8.34,p.y);
        if(h.shape==3){
            float edge=fall((length(p.xz)-radiusAt(p.y)+wall+.79)/1.031);
            radiance+=weight*(float3(.376,.479,.66)*edge+.071*bounce);
        }else if(h.shape==2){
            float water=fall((heightAt(p.xz,u)-p.y)/.854);
            radiance+=weight*float3(.48,.514,.562)*water*(.37+.63*u.key.w);
        }
        radiance+=weight*(bounce*(f+.114*rim+.166*foot)+(.026*foot+.019*rim));
        weight*=1-f;
        if(h.shape==1&&step==0){
            // A thin film of scattered beads on the cold side of the
            // glass. Remains anchored in the prop's cylindrical UVs.
            float2 st=float2(atan2(p.x,p.z)*35,p.y);
            float2 tile=st*.312;
            float2 cell=floor(tile);
            float2 seed=float2(hash(cell+7),hash(cell+28));
            float radius=.037+.216*sq(seed.x);
            float2 v=(fract(tile)-(.31+.38*seed))/radius;
            float coverage=ss(.45,.74,seed.y)*ss(88,72,p.y)*ss(5,17,p.y)*ss(.0,.58,u.liquid.w);
            float bead=ss(1,.88,length(v))*coverage;
            float spark=fall(length(v-float2(-.29,.44))/.33);
            weight*=1-.348*bead;
            radiance+=bead*(.068+.912*spark+.179*fall((length(v)-.78)/.129))*float3(.861,.942,1.18);
        }
        d=eta*d+(eta*c-cost)*n;
        medium=next;
        if(medium==0&&(h.shape==1||h.shape==4||h.shape==5))break;
    }
    float3 through=glassBackground(src,u,p,d,base,t,ray);
    float3 c=radiance+through*weight;
    float3 front=origin+ray*first.t;
    float y=front.y;
    if(first.shape==1){
        float3 n=normalize(float3(front.x,0,front.z));
        float x=dot(n,u.right.xyz);
        float3 mercury=float3(.856,.944,1.04);
        float3 warm=float3(1,.899,.726)*(.34+.66*u.key.w);
        // Long strip lights broken by the rim, the shoulder and the
        // polish on the base. Film softens toward the bottom of the drink.
        float line=fall((x+.591+.00024*y)/.032);
        float hair=fall((x+.479)/.012);
        float side=fall((x-.754+.0002*y)/.061);
        float secondary=fall((x-.64)/.014);
        float band=ss(2,18,y)*ss(115,111,y);
        float glint=fall((y-113.7)/.886)*(.071+1.73*line+2.88*side);
        float foot=fall((y-6.91)/2.54)*(.12+1.09*side+.88*hair);
        float depth=ss(7,21,y);
        float edge=ss(.46,.9,abs(x));
        c*=1-.39*edge;
        c*=1-.38*fall((abs(x)-.858)/.066);
        c*=1-.39*fall((y-4.46)/2.97);
        c*=1-.662*ss(4,0,y)*ss(16,0,u.cup.y-630);
        c+=warm*band*(.427*line+.261*hair)*(.416+.584*ss(0,107,y));
        c+=mercury*(.247*side+.172*secondary)*band*(.36+depth*.64);
        c+=warm*(glint+foot);
    }
    base.rgb=mix(base.rgb,c,alpha);
    base.w=mix(base.w,t,alpha);
}
