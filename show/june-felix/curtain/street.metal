
// The exterior is on the same millimetre grid as the apartment. The
// morning source is the continuation of throughWindow on that grid.

inline float3 citySpace(float3 p){
    float3 d=p-float3(-750,-1470,-3260);
    float3 z=easterly(),x=normalize(cross(float3(0,1,0),z)),y=cross(z,x);
    return float3(dot(d,x)/14000,dot(d,y)/14000,.5-dot(d,z)/72000);
}
// One continuous displacement field carries the sapwood and leaf
// stems. Higher frequencies affect only the tips. Both the shadow
// camera and the reflected view call this with the same world clock.
inline float3 breeze(Vertex v,float t){
    if(v.p.w<128||v.c.w> -10.9f)return 0;
    float3 q=v.p.xyz*.001f;
    float load=ss(-8.3f,.9f,q.y);
    float front=1.317*t-.923*q.x+.437*q.z;
    float wake=2.163*t-.781*q.y+1.416*q.z;
    float gust=sin(front)+.421*sin(.412*front+2.751);
    float3 arc=float3(31*gust+8*sin(wake),1.61*sin(wake),11*sin(.947*front-2));
    float flex=ss(-7,-2,q.y);
    float3 shake=float3(5.1*cos(front+3*q.y),4.1*sin(wake+q.x),5.72*sin(1.9*front+q.y));
    float flutter=v.c.w> -11.5f?max(v.uv.y,0.f):0;
    float ripple=sin(5.947*t-4.77*q.x+3.03*q.z)+.37*sin(8.14*t+7.97*q.y);
    return arc*load+flex*(shake+v.n.xyz*(flutter*ripple*9.47));
}
vertex float4 streetSun(uint i [[vertex_id]],device const Vertex* vs [[buffer(0)]],
                       constant float& seconds [[buffer(1)]]){
    float4 p=vs[i].p;
    uint m=uint(p.w+.5)%32;
    if(m==15||m==12||m==13||m==27)return float4(0,0,-1,1);
    return float4(citySpace(p.xyz+breeze(vs[i],seconds)),1);
}
inline float streetExposure(depth2d<float> shadow,float3 p,float3 N,float seed){
    float3 q=citySpace(p+5.61*N+1.73*easterly());
    float2 uv=.5+float2(.5,-.5)*q.xy;
    if(any(uv<.001)||any(uv>.999)||q.z<=0||q.z>=1)return 1;
    float a=2.39996*seed+.461;
    float2 disk=float2(cos(a),sin(a));
    // Distance to the blocker sets the angular width of the penumbra.
    float width=0;
    for(int i=0;i<5;i++){
        float z=shadow.sample(nearEdge,uv+disk*(.000227+.000196*i));
        width=max(width,q.z-z);
        disk=turn(disk);
    }
    float spread=clamp(width*.021f,.000109f,.00185f);
    float sum=0;
    for(int i=0;i<10;i++){
        sum+=shadow.sample_compare(compare,uv+disk*(spread*sqrt((i+.5)*.1)),q.z-.000036);
        disk=turn(disk);
    }
    return mix(1.f,.1f*sum,ss(1,.928,max(abs(q.x),abs(q.y))));
}
// Reverse Z keeps the paper a half millimetre in front of the frame
// even from across the road, with no far clip on a rooftop pan. Shadow
// views stay in their original orthographic depth convention.
inline Fragment distant(Vertex a,constant Params& u,float2 chart){
    Fragment f=project(a,u,chart);
    f.position.z=12.f;
    return f;
}
vertex Fragment companyVS(uint i [[vertex_id]],device const Vertex* vs [[buffer(0)]],
                          constant Params& u [[buffer(1)]],device const float3* speed [[buffer(2)]]){
    Vertex v=vs[i];
    if(u.motion.x!=0)v.p.xyz+=speed[i]*u.motion.x;
    float2 chart=0;
    if(v.n.w<0&&uint(v.p.w+.5)==4u){
        float packed=floor(-v.n.w);
        chart.y=(packed-1)/2048;
        v.n.w=-v.n.w-packed;
    }
    return distant(v,u,chart);
}
vertex Fragment streetVS(uint i [[vertex_id]],device const Vertex* vs [[buffer(0)]],
                         constant Params& u [[buffer(1)]],device const float2* chart [[buffer(2)]]){
    if(u.motion.y==-22)return distant(vs[i],u,0);
    Vertex v=vs[i];
    v.p.xyz+=breeze(v,u.jitter.z);
    // Keep the sky outside the headlands as the camera crosses
    // the back boundary of the neighbourhood.
    if(uint(v.p.w+.5)%32==15)v.p.xyz=u.eye.xyz+v.p.xyz*76.f;
    return distant(v,u,chart[i]);
}

