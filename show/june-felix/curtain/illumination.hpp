#pragma once
#include "../camera.hpp"
#include "street.hpp"

namespace jf::curtain {
struct Illumination {
    id<MTLRenderPipelineState> world,shade;
    id<MTLTexture> sun,sky,lamps,figure;
    id<MTLBuffer> coord;
    template<class Renderer> void load(Renderer& film,size_t first,const Mesh& road){
        vector<P> charts(first+road.v.size());
        if(!getenv("JF_SCOUT")){
            Irradiance light;
            std::ifstream file(streetMap,std::ios::binary);
            if(!file)throw std::runtime_error("Run light.sh --curtain before rendering");
            auto head=light.read(file,road);
            std::copy(light.coord.begin(),light.coord.end(),charts.begin()+first);
            film.plates(file,head,lamps,sky);
        }else{
            lamps=film.bulb;
            sky=film.window;
        }
        film.upload(coord,charts.data(),charts.size()*sizeof(P));
    }
    template<class Renderer> void prepare(Renderer& film,id<MTLCommandBuffer> cmd){
        if(sun)return;
        // Static blocks, glass and vegetation get one large parallel
        // projection. The actors keep the per-sample soft-box shadow.
        sun=film.surface(6144,6144,film.depthFmt);
        auto d=[MTLRenderPassDescriptor renderPassDescriptor];
        d.depthAttachment.texture=sun;
        d.depthAttachment.loadAction=MTLLoadActionClear;
        d.depthAttachment.storeAction=MTLStoreActionStore;
        d.depthAttachment.clearDepth=1;
        auto enc=[cmd renderCommandEncoderWithDescriptor:d];
        [enc setRenderPipelineState:shade];
        [enc setDepthStencilState:film.depthTest];
        [enc setVertexBuffer:film.setPoints offset:0 atIndex:0];
        [enc drawIndexedPrimitives:MTLPrimitiveTypeTriangle indexCount:film.setCount
                   indexType:MTLIndexTypeUInt32 indexBuffer:film.setIndices indexBufferOffset:0];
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
    void bind(id<MTLRenderCommandEncoder> enc){
        [enc setRenderPipelineState:world];
        [enc setVertexBuffer:coord offset:0 atIndex:2];
        [enc setFragmentTexture:sun atIndex:6];
        [enc setFragmentTexture:lamps atIndex:7];
        [enc setFragmentTexture:sky atIndex:8];
        [enc setFragmentTexture:figure?:sun atIndex:9];
    }
};
} // namespace jf::curtain
