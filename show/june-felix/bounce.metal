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
float3 illuminate(primitive_acceleration_structure scene,float3 p,float3 n,thread RNG& rng){
    // Finite emitters. The diffuser can be sampled from any point below
    // the pendant. The opening also serves as a portal to the morning sun.
    float2 disc=rng.disk();
    float3 target=float3(192*disc.x,1760+53*rng.next(),192*disc.y);
    float bulb=p.y<1910?testLight(scene,p,n,target,98,2.28e6f/(2.5e5f+distance_squared(target,p))):0;
    float3 window=float3(-750,1568,-2450)+float3((rng.rnd()-.5)*float2(1730,1318),0);
    float3 dir=normalize(window-p);
    float daylight=p.z>-2390?testLight(scene,p,n,window,8,4.25e6f*(-dir.z)/max(3.6e5f,distance_squared(window,p))):0;
    float3 sun=normalize(float3(-.58,.256,-1)+float3(rng.disk()*.035,0));
    float3 onGlass=p+sun*((-2450-p.z)/sun.z);
    float warm=0;
    if(p.z>-2350&&abs(onGlass.x+750)<899&&abs(onGlass.y-1588)<702)
        warm=testLight(scene,p,n,onGlass,6,1.0);
    return float3(bulb,daylight,warm);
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
        float3 direct=illuminate(scene,p,n,rng);
        bulb+=direct.x;day+=direct.y;sun+=direct.z;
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
            float3 indirect=illuminate(scene,hitPoint,b,rng);
            float3 reflectance=pow(clamp(v0.c.rgb,.01f,1.f),float3(2.2))*.85;
            float lamp=uint(v0.p.w)%32u==12?max(0.f,v0.n.w*.52f):0;
            bulb+=reflectance*(indirect.x+lamp);
            day+=reflectance*indirect.y;sun+=indirect.z*dot(reflectance,float3(.23,.26,.16));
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