float streetGrain(float2 p){
    return (noise(p)-.5)*.521+(noise(2.251*p+7.4)-.5)*.274+
           (noise(4.318*p+1.1)-.5)*.145+(noise(8.813*p+4.25)-.5)*.06;
}
float2 planeCoord(float3 p,float3 n){
    float3 v=abs(n);
    return v.y>max(v.z,v.x)?p.xz:v.z>v.x?p.xy:p.zy;
}
inline float3 relief(float3 N,float3 p,float height,float k){
    // Screen derivatives converted to the tangent plane. Measure the
    // height and positions in mm, so bevels survive a change of lens.
    float3 x=dfdx(p),y=dfdy(p);
    float3 a=cross(y,N),b=cross(N,x);
    float d=dot(a,x);
    float3 g=(a*dfdx(height)+b*dfdy(height))*(k*sign(d)/max(.001f,abs(d)));
    return normalize(N-g*min(1.f,.61/max(.001f,length(g))));
}
struct Finish {
    float3 base;
    float height;
    float rough;
};
// Kiln-fired clay. A shallow dished bed of mortar runs behind the rough
// face of every brick. Tie courses are headers with a shorter stretcher.
Finish clay(float2 v,float3 color){
    float low=streetGrain(v*.0021);
    float glaze=streetGrain(v*float2(.041,.113));
    float chipped=noise(v*.36)-.5;
    float joint=v.y+1.731*noise(v*.0078)+1.806*glaze;
    float row=floor(joint/74);
    float size=mix(229.f,114.5f,float(fract(row/6)<.01f));
    float lay=v.x+(row+1)*size*.5+12*(hash(float2(row,1281))-.5)+2.61*glaze+1.68*chipped;
    float2 id=float2(floor(lay/size),row);
    float2 edge=(.5-abs(fract(float2(lay/size,joint/74))-.5))*float2(size,74);
    float gap=min(edge.x,edge.y)-max(0.f,5.06-max(edge.x,edge.y))*.4;
    gap+=.89*chipped+1.26*glaze+1.73*noise(v*.03);
    float mask=ss(3.97,6.99,gap);
    float pore=noise(v*.735f);
    float dry=hash(id+71.6);
    float shade=hash(id+43.1);
    float d=hash(id+.7);
    float3 body=color*mix(.59f,1.31f,shade);
    body*=mix(float3(.931,.714,.583),float3(1.014,1.17,1.25),dry);
    float3 ash=float3(.45,.327,.216);
    float3 soot=mix(float3(.049,.022,.019),float3(.146,.051,.031),d);
    body=mix(body,soot,ss(.81,.975,d)*.733);
    body=mix(body,ash,(.012f+.089*ss(.07,.36,glaze+.451*low))*(.41+dry));
    body*=1+.37*glaze+.207*chipped+.36*low-.45*ss(.16,.03,pore);
    float3 lime=mix(float3(.18,.132,.109),float3(.376,.303,.234),saturate(.49+.62*low+.47*glaze));
    float lip=ss(1,9,gap);
    float3 near=mix(lime*(.791+.265*chipped),body,mask);
    near*=.809+.191*lip;
    float h=(3.68+1.429*shade+.377*chipped)*lip+1.32*glaze+.211*chipped+.173*pore;
    return {near,h,.862-.085*dry};
}

// The gable opposite the tank still has a little distemper left on
// the older courses. Carry the swift and sun motifs along the street.
float paintedWing(float2 p){
    float s=abs(p.x);
    float ridge=.119+.147*ss(.0,.4,s)-.547*powr(min(s,1.f),2.43);
    float depth=.071+.087*ss(0,.436,s)-.159*ss(.469,1,s);
    float wing=ss(depth+.017,depth-.01,abs(p.y-ridge))*ss(1.02,.956,s);
    float breast=ss(1.1,.94,length(float2(p.x/.113,(p.y-.026)/.367)));
    float fork=ss(.082,.052,abs(s+.309*(p.y+.17)))*ss(-.52,-.449,p.y)*ss(-.093,-.226,p.y);
    return max(max(wing,breast),fork);
}
Finish gable(Finish wall,float3 p){
    if(abs(p.x+20211)>1.51||p.y<5541||p.y>15640)return wall;
    float2 q=float2(2593-p.z,p.y-10883)/3665.f;
    float weather=streetGrain(q*3.13);
    float dust=streetGrain(q*49.4);
    float wash=streetGrain(q*float2(16.82,.934));
    q+=float2(wash+.271*dust,weather+.448*dust)*.011;
    float r=length(q);
    if(r>1.041)return wall;
    float3 jade=float3(.061,.236,.192);
    float3 cream=float3(1.074,.841,.511);
    float3 saffron=float3(.876,.398,.081);
    float3 deep=float3(.021,.067,.068);
    float2 a=q+float2(.197,.218);
    float disc=length(a);
    float theta=atan2(a.x,a.y);
    float spokes=ss(.134,.069,abs(fract(theta*5.74)-.5))*ss(.329,.39,disc);
    float3 sun=mix(jade,cream,.079+.356*ss(.66,-.061,q.y));
    sun=mix(sun,cream,spokes*.614*ss(.309,.47,disc));
    sun=mix(sun,cream,ss(.394,.386,disc));
    sun=mix(sun,saffron,ss(.354,.348,disc));
    float sea=q.y+.246-.028*sin(q.x*8.474);
    float detail=ss(.081,.041,abs(fract(7.61*sea)-.5));
    sun=mix(sun,mix(jade,cream,.691*detail),ss(.009,-.002,sea));
    for(int i=0;i<3;i++){
        float2 c=i==0?float2(.163,.364):i==1?float2(-.334,.489):float2(.492,.093);
        float rotate=i==0?-.267:i==1?.391:.116;
        float2 b=(q-c)/(i==0?.291:i==1?.179:.151);
        float2 f=float2(dot(b,float2(cos(rotate),sin(rotate))),dot(b,float2(-sin(rotate),cos(rotate))));
        sun=mix(sun,deep,paintedWing(f));
    }
    sun=mix(sun,cream,ss(.852,.86,r));
    sun=mix(sun,deep,ss(.882,.889,r));
    sun=mix(sun,cream,ss(.941,.949,r));
    float grain=noise(p.zy/float2(219,74));
    float grout=ss(1.299,3.281,wall.height);
    float hold=ss(.992+.114*weather,.934,r)*ss(-.459,.094,.424*weather+.471*wash+.434*dust+.314*(grain-.5));
    float chip=ss(.423,.684,grain+.503*dust);
    float tint=hold*(.246+.521*grout)*(.77+.23*chip);
    wall.base=mix(wall.base,sun*(.842+.147*grain+.189*dust),tint);
    wall.height+=.376*tint;
    return wall;
}

