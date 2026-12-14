// A calibrated view of the actual animated mesh. Input is numeric pose,
// camera and illuminant data only. No reference images enter Metal.
#include "subject.hpp"
#include "render.hpp"
#include "portrait.hpp"

namespace jf::reference {
// For comparing like surfaces, also expose the visible material and the
// unposed skin coordinates. Use the production vertex shader and depth test,
// without filtering boundaries between e.g. an eyelash and the sclera.
struct Surfaces {
    id<MTLRenderPipelineState> pipeline;
    id<MTLTexture> image;
    void prepare(Renderer& r){
        const char* source=R"metal(
            #include <metal_stdlib>
            using namespace metal;
            struct Fragment {
                float4 position [[position]];
                float3 pos,normal,color;
                float rough,tz;
                float4 uv;
                uint kind [[flat]];
                float2 chart;
            };
            fragment float4 region(Fragment f [[stage_in]]){
                uint m=f.kind%32;
                float id=(m==1 && f.uv.z>.5)?255.f:float(m);
                // Distinguish the two dental arches by sign and return
                // iris coordinates on the eyes. Preserve material IDs
                // and the camera depth for every visible surface.
                if(m==5)return float4(f.uv.z*f.uv.w,f.uv.y,id,f.pos.z);
                if(m==4)return float4(f.rough,f.uv.y,id,f.pos.z);
                if(m==3)return float4(f.uv.x,f.uv.y,id,f.pos.z);
                if(m==2)return float4(f.uv.z,f.uv.y,id,f.pos.z);
                return float4(f.uv.w,f.uv.y,id,f.pos.z);
            }
        )metal";
        NSError* error=nil;
        auto lib=[r.device newLibraryWithSource:[NSString stringWithUTF8String:source] options:nil error:&error];
        check(lib,error);
        auto descriptor=[MTLRenderPipelineDescriptor new];
        descriptor.vertexFunction=[r.lib newFunctionWithName:@"lensVS"];
        descriptor.fragmentFunction=[lib newFunctionWithName:@"region"];
        descriptor.colorAttachments[0].pixelFormat=MTLPixelFormatRGBA32Float;
        descriptor.depthAttachmentPixelFormat=r.depthFmt;
        pipeline=[r.device newRenderPipelineStateWithDescriptor:descriptor error:&error];
        check(pipeline,error);
        auto tex=[MTLTextureDescriptor texture2DDescriptorWithPixelFormat:MTLPixelFormatRGBA32Float
                                                                  width:r.w height:r.h mipmapped:NO];
        tex.usage=MTLTextureUsageRenderTarget;
        tex.storageMode=MTLStorageModeShared;
        image=[r.device newTextureWithDescriptor:tex];
        check(image,nil);
    }
    void write(Renderer& r,const Mesh& m,Lens lens,Light light){
        if(!pipeline)prepare(r);
        auto cmd=[r.queue commandBuffer];
        auto target=[MTLRenderPassDescriptor renderPassDescriptor];
        target.depthAttachment.texture=r.z;
        target.depthAttachment.loadAction=MTLLoadActionClear;
        target.depthAttachment.storeAction=MTLStoreActionDontCare;
        target.depthAttachment.clearDepth=1;
        auto attachment=target.colorAttachments[0];
        attachment.texture=image;
        attachment.loadAction=MTLLoadActionClear;
        attachment.clearColor=MTLClearColorMake(0,0,0,0);
        attachment.storeAction=MTLStoreActionStore;
        auto enc=[cmd renderCommandEncoderWithDescriptor:target];
        auto u=uniforms(lens,light,r.w,r.h,{},0);
        [enc setRenderPipelineState:pipeline];
        [enc setDepthStencilState:r.depthTest];
        [enc setVertexBuffer:r.points offset:0 atIndex:0];
        [enc setVertexBytes:&u length:sizeof(u) atIndex:1];
        [enc setVertexBuffer:r.points offset:0 atIndex:2];
        [enc drawIndexedPrimitives:MTLPrimitiveTypeTriangle indexCount:m.tri.size()
                         indexType:MTLIndexTypeUInt32 indexBuffer:r.indices indexBufferOffset:0];
        [enc endEncoding];
        [cmd commit];[cmd waitUntilCompleted];
        if(cmd.status==MTLCommandBufferStatusError)throw std::runtime_error(cmd.error.localizedDescription.UTF8String);
        vector<Q> pixels(r.w*r.h);
        [image getBytes:pixels.data() bytesPerRow:r.w*sizeof(Q) fromRegion:MTLRegionMake2D(0,0,r.w,r.h) mipmapLevel:0];
        if(fwrite(pixels.data(),sizeof(Q),pixels.size(),stdout)!=pixels.size())throw std::runtime_error("Surface write failed");
    }
};

Frame orientation(float yaw,float pitch,float roll){
    return Frame{}.turn(Z,roll*deg).turn(Y,yaw*deg).turn(X,pitch*deg);
}

V direction(float theta,float phi){
    return {sinf(theta)*cosf(phi),sinf(phi),cosf(theta)*cosf(phi)};
}

