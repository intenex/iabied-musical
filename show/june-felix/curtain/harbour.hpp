#pragma once
#include "coast.hpp"
#include "framing.hpp"
#include "mist.hpp"
#include "passage.hpp"

namespace jf::curtain {
// The neighbourhood is traced and charted at room scale. Give the
// harbour its own buffers and light projection so that kilometre-scale
// geometry never competes for space in the bakery light map.
struct Harbour {
    Framing framing;
    RiverMist mist;
    id<MTLBuffer> points,faces,wing;
    int stride=0;
    id<MTLRenderPipelineState> land,reflection,day,surface;
    id<MTLTexture> light,mirror,depth;
    Params below{};
    size_t fixed=0,count=0;

    template<class Renderer> void load(Renderer& film){
        auto make=[&](NSString* vs,NSString* fs,bool two){
            auto d=[MTLRenderPipelineDescriptor new];
            d.vertexFunction=[film.lib newFunctionWithName:vs];
            if(fs){
                d.fragmentFunction=[film.lib newFunctionWithName:fs];
                d.colorAttachments[0].pixelFormat=film.hdr;
                if(two)d.colorAttachments[1].pixelFormat=film.hdr;
            }
            d.depthAttachmentPixelFormat=film.depthFmt;
            NSError *err=nil;
            auto p=[film.device newRenderPipelineStateWithDescriptor:d error:&err];check(p,err);
            return p;
        };
        day=make(@"riverSun",nil,false);
        land=make(@"quayVS",@"quayFS",true);
        reflection=make(@"quayVS",@"reflectedBank",false);
        surface=make(@"riverVS",@"riverFS",true);
        Mesh shore;
        Coast(shore).build();
        framing.collect(shore,0);
        fixed=shore.tri.size();
        Passage::append(shore);
        auto poses=Flight::shapes(stride);
        film.upload(wing,poses.data(),poses.size()*sizeof(Flight::Feather));
        count=shore.tri.size();
        film.upload(points,shore.v.data(),shore.v.size()*sizeof(Vertex));
        film.upload(faces,shore.tri.data(),count*sizeof(uint32_t));
    }
    auto passage(id<MTLRenderCommandEncoder> enc,float t){
        const auto frames=Passage::poses(t);
        auto keys=Flight::keys(t,stride);
        [enc setVertexBytes:frames.data() length:sizeof(frames) atIndex:2];
        [enc setVertexBuffer:wing offset:0 atIndex:3];
        [enc setVertexBytes:keys.data() length:sizeof(keys) atIndex:4];
        return Ferry::track(frames[Passage::ferry],t);
    }
    template<class Renderer> void daylight(Renderer& film,id<MTLCommandBuffer> cmd,float seconds){
        if(!light)light=film.surface(8192,4096,film.depthFmt);
        auto d=[MTLRenderPassDescriptor renderPassDescriptor];
        d.depthAttachment.texture=light;
        d.depthAttachment.loadAction=MTLLoadActionClear;
        d.depthAttachment.storeAction=MTLStoreActionStore;
        d.depthAttachment.clearDepth=1;
        auto enc=[cmd renderCommandEncoderWithDescriptor:d];
        [enc setRenderPipelineState:day];
        [enc setDepthStencilState:film.depthTest];
        [enc setVertexBuffer:points offset:0 atIndex:0];
        [enc setVertexBytes:&seconds length:sizeof(seconds) atIndex:1];
        passage(enc,seconds);
        [enc drawIndexedPrimitives:MTLPrimitiveTypeTriangle indexCount:count
                       indexType:MTLIndexTypeUInt32 indexBuffer:faces indexBufferOffset:0];
        [enc endEncoding];
    }
    void banks(id<MTLRenderCommandEncoder> enc,const Params& u,Weather& sky,bool mirrored){
        [enc setRenderPipelineState:mirrored?reflection:land];
        [enc setVertexBuffer:points offset:0 atIndex:0];
        [enc setVertexBytes:&u length:sizeof(u) atIndex:1];
        [enc setFragmentBytes:&u length:sizeof(u) atIndex:1];
        [enc setFragmentTexture:light atIndex:0];
        sky.bind(enc,mirror);
        [enc setFragmentTexture:mist.air atIndex:13];
        auto trail=passage(enc,u.jitter.z);
        [enc setFragmentBytes:&trail length:sizeof(trail) atIndex:3];
        const auto cars=Passage::deck(u.jitter.z);
        [enc setFragmentBytes:cars.data() length:sizeof(cars) atIndex:4];
        framing.draw(enc,faces,u);
        [enc drawIndexedPrimitives:MTLPrimitiveTypeTriangle indexCount:count-fixed
                   indexType:MTLIndexTypeUInt32 indexBuffer:faces indexBufferOffset:fixed*sizeof(uint32_t)];
    }
    template<class Renderer> void reflect(Renderer& film,id<MTLCommandBuffer> cmd,Weather& sky){
        below=sky.center;
        if(below.motion.w<=0)return;
        daylight(film,cmd,below.jitter.z);
        mist.fill(film,cmd,sky,light);
        if(!mirror){
            // A little more than the film gate to catch the broken
            // reflections near the edge on a windblown surface.
            int w=(3*film.w+3)/4,h=(3*film.h+3)/4;
            mirror=film.surface(w,h,film.hdr);
            depth=film.surface(w,h,film.depthFmt);
        }
        below.eye.y=2000*Coast::tide-below.eye.y;
        below.right.y*=-1;below.up.y*=-1;below.back.y*=-1;
        below.right.w*=1.17f;below.up.w*=1.17f;
        below.film.x=mirror.width;below.film.y=mirror.height;
        auto d=[MTLRenderPassDescriptor renderPassDescriptor];
        d.depthAttachment.texture=depth;
        d.depthAttachment.loadAction=MTLLoadActionClear;
        d.depthAttachment.storeAction=MTLStoreActionDontCare;
        d.depthAttachment.clearDepth=0;
        auto a=d.colorAttachments[0];a.texture=mirror;
        a.loadAction=MTLLoadActionClear;a.storeAction=MTLStoreActionStore;
        a.clearColor=MTLClearColorMake(0,0,0,0);
        auto enc=[cmd renderCommandEncoderWithDescriptor:d];
        [enc setDepthStencilState:film.street.lensTest];
        banks(enc,below,sky,true);
        [enc endEncoding];
    }
    void draw(id<MTLRenderCommandEncoder> enc,const Params& u,Weather& sky){
        if(sky.center.motion.w<=0)return;
        banks(enc,u,sky,false);
        [enc setRenderPipelineState:surface];
        [enc setFragmentTexture:mirror atIndex:1];
        [enc setFragmentBytes:&below length:sizeof(below) atIndex:2];
        float waterline=Coast::tide*1000;
        [enc setVertexBytes:&waterline length:sizeof(waterline) atIndex:0];
        [enc drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:6];
    }
};
} // namespace jf::curtain