Finish limestone(float2 p,float3 base){
    float vein=streetGrain(p*float2(.006,.033));
    float fleck=streetGrain(p*.145);
    float sand=noise(p*.54)-.5;
    float tuck=noise(p*.276);
    float pore=ss(.17,.048,tuck);
    float patina=streetGrain(p*float2(.021,.0027));
    base*=1.f+vein*.197f+.254f*fleck+.093f*sand-.327f*pore+.164*patina;
    return {base,.614*vein+.65*fleck+.151*sand-.496*pore,.711f+.105*vein};
}

// Streaks originate at corbels, the edge of the coping and the two
// rain leaders. Their fine vertical grain rides on broad damp patches.
// All positions here are in mm in the facade's own coordinate system.
inline Finish patinate(float3 p,Finish m,uint kind){
    if(p.z> -2510||p.z< -3103||abs(p.x+750)>7510||p.y< -6489)return m;
    float2 xy=p.xy;
    float vertical=streetGrain(xy*float2(.034,.00188));
    float low=streetGrain(xy*float2(.00116,.000849));
    float vein=streetGrain(xy*.018);
    float soot=streetGrain(xy*.00364);
    float2 bay=float2(abs(fract((p.x+2250)/3000)-.5)*3000,fract((p.y+135)/3200)*3200-135);
    float pipe=min(abs(p.x+2341),abs(p.x-3712));
    float runoff=(.48f+vertical+.314f*vein+.283*low);
    float corbel=fall((bay.x-724+27*soot)/115);
    float cut=ss(832,526,bay.y)*ss(129,641,bay.y);
    float lintel=ss(925,1082,bay.x)*ss(1211,1051,bay.x)*ss(1687,2240,bay.y);
    float ageing=ss(.0,.219,low+soot*.39+vertical*.36);
    float drain=ss(356,41,pipe+73*soot);
    float drip=corbel*cut+.64*lintel+.91*drain;
    float wall=ss(788,815,bay.y)*ss(2430,2242,bay.y);
    float rising=ss(-4768,-6687,p.y+836*low);
    float band=ss(2600,3086,bay.y+269*soot);
    float deposits=ss(.29,.61,vein*.43+soot+.684*low);
    if(kind==25){
        float dry=.876+.26*low+.126*soot;
        float shade=.23*ageing+.223*rising+.13*band+.61*drip*runoff;
        shade+=.204*ss(1173,972,bay.x)*wall;
        m.base=mix(m.base,float3(.089,.067,.058),saturate(shade)*.62);
        m.base=mix(m.base,float3(.453,.334,.298),deposits*.39);
        m.base*=float3(.896,.977,1.123)*(1-.45*shade)*dry;
        m.height+=.388*vein+.377*soot;
    }else if(kind==20){
        float dust=ss(.229,.527,low*.417+runoff*.574+vein*.48);
        float pocket=ss(298,71,bay.y)*ss(-49,91,bay.y);
        float seam=abs(fract((p.x+696)/1499)-.5)*1499;
        float joint=(1-ss(1,5,seam))*pocket;
        float shade=.103*ageing+.109*dust+.19*rising+.296*runoff*drip+.27*joint;
        float wash=.948+.237*soot+.13*vertical+.103*low;
        m.base*=wash*(1-shade)*float3(.973,.994,1.011);
        m.height+=.371*vertical+.332*vein-2.13*joint;
    }else if(kind==22||kind==10){
        float crust=noise(xy*.376);
        float oxidise=ss(.146,.545,soot+.47*vein+.229*low+.34*vertical+.195*(crust-.5));
        float3 patina=drain>.42?float3(.059,.179,.141):float3(.291,.084,.047);
        float stain=oxidise*(kind==22?.776:.358);
        m.base=mix(m.base,patina,stain)*(.932+.212*vein+.18*soot+.168*crust);
        m.height+=.207*crust+.428*oxidise;
        m.rough=mix(m.rough,.873f,stain);
    }
    return m;
}

