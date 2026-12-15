#include <metal_stdlib>
#include <metal_raytracing>
using namespace metal;
using namespace raytracing;

// The set never changes shape. Integrate its fixed pendant, aperture to
// the city, and broad sunrise source separately. Relight with three faders
// at movie time. Moving geometry has its own shadows in film.metal.
struct Vertex {float4 p,n,c,uv;};
struct Point {float4 pos,n;};
struct LightSample {float4 bulb,window;};
struct Batch {uint width,start,passes,salt;};
struct RNG {
    uint state;
    float next(){
        state=state*747796405u+2891336453u;
        uint x=((state>>((state>>28u)+4u))^state)*277803737u;
        return float((x>>22u)^x)*2.3283064365386963e-10f;
    }
    float2 rnd(){return float2(next(),next());}
    float2 disk(){
        float theta=next()*6.2831853f;
        return float2(cos(theta),sin(theta))*sqrt(next());
    }
};
float3 cosineDirection(float3 n,thread RNG& rng){
    float2 p=rng.disk();
    float3 s=normalize(cross(abs(n.y)>.95?float3(1,0,0):float3(0,1,0),n));
    return s*p.x+cross(n,s)*p.y+n*sqrt(saturate(1-dot(p,p)));
}
float testLight(primitive_acceleration_structure scene,float3 p,float3 n,float3 target,float cap,float strength){
    float3 v=target-p;
    float d=length(v);
    v/=d;
    float cost=dot(n,v);
    if(cost<=0||d<1)return 0;
    intersector<triangle_data> tracer;
    tracer.assume_geometry_type(geometry_type::triangle);
    tracer.accept_any_intersection(true);
    ray r(p,v,.42f,max(1.f,d-cap));
    auto hit=tracer.intersect(r,scene);
    return hit.type==intersection_type::none?cost*strength:0;
}

