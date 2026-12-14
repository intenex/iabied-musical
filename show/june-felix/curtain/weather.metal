
// A shallow cumulus bank and a thin sheet of ice crystals above it.
// X and Z repeat horizontally. Vertical coordinates and extinction are
// in kilometres. Shade from the same direction as the two-bounce street.
inline float3 easterly(){return normalize(float3(-.47,.256,-1));}
constant float cloudFloor=.632f;
constant float cloudTop=2.314f;
constant float cloudReach=12.f;
constexpr sampler periodicAir(coord::normalized,address::repeat,filter::linear);
constexpr sampler skyField(coord::normalized,s_address::repeat,t_address::repeat,
                           r_address::clamp_to_edge,filter::linear);
inline uint scrambleAir(uint x){
    x^=x>>16;x*=0x7feb352du;x^=x>>15;x*=0x846ca68bu;
    return x^(x>>16);
}
inline float3 droplet(int3 p){
    uint3 q=uint3(p+960)%96u;
    uint id=q.x+q.y*96+q.z*(96*96);
    uint x=scrambleAir(id+7901);
    return float3(x&1023u,(x>>10)&1023u,(x>>20)&1023u)/1023.f;
}
kernel void condensation(texture3d<half,access::write> cells [[texture(0)]],
                         uint3 ix [[thread_position_in_grid]]){
    float3 f=float3(ix)*.25f;
    int3 center=int3(floor(f));
    float d=3;
    for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
        int3 p=center+int3(x,y,z);
        float3 h=fract(float3(p+24)/24.f);
        float3 r=float3(p)+droplet(int3(round(h*24)));
        d=min(d,dot(f-r,f-r));
    }
    float3 seed=droplet(int3(ix));
    cells.write(half4(half3(seed),half(saturate(1-sqrt(d)*.972f))),ix);
}
// Band-limited value noise with a cubic interpolation in each axis.
inline float4 humid(texture3d<float> cells,float3 p){
    float3 u=fract(p);
    return cells.sample(periodicAir,(floor(p)+u*u*(3-2*u)+.5f)/96.f,level(0));
}
inline float3 airCoord(float3 world){
    return float3(world.xz/cloudReach+.5f,(world.y-cloudFloor)/(cloudTop-cloudFloor));
}
float cloudShape(texture3d<float> cells,float3 p){
    p.x+=.137f;p.z-=.618f;
    float t=saturate((p.y-cloudFloor)/(cloudTop-cloudFloor));
    float3 q=p.xzy/float3(cloudReach,cloudReach,1.72f);
    float4 lift=humid(cells,q*float3(7,5,.73)+float3(6.07,9.21,1.33));
    float4 swell=humid(cells,q*float3(13,8,1.22)+7.12f);
    float3 curl=(lift.xyz-.5)*float3(.062,.077,.098)+(swell.zxy-.5)*.037;
    q+=curl+float3(.019*t,-.007*t,0);
    float3 h=q*float3(26,26,2.21);
    float4 a=humid(cells,h+17.17);
    float4 b=humid(cells,2.0*h+6.82);
    float4 c=humid(cells,4.0*h+12.19);
    float4 e=humid(cells,8.0*h);
    float cloud=.497*lift.x+.292*swell.y+.211*lift.z;
    float texture=.236*a.x+.236*b.y+.296*c.x+.232*e.z;
    float lobe=cells.sample(periodicAir,q*float3(1.64,1.41,.209)+.016f,level(0)).w;
    float moisture=cloud*.549+.451*texture;
    float base=.131+.127*(swell.z-.5)+.054*(b.x-.5);
    float depth=.226+.471*ss(.422,.699,moisture);
    float body=ss(base,base+.122,t)*ss(depth,depth-.275,t);
    float3 pos=p-float3(.137f,0,-.618f);
    float2 patch=pos.xz/max(.543f,p.y);
    float clearing=fall(length((patch-float2(-1.91f,-3.966f))*float2(.975,.787)));
    float high=ss(.263,.643,t)*ss(.874,.33,length(patch*float2(.381,.16)));
    float score=.99*(moisture-.487f)+.161*(lobe-.39f)-.318f*(1-body)-clearing*.154f-high*.052f;
    float value=ss(-.077,.116,score)*body;
    // A high, broken layer catches the sun after the thicker banks.
    float2 ridge=humid(cells,q*float3(12,31,1.7)+4.16).xz;
    float cap=ss(.345,.71,ridge.x*.571+.219*ridge.y+.21*c.y);
    cap*=fall((t-.857f+.106f*(ridge.y-.5))/.073f);
    cap*=ss(.467,.275,swell.y);
    return max(value,cap*.089f)*ss(.0,.038,t)*ss(1,.963,t);
}
kernel void cloudField(texture3d<half,access::write> air [[texture(0)]],
                       texture3d<float> cells [[texture(1)]],
                       uint3 ix [[thread_position_in_grid]]){
    float3 uv=(float3(ix)+.5f)/float3(air.get_width(),air.get_height(),air.get_depth());
    float3 pos=float3((uv.x-.5)*cloudReach,mix(cloudFloor,cloudTop,uv.z),(uv.y-.5)*cloudReach);
    float u=ss(.18,.0,uv.x),v=ss(.18,.0,uv.y);
    float3 dx=float3(cloudReach,0,0),dz=float3(0,0,cloudReach);
    float f=cloudShape(cells,pos);
    if(u>0)f=mix(f,cloudShape(cells,pos+dx),u);
    if(v>0){
        float g=cloudShape(cells,pos+dz);
        if(u>0)g=mix(g,cloudShape(cells,pos+dx+dz),u);
        f=mix(f,g,v);
    }
    air.write(half4(f),ix);
}
inline float wetAir(texture3d<float> air,float3 q){
    return air.sample(skyField,q,level(0)).x;
}
kernel void cloudLight(texture3d<half,access::write> lit [[texture(0)]],
                       texture3d<float> air [[texture(1)]],uint3 ix [[thread_position_in_grid]]){
    float3 uv=(float3(ix)+.5f)/float3(lit.get_width(),lit.get_height(),lit.get_depth());
    float dens=air.read(ix).r;
    float3 sunDir=easterly().xzy/float3(cloudReach,cloudReach,cloudTop-cloudFloor);
    float tau=0;
    float step=.026f;
    float d=0;
    // An optical-depth integral along the light ray, compressed on
    // the far side of the penumbra. Do not clip at the texture seam.
    for(int i=0;i<38;i++){
        tau+=wetAir(air,uv+sunDir*(d+.5f*step))*step;
        d+=step;
        step*=1.083f;
        if(tau>.968f||uv.z+sunDir.z*d>=1)break;
    }
    float up=0,down=0;
    if(dens>.0001f){
        for(int i=0;i<11;++i){
            float3 k=float3(0,0,(i+.5f)*.049f);
            up+=wetAir(air,uv+k);
            down+=wetAir(air,uv-k);
        }
    }
    lit.write(half4(dens,tau,up*.082f,down*.082f),ix);
}