// Broken paint, aggregate and the fine line left by a repaired crack.
// A warped cell diagram gives a connected edge instead of isolated dots.
float2 pavementStone(float2 p){
    float2 nearest=3;
    float2 g=floor(p),q=fract(p);
    for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
        float2 cell=float2(i,j);
        float2 b=cell+.17+.66*float2(hash(g+cell),hash(g.yx+cell.yx+13.21))-q;
        float r=dot(b,b);
        nearest.y=min(nearest.y,max(nearest.x,r));
        nearest.x=min(nearest.x,r);
    }
    float2 k=sqrt(nearest);
    return float2(k.x,k.y-k.x);
}
float roadWater(float2 p){
    float2 u=p*float2(.00069,.00157);
    float a=noise(u+7.12)+streetGrain(u*3.684)*.437+streetGrain(p*.026)*.074;
    float small=ss(930,32,min(abs(p.y+13741),abs(p.y+6495)));
    float damper=ss(.47,.78,noise(2.63*u+7))*.114+.21*small;
    return ss(.688,.734,a+damper);
}
Finish roadMix(float2 p,float3 color,float water){
    float2 uv=p*float2(.00236,.002918);
    float2 q=uv+float2(streetGrain(uv*.845),streetGrain(uv*.67+.368))*.485;
    float2 stria=pavementStone(q);
    float broken=ss(.487,.724,noise(uv*.267));
    float crack=(1-ss(.002f,.023f,stria.y))*broken;
    float low=streetGrain(p*float2(.00084,.0035));
    float grains=streetGrain(p*float2(.179,.223));
    float flint=ss(.117,.317,grains);
    float stones=noise(p*.439);
    float grain=ss(.234,.069,stones)+.476*grains;
    float wheel=ss(154,32,abs(abs(p.y+10340)-832));
    float tyre=noise(p*float2(.0021,.037));
    float3 albedo=color*(.947+low*.502+.741*grains+.209*grain);
    albedo+=flint*mix(float3(.026,.019,.015),float3(.136,.115,.094),stones);
    albedo*=1-.216*wheel*tyre-.47*crack;
    // Lane centre, parking ticks and a zebra crossing at the junction.
    float wear=streetGrain(p*.074)+streetGrain(p*.021);
    float2 edge=float2(abs(fract((p.x+891)/4115)-.5)*4115,abs(p.y+10120));
    float center=max(edge.x-1042,edge.y-66);
    float crossing=max(max(abs(fract(p.x/946)-.5)*946-246,abs(p.y+10120)-3387),abs(p.x+12711)-2760);
    float tee=max(abs(p.y+8440)-41,abs(fract((p.x-1501)/5178)-.5)*5178-449);
    float stroke=min(min(center,crossing),tee);
    float paint=ss(6,-6,stroke+19*wear)*ss(-.441,-.063,wear-.121*stones);
    albedo=mix(albedo,float3(.502,.443,.354)*(.869+.261*stones+.246*grain),paint);
    albedo*=1-.433*water;
    float height=grains*2.618+grain*.471-3.57*crack+1.31*paint+1.567*low;
    return {albedo,mix(height,low*.571+.079*grain,water),mix(.831f,.185f,water)};
}
Finish kerbstone(float2 p,float3 base){
    float2 cell=pavementStone(p*.028f);
    float grain=streetGrain(p*.181);
    float inlay=ss(.37,.16,cell.x);
    float wear=streetGrain(p*float2(.003,.040));
    return {base*(.817+.41*grain+.19*inlay+.211*wear),.406*inlay+1.82*grain,.827};
}
// Correct the direction of each lookup for the displacement from the
// capture site. The box meets the building fronts and the plane of the
// road. Use the actual reflected ray for the distant sky.
constexpr sampler streetFilter(coord::normalized,s_address::repeat,t_address::clamp_to_edge,
                               filter::linear,mip_filter::linear);
float3 streetMirror(texture2d_array<float> view,constant float4* sites,
                    uint layer,float3 p,float3 d,float rough,float seconds){
    float3 center=sites[layer].xyz;
    float3 r=select(float3(-1),float3(1),d>0);
    float3 side=select(float3(center.x-12580,-9605,-16602),
                       float3(center.x+12580,8130,-2590),d>0);
    float3 t=(side-p)*r/max(abs(d),.00001f);
    float far=max(.0f,min(t.x,min(t.y,t.z)));
    float3 dir=normalize(p+d*far-center);
    float2 uv=.5+float2(atan2(dir.x,dir.z),asin(clamp(dir.y,-1.f,1.f)))/float2(2*M_PI_F,M_PI_F);
    float mip=clamp(rough*9.6f-.47f,.272f,7.f);
    float4 scene=view.sample(streetFilter,uv,layer,level(mip));
    float3 sky=dawnSky(d,seconds);
    if(view.get_width()<=1)return mix(float3(.09f,.08f,.07f),sky*.69f,ss(.03,.36,d.y));
    float down=ss(-.014f,-.164f,d.y);
    return scene.xyz+scene.w*mix(sky,float3(.089,.064,.057),down);
}
float3 roadster(texture2d_array<float> view,constant float4* sites,float3 p,float3 N,
                float3 V,uint kind,float rough,float3 color,float3 albedo,float seconds){
    uint id=p.x<0?0:1;
    float3 R=reflect(-V,N);
    float grazing=powr(1.f-saturate(dot(N,V)),4.86f);
    float3 body=streetMirror(view,sites,id,p,R,rough,seconds);
    float3 upper=streetMirror(view,sites,id,p,normalize(R+float3(.0f,.071,.024)),rough+.233,seconds);
    body=mix(body,upper,.067f+.37f*rough);
    float dust=ss(.102,.45,streetGrain(p.xz*.122)+streetGrain(p.xy*.018));
    if(kind==13){
        float3 tint=float3(.51,.687,.754);
        float3 back=color*.385f+albedo*.517f;
        float light=.264f+.523f*grazing;
        return mix(back,body*tint,light)+.026f*dust;
    }
    if(kind==22){
        return mix(color*.654f,body*albedo,.574f+.256f*grazing)+.016f*dust;
    }
    float varnish=kind==11?ss(.516f,.219f,rough):.09f;
    float speck=streetGrain(p.xz*.297)+streetGrain(p.xy*.564);
    float3 coat=body*(.092+.53*grazing)*(1-.36*dust+.15*speck);
    float wax=ss(.69,.94,albedo.r);
    return color*(.97f-.151f*grazing+.041f*speck)+varnish*coat+.023f*dust+.04f*albedo*wax;
}
float3 puddleLight(texture2d_array<float> view,constant float4* sites,float3 p,float3 R,float3 base,float wet,float angle,float t){
    float2 ripple=float2(noise(p.xz*19),noise(p.xz*27))-.5;
    float cold=noise(p.xz*float2(3.1,27.16))*2-1;
    float3 d=normalize(R+float3(.022*ripple.x,.011*cold+.007*ripple.y,0));
    float3 sky=dawnSky(d,t);
    float forward=-d.z;
    float2 wall=p.xy+d.xy*((17.512+p.z)/max(.001f,forward));
    float height=-2.01+5.63*hash(float2(floor(wall.x*.168),2));
    float canyon=ss(5.19,4.68,abs(wall.x+4.4));
    float reflect=ss(height-.085,height+.13,wall.y);
    reflect=mix(reflect,1.f,canyon);
    float3 street=mix(float3(.149,.159,.218),sky,reflect);
    if(abs(p.x)<13.7&&view.get_width()>1){
        float coord=clamp(4+p.x/5.175f,2.f,5.9999f);
        uint a=uint(coord);
        float3 lo=streetMirror(view,sites,a,p*1000,d,.193,t);
        float3 hi=streetMirror(view,sites,a+1,p*1000,d,.193,t);
        street=mix(lo,hi,smoothstep(.073f,.927f,fract(coord)));
    }
    float fresnel=.043+.417*powr(1-saturate(angle),4.7f);
    return mix(base,street,(.057+.943*wet)*(.787+.453*abs(cold))*fresnel);
}

