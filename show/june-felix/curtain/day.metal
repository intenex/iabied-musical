
// Added to bounce.metal by the street baker. Preserve separate long-
// and short-wave sources for colour grading, plus local sky visibility
// and the fraction of the morning solar disc blocked by the street.
inline float3 winterSun(){return normalize(float3(-.47,.256,-1));}
inline float3 clearLight(float3 d){
    float3 horizon=float3(.892,.953,1.277);
    float3 zenith=float3(.565,.811,1.363);
    float halo=powr(saturate(dot(d,winterSun())),8.f);
    return mix(horizon,zenith,saturate(d.y))+.418*halo*float3(1,.737,.438);
}
inline float disc(primitive_acceleration_structure scene,float3 p,float3 n,thread RNG& r){
    float3 ray=normalize(winterSun()+float3(r.disk()*.0087f,0));
    if(dot(n,ray)<-.15f)return 0;
    intersector<triangle_data> tracer;
    tracer.assume_geometry_type(geometry_type::triangle);
    tracer.accept_any_intersection(true);
    metal::raytracing::ray a(p,ray,.673f,32000.f);
    return float(tracer.intersect(a,scene).type!=intersection_type::triangle);
}
inline float3 readingLamp(primitive_acceleration_structure scene,float3 p,float3 n,thread RNG& r){
    if(p.z< -2620||abs(p.x+750)>2310||abs(p.y+1670)>1490)return 0;
    float3 light=float3(-1971,-1652,-89)+float3(r.disk()*float2(112,143),0);
    float d2=distance_squared(p,light);
    return float3(1,.53,.222)*testLight(scene,p,n,light,254,678000/(d2+131000));
}
kernel void daylight(device const Point* points [[buffer(0)]],
                     device const Vertex* vertices [[buffer(1)]],
                     device const uint* indices [[buffer(2)]],
                     primitive_acceleration_structure scene [[buffer(3)]],
                     device LightSample* result [[buffer(4)]],
                     constant Batch& batch [[buffer(5)]],uint2 xy [[thread_position_in_grid]]){
    uint id=xy.y*batch.width+xy.x;
    Point a=points[id];
    if(a.pos.w<.5){result[id]=LightSample{};return;}
    float3 n=a.n.xyz,origin=a.pos.xyz+n*1.79;
    float3 sky=0,warm=0;
    float occ=0,sun=0;
    RNG rng={id*3795933493u+batch.salt};
    intersector<triangle_data> tracer;
    tracer.assume_geometry_type(geometry_type::triangle);
    for(uint k=0;k<batch.passes;k++){
        sun+=disc(scene,origin,n,rng);
        warm+=readingLamp(scene,origin,n,rng);
        float3 p=origin,normal=n,energy=1;
        for(int depth=0;depth<2;depth++){
            float3 dir=cosineDirection(normal,rng);
            ray r(p,dir,.74f,24000.f);
            auto hit=tracer.intersect(r,scene);
            if(hit.type!=intersection_type::triangle){
                if(!depth)occ+=1;
                sky+=energy*clearLight(dir);
                break;
            }
            if(!depth)occ+=1-exp(-hit.distance/152.f);
            uint tri=3*hit.primitive_id;
            Vertex x=vertices[indices[tri]];
            uint m=uint(x.p.w+.5)%32;
            if(m==15){sky+=energy*clearLight(dir);break;}
            float3 albedo=powr(clamp(x.c.rgb,.018f,.96f),float3(2.2));
            if(m==12){warm+=energy*albedo*3.27;break;}
            if(m==13){sky+=energy*(albedo*.34+clearLight(dir)*.28);break;}
            auto y=vertices[indices[tri+1]],z=vertices[indices[tri+2]];
            float2 uv=hit.triangle_barycentric_coord;
            normal=normalize(x.n.xyz*(1-uv.x-uv.y)+y.n.xyz*uv.x+z.n.xyz*uv.y);
            if(dot(normal,dir)>0)normal=-normal;
            p+=dir*hit.distance+normal*1.813;
            energy*=min(albedo*.97f,float3(.766));
            float incidence=saturate(dot(normal,winterSun()));
            if(incidence>0){
                warm+=energy*float3(3.17,1.984,1.042)*incidence*disc(scene,p,normal,rng);
            }
            warm+=energy*readingLamp(scene,p,normal,rng);
            if(depth==1)sky+=energy*float3(.239,.263,.326);
        }
    }
    LightSample sample={float4(warm,occ),float4(sky,sun)};
    if(batch.start){sample.bulb+=result[id].bulb;sample.window+=result[id].window;}
    result[id]=sample;
}

// Capture the street from the driver's seats and from the centre of
// the wet roadway. Alpha is the fraction of each texel seeing the sky,
// so that morning colour and the bright disk can change at render time.
// The exit point of a car's enclosing box keeps its own metalwork out
// of its reflections, including the underside of the luggage rack.
kernel void highStreet(device const Vertex* vertices [[buffer(0)]],
                       device const uint* indices [[buffer(1)]],
                       primitive_acceleration_structure scene [[buffer(2)]],
                       device half4* swatch [[buffer(3)]],
                       constant uint4& dim [[buffer(4)]],
                       constant float4* sites [[buffer(5)]],
                       uint3 ix [[thread_position_in_grid]]){
    uint k=(ix.z*dim.y+ix.y)*dim.x+ix.x;
    float4 site=sites[ix.z];
    float3 origin=site.xyz;
    intersector<triangle_data> trace;
    trace.assume_geometry_type(geometry_type::triangle);
    float4 result=0;
    RNG rng={k*292531u+88751u};
    for(uint i=0;i<dim.w;i++){
        float2 uv=(float2(ix.xy)+float2(rng.next(),rng.next()))/float2(dim.xy);
        float2 angle=(uv-.5f)*float2(2*M_PI_F,M_PI_F);
        float3 d=float3(cos(angle.y)*sin(angle.x),sin(angle.y),cos(angle.y)*cos(angle.x));
        float3 bound=float3(2071,d.y<0?534:911,931);
        float3 edge=bound/max(abs(d),.0001f);
        float skip=site.w>0?min(min(edge.x,edge.y),edge.z):1.5f;
        auto hit=trace.intersect(ray(origin,d,skip,95001.f),scene);
        if(hit.type!=intersection_type::triangle){result.w++;continue;}
        uint a=3*hit.primitive_id;
        Vertex face=vertices[indices[a]];
        uint m=uint(face.p.w+.5)%32;
        if(m==15){result.w++;continue;}
        Vertex b=vertices[indices[a+1]],c=vertices[indices[a+2]];
        float2 q=hit.triangle_barycentric_coord;
        float3 n=normalize(face.n.xyz*(1-q.x-q.y)+q.x*b.n.xyz+q.y*c.n.xyz);
        if(dot(d,n)>0)n=-n;
        float3 p=origin+d*hit.distance+n*2.1f;
        float3 base=powr(max(.001f,face.c.xyz),2.2f);
        float direct=saturate(dot(n,winterSun()));
        if(direct>.001)direct*=disc(scene,p,n,rng);
        float3 ambient=mix(float3(.194,.147,.129),float3(.612,.652,.954),.5f+.5f*n.y);
        float3 rgb=base*(ambient+float3(3.17,1.984,1.042)*direct);
        if(m==12)rgb=base*4.82;
        if(m==13)rgb=base*.44+.047*clearLight(reflect(d,n));
        if(m==24)rgb+=base*float3(.364,.237,.102);
        result.rgb+=rgb;
    }
    swatch[k]=half4(result/float(dim.w));
}
