
// Positions on this side of the quay are in metres. The reverse-Z
// image and the shutter use the apartment projection in millimetres.
inline float3 estuary(float3 p){
    float3 d=p-float3(-134,39,-427);
    float3 z=easterly(),x=normalize(cross(float3(0,1,0),z)),y=cross(z,x);
    return float3(dot(d,x)/1010,dot(d,y)/453,.5-dot(d,z)/3012);
}
struct Vessel { float3 o,x,y,z; };
inline float3 relative(float3 p,constant Vessel& a){
    return p.x*a.x+p.y*a.y+p.z*a.z;
}
inline Vertex harbourVertex(Vertex v,constant Vessel* poses){
    if(v.p.w<256)return v;
    uint i=uint(v.p.w)/256u-1;
    v.p.xyz=poses[i].o+relative(v.p.xyz,poses[i]);
    v.n.xyz=relative(v.n.xyz,poses[i]);
    v.p.w-=256.f*float(1+i);
    return v;
}
vertex float4 riverSun(uint i [[vertex_id]],device const Vertex* vs [[buffer(0)]],
                       constant Vessel* poses [[buffer(2)]]){
    Vertex v=harbourVertex(vs[i],poses);
    if(uint(v.p.w+.5)==16)return float4(0,0,-1,1);
    return float4(estuary(v.p.xyz*.001),1);
}
inline float waterfrontLight(depth2d<float> light,float3 p,float3 n){
    float3 a=estuary(p+.206*n+.067*easterly());
    float2 uv=.5f+float2(.5,-.5)*a.xy;
    if(any(uv<0)||any(uv>1)||a.z<=0||a.z>=1)return 1;
    float v=light.sample_compare(compare,uv,a.z-.00004);
    float2 disk=float2(0,.918f);
    float width=clamp(a.z-light.sample(nearEdge,uv),.0f,.041f);
    float reach=.000117f+width*.0168;
    for(int i=0;i<6;i++){
        v+=light.sample_compare(compare,uv+disk*float2(1,2)*reach,a.z-.000062);
        disk=turn(disk);
    }
    return v/7;
}
vertex Fragment quayVS(uint i [[vertex_id]],device const Vertex* vs [[buffer(0)]],
                       constant Params& u [[buffer(1)]],constant Vessel* poses [[buffer(2)]]){
    return distant(harbourVertex(vs[i],poses),u,0);
}


constant float harbourReach=1372.f;
kernel void mistLight(texture3d<half,access::write> air [[texture(0)]],
                      texture3d<float> cells [[texture(1)]],depth2d<float> sun [[texture(2)]],
                      constant Params& u [[buffer(0)]],uint2 ix [[thread_position_in_grid]]){
    float2 st=(float2(ix)+.5)/float2(air.get_width(),air.get_height());
    float2 xy=float2(st.x-.5,.5-st.y)*float2(u.right.w,u.up.w)*(1.075f/u.eye.w);
    float3 d=normalize(u.right.xyz*xy.x+u.up.xyz*xy.y-u.back.xyz);
    float3 eye=u.eye.xyz*.001;
    float4 integral=0;
    float t=u.jitter.z-70;
    float3 wind=t*float3(1.036,.0,-.216);
    float depth=air.get_depth();
    float a=0;
    for(uint i=0;i<air.get_depth();i++){
        float b=harbourReach*sq(float(i)/(depth-1));
        float step=(b-a)*.25;
        for(int j=0;j<4;j++){
            float span=a+(j+.5)*step;
            float3 p=eye+span*d;
            if(p.y< -13||p.y>312)continue;
            float3 coord=estuary(p);
            float2 uv=.5+float2(.5,-.5)*coord.xy;
            float exposure=sun.sample_compare(compare,uv,coord.z-.000017);
            float h=max(.0f,p.y+11.82f);
            float rho=.39+.61*exp(-h*.0116);
            float altitude=exp(-h*.062);
            float3 q=(p-wind*.67f)*float3(.000323,.000852,.000367);
            float4 rnd=cells.sample(periodicAir,q,level(0));
            float4 eddy=cells.sample(periodicAir,q*2.737-.000218*t,level(0));
            float vapor=ss(.362,.8,.536*rnd.x+.264*eddy.z+.2*rnd.y);
            float spray=vapor*altitude;
            float op=rho*(1+1.24*spray+.164*(rnd.x-.5));
            float extinction=exp(-.00171*integral.x);
            float absorption=extinction*op;
            integral+=float4(op,absorption*exposure,absorption,spray*extinction)*step;
        }
        air.write(half4(integral*.001f),uint3(ix,i));
        a=b;
    }
}
float4 sightline(float3 d,float distance,constant Params& center,texture3d<float> air){
    float2 xy=float2(dot(center.right.xyz,d)/center.right.w,-dot(center.up.xyz,d)/center.up.w);
    float z=max(.01f,-dot(d,center.back.xyz));
    float2 st=.5f+xy*(center.eye.w/(1.075f*z));
    float slices=air.get_depth();
    float layer=(sqrt(saturate(distance/harbourReach))*(slices-1)+.5)/slices;
    return air.sample(linearEdge,float3(st,layer));
}