float movingSun(depth2d<float> figure,float3 p,float seed){
    float3 d=(p-float3(1200,-9450,-6000))/3072;
    float3 S=easterly(),x=normalize(cross(float3(0,1,0),S)),y=cross(S,x);
    float2 uv=float2(dot(x,d),-dot(y,d))*.5+.5;
    float z=.49971-dot(d,S)*.25;
    if(any(uv<.002)||any(uv>.998)||z>=1.f||z<=0.f)return 1;
    float a=seed*2.39996;
    float2 dir=float2(cos(a),sin(a));
    float delta=max(0.f,z-figure.sample(nearEdge,uv));
    float width=.000282+.0164*delta;
    float sum=0;
    for(int i=0;i<12;i++){
        sum+=figure.sample_compare(compare,uv+dir*width*sqrt((i+.5)/12),z);
        dir=turn(dir);
    }
    return sum/12;
}
float rubber(float3 p,float4 sole){
    float2 d=p.xz-sole.xz;
    float2 f=float2(sin(sole.w),cos(sole.w));
    float2 q=float2(dot(d,float2(f.y,-f.x)),dot(d,f));
    float lift=max(sole.y-p.y,0.f);
    float patch=fall(length(q/float2(117+lift,172+lift)));
    q.y-=clamp(q.y,-38.f,44.f);
    float near=fall(length(q/(float2(44,44)+lift*.44)));
    return (1-.318*patch*exp(-lift/85))*(1-.852*near*exp(-lift/19));
}