void torso(Mesh& m,Role id,Head& h,Frame f){
    float yaw,pitch,roll;
    read(yaw);read(pitch);read(roll);
    auto p=fitting(id,true);
    p.e=h.e;p.pupil=h.pupil;p.moisture=h.moisture;p.convergence=h.convergence;
    for(int i=0;i<2;i++){
        int upper=i?UPPER_R:UPPER_L,mid=i?ELBOW_R:ELBOW_L,end=i?WRIST_R:WRIST_L;
        float s=i?-1.f:1.f,reach,swing,flex,inward;
        read(reach);read(swing);read(flex);read(inward);
        auto arm=Frame{}.turn(Z,-s*reach*deg).turn(X,-swing*deg);
        studio::carry(p,studio::about(p.bone[upper].o,arm),upper,end);
        auto forearm=Frame{}.turn(Y,-s*inward*deg).turn(X,-flex*deg);
        studio::carry(p,studio::about(p.bone[mid].o,forearm),mid,end);
    }
    // Keep the optical centre fixed when the spine turns underneath the head.
    Frame place=orientation(yaw,pitch,roll);
    auto& head=p.bone[HEAD];
    head.x=place.local(f.x);head.y=place.local(f.y);head.z=place.local(f.z);
    Frame skull=p.skull(id);
    float size=len(skull.x);
    place.x/=size;place.y/=size;place.z/=size;
    place.o=f.o-place.dir(skull.o);
    m.f=place;
    Costume dressed(m,id,p);
    dressed.face.detail=h.detail;
    dressed.build();
}

void readStyle(HairStyle& style,Articulation& a,Head& h){
    float count;read(count);
    if(count<0||count>32768||floorf(count)!=count)throw std::runtime_error("Bad hair station count");
    int n=int(count);
    if(!n)return;
    style.offsets.resize(n);
    for(Q& q:style.offsets){
        for(int j=0;j<4;j++){float v;read(v);q[j]=v;}
        if(len(q.xyz)>80.f||fabsf(q.w)>1.5f)throw std::runtime_error("Hair station out of range");
    }
    style.roots.resize(HairField::count);
    bool use=false;
    for(Q& q:style.roots){
        for(int j=0;j<3;j++){float v;read(v);q[j]=v;}
        if(len(q.xyz)>80.f)throw std::runtime_error("Hair field out of range");
        use|=dot(q.xyz,q.xyz)>0;
    }
    if(!use)style.roots.clear();
    a.style=&style;
    h.detail=&a;
}

void photograph(int size,int samples,bool surfaces,bool controls,bool extended,bool orbital,bool styled,bool perimeter,bool principal){
    Renderer scene(size,size,2048);
    Surfaces map{};
    Mesh mesh;
    int number;
    while(std::cin>>number)@autoreleasepool{
        Role id=role(number);
        float scale,x,y,yaw,pitch,roll,d;
        read(scale);read(x);read(y);read(yaw);read(pitch);read(roll);read(d);
        if(scale<=0||d<150)throw std::runtime_error("Invalid projection");
        auto f=orientation(yaw,pitch,roll);
        f.o=V{(x-256)/scale,(256-y)/scale,0}-f.dir({0,0,71});
        auto h=subject(id,expression());
        Articulation detail;
        if(principal)h.detail=h.movement.get();
        if(controls||extended||orbital)readDetail(detail,h,extended||orbital,orbital,perimeter);
        HairStyle style;
        if(styled)readStyle(style,detail,h);
        mesh.reset();mesh.f=f;
        int body;
        if(!(std::cin>>body))throw std::runtime_error("Missing pose");
        if(body)torso(mesh,id,h,f);
        else Groom(h,mesh).portrait();
        Lens lens;
        lens.eye={0,0,d};lens.target={};lens.focus=d;lens.width=512/scale;lens.aperture=.61f;
        Light light;
        light.center=f.o+f.dir({0,0,12});
        light.span=335;
        float theta,phi,azimuth,altitude;
        read(theta);read(phi);read(azimuth);read(altitude);
        light.key=direction(theta,phi);
        light.rim=direction(azimuth,altitude);
        for(auto v:{&light.keyRGB,&light.skyRGB,&light.rimRGB})for(int i=0;i<3;i++){
            float q;read(q);(*v)[i]=q;
        }
        read(light.exposure);
        scene.render(mesh,lens,light,samples);
        scene.write(stdout);
        if(surfaces)map.write(scene,mesh,lens,light);
        fflush(stdout);
    }
    if(!std::cin.eof())throw std::runtime_error("Invalid view");
}
} // namespace jf::reference
int main(int argc,const char** argv){
    @autoreleasepool {
        try{
            int size=argc>=3?atoi(argv[1]):0,spp=argc>=3?atoi(argv[2]):0;
            bool surfaces=false,controls=false,extended=false,orbital=false,styled=false,perimeter=false,principal=false;
            for(int i=3;i<argc;i++){
                if(std::string(argv[i])=="--surfaces")surfaces=true;
                else if(std::string(argv[i])=="--principal")principal=true;
                else if(std::string(argv[i])=="--controls")controls=true;
                else if(std::string(argv[i])=="--detail")extended=true;
                else if(std::string(argv[i])=="--orbit")orbital=true;
                else if(std::string(argv[i])=="--style")styled=true;
                else if(std::string(argv[i])=="--perimeter")perimeter=orbital=true;
                else throw std::runtime_error("Unknown option");
            }
            if(size<64||size>4096||spp<1||spp>64||(principal&&(controls||extended||orbital||styled)))
                throw std::runtime_error("Usage: photo SIZE SAMPLES [--surfaces] [--principal | --controls | --detail | --orbit | --perimeter] [--style]");
            jf::reference::photograph(size,spp,surfaces,controls,extended,orbital,styled,perimeter,principal);
            return 0;
        }catch(const std::exception& e){std::cerr<<e.what()<<'\n';return 1;}
    }
}
