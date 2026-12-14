#pragma once
#include "weather.hpp"

namespace jf::curtain {
// The shadowed paths through the low atmosphere change with the lens.
// Integrate once into a stack of curved depth slices across the gate.
// A surface can then read the integral up to its own intersection.
struct RiverMist {
    id<MTLTexture> air;
    id<MTLComputePipelineState> scatter;
    template<class Renderer>
    void fill(Renderer& film,id<MTLCommandBuffer> cmd,const Weather& sky,id<MTLTexture> light){
        if(!air){
            auto spec=[MTLTextureDescriptor new];
            spec.textureType=MTLTextureType3D;
            spec.pixelFormat=MTLPixelFormatRGBA16Float;
            float density=std::clamp(std::max(film.w,film.h)/7.5f,366.f,648.f)/std::max(film.w,film.h);
            spec.width=ceilf(film.w*density);
            spec.height=ceilf(film.h*density);
            spec.depth=72;
            spec.usage=MTLTextureUsageShaderRead|MTLTextureUsageShaderWrite;
            spec.storageMode=MTLStorageModePrivate;
            air=[film.device newTextureWithDescriptor:spec];
            check(air,nil);
            scatter=film.kernel(@"mistLight");
        }
        auto enc=[cmd computeCommandEncoder];
        [enc setComputePipelineState:scatter];
        [enc setTexture:air atIndex:0];[enc setTexture:sky.cells atIndex:1];
        [enc setTexture:light atIndex:2];
        [enc setBytes:&sky.center length:sizeof(Params) atIndex:0];
        [enc dispatchThreads:MTLSizeMake(air.width,air.height,1)
             threadsPerThreadgroup:MTLSizeMake(8,8,1)];
        [enc endEncoding];
    }
};
} // namespace jf::curtain
