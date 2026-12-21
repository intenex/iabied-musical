#pragma once
#include "camera.hpp"

namespace jf {
// A low-frequency lighting pass can use more widely spaced vertices from
// the same surfaces. Preserve every edge of a patch and all major locks of
// hair, but leave individual fibres, stubble and dye to the beauty pass.
struct Transport {
    id<MTLAccelerationStructure> scene;
    id<MTLBuffer> scratch,proxy;
    id<MTLTexture> raw,row,result;
    id<MTLComputePipelineState> trace,blur;
    vector<uint32_t> tris;
    bool available=false;
    int quality=-1;
    size_t w=0,h=0;
    bool enabled(int samples){
        if(!available)return false;
        return quality<0?samples>=10:quality>0;
    }
    void coarse(const Mesh& m){
        tris.clear();
        size_t cursor=0;
        for(auto& a:m.charts){
            if(auto s=m.stitch(a,cursor)){
                auto begin=m.tri.begin()+s->first;
                tris.insert(tris.end(),begin,begin+s->count);
                continue;
            }
            int mat=int(m.v[a.base].p.w)%32;
            int x=a.nu,y=a.nv;
            if(mat==BEARD&&x<18)continue;
            if(mat==HAIR&&x<=6)continue;
            if(mat==EYE||mat==ENAMEL||mat==LIP||mat==MENISCUS)continue;
            int k=mat==SKIN?3:mat==HAIR?4:2;
            if(mat==PRINT||mat==DISPLAY||mat==PAPER)k=2;
            int sx=x<=8?1:x>126?5:k,sy=y<7?1:k;
            // Coarse chords across folds can cut through the front of a
            // garment. Keep the full surface on the large moving panels
            // and sample small facial forms more densely than the scalp.
            bool cloth=mat==KNIT||mat==DENIM||mat==JERSEY||mat==VELVET;
            if(mat==SKIN&&x>=200){sx=2;sy=2;}
            if((cloth&&x>=20&&y>=12)||x*y<8||x<2||y<2){sx=1;sy=1;}
            // Keep the direction consistent even when a last span is
            // shorter than the first. Transport rays are two-sided.
            uint32_t nx=x+1;
            for(int j=0;j<y;j+=sy){
                uint32_t m0=a.base+nx*j,m1=a.base+nx*std::min(y,j+sy);
                for(int i=0;i<x;i+=sx){
                    uint32_t r=std::min(i+sx,x);
                    tris.push_back(m0+i);tris.push_back(m0+r);tris.push_back(m1+r);
                    tris.push_back(m0+i);tris.push_back(m1+r);tris.push_back(m1+i);
                }
            }
        }
    }
    void build(id<MTLDevice> device,id<MTLCommandBuffer> cmd,const Mesh& mesh,
               id<MTLBuffer> points,id<MTLBuffer> room,id<MTLBuffer> index,size_t count){
        coarse(mesh);
        if(tris.empty())throw std::runtime_error("Uncharted scene for ray tracing");
        uint64_t bytes=tris.size()*4;
        if(!proxy||proxy.length<bytes){
            proxy=[device newBufferWithLength:bytes+bytes/3 options:MTLResourceStorageModeShared];
            check(proxy,nil);
        }
        memcpy(proxy.contents,tris.data(),bytes);
        auto geometry=[](id<MTLBuffer> pos,id<MTLBuffer> idx,size_t n){
            auto a=[MTLAccelerationStructureTriangleGeometryDescriptor descriptor];
            a.vertexBuffer=pos;a.vertexStride=sizeof(Vertex);
            a.indexType=MTLIndexTypeUInt32;a.indexBuffer=idx;a.triangleCount=n/3;a.opaque=YES;
            return a;
        };
        auto desc=[MTLPrimitiveAccelerationStructureDescriptor descriptor];
        desc.geometryDescriptors=@[geometry(points,proxy,tris.size()),geometry(room,index,count)];
        desc.usage=MTLAccelerationStructureUsagePreferFastBuild;
        auto sizes=[device accelerationStructureSizesWithDescriptor:desc];
        if(!scene||scene.size<sizes.accelerationStructureSize){
            scene=[device newAccelerationStructureWithSize:sizes.accelerationStructureSize*5/4];check(scene,nil);
        }
        if(!scratch||scratch.length<sizes.buildScratchBufferSize){
            scratch=[device newBufferWithLength:sizes.buildScratchBufferSize*5/4 options:MTLResourceStorageModePrivate];
            check(scratch,nil);
        }
        auto encoder=[cmd accelerationStructureCommandEncoder];
        [encoder buildAccelerationStructure:scene descriptor:desc scratchBuffer:scratch scratchBufferOffset:0];
        [encoder endEncoding];
    }
    void illuminate(id<MTLCommandBuffer> cmd,Params u,id<MTLTexture> color,id<MTLTexture> geo,
                    id<MTLBuffer> points,id<MTLBuffer> room,id<MTLBuffer> index){
        auto enc=[cmd computeCommandEncoder];
        [enc setComputePipelineState:trace];
        [enc setTexture:color atIndex:0];
        [enc setTexture:geo atIndex:1];
        [enc setTexture:raw atIndex:2];
        [enc setBytes:&u length:sizeof(u) atIndex:0];
        [enc setAccelerationStructure:scene atBufferIndex:1];
        [enc setBuffer:points offset:0 atIndex:2];[enc setBuffer:proxy offset:0 atIndex:3];
        [enc setBuffer:room offset:0 atIndex:4];[enc setBuffer:index offset:0 atIndex:5];
        [enc dispatchThreads:MTLSizeMake(w,h,1) threadsPerThreadgroup:MTLSizeMake(8,8,1)];
        [enc endEncoding];
        for(int i=0;i<2;i++){
            enc=[cmd computeCommandEncoder];
            [enc setComputePipelineState:blur];
            [enc setTexture:i?row:raw atIndex:0];[enc setTexture:geo atIndex:1];
            [enc setTexture:i?result:row atIndex:2];
            u.motion.w=i;
            [enc setBytes:&u length:sizeof(u) atIndex:0];
            [enc dispatchThreads:MTLSizeMake(w,h,1) threadsPerThreadgroup:MTLSizeMake(16,8,1)];
            [enc endEncoding];
        }
    }
};
} // namespace jf