// The far atmosphere remains available outside the rendered gate for
// glass, metal, standing water and distant windows.
inline float3 morning(float3 d,float solar){
    float facing=length(d-easterly());
    float height=max(d.y,0.f);
    float3 gold=float3(2.792,1.126,.423);
    float3 rose=float3(1.327,.52,.347);
    float3 top=float3(.091,.291,.729);
    float3 sky=mix(gold,rose,ss(-.071,.207,height));
    sky=mix(sky,top,ss(.002,.491,height));
    float south=saturate(.96f-.62f*height);
    sky=mix(sky,sky*float3(.463,.728,.973),ss(.483,1.37,facing)*south);
    float glare=fall(facing/.297);
    sky+=glare*float3(1.443,.516,.069)+fall(facing/.096)*float3(2.77,1.32,.319);
    return sky+ss(.0169,.0155,facing)*float3(45,31,11)*solar;
}
inline float3 dawnSky(float3 d,float seconds){return morning(d,1);}
float3 cirrus(float3 d,float seconds,float3 sky){
    if(d.y<.056f)return sky;
    float2 z=d.xz/max(.106f,d.y);
    float2 h=float2(dot(z,float2(.772,.636)),dot(z,float2(-.636,.772)));
    h.x-=.00167f*(seconds-70);
    float drift=noise(h*.73f+1.27)-.5;
    h=h*float2(.987,3.111)+drift*float2(1.226,2.492);
    float strand=.442*noise(h)+.321*noise(h*2.26+6.117)+.136*noise(h*4.37)+.101*noise(h*8.13);
    float rim=ss(.06,.314,d.y);
    float cover=ss(.547,.848,strand)*ss(.564,.297,noise(h*.219));
    float t=rim*cover;
    return mix(sky,float3(2.05,1.432,1.171),.129f*t);
}
float3 weatherRay(float3 eye,float3 d,float seconds,float2 pixel,
                  texture3d<float> lit,texture3d<float> cells){
    float3 sky=cirrus(d,seconds,morning(d,1));
    if(d.y<.037f)return sky;
    float lo=(cloudFloor-eye.y)/d.y,hi=min(16.3f,(cloudTop-eye.y)/d.y);
    if(hi<=lo)return sky;
    float clock=seconds-70;
    float3 wind=float3(.00569,0,-.00192)*clock;
    float angle=length(d-easterly());
    float aureole=fall(angle/.273);
    float halo=fall(angle/.107);
    float cosine=saturate(dot(d,easterly()));
    float phase=.473f+.904f*powr(cosine,9.f)+3.69f*powr(cosine,83.f);
    float3 direct=float3(4.91,2.063,.661);
    float3 overhead=float3(.127,.191,.436);
    float3 bounced=float3(.281,.096,.054);
    float3 veil=morning(d,0);
    // Equal height slices keep the identity of a layer fixed across
    // neighbouring rays. Quantised distance counts stripe the edges.
    constexpr int lengthSteps=316;
    float step=(hi-lo)/float(lengthSteps);
    float offset=.472+.056*hash(pixel);
    float3 result=0;
    float transmission=1.f;
    float shadowLight=0;
    for(int i=0;i<lengthSteps;i++){
        float distance=lo+(i+offset)*step;
        float3 pos=eye+d*distance;
        float height=(pos.y-cloudFloor)/(cloudTop-cloudFloor);
        pos-=wind*(.83f+.414f*height);
        float3 q=airCoord(pos);
        float4 rag=cells.sample(periodicAir,pos*.153f+clock*float3(.00035,-.00068,.00016),level(0));
        q+=float3(rag.xy-.5f,rag.z-.5f)*float3(.0068,.0068,.0443);
        float4 eddy=cells.sample(periodicAir,pos*.327f+clock*float3(-.00028,-.00034,.00042),level(0));
        float4 fray=cells.sample(periodicAir,pos*.633f+clock*float3(-.00012,-.00072,.00063),level(0));
        q+=(eddy.xzy-.5f)*float3(.00342,.00342,.025)+(fray.xzy-.5f)*float3(.00159,.00159,.011);
        float4 cloud=lit.sample(skyField,q,level(0));
        float sunTau=cloud.y*14.937;
        float exposed=exp(-sunTau);
        shadowLight+=transmission*step*exposed;
        if(cloud.x<.00032f)continue;
        float3 uv=pos*.416f+float3(.00034,-.00091,.00013)*clock;
        float leaf=.68f*cells.sample(periodicAir,uv,level(0)).w+.32f*rag.w;
        float4 streaks=cells.sample(periodicAir,uv*1.524f,level(0));
        float dust=.263*streaks.g+.716*streaks.w;
        sunTau*=.77+.45*streaks.g;
        exposed=exp(-sunTau);
        float humidity=saturate(cloud.x-(.732f*leaf+.521f*dust-.093f)*(1-cloud.x)*.837f);
        if(humidity<=0)continue;
        float weight=1-exp(-step*humidity*21.91);
        float fringe=1-.456f*exp(-6.33f*humidity);
        float depth=exp(-sunTau*.294f);
        float3 fill=overhead*(.219+.91*exp(-cloud.z*6.83));
        fill+=bounced*(.241f+.476f*exp(-cloud.w*6.31));
        float3 shade=direct*(phase*exposed+.324f*depth+.019f*exp(-.04f*sunTau))*fringe;
        float3 color=shade+fill;
        color+=direct*(dust+.41)*.328*ss(.19,0,humidity)*exp(-sunTau*.272f);
        float mist=1-exp(-distance*.047);
        color=mix(color,veil,mist*.612);
        result+=transmission*weight*color;
        transmission*=1.f-weight;
        if(transmission<.005f)break;
    }
    result+=transmission*sky;
    // Mie scattering in the humid layer below the bank.
    result+=float3(1,.432,.123)*(.192f*shadowLight+.061f)*(aureole+.78f*halo);
    return mix(sky,result,ss(.041,.123,d.y));
}
kernel void cloudPicture(texture2d<half,access::write> sky [[texture(0)]],
                         texture3d<float> lit [[texture(1)]],texture3d<float> cells [[texture(2)]],
                         constant Params& u [[buffer(0)]],uint2 pixel [[thread_position_in_grid]]){
    float2 st=(float2(pixel)+.5)/float2(sky.get_width(),sky.get_height());
    float2 xy=float2(st.x-.5,.5-st.y)*float2(u.right.w,u.up.w)*(1.11f/u.eye.w);
    float3 d=normalize(u.right.xyz*xy.x+u.up.xyz*xy.y-u.back.xyz);
    float3 c=weatherRay(u.eye.xyz*1.e-6f,d,u.jitter.z,float2(pixel),lit,cells);
    sky.write(half4(half3(c),1.h),pixel);
}
float3 cloudGate(texture2d<float> sky,float3 d,constant Params& center,float seconds){
    if(center.eye.y<=2010.f)return dawnSky(d,seconds);
    float z=-dot(d,center.back.xyz);
    if(z<=0.f)return dawnSky(d,seconds);
    float2 st=.5+float2(dot(d,center.right.xyz)/center.right.w,
                         -dot(d,center.up.xyz)/center.up.w)*(center.eye.w/(1.11f*z));
    float edge=max(abs(st.x-.5f),abs(st.y-.5f));
    float fade=ss(2010,3200,center.eye.y)*ss(.499,.477,edge);
    if(fade<=0)return dawnSky(d,seconds);
    return mix(dawnSky(d,seconds),sky.sample(linearEdge,st).xyz,fade);
}
