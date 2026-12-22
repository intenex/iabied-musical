#pragma once
#import <Metal/Metal.h>
#import <Foundation/Foundation.h>
#include "camera.hpp"
#include "print.hpp"
#include "bake.hpp"
#include <future>
#include <functional>

namespace jf {
inline void check(id item,NSError *error){
    if(item==nil)throw std::runtime_error(error?error.localizedDescription.UTF8String:"Metal allocation failed");
}
} // namespace jf
#include "transport.hpp"
#ifdef JF_CURTAIN
#include "curtain/illumination.hpp"
#endif
#ifdef JF_STAGE
namespace jf::numbers {
// Each music video paints its own scenery (show/numbers/).
struct Scenery {int count=1;std::function<void(PrintShop&,int)> paint=[](PrintShop&,int){};};
inline Scenery& scenery(){static Scenery s;return s;}
}
#endif

namespace jf {
struct Renderer {
#ifdef JF_TAKE
    // Keep the complete set below Metal's 4 KiB setFragmentBytes limit.
    std::array<Q,188+64> meter{};
    std::array<Q,8> glass{};
    id<MTLBuffer> coat;
    vector<Q> paint;
#endif
    Transport gi;
    id<MTLDevice> device;
    id<MTLCommandQueue> queue;
    id<MTLLibrary> lib;
    id<MTLRenderPipelineState> draw,shade,setDraw;
    id<MTLRenderPipelineState> surfacePass[5]={};
    struct Span {NSUInteger start,count;unsigned family;};
    vector<Span> spans;
    // One contiguous index range per run of compatible materials.
    // Preserve the original draw order, including any mixed charts.
    // The studio, cast studies and uncharted meshes share pass zero.
    void materialSpans(const Mesh& scene){
        spans.clear();
        if(!setCount||scene.charts.empty())return;
        auto family=[](float f)->unsigned{
            switch(unsigned(f+.5f)%32){
                case SKIN:case LIP:case BEARD:case MENISCUS:case ENAMEL:return 2;
                case EYE:return 3;
                case HAIR:return 4;
                default:return 1;
            }
        };
        NSUInteger first=0,base=0;
        size_t cursor=0;
        for(auto p:scene.charts){
            auto n=NSUInteger(p.nu)*p.nv*6;
            if(auto s=scene.stitch(p,cursor)){
                if(first!=s->first)throw std::logic_error("Displaced surface indices");
                n=s->count;
            }
            auto end=base+(p.nu+1)*(p.nv+1);
            if(p.base!=base||end<=base||end>scene.v.size()){spans.clear();return;}
            unsigned kind=family(scene.v[base].p.w);
            for(size_t i=base+1;i<end;i++)
                if(kind!=family(scene.v[i].p.w)){kind=0;break;}
            if(spans.empty()||spans.back().family!=kind)spans.push_back({first,n,kind});
            else spans.back().count+=n;
            first+=n;base=end;
        }
#ifdef JF_CURTAIN
        if(first!=street.firstIndex||base!=street.firstVertex)spans.clear();
#else
        if(first!=scene.tri.size()||base!=scene.v.size())spans.clear();
#endif
        if(!spans.empty()&&!surfacePass[1]){
            surfacePass[0]=draw;
            for(int i=1;i<5;i++)surfacePass[i]=pipeline(false,false,i);
        }
    }
    id<MTLDepthStencilState> depthTest;
    id<MTLComputePipelineState> scatter,finish,reduce,flare,grade,nearest,spread;
#ifdef JF_STAGE
    // The performers alone with a matte (show/numbers/stage.metal), instead of a graded picture.
    const bool cutout=getenv("JF_CUTOUT")!=nullptr;
    id<MTLComputePipelineState> outline,keep;
    id<MTLTexture> shape,matte;
#endif
    id<MTLTexture> closest,coverage;
    id<MTLTexture> shadow,overhead,solar,color,geo,z,lit,accum,glow,veil,flareRow,flareImage;
    id<MTLBuffer> points,indices,rgba,setPoints,setIndices;
    id<MTLTexture> pages,bulb,window;
    id<MTLBuffer> coords,velocity,fault;
    float pendingTime=0;
    id<MTLCommandBuffer> pending;
    size_t setCount=0;
    size_t interior=0;
#ifdef JF_CURTAIN
    curtain::Illumination street;
#endif
    void prepare(Mesh& room,void (*expand)(Mesh&)=nullptr,
                 std::function<void(Mesh&)> mount={}){
        // Read the atlas in the original indexing before exchanging the
        // forced-perspective skyline for a full street in the wide view.
        lighting(room);
        interior=room.tri.size();
        if(expand){
            size_t dst=0;
            for(size_t i=0;i<room.tri.size();i+=3){
                int kind=int(room.v[room.tri[i]].p.w)%32;
                if(kind==SKY||kind==BLOCK||kind==NEIGHBOUR)continue;
                for(int j=0;j<3;j++)room.tri[dst++]=room.tri[i+j];
            }
            room.tri.resize(dst);interior=dst;
#ifdef JF_CURTAIN
            if(mount)mount(room);
            Mesh road;
            expand(road);
            street.framing.collect(road,interior);
            street.load(*this,room.v.size(),road);
            room.append(road);
#else
            expand(room);
#endif
        }
        setCount=room.tri.size();
        upload(setPoints,room.v.data(),room.v.size()*sizeof(Vertex));
        upload(setIndices,room.tri.data(),room.tri.size()*sizeof(uint32_t));
    }
    void lighting(const Mesh& room){
        Irradiance u;
        std::ifstream file(u.path,std::ios::binary);
        auto head=u.read(file,room);
        upload(coords,u.coord.data(),u.coord.size()*sizeof(P));
        plates(file,head,bulb,window);
    }
    void plates(std::ifstream& file,Irradiance::Header head,id<MTLTexture> __strong &warm,
                id<MTLTexture> __strong &cool){
        vector<uint16_t> rgba(head.w*head.h*4);
        auto read=[&](){
            file.read(reinterpret_cast<char*>(rgba.data()),rgba.size()*2);
            if(!file)throw std::runtime_error("Truncated irradiance atlas");
            auto d=[MTLTextureDescriptor texture2DDescriptorWithPixelFormat:hdr width:head.w height:head.h mipmapped:NO];
            d.storageMode=MTLStorageModeShared;d.usage=MTLTextureUsageShaderRead;
            auto tex=[device newTextureWithDescriptor:d];check(tex,nil);
            [tex replaceRegion:MTLRegionMake2D(0,0,head.w,head.h) mipmapLevel:0 withBytes:rgba.data() bytesPerRow:head.w*8];
            return tex;
        };
        warm=read();cool=read();
    }
    void print(){
        PrintShop art;
        auto d=[MTLTextureDescriptor texture2DDescriptorWithPixelFormat:MTLPixelFormatRGBA8Unorm width:art.w height:art.h mipmapped:YES];
#ifdef JF_CURTAIN
        constexpr int layers=curtain::Tickets::layer+1;
#elif defined(JF_STAGE)
        const int layers=numbers::scenery().count;
#else
        constexpr int layers=PAGES;
#endif
        d.textureType=MTLTextureType2DArray;d.arrayLength=layers;
        d.usage=MTLTextureUsageShaderRead;d.storageMode=MTLStorageModeShared;
        pages=[device newTextureWithDescriptor:d];check(pages,nil);
        for(int i=0;i<layers;i++){
#ifdef JF_CURTAIN
            if(i==curtain::Tickets::layer)curtain::Tickets::typeset(art);
            else art.page(Page(i));
#elif defined(JF_STAGE)
            numbers::scenery().paint(art,i);
#else
            art.page(Page(i));
#endif
            [pages replaceRegion:MTLRegionMake2D(0,0,art.w,art.h) mipmapLevel:0 slice:i
                       withBytes:art.data.data() bytesPerRow:art.w*4 bytesPerImage:art.w*art.h*4];
        }
        auto cmd=[queue commandBuffer];auto enc=[cmd blitCommandEncoder];
        [enc generateMipmapsForTexture:pages];[enc endEncoding];[cmd commit];[cmd waitUntilCompleted];
    }
    int w,h;
    int diagnostic=0;
    static constexpr auto depthFmt=MTLPixelFormatDepth32Float;
    static constexpr auto hdr=MTLPixelFormatRGBA16Float;
    id<MTLTexture> surface(int width,int height,MTLPixelFormat format,bool compute=false){
        auto d=[MTLTextureDescriptor texture2DDescriptorWithPixelFormat:format width:width height:height mipmapped:NO];
        d.usage=MTLTextureUsageShaderRead | (compute?MTLTextureUsageShaderWrite:MTLTextureUsageRenderTarget);
        d.storageMode=MTLStorageModePrivate;
        id<MTLTexture> tex=[device newTextureWithDescriptor:d];check(tex,nil);return tex;
    }
    id<MTLRenderPipelineState> pipeline(bool cast,bool room=false,unsigned layer=0,bool street=false){
        MTLRenderPipelineDescriptor *d=[MTLRenderPipelineDescriptor new];
        d.vertexFunction=[lib newFunctionWithName:cast?@"sunVS":room?@"roomVS":@"lensVS"];
#ifdef JF_CURTAIN
        if(!cast)d.vertexFunction=[lib newFunctionWithName:room?@"streetVS":@"companyVS"];
#endif
        if(street&&cast){
            d.vertexFunction=[lib newFunctionWithName:@"streetSun"];
        }else if(street){
            d.vertexFunction=[lib newFunctionWithName:room?@"streetVS":@"companyVS"];
            d.fragmentFunction=[lib newFunctionWithName:@"streetFS"];
        }else if(!cast){
            auto constants=[MTLFunctionConstantValues new];
            [constants setConstantValue:&layer type:MTLDataTypeUInt atIndex:0];
            NSError *err=nil;
            d.fragmentFunction=[lib newFunctionWithName:@"surfaceFS" constantValues:constants error:&err];
            check(d.fragmentFunction,err);
        }
        if(!cast){
            d.colorAttachments[0].pixelFormat=hdr;
            d.colorAttachments[1].pixelFormat=hdr;
        }
        d.depthAttachmentPixelFormat=depthFmt;
        NSError *err=nil;auto p=[device newRenderPipelineStateWithDescriptor:d error:&err];check(p,err);return p;
    }
    id<MTLComputePipelineState> kernel(NSString *name){
        NSError *err=nil;
        auto p=[device newComputePipelineStateWithFunction:[lib newFunctionWithName:name] error:&err];
        check(p,err);return p;
    }
    Renderer(int width,int height,int mapSize):w(width),h(height){
        // Optional inspection passes use the same geometry and camera.
        if(auto pass=getenv("JF_PASS"))diagnostic=std::clamp(atoi(pass),0,7);
        device=MTLCreateSystemDefaultDevice();check(device,nil);
        queue=[device newCommandQueue];check(queue,nil);
        NSError *err=nil;
        NSString *code=[NSString stringWithContentsOfFile:@"show/june-felix/film.metal" encoding:NSUTF8StringEncoding error:&err];check(code,err);
        NSString *water=[NSString stringWithContentsOfFile:@"show/june-felix/water.metal" encoding:NSUTF8StringEncoding error:&err];check(water,err);
        code=[code stringByReplacingOccurrencesOfString:@"#include \"water.metal\"" withString:water];
#ifdef JF_TAKE
        NSString *response=[NSString stringWithContentsOfFile:@"show/june-felix/likeness/coats.metal"
                                              encoding:NSUTF8StringEncoding error:&err];check(response,err);
        code=[@"#define JF_TAKE 1\n" stringByAppendingString:code];
        code=[code stringByReplacingOccurrencesOfString:@"#include \"likeness/coats.metal\"" withString:response];
#endif
#ifdef JF_CURTAIN
        NSString *streetSource=[NSString stringWithContentsOfFile:@"show/june-felix/curtain/street.metal"
                                              encoding:NSUTF8StringEncoding error:&err];check(streetSource,err);
        NSString *atmosphere=[NSString stringWithContentsOfFile:@"show/june-felix/curtain/weather.metal"
                                              encoding:NSUTF8StringEncoding error:&err];check(atmosphere,err);
        code=[code stringByAppendingString:atmosphere];
        code=[code stringByAppendingString:streetSource];
        NSString *harbour=[NSString stringWithContentsOfFile:@"show/june-felix/curtain/harbour.metal"
                                              encoding:NSUTF8StringEncoding error:&err];check(harbour,err);
        code=[code stringByAppendingString:harbour];
#endif
#ifdef JF_STAGE
        NSString *theatre=[NSString stringWithContentsOfFile:@"show/numbers/stage.metal"
                                              encoding:NSUTF8StringEncoding error:&err];check(theatre,err);
        code=[@"#define JF_STAGE 1\n" stringByAppendingString:code];
        code=[code stringByReplacingOccurrencesOfString:@"#include \"stage.metal\"" withString:theatre];
#endif
        gi.available=device.supportsRaytracing;
        if(auto setting=getenv("JF_GI"))gi.quality=std::clamp(atoi(setting),0,128);
        if(!gi.quality)gi.available=false;
        if(gi.available){
            NSString *light=[NSString stringWithContentsOfFile:@"show/june-felix/transport.metal" encoding:NSUTF8StringEncoding error:&err];check(light,err);
            code=[code stringByAppendingString:light];
        }
        lib=[device newLibraryWithSource:code options:nil error:&err];check(lib,err);
        draw=pipeline(false);shade=pipeline(true);setDraw=pipeline(false,true,1);print();
#ifdef JF_CURTAIN
        street.world=pipeline(false,true,0,true);
        street.flight=pipeline(false,false,0,true);
        street.shade=pipeline(true,true,0,true);
        street.window(*this);
#endif
        scatter=kernel(@"scatter");finish=kernel(@"finish");
        nearest=kernel(@"nearestDepth");spread=kernel(@"coverDepth");
        closest=surface((w+15)/16,(h+15)/16,MTLPixelFormatR16Float,true);
        coverage=surface((w+15)/16,(h+15)/16,MTLPixelFormatR16Float,true);
        if(gi.available){
            gi.trace=kernel(@"transport");
            gi.blur=kernel(@"filterLighting");
            // At UHD a third-resolution bounce still has 720 samples on
            // the short axis. Use the finer lattice for high ray counts.
            int pitch=std::min(w,h)>=2160&&gi.quality>0&&gi.quality<=24?3:2;
            gi.w=(w+pitch-1)/pitch;gi.h=(h+pitch-1)/pitch;
            gi.raw=surface(gi.w,gi.h,hdr,true);gi.row=surface(gi.w,gi.h,hdr,true);
            gi.result=surface(gi.w,gi.h,hdr,true);
        }
        reduce=kernel(@"downsample");flare=kernel(@"flare");grade=kernel(@"grade");
#ifdef JF_STAGE
        if(cutout){
            outline=kernel(@"silhouette");keep=kernel(@"cutout");
            shape=surface(w,h,hdr,true);matte=surface(w,h,hdr,true);
        }
#endif
        auto d=[MTLDepthStencilDescriptor new];
        d.depthCompareFunction=MTLCompareFunctionLess;d.depthWriteEnabled=YES;
        depthTest=[device newDepthStencilStateWithDescriptor:d];
#ifdef JF_CURTAIN
        d.depthCompareFunction=MTLCompareFunctionGreater;
        street.lensTest=[device newDepthStencilStateWithDescriptor:d];
#endif
        shadow=surface(mapSize,mapSize,depthFmt);overhead=surface(1536,1536,depthFmt);
        color=surface(w,h,hdr);geo=surface(w,h,hdr);z=surface(w,h,depthFmt);
        lit=surface(w,h,hdr,true);accum=surface(w,h,hdr,true);
        glow=surface((w+3)/4,(h+3)/4,hdr,true);
        veil=surface((w+15)/16,(h+15)/16,hdr,true);
        flareRow=surface(veil.width,veil.height,hdr,true);
        flareImage=surface(veil.width,veil.height,hdr,true);
        rgba=[device newBufferWithLength:w*h*4 options:MTLResourceStorageModeShared];check(rgba,nil);
        fault=[device newBufferWithLength:sizeof(uint32_t) options:MTLResourceStorageModeShared];check(fault,nil);
    }
    void upload(id<MTLBuffer> __strong &buf,const void* data,size_t bytes){
        if(buf==nil||buf.length<bytes){
            buf=[device newBufferWithLength:bytes+bytes/4 options:MTLResourceStorageModeShared];
            check(buf,nil);
        }
        memcpy(buf.contents,data,bytes);
    }
    void pass(id<MTLCommandBuffer> cmd,bool cast,const Params &u,NSUInteger count,bool above=false){
        auto d=[MTLRenderPassDescriptor renderPassDescriptor];
        const bool sunrise=cast&&u.motion.y==-10;
        d.depthAttachment.texture=sunrise?solar:cast?(above?overhead:shadow):z;
        d.depthAttachment.loadAction=MTLLoadActionClear;
        d.depthAttachment.storeAction=MTLStoreActionStore;
        d.depthAttachment.clearDepth=1;
#ifdef JF_CURTAIN
        if(!cast)d.depthAttachment.clearDepth=0;
#endif
        if(!cast)for(int i=0;i<2;i++){
            auto a=d.colorAttachments[i];a.texture=i==0?color:geo;
            a.loadAction=MTLLoadActionClear;a.storeAction=MTLStoreActionStore;
            a.clearColor=MTLClearColorMake(0,0,0,0);
        }
        auto enc=[cmd renderCommandEncoderWithDescriptor:d];
        [enc setRenderPipelineState:cast?shade:draw];
        [enc setDepthStencilState:depthTest];
#ifdef JF_CURTAIN
        if(!cast)[enc setDepthStencilState:street.lensTest];
#endif
        [enc setVertexBuffer:points offset:0 atIndex:0];
        [enc setVertexBytes:&u length:sizeof(u) atIndex:1];
        [enc setVertexBuffer:velocity?:points offset:0 atIndex:2];
        if(!cast){
            [enc setFragmentBytes:&u length:sizeof(u) atIndex:1];
#ifdef JF_TAKE
            [enc setFragmentBytes:meter.data() length:sizeof(meter) atIndex:2];
            [enc setFragmentBytes:glass.data() length:sizeof(glass) atIndex:3];
            [enc setFragmentBuffer:coat offset:0 atIndex:4];
#endif
            [enc setFragmentTexture:shadow atIndex:0];
            [enc setFragmentTexture:pages atIndex:1];
            [enc setFragmentTexture:bulb?:accum atIndex:2];
            [enc setFragmentTexture:window?:accum atIndex:3];
            [enc setFragmentTexture:overhead atIndex:4];
            [enc setFragmentTexture:solar?:overhead atIndex:5];
        }
#ifdef JF_CURTAIN
        if(!cast)count=street.firstIndex;
#endif
        if(cast||spans.empty()){
            [enc drawIndexedPrimitives:MTLPrimitiveTypeTriangle indexCount:count indexType:MTLIndexTypeUInt32 indexBuffer:indices indexBufferOffset:0];
        }else for(const auto& span:spans){
            [enc setRenderPipelineState:surfacePass[span.family]];
            [enc drawIndexedPrimitives:MTLPrimitiveTypeTriangle indexCount:span.count indexType:MTLIndexTypeUInt32
                           indexBuffer:indices indexBufferOffset:span.start*sizeof(uint32_t)];
        }
#ifdef JF_CURTAIN
        if(!cast)street.moving(enc,indices);
#endif
        if((!cast||sunrise)&&setCount){
            if(!cast)[enc setRenderPipelineState:setDraw];
            [enc setVertexBuffer:coords offset:0 atIndex:2];
            [enc setVertexBuffer:setPoints offset:0 atIndex:0];
            [enc drawIndexedPrimitives:MTLPrimitiveTypeTriangle indexCount:interior indexType:MTLIndexTypeUInt32 indexBuffer:setIndices indexBufferOffset:0];
#ifdef JF_CURTAIN
            if(!cast&&interior<setCount){
                street.bind(enc);
                street.framing.draw(enc,setIndices,u);
                street.harbour.draw(enc,u,street.weather);
                street.glazing(enc,u);
            }
#endif
        }
        [enc endEncoding];
    }
    void process(id<MTLCommandBuffer> cmd,const Params &u,bool last,int samples){
        auto enc=[cmd computeCommandEncoder];
        if(last){
            [enc setComputePipelineState:nearest];
            [enc setTexture:lit atIndex:0];
            [enc setTexture:closest atIndex:1];
            [enc dispatchThreadgroups:MTLSizeMake(closest.width,closest.height,1)
                   threadsPerThreadgroup:MTLSizeMake(16,16,1)];
            [enc setComputePipelineState:spread];
            [enc setTexture:closest atIndex:0];
            [enc setTexture:coverage atIndex:1];
            [enc dispatchThreads:MTLSizeMake(closest.width,closest.height,1)
                   threadsPerThreadgroup:MTLSizeMake(16,8,1)];
            [enc setTexture:coverage atIndex:3];
        }
        [enc setComputePipelineState:last?finish:scatter];
        [enc setTexture:last?lit:color atIndex:0];
        [enc setTexture:geo atIndex:1];
        [enc setTexture:last?accum:lit atIndex:2];
        if(!last)[enc setTexture:gi.result?:color atIndex:3];
        if(!last)[enc setTexture:solar?:overhead atIndex:4];
        if(!last)[enc setTexture:z atIndex:5];
        [enc setBytes:&u length:sizeof(u) atIndex:0];
        [enc setBytes:&samples length:sizeof(samples) atIndex:1];
        [enc dispatchThreads:MTLSizeMake(w,h,1) threadsPerThreadgroup:MTLSizeMake(16,8,1)];
#ifdef JF_STAGE
        if(last&&cutout){
            [enc setComputePipelineState:outline];
            [enc setTexture:color atIndex:0];[enc setTexture:shape atIndex:1];
            [enc dispatchThreads:MTLSizeMake(w,h,1) threadsPerThreadgroup:MTLSizeMake(16,8,1)];
            [enc setComputePipelineState:finish];
            [enc setTexture:shape atIndex:0];[enc setTexture:geo atIndex:1];[enc setTexture:matte atIndex:2];
            [enc dispatchThreads:MTLSizeMake(w,h,1) threadsPerThreadgroup:MTLSizeMake(16,8,1)];
        }
#endif
        [enc endEncoding];
    }
    void develop(id<MTLCommandBuffer> cmd,const Params& u){
#ifdef JF_STAGE
        if(cutout){
            auto enc=[cmd computeCommandEncoder];
            [enc setComputePipelineState:keep];
            [enc setTexture:accum atIndex:0];[enc setTexture:matte atIndex:1];
            [enc setBuffer:rgba offset:0 atIndex:1];
            [enc dispatchThreads:MTLSizeMake(w,h,1) threadsPerThreadgroup:MTLSizeMake(16,8,1)];
            [enc endEncoding];
            return;
        }
#endif
        // Two levels of lens diffusion, generated once in scene light.
        for(int i=0;i<2;i++){
            auto enc=[cmd computeCommandEncoder];
            [enc setComputePipelineState:reduce];
            id<MTLTexture> next=i?veil:glow;
            [enc setTexture:i?glow:accum atIndex:0];[enc setTexture:next atIndex:1];
            [enc dispatchThreads:MTLSizeMake(next.width,next.height,1) threadsPerThreadgroup:MTLSizeMake(16,8,1)];
            [enc endEncoding];
        }
        bool practicals=u.floor.chair[0].w>0&&!diagnostic;
        if(practicals)for(int axis=0;axis<2;axis++){
            auto enc=[cmd computeCommandEncoder];
            [enc setComputePipelineState:flare];
            [enc setTexture:axis?flareRow:veil atIndex:0];
            [enc setTexture:axis?flareImage:flareRow atIndex:1];
            [enc setBytes:&axis length:sizeof(axis) atIndex:0];
            [enc dispatchThreads:MTLSizeMake(veil.width,veil.height,1) threadsPerThreadgroup:MTLSizeMake(16,8,1)];
            [enc endEncoding];
        }
        auto enc=[cmd computeCommandEncoder];
        [enc setComputePipelineState:grade];
        [enc setTexture:practicals?flareImage:veil atIndex:3];
        [enc setTexture:accum atIndex:0];[enc setTexture:glow atIndex:1];[enc setTexture:veil atIndex:2];
        [enc setBytes:&u length:sizeof(u) atIndex:0];
        [enc setBuffer:rgba offset:0 atIndex:1];
        [enc setBuffer:fault offset:0 atIndex:2];
        [enc dispatchThreads:MTLSizeMake(w,h,1) threadsPerThreadgroup:MTLSizeMake(16,8,1)];
        [enc endEncoding];
    }
    // A frame goes to the GPU a few exposures at a time. The desktop draws in between, and macOS has no
    // reason to stop the job for keeping the screen waiting.
    std::vector<id<MTLCommandBuffer>> parts;
    void ready(){
        if(!pending)return;
        [pending waitUntilCompleted];
        parts.push_back(pending);
        pending=nil;
        NSError* wrong=nil;
        for(auto part:parts)if(part.status==MTLCommandBufferStatusError&&!wrong)wrong=part.error;
        parts.clear();
        if(wrong)throw std::runtime_error(wrong.localizedDescription.UTF8String);
        if(uint32_t pixel=*static_cast<uint32_t*>(fault.contents)){
            --pixel;
            throw std::runtime_error("Non-finite light at "+std::to_string(pendingTime)+" s, pixel "+
                                     std::to_string(pixel%w)+", "+std::to_string(pixel/w));
        }
    }
    void render(const Mesh& scene,Lens cam,Light light,int samples,float time=0,const Exposure* exposure=nullptr){
        ready();
        pendingTime=time;
        *static_cast<uint32_t*>(fault.contents)=0;
        if(scene.tri.empty())throw std::runtime_error("Empty frame");
        @autoreleasepool {
            upload(points,scene.v.data(),scene.v.size()*sizeof(Vertex));
#ifdef JF_CURTAIN
            street.split(scene);
#endif
            materialSpans(scene);
            bool moving=exposure&&exposure->shutter;
            if(moving)upload(velocity,exposure->velocity.data(),scene.v.size()*sizeof(V));
            upload(indices,scene.tri.data(),scene.tri.size()*sizeof(uint32_t));
            auto cmd=[queue commandBuffer];
#ifdef JF_CURTAIN
            street.prepare(*this,cmd,time);
            street.weather.develop(*this,cmd,uniforms(cam,light,w,h,{},time));
            street.harbour.reflect(*this,cmd,street.weather);
            // Briefly narrow the shutter angle for the near fly-by.
            // Spend extra temporal samples while each wing sweeps
            // dozens of pixels. Ease into and out of the faster shutter.
            float flyby=moving?curtain::Flight::flyby(time):0;
            if(samples>=8)samples=std::min(64,samples+2*int(roundf(flyby*samples)));
#endif
            bool trace=gi.enabled(samples)&&setCount&&(!diagnostic||diagnostic==7);
            if(trace)gi.build(device,cmd,scene,points,setPoints,setIndices,setCount);
            const int share=std::max(1,int(4.f*1920*1080/(float(w)*h)));
            for(int i=0;i<samples;i++){
                // A centred low-discrepancy pattern decorrelates subpixel
                // offsets from time along the shutter.
                int index=trace?(i+samples/2)%samples:i;
                float k=index-.5f*(samples-1);
                P sub={k*.754877666f,k*.569840296f};
                P shift={sub.x-roundf(sub.x),sub.y-roundf(sub.y)};
                float dt=moving?k*exposure->shutter/samples:0;
#ifdef JF_CURTAIN
                dt*=1-.317f*flyby;
#endif
                Light source=moving?exposure->sources(light,dt):light;
                bool area=samples>=6;
                if(area){
                    // Opposite pairs on a disk. The contact shadow follows
                    // the pose and each ray samples a different part of
                    // the soft box. The final fraction is filtered in PCSS.
                    Frame emitter=Frame::look({},source.key);
                    float angle=2.39996323f*(i/2)+.24f;
                    float r=sqrtf((2*(i/2)+1.f)/samples)*(i%2?-1:1);
                    if(i==samples-1&&samples%2)r=0;
                    r*=mix(.212f,.104f,light.sun);
                    source.key=unit(emitter.z+r*(emitter.x*cosf(angle)+emitter.y*sinf(angle)));
                }
                Params u=uniforms(moving?exposure->sample(cam,dt):cam,
                                  source,w,h,shift,time+dt/30);
                u.motion.x=dt;
                u.motion.y=diagnostic;
                u.motion.z=area?.61f:1;
                u.motion.w=trace?(gi.quality<0?16:gi.quality):0;
                if(diagnostic)u.film.z=0;
                u.jitter.w=i;
                if(!i||area)pass(cmd,true,u,scene.tri.size());
                if(!i){
#ifdef JF_CURTAIN
                    street.footsteps(*this,cmd,u,street.firstIndex);
                    street.reflect(*this,cmd,uniforms(cam,light,w,h,{},time),scene.tri.size());
#endif
                    Params top=u;top.center=Q{0,652,0,1210};
                    top.sx=four(X);top.sy=four(-Z);top.key=four(Y);top.motion.x=0;
                    pass(cmd,true,top,scene.tri.size(),true);
                    if(light.sun>.02&&setCount){
                        if(!solar)solar=surface(2048,2048,depthFmt);
                        top.motion.y=-10;
                        pass(cmd,true,top,scene.tri.size());
                    }
                }
                pass(cmd,false,u,scene.tri.size());
                if(trace&&!i)gi.illuminate(cmd,u,color,geo,points,setPoints,setIndices);
                process(cmd,u,false,samples);process(cmd,u,true,samples);
                if(i==samples-1)develop(cmd,u);
                else if((i+1)%share==0){[cmd commit];parts.push_back(cmd);cmd=[queue commandBuffer];}
            }
            [cmd commit];pending=cmd;
        }
    }
    // Two RGBA buffers let the codec consume the previous frame while
    // the moving mesh for the next exposure is being prepared. Only the
    // scene loop uses this queue. Joining before the last synchronous
    // write propagates a broken pipe and preserves strict frame order.
    id<MTLBuffer> printBuffer;
    std::future<void> writer;
    void queueFrame(FILE* fp){
        ready();
        if(writer.valid())writer.get();
        if(!printBuffer){
            printBuffer=[device newBufferWithLength:w*h*4 options:MTLResourceStorageModeShared];
            check(printBuffer,nil);
        }
        id<MTLBuffer> tmp=printBuffer;
        printBuffer=rgba;
        rgba=tmp;
        const size_t pixels=size_t(w)*h;
        id<MTLBuffer> frame=printBuffer;
        writer=std::async(std::launch::async,[frame,fp,pixels]{
            if(fwrite(frame.contents,4,pixels,fp)!=pixels)throw std::runtime_error("Frame write failed");
        });
    }
    void write(FILE* fp){
        ready();
        if(writer.valid())writer.get();
        if(fwrite(rgba.contents,4,w*h,fp)!=size_t(w*h))throw std::runtime_error("Frame write failed");
    }
};
}