// The veil is warmest on the water below the sun. The less dense
// air at the crown of each tower leaves the silhouette a little bluer.
float3 haze(float3 c,float3 d,float distance,float h){
    float altitude=ss(-9,131,h);
    float low=ss(121,9,h);
    float distanceKM=distance*.001f;
    float air=distanceKM*1.38*(1+.257*low-.146*altitude);
    float3 trans=exp(-air*float3(.944,1.021,1.287));
    float facing=length(easterly()-d);
    float3 gold=float3(1.329,.601,.22);
    float3 blue=float3(.361,.292,.461);
    float3 veil=mix(blue,gold,fall(facing/.477f));
    float3 back=mix(float3(.241,.234,.402),float3(.967,.509,.334),fall(facing/.319));
    veil=mix(back,veil,ss(0,961,distance));
    veil+=float3(1.671,.782,.177)*fall(facing/.191)*(.234+low*.766);
    return c*trans+veil*(1-trans);
}

float3 lowMist(float3 c,float3 ray,float range,float elevation,float power,
               constant Params& center,texture3d<float> air){
    float4 fog=sightline(ray,range,center,air);
    float visibility=saturate(fog.g/max(.0001f,fog.b));
    float angle=length(easterly()-ray);
    float mist=power*mix(range,fog.r*1207,.819);
    float3 hazy=haze(c,ray,mist,elevation);
    float3 clear=exp(-mist*.001396*float3(.944,1.021,1.287));
    float3 scatter=max(float3(0),hazy-c*clear);
    float3 color=mix(float3(.306,.451,.759),float3(1.184,1.117,1.096),visibility);
    color+=float3(.243,.107,.047)*ss(.44,.807,visibility)*fall(angle/.33);
    float3 res=min(c*clear,hazy)+scatter*color;
    res+=float3(3.247,1.493,.721)*fog.w*visibility*power;
    return res;
}
// Salt at the waterline, cut blocks and long runoff from the masonry
// courses. The warm kick below the steelwork comes from the river.
float3 salt(float3 albedo,float3 p,float3 n,uint kind){
    float2 q=planeCoord(p,n);
    float grime=streetGrain(q*float2(1.86,.179));
    float runs=streetGrain(q*float2(11.6,1.48));
    float fleck=streetGrain(q*8.214);
    float low=ss(-5,-11.9,p.y);
    if(kind==20||kind==21){
        float course=q.y/1.146+.13;
        float2 grid=float2(q.x*.457+.5*floor(course),course);
        float2 edge=.5-abs(fract(grid)-.5);
        float joint=ss(.049,.011,min(2*edge.x,edge.y)+.031*fleck);
        float tile=hash(floor(grid));
        albedo*=.942+.235*(tile-.32)+.19*runs+.147*grime+.146*fleck;
        albedo*=1-.421*joint-.412*low;
        float level=ss(-10.57,-11.42,p.y+grime*.96+fleck*.54);
        albedo=mix(albedo,albedo*float3(.211,.377,.314),level);
    }else if(kind==22||kind==10){
        albedo*=1+.312*grime+.218*runs+.215*fleck;
        float stain=ss(.138,.439,grime+.53*runs+.328*fleck);
        float3 patina=kind==22?float3(.199,.063,.021):float3(.041,.176,.158);
        albedo=mix(albedo,patina,stain*.398);
    }
    return albedo;
}
// The livery and cabin shadows ride with each vehicle. The moving
// glass catches the open skyline only above the bridge parapet.
float3 busGlass(Fragment f,float3 d,float3 N,float3 R,float3 sun,float shadow,float spec,float F,float3 tint){
    float3 outside=morning(R,.029);
    float windows=ss(.74,.81,hash(floor(R.xz*92)+13));
    float3 bank=float3(.044,.081,.124)+float3(.324,.173,.061)*windows;
    float height=.072+.057*streetGrain(11*R.xz)+.049*hash(floor(26*R.xz));
    outside=mix(bank,outside,ss(height-.069,height+.033,R.y));
    float3 cabin=tint*float3(.841,.871,.647);
    if(f.uv.z>=0){
        float j=hash(float2(f.tz,f.uv.z));
        float2 seat=f.uv.xy+float2((j-.5)*.462,.218);
        seat.x+=.102*dot(d,cross(N,float3(0,1,0)));
        float head=length((seat-float2(0,j*.152))*float2(1.24,1));
        float coat=length((seat-float2(0,j*.152-.429))*float2(1.208,.777));
        float passenger=max(ss(.177,.109,head),ss(.337,.284,coat));
        cabin*=1-passenger*ss(.28,.327,j)*.861;
        cabin+=float3(.216,.099,.034)*ss(.391,.467,f.uv.y);
    }
    float fresnel=clamp(.107+.649*F+.11*R.y,.072,.864);
    return mix(cabin,outside,fresnel)+sun*shadow*powr(saturate(spec),317.f);
}
float3 docks(Fragment f,constant Params& u,depth2d<float> light,
              constant Params& center,texture3d<float> air,constant float4* cars,bool reflection){
    float3 p=f.pos*.001f;
    float3 ray=p-u.eye.xyz*.001;
    float range=length(ray);
    float3 d=normalize(ray);
    float3 N=normalize(f.normal),S=easterly();
    if(dot(d,N)>0)N=-N;
    uint kind=f.kind;
    if(kind==16){
        float3 background=morning(d,0);
        float3 low=float3(.398,.211,.344);
        return mix(low,background,.44+.168*f.uv.z+.042*(1-f.uv.y));
    }
    float shadow=waterfrontLight(light,p,N);
    float nl=saturate(dot(N,S))*shadow;
    float h=ss(-6,61,p.y);
    float3 sun=float3(4.14,2.21,.97);
    float3 diffuse=float3(.455,.617,1.019)*(.371+.217*h+.367*N.y);
    float rim=powr(saturate((dot(N,S)+.733)*.958),3.f);
    diffuse+=float3(.732,.323,.118)*rim;
    diffuse+=float3(.19,.118,.071)*ss(12,-8,p.y)*ss(-.12,-.97,N.y);
    diffuse+=float3(.172,.079,.037)*(.41+.334*dot(N,-S)-.31*N.y);
    float3 albedo=powr(saturate(f.color),float3(2.2));
    if(range<477)albedo=salt(albedo,p,N,kind);
    float3 base=(sun*nl+diffuse)*albedo;
    float3 R=reflect(d,N);
    float metal=float(kind==22||kind==10);
    float spec=dot(S,R);
    float sheen=powr(saturate(spec),41+176*metal);
    float F=powr(saturate(1+dot(N,d)),4.f);
    base+=sun*shadow*sheen*(.081+.963*metal);
    float3 metalLight=mix(albedo,sqrt(albedo),.441);
    float3 reflected=morning(R,0);
    if(R.y<.02)reflected=mix(reflected,float3(.061,.131,.216),ss(.02,-.38,R.y));
    float stripe=ss(.109,.0,abs(R.y-.191-.073*noise(p.xz*.12)));
    float3 specular=reflected*(.117+.151*F);
    specular+=float3(.088,.137,.242)*(.242+stripe+.671*ss(.883,1,abs(R.z)));
    base+=metal*specular*metalLight;
    base+=metal*sun*shadow*F*powr(saturate(.5+.5*spec),29.f)*.982;
    if(kind==10)base+=albedo*float3(.631,.362,.189);
    int route=int(f.tz+.5)-1;
    bool moving=route>0&&route<=int(cars[0].x);
    float daylight=1;
    if(moving){
        float end=cars[0].y;
        daylight=ss(end+12,end-1,abs(cars[route].x));
    }
    if(kind==12)return haze(albedo*(7.17*daylight),d,range,p.y);
    if(kind==8){
        float s=f.uv.x,z=f.uv.y;
        float yellow=ss(.082,.052,abs(abs(z)-.154));
        float white=ss(.143,.047,abs(abs(z)-4.277));
        float shoulder=ss(4.61,4.711,abs(z));
        float patch=streetGrain(float2(.447*s,1.07*z));
        float tyre=fall((abs(abs(z)-2.108)-.838)/.186);
        base*=1+.346*patch-.219*tyre;
        base=mix(base,(diffuse+.814*sun*nl)*float3(.876,.368,.068),yellow*.87);
        base=mix(base,diffuse+sun*nl,white*.743);
        base=mix(base,(diffuse+sun*nl)*float3(.336,.312,.274),.798*shoulder);
        float contact=0;
        for(int i=1;i<=int(cars[0].x);i++){
            float4 v=cars[i];
            float2 outside=abs(f.uv.xy-v.xy)-v.zw;
            float dist=max(outside.x,outside.y);
            contact=max(contact,ss(.78,-.46,dist));
        }
        base*=1-.784*contact;
    }else if(kind==13&&moving){
        base=busGlass(f,d,N,R,sun,shadow,spec,F,albedo);
    }else if(kind==13){
        float3 reflection=morning(R,.071);
        float cloud=streetGrain(R.xz*float2(4.89,9.633));
        float3 interior=albedo*.731;
        interior*=.861+.563*streetGrain(p.xy*float2(2.71,.916));
        float fogged=.04+.071*noise(planeCoord(p,N)*float2(3,12));
        base=mix(interior,reflection*(1+.361*cloud),saturate(.12+.581*F+fogged));
        base+=sun*(.046*nl+shadow*powr(saturate(spec),111.f)*.916);
    }else if(kind==9){
        float3 q=p*float3(12,.41,12);
        float grain=streetGrain(float2(q.x+q.z*.37,q.y));
        base*=.861+.387*grain+.26*noise(p.xz*6.71);
    }else if(kind==24){
        float edge=saturate(dot(d,S));
        base+=albedo*sun*(.13+.86*edge)*(.24+.76*shadow);
    }else if(kind==25){
        float2 q=planeCoord(p,N);
        float2 tile=q/float2(.227,.092);
        tile.x+=.5*floor(tile.y);
        float2 b=.5-abs(fract(tile)-.5);
        float ratio=ss(.018,.087,min(2*b.x,b.y));
        base*=.91+.22*hash(floor(tile))+.16*streetGrain(q);
        base=mix(base,(diffuse+sun*nl)*float3(.236,.19,.137),.472*(1-ratio));
    }
    if(kind==19||kind==26){
        float glazed=kind==19?1:0;
        float style=f.uv.w;
        float2 cell=floor(f.uv.xy);
        float2 uv=fract(f.uv.xy);
        float2 id=cell+f.uv.zz;
        float inky=hash(id);
        float slats=hash(id+.948);
        float lamp=ss(.948,.989,hash(id+.732))*(1.61+3.16*slats);
        float2 edge=.5f-abs(uv-.5f);
        float2 side=mix(float2(.213,.203),float2(.068,.112),glazed);
        if(style==1)side.x=.244;
        if(style==3)side.y=.178;
        float2 pane=smoothstep(side,side+.022f,edge);
        float glass=pane.x*pane.y;
        float frame=ss(side.x-.047,side.x,edge.x)*ss(side.y-.038,side.y,edge.y);
        float bend=noise(f.uv.xy*.113+f.uv.z)-.5f;
        float3 reflection=morning(normalize(R+float3(bend*.078,(slats-.5)*.066,0)),0);
        float rooms=ss(.249,.56,uv.y-.261*slats);
        float3 shade=mix(float3(.014,.017,.032),float3(.059,.081,.11),inky);
        float3 window=reflection*(.038+.133*inky+.118*glazed+.387*F)*(.31+.657*rooms);
        window+=shade+sun*(.207*nl)*inky*glazed;
        window+=float3(1,.488,.197)*lamp*(.347+.614*rooms);
        window+=sun*shadow*powr(saturate(spec+.004*bend),397.f)*(1.713*slats+.317);
        float crossbar=ss(.046,.011,abs(uv.y-.592))*ss(.224,.315,edge.x);
        window*=1-(1-glazed)*.672*crossbar;
        base*=.892+.108*ss(.004,.117,edge.y);
        base+=sun*nl*ss(.089,.033,edge.x)*.149;
        base*=1+.431*frame;
        base=mix(base,window,glass);
    }
    base*=daylight;
    return reflection?haze(base,d,range*.76,p.y):lowMist(base,d,range,p.y,1,center,air);
}
fragment Surface quayFS(Fragment f [[stage_in]],constant Params& u [[buffer(1)]],
                        depth2d<float> light [[texture(0)]],
                        constant float4* cars [[buffer(4)]],
                        constant Params& center [[buffer(8)]],texture3d<float> air [[texture(13)]]){
    float3 c=docks(f,u,light,center,air,cars,false);
    float z=dot(u.eye.xyz-f.pos,u.back.xyz);
    return {half4(half3(c),half(min(z,64000.f))),half4(0,0,1,-1)};
}
fragment half4 reflectedBank(Fragment f [[stage_in]],constant Params& u [[buffer(1)]],
                              depth2d<float> light [[texture(0)]],texture3d<float> air [[texture(13)]],
                              constant float4* cars [[buffer(4)]],constant Params& center [[buffer(8)]]){
    // Reject anything submerged. The lens position is reflected
    // in the surface and the actual eye height arrives in center.
    if(f.pos.y<(u.eye.y+center.eye.y)*.5f)discard_fragment();
    return half4(half3(docks(f,u,light,u,air,cars,true)),1.h);
}