// Double reflection on old float glass. Both lobes use the projective
// image from the opposite side of this pane. The small meniscus at the
// edges and uneven polish break straight lines without moving the room.
float3 glazing(texture2d<float> sheet,float2 st,float3 p,float3 V,float3 N,
               float3 c,float amount,float sky,float seconds,float resolution){
    float3 d=reflect(-V,N);
    float2 q=planeCoord(p,N);
    float2 warp=float2(streetGrain(q*.00421),streetGrain(q*.00213));
    float3 remote=dawnSky(d,seconds)*.338;
    float3 front=remote;
    if(sky>0){
        float2 dx=float2(.674,.54)/resolution;
        float2 a=st+warp*float2(.00341,.00557);
        float3 polished=(sheet.sample(linearEdge,a-dx).rgb+2*sheet.sample(linearEdge,a).rgb+
                         sheet.sample(linearEdge,a+dx).rgb)*.25;
        float3 second=sheet.sample(linearEdge,a+float2(.0018,-.0027)).rgb;
        front=mix(remote,mix(polished,second,.164f),sky);
    }
    float nl=abs(dot(V,N));
    float F=.057+.647*powr(1-nl,4.73f);
    float silt=streetGrain(q*float2(.143,.031))+.62*streetGrain(q*.006);
    float dusty=ss(.14,.72,silt);
    float3 coat=mix(float3(.973,1.01,1.033),float3(1,.93,.83),dusty*.19);
    return mix(c*coat,front,saturate(amount*(F+.029*dusty)))+.012*dusty;
}
fragment Surface streetFS(Fragment f [[stage_in]],constant Params& u [[buffer(1)]],
                          depth2d<float> map [[texture(0)]],texture2d_array<float> pages [[texture(1)]],
                          depth2d<float> sunMap [[texture(6)]],
                          texture2d<float> lamps [[texture(7)]],texture2d<float> blue [[texture(8)]],
                          depth2d<float> figure [[texture(9)]],
                          texture2d<float> reflection [[texture(10)]],
                          texture2d_array<float> view [[texture(11)]],constant float4* sites [[buffer(6)]],
                          constant float4* cycle [[buffer(7)]],
                          texture2d<float> skyGate [[texture(12)]],constant Params& center [[buffer(8)]]){
    float3 E=u.eye.xyz-f.pos;
    float z=dot(E,u.back.xyz);
    float3 N=normalize(f.normal),V=normalize(E);
    uint m=f.kind%32;
    bool mirrored=u.motion.y< -20;
    if(mirrored&&f.pos.z> -2667&&m!=15)discard_fragment();
    float3 p=f.pos*.001;
    float3 S=easterly();
    if(m==15){
        float3 c=cloudGate(skyGate,-V,center,u.jitter.z);
        return {half4(half3(c),half(min(z,64000.f))),half4(0,0,1,-1)};
    }
    float2 v=planeCoord(f.pos,N);
    float3 albedo=powr(max(.0f,f.color),float3(2.2));
    float rough=f.rough;
    if(m==18)albedo=pages.sample(pageFilter,float2(f.uv.x,1-f.uv.y),uint(f.uv.z+.5)).xyz;
    Finish skin={albedo,0,rough};
    float wet=0;
    bool blade=m==24&&f.tz< -10;
    bool bark=f.tz< -11.5f&&(m==9||m==0);
    float veins=0;
    if(blade){
        float2 q=f.uv.xy;
        float s=abs(q.x);
        float midrib=ss(.036,.003,s)*ss(1.11,.316,q.y);
        float fork=abs(q.y-.092-s*1.31);
        float small=abs(fract(6.1*(q.y-.49*s)+.13)-.5);
        veins=saturate(midrib+.728*ss(.023,.005,fork)+.66*ss(.095,.02,small));
        float pulp=streetGrain(q*11.32);
        float petals=streetGrain(q*32.08);
        skin.height=.754*veins+.796*pulp+.323*petals;
        skin.base*=.998+.286*veins+.417*pulp+.141*petals;
        if(dot(N,V)<0)N=-N;
    }else if(bark){
        // Exfoliating patches interrupt the longer grain. Bark is
        // measured in arc length around the stem and mm along it.
        float2 q=f.uv.xy*float2(.0187,.00786);
        float longWave=streetGrain(q*.537f);
        float split=streetGrain(q*float2(6.5,2.3)+longWave*1.7f);
        float speck=noise(q*3.17+longWave*2.3);
        float gray=noise(q+2.8*longWave+split*.487);
        float scale=ss(13,93,f.uv.z);
        float flake=ss(.496,.565,gray+speck*.062f)*scale;
        float chalk=ss(.712,.743,gray+speck*.183f)*scale;
        float groove=ss(.534,.822,split+.53f*longWave+.203f);
        skin.base*=float3(.641,.713,.656)+flake*float3(.494,.447,.398)
                 +chalk*float3(.51,.608,.483)+.78*split-.521*groove;
        skin.base=max(skin.base,.008);
        skin.height=(1.66*flake+.617*chalk+2.88*split-2.6*groove+5.76*longWave)*ss(0,24,f.uv.z);
    }else if(m==23){
        float2 q=f.uv.xy;
        float flour=streetGrain(q*.091f);
        float bubbles=noise(q*1.019);
        float coarse=streetGrain(q*.391);
        float score=ss(.12,.749,f.uv.z+coarse*.426);
        float burnt=saturate(f.uv.w+coarse*.327);
        float crumb=ss(.184,.065,bubbles);
        float dust=ss(.13,.411,flour+.51*coarse+.214*(bubbles-.3));
        float3 crust=albedo*float3(.847,.691,.456)*(1+.418*coarse+.332*flour);
        crust=mix(crust,float3(.981,.672,.278),score);
        crust*=1-.73*burnt-.451*crumb;
        skin.base=mix(crust,float3(.813,.655,.479),dust*.728);
        skin.rough=mix(.538f,.851f,dust);
        skin.height=.837f*coarse+1.48f*flour+.251*bubbles-.821*crumb-2*score+1.345*burnt;
    }else if(m==26){
        wet=roadWater(v);
        skin=roadMix(v,albedo,wet);
    }else if(m==21)skin=kerbstone(v,albedo);
    else if(m==25)skin=gable(clay(v,albedo),f.pos);
    else if(m==20)skin=limestone(v,albedo);
    else if(m==9){
        float2 board=f.uv.xy;
        float rings=streetGrain(board*float2(.005,.032));
        float late=noise(board*float2(.006,.194)+3.47*rings);
        float grain=noise(board*float2(.024,.554)+1.43*rings);
        skin.height=rings*.596+late*.226+grain*.15;
        skin.base*=.867+.356*rings+.193*grain+.089*late;
    }else if(m==16){
        // A small, two-colour leaf repeat on the front-room paper.
        float2 q=v/float2(89,136);
        q.x+=.5*floor(q.y);
        float2 cell=fract(q)-.5;
        float curl=cell.x+.18*sin(7*cell.y);
        float a=ss(.018,.006,abs(curl));
        float b=length(float2(curl*4.6,(abs(cell.y)-.18)*8.7));
        float cover=saturate(a+ss(.779,.724,b)*ss(.39,.51,b));
        skin.base*=1+.148*cover+.107*streetGrain(v*.016);
        skin.height=.19*cover;
    }else if(m==29||m==6){
        float weave=cos(v.x*2.86)*cos(v.y*3.819);
        skin.base*=.982+.108*streetGrain(v*.11)+.031*weave;
        skin.height=.067*weave;
    }
    if(m==20||m==25||m==22||m==10)skin=patinate(f.pos,skin,m);
    albedo=skin.base;
    rough=skin.rough;
    float3 ng=N;
    float footprint=max(length(dfdx(f.pos)),length(dfdy(f.pos)));
    N=relief(N,f.pos,skin.height,ss(51,3,footprint));
    float ndl=saturate(dot(N,S));
    float cloud=streetExposure(sunMap,f.pos,ng,u.jitter.w);
    float room=ss(-2.64,-2.28,p.z)*ss(2.01,1.62,abs(p.x+.75))*ss(1.68,1.51,abs(p.y+1.71));
    float3 air=mix(float3(.327,.216,.171),float3(.682,.802,1.131),ss(-.88,.893,N.y));
    float3 sun=float3(3.17,1.984,1.042);
    float3 ambient=mix(air,float3(.174,.147,.141)*(.862+.206*N.y),room);
    float through=room*ss(1.514,-2.302,p.z);
    ambient+=through*float3(.383,.446,.58)*saturate(-N.z+.16);
    float3 L=float3(-1.971,-1.668,-.089)-p;
    float lamp=.533/(.174+dot(L,L));
    float3 warm=float3(1,.506,.186);
    float lambert=.241+.759*saturate(dot(N,normalize(L)));
    ambient+=room*lamp*warm*lambert;
    if(f.chart.x>0){
        float4 electric=lamps.sample(linearEdge,f.chart);
        float4 daylight=blue.sample(linearEdge,f.chart);
        float ao=saturate(electric.w);
        float3 path=daylight.xyz+electric.xyz;
        float3 floorLight=mix(float3(.049,.044,.042),float3(.076,.056,.046),room);
        ambient=(.804*path+floorLight*ao)*(.784+.216*ao);
        cloud=mix(cloud,daylight.w,.159);
    }
    if(blade||bark){
        float visible=saturate(f.uv.w);
        float3 green=float3(.219,.276,.167)*ss(-7.761,-1.341,p.y);
        ambient=ambient*(.246+.766*visible)+green*(1-visible);
        if(blade)ambient+=.073f*float3(1,.866,.672);
    }
    // The warm display spills through the panes onto the bicycle.
    if(p.z< -2.614&&p.z> -6.24&&p.x<2.6&&p.x> -10.4&&p.y< -6.11){
        float spill=0;
        for(int j=-2;j<=2;j++){
            float3 delta=float3(-3.931+1.571*j,-7.78,-1.98)-p;
            spill+=(.246+.754*saturate(dot(normalize(delta),N)))/(.314+dot(delta,delta));
        }
        float through=ss(-6.24,-3.18,p.z)*ss(2.6,-.931,p.x)*ss(-10.4,-7.06,p.x);
        ambient+=float3(.499,.253,.097)*through*spill*ss(-6.11,-7.451,p.y);
    }
    if(abs(f.pos.y+9450)<52&&abs(f.pos.z-cycle[0].z)<608){
        float ao=1;
        for(int i=0;i<3;i++){
            float2 d=f.pos.xz-cycle[i].xz;
            float2 along=float2(cos(cycle[i].w),sin(cycle[i].w));
            float2 q=float2(dot(d,along),dot(d,float2(-along.y,along.x)));
            float2 width=i==2?float2(24,26):float2(94,36);
            ao*=1-.761*fall(length(q/width));
            ao*=1-.324*fall(length(q/(3.67*width)));
        }
        float2 home=f.pos.xz-.5f*(cycle[0].xz+cycle[1].xz);
        ambient*=ao*(1-.149*fall(length(home/float2(901,184))));
    }
    float shadow=cloud;
    // Moving feet and fingertips cast onto both the pavement and sill.
    if(room>.121)shadow*=visibility(map,f.pos,ng,u);
    if(u.eye.y< -5860&&u.floor.hip[3].y< -8000&&abs(p.y+9.45)<.521){
        shadow*=movingSun(figure,f.pos,u.jitter.w);
        if(abs(p.y+9.45)<.046){
            float foot=rubber(f.pos,u.floor.shoe[6])*rubber(f.pos,u.floor.shoe[7]);
            ambient*=foot;
            shadow*=sqrt(foot);
        }
    }
    float3 c=albedo*(ambient+ndl*shadow*sun);
    float3 H=normalize(S+V);
    float power=clamp(2.f/max(.0001f,powr(rough,4.f))-2.f,5.f,420.f);
    float3 highlight=powr(saturate(dot(H,N)),power)*sun*(power*.117f)*ndl*shadow;
    c+=highlight*.052;
    float3 R=reflect(-V,N);
    float gloss=ss(.689,.204,rough);
    float edge=1-saturate(dot(N,V));
    float glint=fall((R.y-.204)/.346)*ss(-.32,-.736,R.z);
    float3 spec=m==10?float3(.594,.427,.221):m==22?float3(.277,.301,.33):float3(.037f);
    c+=gloss*spec*(float3(.67,.797,1.137)*glint+.126+1.6*warm*lamp*room*powr(saturate(dot(normalize(L),R)),7.f));
    if(m==24){
        float glow=powr(saturate(dot(S,-N)),.87f);
        float edgeLight=.129*edge;
        c+=albedo*float3(1.215,1.076,.648)*(glow*sun*shadow*.493+edgeLight);
        if(blade){
            float back=saturate(dot(-S,N));
            float thru=powr(back,.452)*shadow;
            c+=albedo*float3(1.59,1.12,.586)*thru*(1-.186*veins);
            c+=float3(.821,.551,.269)*powr(saturate(dot(S,-V)),9.f)*thru*.317f;
        }else if(f.uv.z==11){
            float s=abs(f.uv.x);
            float vein=ss(.067,.013,s)+.411*ss(.073,.014,abs(fract(5*f.uv.y-s*.579)-.5));
            c*=.97+.14*vein+.19*streetGrain(v*.126);
        }
    }
    if(m==26)c=puddleLight(view,sites,p,R,c,wet,dot(V,N),u.jitter.z);
    bool bread=p.z> -2.632&&p.y> -9.01&&p.y< -7.362&&p.x< -.079&&p.x> -7.81;
    if(bread){
        float j=round((p.x+3.931)/1.571);
        float3 delta=float3(-3.931+1.571*j,-7.78,-1.98)-p;
        float light=.38/(.16+dot(delta,delta));
        c+=albedo*float3(1,.618,.272)*light*(.75+.61*saturate(dot(normalize(delta),N)));
        if(m==23){
            float warm=ss(.03,.78,N.y+streetGrain(f.uv.xy*.067));
            c+=albedo*float3(.463,.279,.107)*warm;
        }
    }
    if(m==19){
        float2 q=f.uv.xy;
        float style=f.uv.z;
        float height=q.y+.09*(style-.5)*(q.x-.5);
        float slats=ss(.21,.74,style);
        float screen=ss(1.237,.467,height+slats);
        float vertical=ss(.023,.004,abs(abs(q.x-.5)-.193));
        float sash=max(vertical,ss(.028,.008,abs(q.y-.706)));
        float Venetian=.688+.312*ss(.23,.58,fract(18*q.y));
        float3 lit=float3(1,.556,.184)*f.uv.w;
        float3 night=albedo*(.624+.238*q.y)+lit*.312;
        float3 curtains=(albedo+lit*.414)*Venetian;
        float3 reflection=dawnSky(R,u.jitter.z);
        c=mix(curtains,night,screen)+reflection*.079;
        c=mix(c,float3(.017,.024,.027),sash*.946);
    }
    if(f.kind&32u)c*=float3(.593,.649,.733);
    bool motor=f.tz> -6.5&&f.tz< -5.5;
    if(motor)c=roadster(view,sites,f.pos,N,V,m,rough,c,albedo,u.jitter.z);
    else if(m==13)c*=.247f;
    if(m==12)c=albedo*4.82;
    if(!mirrored&&!motor&&(m==13||bread||(f.kind&32u))){
        float2 st=f.position.xy/u.film.xy;
        float sky=ss(-2970,-3840,u.eye.z)*ss(-.2,-.37,u.back.z);
        float3 glassN=m==13?ng:float3(0,0,-1);
        float3 onPane=f.pos;
        if(V.z<-.001)onPane+=V*((-2590-onPane.z)/V.z);
        float amount=m==13?2.487f:bread?.783f:1.762f;
        c=glazing(reflection,st,onPane,V,glassN,c,amount,sky,u.jitter.z,u.film.x);
    }
    float3 n=float3(dot(N,u.right.xyz),dot(N,u.up.xyz),dot(N,u.back.xyz));
    return {half4(half3(c),half(min(z,64000.f))),half4(half3(n),-1.h)};
}

