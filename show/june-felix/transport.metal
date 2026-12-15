
#include <metal_raytracing>
using namespace raytracing;

// Cosine-weighted visibility and one diffuse return. Resolve low frequency
// transfer once near the middle of the shutter. The beauty pass retains
// the unfiltered direct light and contact detail for each exposure sample.
kernel void transport(texture2d<float,access::read> color [[texture(0)]],
                      texture2d<float,access::read> geo [[texture(1)]],
                      texture2d<half,access::write> image [[texture(2)]],
                      constant Params& u [[buffer(0)]],
                      primitive_acceleration_structure scene [[buffer(1)]],
                      device const Vertex* actor [[buffer(2)]],
                      device const uint* tri [[buffer(3)]],
                      device const Vertex* room [[buffer(4)]],
                      device const uint* fixedTris [[buffer(5)]],
                      uint2 gid [[thread_position_in_grid]]){
    uint stride=uint(round(u.film.x/image.get_width()));
    uint2 q=min(gid*stride+stride/3,uint2(u.film.xy)-1);
    float z=color.read(q).w;
    float4 g=geo.read(q);
    float2 st=(float2(q)+.5)/u.film.xy;
    float2 xy=(st-.5)*float2(u.right.w,-u.up.w)-u.jitter.xy*float2(u.right.w,u.up.w)/u.film.xy;
    float3 p=u.eye.xyz+(u.right.xyz*xy.x+u.up.xyz*xy.y)*(z/u.eye.w)-z*u.back.xyz;
    bool fixed=g.w<0;
    bool litTable=abs(p.y-629)<34&&abs(p.x)<571&&abs(p.z)<402;
    bool kitchen=p.z<-1590&&p.x>0&&p.y<1650;
    bool floor=p.y<38&&p.x<2540&&p.z>-1810;
    if(z<=0||z>5000||(fixed&&!litTable&&!floor&&!kitchen)){
        image.write(half4(1,1,1,half(z)),gid);return;
    }
    float3 n=normalize(g.x*u.right.xyz+g.y*u.up.xyz+g.z*u.back.xyz);
    float px=z*u.right.w/(u.eye.w*u.film.x);
    float bias=clamp(1.13f+.74f*px,1.25f,4.71f);
    p+=n*bias;
    float s=copysign(1.f,n.z);
    float a=-1/(s+n.z);
    float b=n.x*n.y*a;
    float3 tx=float3(1+s*n.x*n.x*a,s*b,-s*n.x);
    float3 ty=float3(b,s+n.y*n.y*a,-n.y);
    float seed=fract(52.982f*fract(dot(float2(gid),float2(.06711056,.00583715))));
    int count=max(1,int(u.motion.w*(fixed?.64:1)));
    float2 spoke=float2(cos(seed*6.283185f),sin(seed*6.283185f));
    float3 incoming=0;
    float3 side=normalize(u.rim.xyz);
    intersector<triangle_data> path;
    path.assume_geometry_type(geometry_type::triangle);
    for(int j=0;j<count;j++){
        float t=(j+.5f)/count;
        float3 dir=(tx*spoke.x+ty*spoke.y)*sqrt(t)+n*sqrt(1-t);
        spoke=turn(spoke);
        ray r(p,dir,.52f,646.f);
        auto hit=path.intersect(r,scene);
        if(hit.type!=intersection_type::triangle)continue;
        bool set=hit.geometry_id==1;
        if(set&&fixed)continue;
        device const Vertex* surfaces=set?room:actor;
        device const uint* indices=set?fixedTris:tri;
        uint k=hit.primitive_id*3;
        Vertex v=surfaces[indices[k]];
        uint material=uint(v.p.w+.5)%32;
        if(material==15||material==12||material==13||material==25||material==26)continue;
        float3 normal=v.n.xyz;
        float distance=hit.distance;
        // Reconstructed half-float depths and the first shutter sample
        // can put a ray just behind its own triangle. A co-oriented back
        // face within a few millimetres is not an occluder.
        if(!set&&distance<6.1&&dot(dir,normal)>.01&&dot(n,normal)>.48)continue;
        if(dot(dir,normal)>0)normal=-normal;
        float3 reflectance=clamp(v.c.rgb,.01f,1.f);
        reflectance*=reflectance;
        if(material==4)reflectance*=.61;
        float3 target=p+distance*dir;
        float3 toLamp=normalize(float3(0,1760,0)-target);
        float3 warm=float3(1,.704,.462);
        float3 cool=float3(.284,.548,1.28);
        float bulb=u.key.w*saturate(dot(toLamp,normal));
        float3 spill=warm*(.09+bulb*.89)+cool*(.092+.32*saturate(dot(side,normal)));
        spill+=u.keyRGB.w*float3(.768,.437,.242)*saturate(dot(side,normal));
        if(material==19)spill=cool*1.73;
        float3 source=reflectance*spill;
        float contact=exp(-distance/51.2);
        float indirect=exp(-distance/242);
        float blocked=.518*contact+.301*indirect;
        float3 bounced=source*(.408*contact+.472*indirect);
        // A little more long-wave transmission through warm skin.
        float3 loss=blocked*(1-saturate(g.w)*float3(.229,.129,.045));
        incoming+=bounced-loss;
    }
    float3 factor=clamp(1+incoming/count,.26f,1.54f);
    image.write(half4(half3(factor),half(z)),gid);
}

kernel void filterLighting(texture2d<float,access::read> src [[texture(0)]],
                           texture2d<float,access::read> geo [[texture(1)]],
                           texture2d<half,access::write> dst [[texture(2)]],
                           constant Params& u [[buffer(0)]],uint2 gid [[thread_position_in_grid]]){
    float4 tap=src.read(gid);
    uint stride=uint(round(u.film.x/src.get_width()));
    float4 g=geo.read(min(gid*stride+stride/3,uint2(u.film.xy)-1));
    float z=tap.w;
    int2 step=u.motion.w>0?int2(0,1):int2(1,0);
    float3 sum=tap.xyz;
    float count=1;
    float px=z*u.right.w/(u.eye.w*u.film.x);
    float slope=dot(g.xy,float2(step)*float2(1,-1))/max(.25f,g.z);
    int2 end=int2(src.get_width(),src.get_height())-1;
    for(int i=-4;i<=4;i++)if(i!=0){
        uint2 p=uint2(clamp(int2(gid)+i*step,int2(0),end));
        float4 s=src.read(p);
        float3 n=geo.read(min(p*stride+stride/3,uint2(u.film.xy)-1)).xyz;
        float normal=.15+.85*ss(.52,.996,dot(g.xyz,n));
        float gap=(s.w-z)-slope*float(stride)*i*px;
        float near=fall(gap/(4.f+2.31f*px));
        float w=normal*near*fall(i*(.1795f*stride));
        sum+=w*s.rgb;count+=w;
    }
    dst.write(half4(half3(sum/count),half(z)),gid);
}