// Sample the area and the angular distribution independently. The diffuser
// sizes matter to the shadow of a wooden spoon as much as its own shape.
struct Sources {float3 bulb;float daylight,sun;};
float pool(primitive_acceleration_structure scene,float3 p,float3 n,float3 target,
           float3 direction,float inner,float outer,float power,float range,float cap=6){
    float3 ray=p-target;
    float d2=dot(ray,ray);
    if(d2>range*range||d2<4)return 0;
    float axial=dot(ray,direction)*rsqrt(d2);
    if(axial<=outer)return 0;
    float weight=smoothstep(outer,inner,axial)*(1-smoothstep(.58f,1.f,d2/(range*range)));
    return testLight(scene,p,n,target,cap,weight*power/(83500.f+d2));
}
float fittings(primitive_acceleration_structure scene,float3 p,float3 n,thread RNG& rng){
    float total=0;
    if(p.z< -950&&p.x> -620&&p.y<1660){
        // The two hood spots overlap on the back row of the cooker.
        for(int i=0;i<2;i++){
            float2 aperture=rng.disk()*46;
            float side=i?1:-1;
            float3 center=float3(1270+200*side+aperture.x,1580,-1924+aperture.y);
            float3 aim=normalize(float3(-.127*side,-.83,-.542));
            total+=pool(scene,p,n,center,aim,.982,.863,254000,1070,9);
        }
        // A concealed downlight and a low-wattage diffuser under the
        // shelf. The bowl, board, tap and handles all break the pool.
        float2 d=rng.disk()*61;
        float3 center=float3(623+d.x,1568,-2031+d.y);
        total+=pool(scene,p,n,center,normalize(float3(.037,-.884,-.491)),.963,.827,419000,1130);
        float3 rail=float3(583+(rng.next()-.5)*588,1569,-1968+rng.next()*12);
        total+=pool(scene,p,n,rail,float3(0,-1,0),.907,.392,63700,970);
    }
    if(p.x< -887&&p.z> -486&&p.z<2120&&p.y<1510){
        float2 d=rng.disk()*42;
        float3 center=float3(-1942+d.x,1476,782+d.y);
        total+=pool(scene,p,n,center,normalize(float3(-.52,-.866,.083)),.953,.722,318000,935);
        float3 rail=float3(-1897,1476,756+(rng.next()-.5)*851);
        total+=pool(scene,p,n,rail,float3(0,-1,0),.915,.388,62100,914);
    }
    return total;
}
Sources illuminate(primitive_acceleration_structure scene,float3 p,float3 n,thread RNG& rng){
    float2 disc=rng.disk();
    float3 target=float3(156*disc.x,1776+48*rng.next(),156*disc.y);
    // The opaque shade cuts off lateral rays high up the walls.
    float d2=distance_squared(target,p);
    float cone=.041+.959*smoothstep(.014f,.555f,(target.y-p.y)*rsqrt(1+d2));
    float bulb=p.y<1857?testLight(scene,p,n,target,96,cone*2.38e6f/(2.5e5f+d2)):0;
    float3 warm=float3(bulb);
    warm+=fittings(scene,p,n,rng)*float3(1,.975,.946);
    if(p.x>794&&p.z> -1656&&p.z<1290){
        // Frosted entry globe, just inside the jamb. The solid shade
        // itself is inside the light, so stop a shadow ray at the shell.
        float3 lamp=float3(2167,2019,-169);
        float range=distance(lamp,p);
        if(range>91&&range<1410){
            float3 emit=lamp+float3(rng.disk()*77,(rng.next()-.5)*103);
            float power=(1-smoothstep(934.f,1410.f,range))*443000.f/(57071+range*range);
            warm+=testLight(scene,p,n,emit,106,power)*float3(1,.815,.634);
        }
    }
    // Wide, low power ceiling spots. Each fits a 135 mm aperture.
    // Select a single downlight per sample with a symmetric estimator.
    if(abs(p.x)<2660&&abs(p.z-177)<2870){
        float x=rng.next()<.5?-1278:1278;
        float z=rng.next()<.5?-865:1215;
        float2 d=rng.disk()*66;
        float3 target=float3(x+d.x,2581,z+d.y);
        float3 direction=normalize(float3(x*.00019,-1,(z-175)*.00018));
        float strength=pool(scene,p,n,target,direction,.925,.645,4*332000,2600,12);
        warm+=strength*float3(1.0,1.11,1.28);
    }
    if(p.z>1955){
        float3 lamp=float3(1687,1445,4415);
        float3 diff=p-lamp;
        float dist=length(diff);
        if(dist<2340&&dist>168){
            float3 direction=diff/dist;
            float through=1-smoothstep(.58f,.88f,abs(direction.y));
            float reach=min(325.f,mix(244.f,176.f,direction.y*.5+.5)/max(.38f,length(direction.xz)));
            float3 shade=lamp+direction*reach;
            float3 sample=shade+float3(rng.disk()*65,rng.next()*82-41).xzy;
            float adjust=mix(1.f,.365f,through);
            warm+=float3(1,.862,.657)*testLight(scene,p,n,sample,96,
                        adjust*747000.f/(123000+dist*dist))*(1-smoothstep(1830.f,2340.f,dist));
        }
    }
    float3 window=float3(-750,1568,-2450)+float3((rng.rnd()-.5)*float2(1730,1318),0);
    float3 dir=normalize(window-p);
    float daylight=p.z>-2390?testLight(scene,p,n,window,8,4.25e6f*(-dir.z)/max(3.6e5f,distance_squared(window,p))):0;
    if(p.z> -1200&&p.x<2370){
        float3 side=float3(2440,1557,3325)+float3(0,(rng.rnd()-.5)*float2(1310,1510));
        float3 east=normalize(side-p);
        float distance2=distance_squared(side,p);
        float aperture=smoothstep(-1200.f,600.f,p.z)*east.x;
        daylight+=testLight(scene,p,n,side,10,2.93e6f*aperture/max(4.46e5f,distance2));
    }
    float3 sun=normalize(float3(-.47,.256,-1)+float3(rng.disk()*.035,0));
    float3 onGlass=p+sun*((-2450-p.z)/sun.z);
    float sunlight=0;
    if(p.z>-2350&&abs(onGlass.x+750)<899&&abs(onGlass.y-1588)<702)
        sunlight=testLight(scene,p,n,onGlass,6,1.0);
    return Sources{warm,daylight,sunlight};
}
kernel void integrate(device const Point* points [[buffer(0)]],
                      device const Vertex* vertices [[buffer(1)]],
                      device const uint* indices [[buffer(2)]],
                      primitive_acceleration_structure scene [[buffer(3)]],
                      device LightSample* result [[buffer(4)]],
                      constant Batch& batch [[buffer(5)]],uint2 xy [[thread_position_in_grid]]){
    uint id=xy.y*batch.width+xy.x;
    Point a=points[id];
    if(a.pos.w<.5){result[id]=LightSample{};return;}
    float3 bulb=0,day=0;
    float occ=0,sun=0;
    RNG rng={id*3795933493u+batch.salt};
    float3 n=a.n.xyz;
    float3 p=a.pos.xyz+n*1.75;
    intersector<triangle_data> tracer;
    tracer.assume_geometry_type(geometry_type::triangle);
    for(uint i=0;i<batch.passes;i++){
        Sources direct=illuminate(scene,p,n,rng);
        bulb+=direct.bulb;day+=direct.daylight;sun+=direct.sun;
        float3 dir=cosineDirection(n,rng);
        ray r(p,dir,.72f,8500.f);
        auto hit=tracer.intersect(r,scene);
        if(hit.type==intersection_type::triangle){
            uint k=hit.primitive_id*3;
            Vertex v0=vertices[indices[k]],v1=vertices[indices[k+1]],v2=vertices[indices[k+2]];
            float2 uv=hit.triangle_barycentric_coord;
            float3 b=normalize(v0.n.xyz*(1-uv.x-uv.y)+v1.n.xyz*uv.x+v2.n.xyz*uv.y);
            if(dot(b,dir)>0)b=-b;
            float3 hitPoint=p+dir*hit.distance+b*1.75;
            Sources indirect=illuminate(scene,hitPoint,b,rng);
            float3 reflectance=pow(clamp(v0.c.rgb,.01f,1.f),float3(2.2))*.85;
            float lamp=uint(v0.p.w)%32u==12?min(3.12f,max(0.f,v0.n.w*.212f)):0;
            bulb+=reflectance*(indirect.bulb+lamp);
            day+=reflectance*indirect.daylight;sun+=indirect.sun*dot(reflectance,float3(.23,.26,.16));
            occ+=1-exp(-hit.distance/158);
        }else occ+=1;
    }
    LightSample x={float4(bulb,occ),float4(day,sun)};
    if(batch.start>0){
        x.bulb+=result[id].bulb;
        x.window+=result[id].window;
    }
    result[id]=x;
}
kernel void develop(device const Point* points [[buffer(0)]],
                    device const LightSample* src [[buffer(1)]],
                    device half4* lamp [[buffer(2)]],
                    device half4* daylight [[buffer(3)]],
                    constant uint3& size [[buffer(4)]],uint2 xy [[thread_position_in_grid]]){
    int i=int(xy.y*size.x+xy.x);
    auto p=points[i];
    float4 warm=src[i].bulb,day=src[i].window;
    float sum=1;
    if(p.pos.w>0)for(int y=-3;y<=3;y++)for(int x=-3;x<=3;x++){
        if((x==0&&y==0)||any(int2(xy)+int2(x,y)<0)||any(int2(xy)+int2(x,y)>=int2(size.xy)))continue;
        int j=i+int(size.x)*y+x;
        auto q=points[j];
        if(q.n.w!=p.n.w)continue;
        float w=exp(-.21*(x*x+y*y)-.00072*distance_squared(p.pos.xyz,q.pos.xyz));
        w*=powr(saturate(dot(p.n.xyz,q.n.xyz)),8.f);
        warm+=src[j].bulb*w;day+=src[j].window*w;sum+=w;
    }
    lamp[i]=half4(warm/(sum*size.z));
    daylight[i]=half4(day/(sum*size.z));
}