// Fixed lights flank the opening sash. The last four panes are in the
// transom above the open window in the flat below.
struct Pane {
    float4 position [[position]];
    float3 point;
    float3 normal;
    float2 local;
    float hinge;
};
vertex Pane paneVS(uint i [[vertex_id]],constant Params& u [[buffer(1)]],constant float4* leaf [[buffer(3)]]){
    const float2 corners[]={float2(0,0),float2(0,1),float2(1,1),
                            float2(0,0),float2(1,1),float2(1,0)};
    uint panel=i/6;
    float2 uv=corners[i%6];
    float3 p=float3(-750+(int(panel%3)-1)*600+(uv.x-.5)*570,
                    panel<3?943+900*uv.y:1874+391*uv.y,-2927);
    float a=0;
    if(panel<3){
        float4 o=leaf[2*panel],axis=leaf[2*panel+1];
        a=atan2(-axis.z,axis.x);
        p=o.xyz+axis.xyz*(19+uv.x*(o.w-38))+float3(0,19+uv.y*(axis.w-38),0);
    }
    if(panel>=6)p=float3(-750+(int(panel-6)-1.5f)*388+(uv.x-.5)*381,-1243+279*uv.y,-2421);
    float3 n=float3(-sin(a),0,-cos(a));
    Vertex v={float4(p,0),float4(n,0),float4(0),float4(0)};
    return {distant(v,u,0).position,p,n,uv,a};
}
fragment half4 paneFS(Pane f [[stage_in]],constant Params& u [[buffer(1)]],
                      texture2d<float> sheet [[texture(10)]]){
    float3 V=normalize(u.eye.xyz-f.point);
    float3 N=dot(V,f.normal)<0?-f.normal:f.normal;
    float3 d=reflect(-V,N);
    float2 q=f.local;
    float2 margin=.5-abs(q-.5);
    float edge=1-ss(.008,.048,min(margin.x,margin.y));
    float run=streetGrain(q*float2(28,7));
    float specks=ss(.12,.32,streetGrain(q*float2(59,52))+.39*run);
    float grit=ss(.321,.458,streetGrain(q*float2(432,973))+.181*run);
    float2 st=f.position.xy/u.film.xy;
    float2 texel=1/float2(sheet.get_width(),sheet.get_height());
    float2 warp=float2(streetGrain(q*2),streetGrain(q*6))*.004;
    float2 distortion=warp+.79*f.hinge*float2(1,-.1);
    float2 a=st+distortion;
    float2 b=texel*float2(2.291,1.731);
    float3 skyline=sheet.sample(linearEdge,a).rgb*.389;
    skyline+=(sheet.sample(linearEdge,a-b).rgb+sheet.sample(linearEdge,a+b).rgb)*.244;
    skyline+=sheet.sample(linearEdge,a+float2(-4,2)*texel).rgb*.123;
    float off=max(abs(a.x-.5),abs(a.y-.5));
    float3 sky=dawnSky(d,u.jitter.z)*.45f;
    sky=mix(float3(.073,.087,.091),sky,ss(.051,-.321,d.z)*ss(-.057,.16,d.y));
    float3 image=mix(skyline,sky,ss(.386,.5,off));
    image=image/(1+.32*dot(image,float3(.3,.59,.11)));
    float F=.023f+.34f*powr(1-saturate(dot(N,V)),4.9f);
    float rim=powr(edge,1.5f)*.038+grit*.087f;
    float mask=ss(-2950,-3910,u.eye.z)*ss(-.2,-.35,u.back.z);
    float strength=(F+rim+.009*specks)*mask;
    return half4(half3((image+float3(.041,.068,.103)+.16*specks)*strength),half(strength));
}
