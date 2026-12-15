// A calibrated view of the actual animated mesh. Input is numeric pose,
// camera and illuminant data only. No reference images enter Metal.
#include "subject.hpp"
#include "render.hpp"
#include "portrait.hpp"
#ifdef JF_TAKE
#include <fstream>
#endif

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
                if(f.chart.x< -400.f)return float4(f.uv.w,f.uv.y,id+512,f.pos.z);
                if(m==4)return float4(f.rough+10*round(f.chart.x),f.uv.y,id,f.pos.z);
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

#ifdef JF_TAKE
// A take carries the moving lights and the actor's groom and optical
// coefficients. Geometry and colour stay in the actor's local space.
// Load once per take, before the first frame. Layout is little endian.
struct Take {
    static constexpr size_t cells=16+21*21*21+61*61*61+301*13+119*119*119+24*24*24+52*52*52+9*113*113;
    HairStyle style;
    Role actor;
    Take(Renderer& r,const char* file){
        std::ifstream input(file,std::ios::binary);
        auto block=[&](auto* data,size_t count){
            if(!input.read(reinterpret_cast<char*>(data),count*sizeof(*data)))
                throw std::runtime_error("Missing or short take");
        };
        uint32_t header[4];block(header,4);
        if(header[0]!=0x314b544au||!header[2]||header[2]>32768||header[3]!=cells)
            throw std::runtime_error("Invalid take header");
        actor=role(header[1]);
        auto load=[&](vector<Q>& v,size_t count,float range){
            v.resize(count);
            block(v.data(),count);
            for(auto& q:v)for(int j=0;j<4;j++)
                if(!std::isfinite(q[j])||fabsf(q[j])>range)throw std::runtime_error("Invalid take data");
        };
        load(style.offsets,header[2],80.f);
        for(Q& q:style.offsets)if(fabsf(q.w)>1.5f)throw std::runtime_error("Invalid lock radius");
        load(style.roots,HairField::count,80.f);
        load(r.paint,cells,128.f);
        constexpr size_t fibreStart=cells+HairField::count;
        r.paint.resize(fibreStart+96*13*4);
        r.paint.front().w=0;
        if(input.peek()!=std::char_traits<char>::eof()){
            uint32_t colours;block(&colours,1);
            if(!colours||colours>96)throw std::runtime_error("Bad fibre count");
            vector<Q> tint;
            load(tint,colours*13*4,12);
            std::copy(tint.begin(),tint.end(),r.paint.begin()+fibreStart);
            r.paint.front().w=colours;
        }
        if(input.peek()!=std::char_traits<char>::eof())throw std::runtime_error("Unexpected take data");
        r.upload(r.coat,r.paint.data(),r.paint.size()*sizeof(Q));
        r.paint.clear();
        r.paint.shrink_to_fit();
    }
    void expose(Renderer& r,Frame f,Role id,Articulation& a){
        if(id!=actor)throw std::runtime_error("Wrong actor for take");
        a.style=&style;
        auto load=[&r](int first,int last){
            for(int i=first;i<last;i++)for(int k=0;k<3;k++){float v;read(v);r.meter[i][k]=v;}
        };
        load(0,188);
        r.meter[0].w=(id==JUNE?1.f:2.f);
        for(auto& q:r.glass)for(int k=0;k<4;++k){float v;read(v);q[k]=v;}
        // The previous write waited for Metal. Only the rigid transform
        // changes between exposures, not the lighting coefficients.
        Q* data=static_cast<Q*>(r.coat.contents);
        data[1]=four(f.o);data[2]=four(f.x);data[3]=four(f.y);data[4]=four(f.z);
        float moving;read(moving);
        if(moving<0||moving>7||floorf(moving)!=moving)throw std::runtime_error("Bad movement code");
        if(moving>=4){
            moving-=4;
            load(188,252);
            for(float& v:a.naris.bridge){
                read(v);
                if(fabsf(v)>7.f)throw std::runtime_error("Bridge correction out of range");
            }
            r.meter[1].w=1;
        }else r.meter[1].w=0;
        bool tendrils=moving>=2;
        if(tendrils)moving-=2;
        data[0].z=moving;
        style.motion=nullptr;
        if(moving>.5f){
            for(int j=0;j<HairField::count;j++){
                Q q={};
                for(int i=0;i<3;i++){float v;read(v);q[i]=v;}
                if(len(q.xyz)>61.f)throw std::runtime_error("Hair displacement out of range");
                data[cells+j]=q;
            }
            style.motion=data+cells;
        }
        style.wisps.clear();
        if(tendrils){
            int count;
            if(!(std::cin>>count)||count<1||count>96)throw std::runtime_error("Invalid wisp count");
            style.wisps.resize(count);
            auto quad=[](Q& q){
                for(int i=0;i<4;i++){float v;read(v);q[i]=v;}
            };
            for(auto& guide:style.wisps){
                for(auto& p:guide.path){
                    quad(p);
                    if(len(p.xyz)>481||p.w<0||p.w>16)throw std::runtime_error("Invalid wisp");
                }
                quad(guide.tint);
                if(guide.tint.w<.093f||guide.tint.w>3||simd_reduce_min(guide.tint.xyz)<0||simd_reduce_max(guide.tint.xyz)>24)
                    throw std::runtime_error("Invalid wisp pigment");
            }
        }
    }
};
#endif

void photograph(int size,int samples,bool surfaces,bool controls,bool extended,bool orbital,bool styled,bool perimeter,bool principal,const char* file){
    Renderer scene(size,size,2048);
#ifdef JF_TAKE
    Take take(scene,file);
#endif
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
#ifdef JF_TAKE
        take.expose(scene,f,id,detail);
#endif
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
            const char* file=nullptr;
            bool surfaces=false,controls=false,extended=false,orbital=false,styled=false,perimeter=false,principal=false;
            for(int i=3;i<argc;i++){
                if(std::string(argv[i])=="--surfaces")surfaces=true;
#ifdef JF_TAKE
                else if(std::string(argv[i])=="--take"&&i+1<argc)file=argv[++i];
#endif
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
#ifdef JF_TAKE
            if(!file||principal||styled||controls||extended)throw std::runtime_error("Expected --take FILE");
            perimeter=orbital=true;
#endif
            jf::reference::photograph(size,spp,surfaces,controls,extended,orbital,styled,perimeter,principal,file);
            return 0;
        }catch(const std::exception& e){std::cerr<<e.what()<<'\n';return 1;}
    }
}
