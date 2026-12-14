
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
struct Feather {float4 p,n;};
inline Vertex harbourVertex(Vertex v,constant Vessel* poses,float seconds,
                            device const Feather* rig,constant float4* keys){
    if(v.c.w== -23){
        float2 q=v.p.xz*.001;
        float h=v.uv.w;
        float gust=sin(dot(q,float2(.427,.113))-seconds*2.14);
        float wind=sin(.53*q.x-.052*q.y-seconds*2.693);
        float flutter=sin(.0045*v.p.y+q.x*2.814-seconds*4.14);
        v.p.xyz+=h*float3(46*gust+23*wind+14*flutter,8*gust+6*flutter,17*wind+11*flutter);
    }
    if(v.p.w<256)return v;
    uint i=uint(v.p.w)/256u-1;
    if(v.c.w< -40.5f){
        uint j=uint(v.uv.x);
        float4 w=keys[uint(v.uv.y)];
        Feather a=rig[uint(w.x)+j],b=rig[uint(w.y)+j];
        v.p.xyz=mix(mix(a.p.xyz,b.p.xyz,w.z),v.p.xyz,w.w);
        v.n.xyz=normalize(mix(mix(a.n.xyz,b.n.xyz,w.z),v.n.xyz,w.w));
    }else if(v.c.w< -36.5f){
        float life=v.uv.y;
        float age=fract(seconds/life+v.uv.x)*life;
        v.p.y+=4905.f*age*(life-age)-116.f;
        v.p.xz+=float2(-v.uv.w,v.uv.z)*age*1000;
    }else if(v.c.w< -35.5f){
        float2 st=v.uv.xy;
        float k=st.x*41.6+st.y*9.28-seconds*14.71;
        float j=st.x*24.8-st.y*6.19-seconds*9.36;
        v.p.y+=v.uv.z*(sin(k)*102+sin(j)*64);
        v.p.z+=v.uv.w*v.uv.z*(sin(k)*117+sin(j)*91);
    }else if(v.c.w< -32.5f){
        float seed=v.uv.w;
        float phase=seconds*(.617f+.042f*seed)+5.34f*seed;
        float yaw=.271f*sin(phase)+.061f*cos(phase*3.628f);
        float2 rot=float2(cos(yaw),sin(yaw));
        float2 r=float2(-rot.y,rot.x);
        float2 old=v.uv.xz;
        v.p.xz+=float2(dot(rot,old),dot(r,old))-old;
        v.n.xz=float2(dot(rot,v.n.xz),dot(r,v.n.xz));
    }else if(v.c.w< -30.5f){
        float2 st=v.uv.xy;
        float k=st.x*7.63f-.179f*st.y-9.23f*seconds;
        float l=st.x*13.25f+1.38f*st.y-13.91f*seconds;
        float2 a=float2(sin(k),cos(k)),b=float2(sin(l),cos(l));
        float width=st.x*st.x;
        float drop=13*a.x+45*b.y;
        float z=143*a.x+66*b.x;
        v.p.yz+=width*float2(drop,z);
        float dx=229+2*st.x*z+width*(1091.09*a.y+874.5*b.y);
        float dy=width*(-25.597*a.y+91.08*b.y);
        v.n.xyz=normalize(float3(dx/1526,dy/883,1));
    }
    float surf=v.p.y-11820;
    v.p.xyz=poses[i].o+relative(v.p.xyz,poses[i]);
    if(v.c.w< -35.5f&&v.c.w> -37.5f)v.p.y=surf;
    if(v.c.w== -27)v.p.xyz=mix(v.p.xyz,v.uv.xyz,v.uv.w);
    v.n.xyz=relative(v.n.xyz,poses[i]);
    v.p.w-=256.f*float(1+i);
    return v;
}
vertex float4 riverSun(uint i [[vertex_id]],device const Vertex* vs [[buffer(0)]],
                       constant Vessel* poses [[buffer(2)]],constant float& seconds [[buffer(1)]],
                       device const Feather* rig [[buffer(3)]],constant float4* keys [[buffer(4)]]){
    Vertex v=harbourVertex(vs[i],poses,seconds,rig,keys);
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
                       constant Params& u [[buffer(1)]],constant Vessel* poses [[buffer(2)]],
                       device const Feather* rig [[buffer(3)]],constant float4* keys [[buffer(4)]]){
    return distant(harbourVertex(vs[i],poses,u.jitter.z,rig,keys),u,0);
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
        float seed=f.tz< -29?(f.pos.y> -7540?23:37):f.tz;
        float j=hash(float2(seed,f.uv.z));
        float2 seat=f.uv.xy+float2((j-.5)*.462,.218);
        seat.x+=.102*dot(d,cross(N,float3(0,1,0)));
        float head=length((seat-float2(0,j*.152))*float2(1.24,1));
        float coat=length((seat-float2(0,j*.152-.429))*float2(1.208,.777));
        float passenger=max(ss(.177,.109,head),ss(.337,.284,coat));
        cabin*=1-passenger*ss(.437,.493,j)*.861;
        cabin+=float3(.216,.099,.034)*ss(.391,.467,f.uv.y);
    }
    float fresnel=clamp(.107+.649*F+.11*R.y,.072,.864);
    return mix(cabin,outside,fresnel)+sun*shadow*powr(saturate(spec),317.f);
}
// Clamp the per-wall address before hashing. Even a constant interpolant
// can drift in the last bits as the camera cranes. Fit blinds to the bay,
// room lights to a suite and reflected sky to the actual plane of glass.
float3 tenement(Fragment f,float3 base,float3 p,float3 sun,float3 ray,float3 N,
                float3 R,float shadow,float F,float nl,float spec,float range){
    float kind=floor(f.uv.w+.5);
    float course=floor(f.uv.z+.5);
    bool curtainWall=kind>=2;
    float2 cell=floor(f.uv.xy);
    float2 uv=fract(f.uv.xy);
    float2 edge=.5-abs(uv-.5);
    float2 address=cell+float2(course,course*.25);
    float floorKey=hash(float2(course,cell.y));
    float2 suite=float2(floor(cell.x/(curtainWall?4:2)),cell.y)+course*.5;
    float lot=hash(float2(course,29.31));
    float group=hash(suite+6.92);
    float pane=hash(address);
    float blinds=hash(address+2.897);
    float finish=hash(float2(course,2.67));
    float chrome=float(curtainWall);
    float2 margins=mix(float2(.179+.082*lot,.124+.104*finish),
                       float2(.027+.037*lot,.071+.099*finish),chrome);
    if(kind==1)margins=float2(.198,.131);
    bool inlet=floorKey>.81&&curtainWall&&cell.y>=4;
    if(inlet)margins.y=.228;
    // A scale estimate keeps the thinnest profiles quiet in the long shot.
    float feather=clamp(.005+.000042*range,.011,.069);
    float2 w=edge-margins;
    if(!curtainWall&&finish>.482)
        w.y-=ss(.5,.91,uv.y)*sq(2*uv.x-1)*.118;
    float border=min(w.x,w.y);
    float window=ss(-feather,feather,border);
    float wrap=ss(-.061-feather,-.061+feather,border);
    float finishLine=ss(-.013,-.051,w.y)*ss(.087,.052,-w.y);
    float3 brick=base;
    if(!curtainWall){
        // Heads, lintels, a deep reveal and the projecting stone below.
        float2 coord=planeCoord(p,N);
        float grain=streetGrain(coord*float2(2.49,.44));
        float wash=ss(.88,.64,uv.y)*ss(.144,.259,edge.x);
        brick*=1+.374*grain+.122*streetGrain(coord*8.476)-.187*wash;
        float sill=ss(.38,.15,uv.y)*ss(-.148,-.064,w.x)*finishLine;
        float ledge=ss(.24,.047,uv.y);
        brick*=1+1.18*sill-.243*ledge;
        if(kind==1){
            float rib=ss(.137,.096,edge.x);
            brick*=1+rib*(.285+.374*ss(.061,.031,edge.x));
            brick*=1-.221*ss(.021,.001,abs(edge.x-.135));
        }
        brick*=1+wrap*(.282+.568*finish);
    }else{
        float spandrel=ss(.158,.066,edge.y);
        float height=ss(.019,.008,edge.y);
        brick*=1-.573*spandrel-.33*height;
        brick+=float3(.093,.142,.187)*ss(.123,.036,edge.x);
        brick+=sun*nl*(.234*.5*ss(.061,.031,edge.y)+.135*ss(.027,.006,edge.x));
        if(inlet)brick*=.489+.289*sin(uv.y*58.8);
    }
    float3 view=normalize(R+float3(.023*floorKey-.0114,.039*(pane-.5)+.021*(uv.y-.5),0));
    float3 light=morning(view,.023f);
    float height=.132+.097*noise(12.42*view.xz)+.104*noise(floor(58*view.xz));
    float bounce=ss(height-.087,height+.051,view.y);
    float3 opposite=mix(float3(.051,.097,.147),float3(.168,.099,.091),lot);
    opposite*=.681+.373*streetGrain(14*view.xz)+.72*ss(.146,.219,view.y);
    light=mix(opposite,light,bounce);
    light+=sun*(.576*nl+.41*shadow*powr(saturate(spec+.001*blinds),357.f));
    // Intersect the viewing ray with the room walls, ceiling or floor.
    // A warm rear wall becomes a cool reveal on the oblique returns.
    float3 across=cross(float3(0,1,0),N);
    float3 a=float3(uv,0);
    float3 dir=float3(dot(ray,across)*1.21,ray.y,-.86*dot(ray,N));
    float3 ab=select(a,1.f-a,dir>=float3(0));
    float3 depths=ab/max(abs(dir),float3(.001));
    float t=min(depths.x,min(depths.y,depths.z));
    float3 q=a+t*dir;
    float back=ss(.881,.947,q.z),floorView=ss(.071,.0,q.y);
    float3 tint=mix(float3(.033,.053,.095),float3(.089,.127,.163),group);
    tint*=.427+.309*back+.268*pane+.023*floorKey-.213*floorView;
    float opacity=ss(.382,.687,blinds)*.71;
    float down=clamp(1.06-.744*(.273*group+.727*blinds),.214,.897);
    float shade=ss(down-.021,down+.016,uv.y);
    float shadeTone=.804+.161*sin(uv.y*142.f)*ss(346,62,range);
    float glow=hash(address+.423);
    float early=ss(.947,.991,glow);
    early=max(early,ss(.954,.998,group)*mix(.69,1.,chrome));
    float3 yellow=mix(float3(1.08,.461,.136),float3(.951,.709,.407),lot*group+.046);
    float luminous=.693+2.76*hash(suite+.536);
    // Desks, a pendant and the softer spread across a curtain.
    float lampshade=fall(length((q.xy-float2(.286+.426*pane,.767))*float2(6.42,8.77)));
    float room=.423+.784*back+.216*q.y-.293*floorView;
    room+=.737*lampshade-.427*ss(.24,.154,q.y);
    tint+=early*luminous*yellow*max(.096f,room);
    tint=mix(tint,.54*tint+shadeTone*float3(.13,.095,.091),opacity*shade);
    float fresnel=.091+.143*chrome+.091*pane+.426*F;
    float3 glass=mix(tint,light*(.794+.617*finish),fresnel);
    glass+=sun*shadow*powr(saturate(spec+.0015*pane),481.f)*(.412+.98*blinds);
    if(!curtainWall){
        float sash=ss(.036+feather,.006,abs(uv.y-(.526+.126*lot)));
        float mid=finish>.427?ss(.042+feather,.012,abs(uv.x-.5)):0.f;
        glass=mix(glass,.65*base,max(sash,mid)*.84);
        glass*=.467+.533*ss(-.026,.085,border);
    }
    float shadeLine=ss(.013,.055,edge.y);
    float3 exterior=mix(brick,glass,window);
    return exterior*(.896+.104*shadeLine)*(.61+.39*ss(-9.66,4.81,p.y));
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
    if(f.tz== -19&&metal>.5){
        // The pale legs of the reflected sky slide across enamel
        // and bare seams as the camera passes the nearer tower.
        float mountain=ss(-.032,.124,R.y-.033*noise(R.xz*8.37));
        float cut=ss(.197,.714,dot(N,S)+.489);
        float brush=.83+.46*streetGrain(planeCoord(p,N)*float2(1.47,7.9));
        float rim=ss(.18,.817,1-abs(dot(N,d)));
        float gilding=kind==10?1:.219;
        base+=float3(.49,.72,1.03)*(.074+.296*mountain)*metalLight*(.412+.588*cut);
        base+=sun*metalLight*brush*(gilding*.233+.142*rim)*(.231+.769*cut);
        base+=sun*shadow*powr(saturate(spec),21.f)*.326*brush;
        base*=.794+.206*ss(3.27,19.45,p.y);
    }
    int route=int(f.tz+.5)-1;
    bool packet=f.tz< -29;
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
    }else if(kind==13&&(moving||packet)){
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
        if(f.tz< -22.5){
            // Rest positions preserve detail as the wind moves the branches.
            // Blend three views so a mottled patch can't stretch into a stripe.
            float outer=ss(.69,.43,f.rough);
            float3 rest=f.uv.xyz;
            float3 weights=N*N;
            float veins=dot(weights,float3(streetGrain(rest.zy*3.241),
                  streetGrain(rest.xz*3.46),streetGrain(rest.xy*3.531)));
            float3 st=rest*8.173+1.3*veins;
            float bud=dot(weights,float3(streetGrain(st.zy),
                  streetGrain(st.xz),streetGrain(st.xy)));
            float broken=ss(.031,.419,veins+.831*bud);
            float scatter=.087+.237*outer+.171*ss(.05,.97,f.uv.w)+.236*broken;
            base*=max(.181,.432+.827*scatter+1.137*veins+1.213*bud);
            float cut=ss(.06,.81,1-abs(dot(N,d)));
            base+=albedo*sun*cut*(.122+.735*broken)*(.197+outer)*(.39+.61*shadow)*edge;
            base+=albedo*sun*(.137+.87*broken)*scatter*(.171+.682*shadow)*ss(-.1,.42,dot(S,N)+.31);
        }
    }else if(kind==25){
        float2 q=planeCoord(p,N);
        float2 tile=q/float2(.227,.092);
        tile.x+=.5*floor(tile.y);
        float2 b=.5-abs(fract(tile)-.5);
        float ratio=ss(.018,.087,min(2*b.x,b.y));
        base*=.91+.22*hash(floor(tile))+.16*streetGrain(q);
        base=mix(base,(diffuse+sun*nl)*float3(.236,.19,.137),.472*(1-ratio));
    }
    if(kind==19||kind==26)base=tenement(f,base,p,sun,d,N,R,shadow,F,nl,spec,range);
    if(kind==31){
        float tip=f.uv.z;
        float3 through=float3(.619,.261,.121)*(.132+.868*tip)*saturate(-dot(S,N));
        float iridescence=powr(saturate(dot(N,normalize(-d+S))),3.f);
        base=albedo*(sun*nl+diffuse)+albedo*through*shadow;
        base+=float3(.043,.106,.161)*(.69+.31*tip)*F*(.43+.57*iridescence);
    }else if(f.tz< -35.5){
        float q=streetGrain(p.xz*3.741+u.jitter.z*.617);
        float splash=f.tz< -36.5?1:saturate(.491+.28*abs(N.y)+q*2.79);
        float3 lightFoam=float3(.172,.238,.357)+float3(.632,.357,.164)*shadow;
        base=lightFoam*(.19+.81*splash);
        base+=sun*powr(saturate(spec),91.f)*shadow*.61;
    }else if(packet){
        float above=ss(-11.91,-11.21,p.y);
        base*=.47+.53*above;
        base+=float3(.082,.132,.178)*(1-above)*(.24+shadow);
        base+=sun*shadow*powr(saturate(spec),167.f)*.236;
        if(f.tz< -30.5&&f.tz> -31.5){
            float flag=ss(.173,.154,length((f.uv.xy-float2(.361,.472))*float2(1.634,1)));
            float hem=ss(.267,.221,abs(f.uv.y-.492));
            base=mix(base,(sun*nl+diffuse)*float3(.791,.603,.283),hem*.918);
            base=mix(base,float3(.049,.131,.159),flag);
        }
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
// Distance in the horizontal plane of the boat. Leave a trailing
// turn in the wake by sampling the course at the age of the wash.
// Ripples emanate from both the bow shoulder and the transom.
struct Wash { float2 slope; float foam,white,bank,mirror; };
struct Track { Vessel packet;float4 curve; };
inline Wash wash(float3 p,constant Track& trail,float t){
    constant Vessel& packet=trail.packet;
    float4 path=trail.curve;
    Wash w={float2(0),0,0,1,1};
    float2 delta=p.xz-packet.o.xz*.001f;
    float2 fore=normalize(packet.x.xz),across=float2(-fore.y,fore.x);
    float x=dot(delta,fore);
    float z=dot(delta,across);
    if(x>22||x< -224||abs(z)>94)return w;
    float age=max(0.f,-x-13.38f)/path.w;
    float dv=path.y*age;
    float theta=path.z;
    z-=across.y*path.x*(sin(theta-dv)-sin(theta)+dv*cos(theta));
    float side=copysign(1.f,z),y=abs(z);
    float bow=13.83-x,stern=-13.38-x;
    float u=saturate((x-5.46)/8.37f),v=saturate((-x-8.041f)/5.339f);
    float beam=3.25f*(1-sq(u)*(.993+.954*(1-u))-.223*sq(v));
    float distance=length(max(float2(max(-bow,stern),y-beam),float2(0)));
    w.bank=.216+.784*ss(.09,2.431,distance);
    w.mirror=.043+.957*ss(.489,13.745,distance);
    if(bow< -2||y>15+.458*bow)return w;

    // Gravity-wave cusps diverge at asin(1/3). Vary the phase and
    // profile along the two ridges where the short waves break.
    float2 drift=p.xz-fore*1.091*t;
    float2 cell=p.xz-fore*.279*t-across*.124*t;
    float grit=streetGrain(cell*float2(1.073,1.916));
    float churn=streetGrain((drift+.239*grit)*float2(2.649,3.131));
    float fine=noise((p.xz-fore*.619*t)*9.84)-.5;
    float n=grit+.42*churn+.26*fine;
    float rough=0;
    for(int i=0;i<2;++i){
        float back=i?stern:bow;
        float run=max(back,0.f);
        float width=i?2.612:.036;
        float line=width+.3535534*run;
        float cross=y-line;
        float offset=.13+.081*sqrt(run);
        float crest=cross+offset*grit+.132*churn;
        float near=i?ss(-.71,2.61,back):ss(-.46,3.1,back);
        float scale=near*exp(-run/(i?45.7:58.3))*ss(179,131,run);
        float fringe=ss(-.74,2.19,line+2.51-y);
        float s=offset+.307+.0196*run;
        float phase=crest*(2.311/(1+.017*run))+run*.321;
        float peak=sin(phase)+.264*sin(phase*1.913+.926);
        float wave=peak*fall(crest/(s*3.628));
        float ripple=sin(crest*6.312+2.719*grit+.623*run)*fall((crest+.517)/(s*2.47));
        float shift=scale*(.176*wave+.052*ripple);
        w.slope+=(fore*.354+side*across)*shift;
        float edge=fall(crest/(s*.876))+.378*fall((crest+1.24*s)/s);
        float spray=scale*fringe*edge;
        rough+=spray*.59;
        w.foam+=spray*ss(-.194,.17,n+.051)*1.36;
        w.white+=spray*.551;
        // Cross waves within the wedge, spacing from the through
        // speed and gravity. Short crests catch the wind near the cusp.
        float delta=back+.407*sq(y-width)/max(1.f,run);
        float h=(9.81/sq(path.w))*delta+float(i)*1.69;
        float body=fringe*scale*ss(0,12,run)*ss(.467,.329,y/max(1.f,run));
        w.slope+=body*(fore+across*side*.477)*(sin(h)+.353*sin(3*h))*.0367;
    }

    // The two propeller jets mix into a broad aerated streak. Turbulence
    // lives in moving water coordinates so it peels off the hull.
    float l=max(0.f,stern);
    float widen=1.021+.131*l;
    float blend=ss(-1.1,.7,stern);
    float slip=blend*exp(-l*.0271)*ss(179,136,l);
    float jet=(y-1.149-.047*l+n*(.619+.053*l))/widen;
    float ribbon=fall(jet)+.39*fall((y-.091*l)/widen);
    float wash=slip*ribbon;
    w.foam+=wash*ss(-.347,.164,n+.049)*1.299;
    w.white+=.846*wash;
    rough+=wash;
    float contact=ss(-.484,1.12,bow)*ss(1.41,-.51,stern);
    float crest=y-beam+.216*grit;
    float bowFront=fall(max(.0f,distance-.113f)/.566f)*ss(6,-.07,bow);
    float crawl=contact*fall(crest/.419f)*(.572+.754*ss(10,0,bow));
    w.foam+=(crawl+bowFront)*ss(-.317,.11,n+.1);
    w.white+=(crawl+bowFront)*.671;
    rough+=crawl;
    w.slope+=(float2(fine,grit)*.169+float2(grit,churn)*.283)*rough;
    w.foam=saturate(w.foam);
    w.white=saturate(w.white);
    return w;
}
fragment Surface riverFS(Fragment f [[stage_in]],constant Params& u [[buffer(1)]],
                          constant Params& r [[buffer(2)]],constant Track& packet [[buffer(3)]],
                          depth2d<float> light [[texture(0)]],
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
    Wash wake=wash(p,packet,u.jitter.z);
    b+=wake.slope;
    float3 N=normalize(float3(b.x,1,b.y));
    float3 R=reflect(d,N);
    float3 l=p-r.eye.xyz*.001;
    float2 uv=.5+float2(dot(l,r.right.xyz)/r.right.w,-dot(l,r.up.xyz)/r.up.w)*(r.eye.w/max(.18f,-dot(l,r.back.xyz)));
    float2 delta=float2(dot(r.right.xz,b),dot(r.back.xz,b));
    float2 offset=float2(.222,1.04)*delta*wake.mirror;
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
    float3 fill=float3(.181,.279,.417)+float3(.623,.321,.162)*lightLevel;
    c*=wake.bank;
    c=mix(c,fill*float3(.214,.521,.647),wake.white*.694);
    c=mix(c,fill*float3(1.1,1.099,1.168),wake.foam);
    float z=-dot(a,u.back.xyz);
    return {half4(half3(lowMist(c,d,range,p.y,.55,center,air)),half(min(z,64000.f))),half4(0,0,1,-1)};
}
