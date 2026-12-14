#pragma once
#include "../camera.hpp"
#include "street.hpp"
#include "casement.hpp"
#include "framing.hpp"
#include "weather.hpp"
#include "harbour.hpp"

namespace jf::curtain {
struct Illumination {
    Framing framing;
    Weather weather;
    Harbour harbour;
    id<MTLRenderPipelineState> world,shade,flight;
    id<MTLTexture> sun,sky,lamps,figure,silver,mirrorNormals,mirrorDepth;
    id<MTLBuffer> coord;
    id<MTLTexture> streetView;
    id<MTLDepthStencilState> lensTest,behindGlass;
    id<MTLRenderPipelineState> sheet;

    // Moving props at the tail of the company mesh are lit by
    // the street. Keep the full vertex array for velocity and shadows.
    size_t firstIndex=0,count=0,firstVertex=0;
    void split(const Mesh& g){
        firstIndex=g.tri.size();
        firstVertex=g.v.size();
        while(firstVertex&&g.v[firstVertex-1].p.w>=128)--firstVertex;
        while(firstIndex&&g.tri[firstIndex-1]>=firstVertex)--firstIndex;
        count=g.tri.size()-firstIndex;
    }
    // The two principal rooms can have moving actors behind the glass.
    // Blend only the transmitted/reflected RGB after the opaque passes.
    // Keep their depth in alpha for focus, motion and the bounce pass.
    template<class Renderer> void window(Renderer& film){
        auto d=[MTLRenderPipelineDescriptor new];
        d.vertexFunction=[film.lib newFunctionWithName:@"paneVS"];
        d.fragmentFunction=[film.lib newFunctionWithName:@"paneFS"];
        d.depthAttachmentPixelFormat=film.depthFmt;
        auto a=d.colorAttachments[0];
        a.pixelFormat=film.hdr;
        a.writeMask=MTLColorWriteMaskRed|MTLColorWriteMaskGreen|MTLColorWriteMaskBlue;
        a.blendingEnabled=YES;
        a.sourceRGBBlendFactor=MTLBlendFactorOne;
        a.destinationRGBBlendFactor=MTLBlendFactorOneMinusSourceAlpha;
        d.colorAttachments[1].pixelFormat=film.hdr;
        d.colorAttachments[1].writeMask=MTLColorWriteMaskNone;
        NSError *err=nil;
        sheet=[film.device newRenderPipelineStateWithDescriptor:d error:&err];
        check(sheet,err);
        auto read=[MTLDepthStencilDescriptor new];
        read.depthCompareFunction=MTLCompareFunctionGreater;
        read.depthWriteEnabled=NO;
        behindGlass=[film.device newDepthStencilStateWithDescriptor:read];
    }
    void glazing(id<MTLRenderCommandEncoder> enc,const Params& view){
        if(!silver||view.back.z>=-.2f||view.eye.z>=-2970)return;
        std::array<Q,6> openings;
        for(int i=0;i<3;i++){
            auto f=Casement::axis(i,view.floor.openings.x);
            openings[2*i]=four(f.o,Casement::span[i]);
            openings[2*i+1]=four(f.x,Casement::high);
        }
        [enc setVertexBytes:openings.data() length:sizeof(openings) atIndex:3];
        [enc setRenderPipelineState:sheet];
        [enc setDepthStencilState:behindGlass];
        [enc drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:60];
    }
    // Each layer contains the same world-space latitude and longitude
    // plus a fourth channel for the unobstructed sky. Mip level follows
    // roughness, independently of the image resolution.
    template<class Renderer> void probes(Renderer& film,std::ifstream* file){
        auto spec=Motors::probes();
        if(file){
            Motors::Spec header;
            if(!file->read(reinterpret_cast<char*>(&header),sizeof(header))||header.w!=spec.w||
               header.h!=spec.h||header.count!=spec.count||!header.rays)
                throw std::runtime_error("Missing reflection layers. Run light.sh --curtain");
        }else spec.w=spec.h=1;
        auto d=[MTLTextureDescriptor texture2DDescriptorWithPixelFormat:film.hdr
                                  width:spec.w height:spec.h mipmapped:file!=nullptr];
        d.textureType=MTLTextureType2DArray;d.arrayLength=spec.count;
        d.usage=MTLTextureUsageShaderRead;d.storageMode=MTLStorageModeShared;
        streetView=[film.device newTextureWithDescriptor:d];check(streetView,nil);
        vector<uint16_t> img(size_t(spec.w)*spec.h*4);
        for(unsigned i=0;i<spec.count;i++){
            if(file&&!file->read(reinterpret_cast<char*>(img.data()),img.size()*2))
                throw std::runtime_error("Truncated reflections in street.bin");
            [streetView replaceRegion:MTLRegionMake2D(0,0,spec.w,spec.h) mipmapLevel:0 slice:i
                          withBytes:img.data() bytesPerRow:spec.w*8 bytesPerImage:spec.w*spec.h*8];
        }
        if(file){
            auto cmd=[film.queue commandBuffer];auto enc=[cmd blitCommandEncoder];
            [enc generateMipmapsForTexture:streetView];[enc endEncoding];[cmd commit];[cmd waitUntilCompleted];
            if(cmd.status==MTLCommandBufferStatusError)throw std::runtime_error(cmd.error.localizedDescription.UTF8String);
        }
    }
    template<class Renderer> void load(Renderer& film,size_t first,const Mesh& road){
        vector<P> charts(first+road.v.size());
        if(!getenv("JF_SCOUT")){
            Irradiance light;
            std::ifstream file(streetMap,std::ios::binary);
            if(!file)throw std::runtime_error("Run light.sh --curtain before rendering");
            auto head=light.read(file,road);
            std::copy(light.coord.begin(),light.coord.end(),charts.begin()+first);
            film.plates(file,head,lamps,sky);
            probes(film,&file);
        }else{
            probes(film,nullptr);
            lamps=film.bulb;
            sky=film.window;
        }
        film.upload(coord,charts.data(),charts.size()*sizeof(P));
        harbour.load(film);
    }
    template<class Renderer> void prepare(Renderer& film,id<MTLCommandBuffer> cmd,float seconds){
        // Reuse the storage but reproject the wind-bent canopy.
        // Static blocks, glass and vegetation get one large parallel
        // projection. The actors keep the per-sample soft-box shadow.
        if(!sun)sun=film.surface(6144,6144,film.depthFmt);
        auto d=[MTLRenderPassDescriptor renderPassDescriptor];
        d.depthAttachment.texture=sun;
        d.depthAttachment.loadAction=MTLLoadActionClear;
        d.depthAttachment.storeAction=MTLStoreActionStore;
        d.depthAttachment.clearDepth=1;
        auto enc=[cmd renderCommandEncoderWithDescriptor:d];
        [enc setRenderPipelineState:shade];
        [enc setDepthStencilState:film.depthTest];
        [enc setVertexBuffer:film.setPoints offset:0 atIndex:0];
        [enc setVertexBytes:&seconds length:sizeof(float) atIndex:1];
        [enc drawIndexedPrimitives:MTLPrimitiveTypeTriangle indexCount:film.setCount
                   indexType:MTLIndexTypeUInt32 indexBuffer:film.setIndices indexBufferOffset:0];
        if(count){
            [enc setVertexBuffer:film.points offset:0 atIndex:0];
            [enc drawIndexedPrimitives:MTLPrimitiveTypeTriangle indexCount:count
                       indexType:MTLIndexTypeUInt32 indexBuffer:film.indices indexBufferOffset:firstIndex*sizeof(uint32_t)];
        }
        [enc endEncoding];
    }
    template<class Renderer> void footsteps(Renderer& film,id<MTLCommandBuffer> cmd,
                                           const Params& u,size_t count){
        if(u.floor.hip[ADA].y>-8000||u.eye.y>-5860)return;
        if(!figure)figure=film.surface(2048,2048,film.depthFmt);
        auto d=[MTLRenderPassDescriptor renderPassDescriptor];
        d.depthAttachment.texture=figure;
        d.depthAttachment.loadAction=MTLLoadActionClear;
        d.depthAttachment.storeAction=MTLStoreActionStore;
        d.depthAttachment.clearDepth=1;
        auto enc=[cmd renderCommandEncoderWithDescriptor:d];
        [enc setRenderPipelineState:film.shade];
        [enc setDepthStencilState:film.depthTest];
        [enc setVertexBuffer:film.points offset:0 atIndex:0];
        Params ground=u;
        Frame axis=Frame::look(school,unit(V{-.47f,.256f,-1}));
        ground.center=four(school,3072);
        ground.key=four(axis.z);
        ground.sx=four(axis.x);
        ground.sy=four(axis.y);
        ground.motion.x=0;
        [enc setVertexBytes:&ground length:sizeof(ground) atIndex:1];
        [enc setVertexBuffer:film.points offset:0 atIndex:2];
        [enc drawIndexedPrimitives:MTLPrimitiveTypeTriangle indexCount:count indexType:MTLIndexTypeUInt32
                       indexBuffer:film.indices indexBufferOffset:0];
        [enc endEncoding];
    }
    void bind(id<MTLRenderCommandEncoder> enc,bool reflect=false){
        [enc setRenderPipelineState:world];
        [enc setVertexBuffer:coord offset:0 atIndex:2];
        streetLight(enc,reflect);
    }
    void streetLight(id<MTLRenderCommandEncoder> enc,bool reflect){
        weather.bind(enc,lamps);
        [enc setFragmentTexture:sun atIndex:6];
        [enc setFragmentTexture:lamps atIndex:7];
        [enc setFragmentTexture:sky atIndex:8];
        [enc setFragmentTexture:figure?:sun atIndex:9];
        [enc setFragmentTexture:(reflect||!silver)?lamps:silver atIndex:10];
        [enc setFragmentTexture:streetView atIndex:11];
        [enc setFragmentBytes:Motors::sites length:sizeof(Motors::sites) atIndex:6];
        const auto contacts=Bicycle::contacts();
        [enc setFragmentBytes:contacts.data() length:sizeof(contacts) atIndex:7];
    }
    void moving(id<MTLRenderCommandEncoder> enc,id<MTLBuffer> indices){
        if(!count)return;
        [enc setRenderPipelineState:flight];
        streetLight(enc,false);
        [enc drawIndexedPrimitives:MTLPrimitiveTypeTriangle indexCount:count indexType:MTLIndexTypeUInt32
                       indexBuffer:indices indexBufferOffset:firstIndex*sizeof(uint32_t)];
    }
    // One planar reflection for the entire bank of sash windows.
    // Mirror the shutter-centre lens, including the film gate, rather
    // than translating a painted skyline as the camera rises.
    template<class Renderer> void reflect(Renderer& film,id<MTLCommandBuffer> cmd,
                                          Params r,size_t count){
        if(r.eye.z>=-2970||r.back.z>=-.2f)return;
        if(!silver){
            int w=(film.w+1)/2,h=(film.h+1)/2;
            silver=film.surface(w,h,film.hdr);
            mirrorNormals=film.surface(w,h,film.hdr);
            mirrorDepth=film.surface(w,h,film.depthFmt);
        }
        bool school=r.floor.hip[ADA].y<-8100&&r.eye.y<-4100;
        r.eye.z=-5180-r.eye.z;
        r.right.z*=-1;r.up.z*=-1;r.back.z*=-1;
        r.motion.y=-21;
        r.film.x=silver.width;
        r.film.y=silver.height;
        auto d=[MTLRenderPassDescriptor renderPassDescriptor];
        d.depthAttachment.texture=mirrorDepth;
        d.depthAttachment.loadAction=MTLLoadActionClear;
        d.depthAttachment.storeAction=MTLStoreActionDontCare;
        d.depthAttachment.clearDepth=0;
        for(int i=0;i<2;i++){
            auto attachment=d.colorAttachments[i];
            attachment.texture=i?mirrorNormals:silver;
            attachment.loadAction=MTLLoadActionClear;
            attachment.storeAction=i?MTLStoreActionDontCare:MTLStoreActionStore;
            attachment.clearColor=MTLClearColorMake(.41,.48,.625,0);
        }
        auto enc=[cmd renderCommandEncoderWithDescriptor:d];
        [enc setDepthStencilState:lensTest];
        [enc setVertexBuffer:film.setPoints offset:0 atIndex:0];
        [enc setVertexBytes:&r length:sizeof(r) atIndex:1];
        [enc setFragmentBytes:&r length:sizeof(r) atIndex:1];
        [enc setFragmentTexture:film.shadow atIndex:0];
        [enc setFragmentTexture:film.pages atIndex:1];
        bind(enc,true);
        framing.draw(enc,film.setIndices,r);
        if(school||this->count){
            r.motion.y=-22;
            [enc setVertexBytes:&r length:sizeof(r) atIndex:1];
            [enc setFragmentBytes:&r length:sizeof(r) atIndex:1];
            [enc setVertexBuffer:film.points offset:0 atIndex:0];
            [enc drawIndexedPrimitives:MTLPrimitiveTypeTriangle indexCount:school?count:this->count
                    indexType:MTLIndexTypeUInt32 indexBuffer:film.indices indexBufferOffset:school?0:firstIndex*sizeof(uint32_t)];
        }
        [enc endEncoding];
    }
};
} // namespace jf::curtain