vertex Fragment riverVS(uint i [[vertex_id]],constant float& line [[buffer(0)]],constant Params& u [[buffer(1)]]){
    float2 corners[]={float2(-1,0),float2(1,0),float2(1,1),float2(-1,0),float2(1,1),float2(-1,1)};
    float2 uv=corners[i];
    float3 p=float3(uv.x*1516000,line,mix(-91210.f,-391080.f,uv.y));
    Vertex v={float4(p,27),float4(0,1,0,.14),float4(0),float4(0)};
    return distant(v,u,0);
}
// Deep-water dispersion for crossing trains of gravity waves.
// The normal is analytic, so the broken glitter stays on the water
// as the crane moves and through the individual shutter samples.
inline float2 waves(float2 p,float t,float range){
    float2 slope=0;
    float2 d=normalize(float2(-.536,-.79));
    float k=.618f;
    for(int i=0;i<16;i++){
        float phase=dot(p,d)*k-t*sqrt(9.81*k)+1.729*i;
        float variance=1+.469*sin(.377*phase+2.51*i);
        float amplitude=.0173*variance*ss(21111,2370,k*range);
        slope+=d*(sin(phase)+.243*sin(2*phase))*amplitude;
        d=turn(d);
        k*=1.382;
    }
    return slope;
}
fragment Surface riverFS(Fragment f [[stage_in]],constant Params& u [[buffer(1)]],
                          constant Params& r [[buffer(2)]],depth2d<float> light [[texture(0)]],
                          texture2d<float> mirror [[texture(1)]],texture2d<float> sky [[texture(12)]],
                          constant Params& center [[buffer(8)]],texture3d<float> air [[texture(13)]]){
    float3 p=f.pos*.001f;
    float3 a=f.pos-u.eye.xyz,d=normalize(a);
    float range=length(a)*.001;
    float t=u.jitter.z-70.f;
    float2 wind=p.xz+float2(.291,.214)*t;
    float2 swing=float2(noise(wind*.176),noise(wind*.226+.249))-.5;
    float2 b=waves(p.xz+.286*swing,t,range);
    float chop=streetGrain(wind*float2(.171,.741));
    b+=.026*float2(chop,streetGrain(wind*.719));
    b*=1+.617*chop;
    float3 N=normalize(float3(b.x,1,b.y));
    float3 R=reflect(d,N);
    float3 l=p-r.eye.xyz*.001;
    float2 uv=.5+float2(dot(l,r.right.xyz)/r.right.w,-dot(l,r.up.xyz)/r.up.w)*(r.eye.w/max(.18f,-dot(l,r.back.xyz)));
    float2 delta=float2(dot(r.right.xz,b),dot(r.back.xz,b));
    float2 offset=float2(.222,1.04)*delta;
    float4 reflected=mirror.sample(linearEdge,uv+offset);
    float3 color=reflected.rgb+(1-reflected.a)*cloudGate(sky,R,center,u.jitter.z);
    float3 S=easterly();
    float facing=saturate(-dot(d,N));
    float solar=length(R-S);
    float fresnel=.041+.897*powr(1-facing,4.613f);
    float shine=3.688*fall(solar/.037f)+.138*fall(solar/.119f);
    float lightLevel=waterfrontLight(light,p,float3(0,1,0));
    float3 c=mix(float3(.016,.072,.112)+float3(.031,.016,.014)*lightLevel,color,fresnel);
    c+=float3(4.19,2.577,.921)*shine*lightLevel;
    float z=-dot(a,u.back.xyz);
    return {half4(half3(lowMist(c,d,range,p.y,.55,center,air)),half(min(z,64000.f))),half4(0,0,1,-1)};
}
